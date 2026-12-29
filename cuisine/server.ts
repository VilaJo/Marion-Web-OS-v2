/**
 * La cuisine : petit service local à côté du serveur principal.
 * Enregistrements, corbeille, Garde-manger, Gazette et préparation de Franck.
 * N'écoute que sur ce Mac ; chaque demande est vérifiée auprès du serveur principal.
 */
const MAIN_PORT = Number(process.env.PORT || 5003);
const MAIN = `http://127.0.0.1:${MAIN_PORT}`;

// Le serveur principal crée la base : on l'attend, et on s'arrête avec lui.
const alive = () => fetch(`${MAIN}/api/v1/health`, { signal: AbortSignal.timeout(4000) }).then((r) => r.ok, () => false);
for (let i = 0; !(await alive()); i++) {
    if (i > 240) process.exit(1);
    await new Promise((r) => setTimeout(r, 500));
}
const parent = process.ppid;
setInterval(() => { if (process.ppid !== parent) process.exit(0); }, 2000);

const { join } = await import('node:path');
const { getDoc, isoDay, Problem, putDoc } = await import('./store');
const trash = await import('./trash');
const gazette = await import('./gazette');
const pantry = await import('./pantry');
const night = await import('./night');
const brain = await import('./brain');
const { FOLDER } = await import('./pictures');

/** Documents que l'app peut enregistrer ici. */
const DOCS = new Set(['todos', 'events', 'standalone_invoices', 'monthly_maintenance', 'activities', 'ai_prefs', 'night_options']);
const ORIGINS = new Set([MAIN, `http://localhost:${MAIN_PORT}`, ...(process.env.FLASK_ENV === 'production' ? [] : ['http://127.0.0.1:3000', 'http://localhost:3000'])]);

/* ---------------- Accès ---------------- */
const checked = new Map<string, number>();
async function allowed(token: string | null): Promise<boolean> {
    if (!token) return false;
    if ((checked.get(token) ?? 0) > Date.now()) return true;
    const ok = await fetch(`${MAIN}/api/v1/settings/perso`, { headers: { 'X-Marion-Token': token }, signal: AbortSignal.timeout(8000) }).then((r) => r.ok, () => false);
    if (ok) checked.set(token, Date.now() + 5 * 60_000);
    else checked.delete(token);
    return ok;
}

function kitchen(token: string) {
    const call = async (path: string, body?: unknown) => {
        const res = await fetch(`${MAIN}/api/v1${path}`, {
            method: body ? 'POST' : 'GET', headers: { 'X-Marion-Token': token, 'Content-Type': 'application/json' },
            ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(90_000),
        });
        if (!res.ok) throw new Error(`${path} : ${res.status}`);
        return res.json() as Promise<any>;
    };
    return {
        projects: async () => (await call('/projects/scan')).projects,
        mails: async () => {
            const status = await call('/email/status');
            return status.connected ? { me: status.username ?? '', mails: (await call('/email/list', { folder: 'inbox', limit: 25 })).emails } : null;
        },
        mailText: async (id: string) => String((await call('/email/body', { id, folder: 'inbox' })).html ?? ''),
    };
}

/** Dernière session ouverte, en mémoire seulement : pour cuisiner à 5 h si l'app reste ouverte. */
let session = '';
setInterval(() => { gazette.ensureToday(); if (session) night.ensureCooked(kitchen(session)); }, 5 * 60_000);

/* ---------------- Réponses ---------------- */
const nightView = () => ({ items: night.listNight(), options: night.getOptions(), running: night.state.running, problems: night.state.problems, cooked: getDoc('night_last', '') === isoDay() });
const pantryView = () => ({ gazette: gazette.latest(), today: isoDay(), running: gazette.state.running, error: gazette.state.error, sources: gazette.sources() });

async function route(req: Request, url: URL, token: string): Promise<unknown> {
    const [area = '', id = ''] = url.pathname.split('/').slice(1).map(decodeURIComponent), key = `${req.method} ${area}`;
    const body = async () => {
        const data = await req.json().catch(() => null);
        if (!data || typeof data !== 'object') throw new Problem('Demande incomplète.');
        return data as Record<string, any>;
    };
    switch (key) {
        case 'GET docs': return Object.fromEntries([...DOCS].map((d) => [d, getDoc(d, null)]).filter(([, v]) => v !== null));
        case 'PUT docs': {
            if (!DOCS.has(id)) throw new Problem('Document inconnu.', 404);
            putDoc(id, (await body()).value);
            return { ok: true };
        }
        case 'GET trash': return { items: trash.listTrash() };
        case 'POST trash': {
            if (id) { trash.restoreFiles(Number(id)); return { ok: true }; }
            const b = await body(), label = String(b.label || 'Sans nom').slice(0, 200), kind = String(b.kind);
            if (kind === 'depense') {
                if (!/^[\w-]+$/.test(String(b.id))) throw new Problem('Dépense inconnue.');
                const files = trash.filesNamed('Dépenses', String(b.id));
                if (!files.length) throw new Problem('Dépense introuvable.', 404);
                return { id: trash.trashPaths(kind, label, files) };
            }
            return { id: typeof b.path === 'string' ? trash.trashPaths(kind, label, [b.path]) : trash.trashPayload(kind, label, b.payload) };
        }
        case 'DELETE trash': trash.purge(Number(id)); return { ok: true };

        case 'GET gazette': gazette.ensureToday(); return pantryView();
        case 'POST gazette': {
            if (id === 'refresh') { gazette.ensureToday(true); return pantryView(); }
            const b = await body();
            gazette.dismiss(String(b.id), !!b.undo);
            return pantryView();
        }
        case 'POST sources': await gazette.addSource(String((await body()).url)); return pantryView();
        case 'DELETE sources': gazette.removeSource(String((await body()).url)); return pantryView();

        case 'GET finds': return { finds: pantry.listFinds(), button: pantry.keepButton(url.origin) };
        case 'POST finds': {
            if (id === 'picture') return pantry.keepPicture(await req.arrayBuffer());
            const b = await body();
            if (b.restore) return pantry.saveFind(b.restore);
            return b.articleId ? pantry.keepArticle(String(b.articleId)) : pantry.keepLink(String(b.url || ''));
        }
        case 'DELETE finds': return { trashId: pantry.dropFind(id) };
        case 'POST recipe': { const b = await body(); return pantry.recipe((b.ids ?? []).map(String), String(b.client || '')); }

        case 'GET brain': return brain.view();
        case 'POST brain': {
            const b = await body();
            // Le serveur principal garde l'ancienne clé Claude en mémoire : il doit l'oublier avant le remplacement.
            await brain.choose(b.provider, b.key, async () => { await fetch(`${MAIN}/api/v1/ai/claude/setup`, { method: 'DELETE', headers: { 'X-Marion-Token': token } }); });
            return brain.view();
        }
        case 'DELETE brain': if (id !== 'openai') throw new Problem('Clé inconnue.', 404); brain.forget('openai'); return brain.view();

        case 'GET night': night.ensureCooked(kitchen(token)); return nightView();
        case 'POST night': {
            if (id === 'cook') night.ensureCooked(kitchen(token), true);
            else if (id === 'options') putDoc('night_options', { ...night.getOptions(), ...await body() });
            else night.setNight(id, (await body()).status);
            return nightView();
        }
        default: throw new Problem('Adresse inconnue.', 404);
    }
}

const server = Bun.serve({
    port: MAIN_PORT + 1, hostname: '127.0.0.1', idleTimeout: 200, maxRequestBodySize: 30_000_000,
    async fetch(req) {
        const url = new URL(req.url), origin = req.headers.get('origin') ?? '';
        if (url.pathname.startsWith('/cerveau/')) return brain.counter(req, url);
        if (req.method === 'GET' && url.pathname === '/garder') {
            return new Response(await pantry.keepFromBrowser(url.searchParams), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer' } });
        }
        const headers: Record<string, string> = ORIGINS.has(origin)
            ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Headers': 'X-Marion-Token, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE' } : {};
        if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
        const token = req.headers.get('x-marion-token');
        if (!(await allowed(token))) return Response.json({ error: 'Non authentifié' }, { status: 401, headers });
        session = token!;
        try {
            const image = /^\/image\/([0-9a-f]{32}\.jpg)$/.exec(url.pathname)?.[1];
            if (image) return new Response(Bun.file(join(FOLDER, image)), { headers: { ...headers, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000' } });
            return Response.json(await route(req, url, token!), { headers });
        } catch (e) {
            if (e instanceof Problem) return Response.json({ error: e.message }, { status: e.status, headers });
            console.error(req.method, url.pathname, e);
            return Response.json({ error: "Ça n'a pas marché. Réessaie." }, { status: 500, headers });
        }
    },
});
console.log(`Cuisine prête sur ${server.port}`);
export {};
