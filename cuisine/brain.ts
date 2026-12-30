/**
 * Le cerveau de Franck : Claude, ChatGPT ou Gemini, au choix de Marion.
 * Le serveur principal parle le langage de Gemini ; ici, on le traduit pour les deux autres.
 * Les clés restent dans la base de ce Mac et ne partent que chez leur propre fournisseur.
 */
import Anthropic from '@anthropic-ai/sdk';
import { db, Problem } from './store';

export type Provider = 'claude' | 'openai' | 'gemini';
type Settings = Record<string, any>;

const FIELD: Record<Provider, string> = { claude: 'anthropicApiKey', openai: 'openaiApiKey', gemini: 'geminiApiKey' };
const NAME: Record<Provider, string> = { claude: 'Claude', openai: 'ChatGPT', gemini: 'Gemini' };
const CREDIT = { claude: 'platform.claude.com, rubrique « Billing »', openai: 'platform.openai.com, rubrique « Billing »' };
const CLAUDE_MODEL = 'claude-opus-5-6';
const OPENAI_MODEL = 'gpt-6.2-sol';
const OPENAI = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
const GOOGLE = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com';

/* ---------------- Réglages ---------------- */
const row = () => db.query('SELECT id, settings_json FROM workspaces ORDER BY id LIMIT 1').get();
export function settings(): Settings {
    try { return JSON.parse(row()?.settings_json || '{}'); } catch { return {}; }
}
function change(patch: Settings): void {
    const id = row()?.id;
    if (!id) throw new Problem("L'espace de travail n'est pas encore prêt. Réessaie dans un instant.", 409);
    // Une valeur null efface le champ ; les autres réglages ne bougent pas.
    db.query("UPDATE workspaces SET settings_json = json_patch(COALESCE(NULLIF(settings_json, ''), '{}'), ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(JSON.stringify(patch), id);
}
/** Laissez-passer entre le serveur principal et la cuisine. */
const ticket = () => ({ brainToken: settings().brainToken || crypto.randomUUID() });
const keyOf = (p: Provider, s = settings()): string => String(s[FIELD[p]] || '').trim();

/** Sans choix explicite, ou si la clé choisie a disparu : Gemini, comme avant. */
export function active(s = settings()): Provider {
    const p = s.brainProvider as Provider;
    return (p === 'claude' || p === 'openai') && keyOf(p, s) ? p : 'gemini';
}
export function view() {
    const s = settings();
    return { provider: active(s), ready: { claude: !!keyOf('claude', s), openai: !!keyOf('openai', s), gemini: !!keyOf('gemini', s) } };
}

/** À qui appartient cette clé, quand son début le dit. */
export const ownerOf = (key: string): Provider | null => (key.startsWith('sk-ant-') ? 'claude' : key.startsWith('sk-') ? 'openai' : key.startsWith('AIza') ? 'gemini' : null);

export async function choose(provider: Provider, rawKey?: unknown, clearClaude?: () => Promise<void>): Promise<void> {
    if (!Object.hasOwn(FIELD, provider)) throw new Problem('Cerveau inconnu.');
    const key = typeof rawKey === 'string' ? rawKey.trim() : '';
    if (!key) {
        if (!keyOf(provider)) throw new Problem(`Colle d'abord ta clé ${NAME[provider]}.`);
        return change({ brainProvider: provider, ...ticket() });
    }
    if (provider === 'gemini') throw new Problem('La clé Gemini passe par le serveur principal.');
    const owner = ownerOf(key);
    if (owner && owner !== provider) throw new Problem(`Cette clé vient de ${NAME[owner]}. Choisis ${NAME[owner]} au-dessus.`);
    if (key.length < 20 || /[^\x21-\x7e]/.test(key)) throw new Problem("Cette clé n'est pas complète. Copie-la de nouveau en entier.");
    await think(provider, key, { contents: [{ role: 'user', parts: [{ text: 'Réponds seulement : bonjour' }] }] }, true);
    if (provider === 'claude' && keyOf('claude')) await clearClaude?.();
    change({ [FIELD[provider]]: key, brainProvider: provider, ...ticket() });
}
export const forget = (provider: Provider): void => change({ [FIELD[provider]]: null, ...(settings().brainProvider === provider && { brainProvider: null }) });

/* ---------------- Langage de Gemini ---------------- */
interface Part {
    text?: string; thoughtSignature?: string; inlineData?: { mimeType: string; data: string };
    functionCall?: { name: string; args?: Record<string, unknown> };
    functionResponse?: { name: string; response?: unknown };
}
interface Content { role?: string; parts?: Part[] }
export interface Ask {
    contents: Content[] | Content; systemInstruction?: Content;
    generationConfig?: { responseMimeType?: string };
    tools?: { googleSearch?: object; functionDeclarations?: { name: string; description?: string; parameters?: any; parametersJsonSchema?: any }[] }[];
}

/** Le réflexe de Gemini (« STRING », nullable) devient du JSON Schema ordinaire. */
export function schema(s: any): any {
    if (!s || typeof s !== 'object') return { type: 'object', properties: {} };
    const out: any = {}, type = typeof s.type === 'string' ? s.type.toLowerCase() : undefined;
    if (type) out.type = s.nullable ? [type, 'null'] : type;
    if (s.description) out.description = s.description;
    if (s.enum) out.enum = s.enum;
    if (s.required) out.required = s.required;
    if (s.items) out.items = schema(s.items);
    if (s.anyOf) out.anyOf = s.anyOf.map(schema);
    if (s.properties || type === 'object') out.properties = Object.fromEntries(Object.entries(s.properties ?? {}).map(([k, v]) => [k, schema(v)]));
    return out;
}

/** Réponses d'origine des tours où Franck agit : à renvoyer telles quelles pour qu'il garde le fil. */
const kept = new Map<string, unknown[]>();
function keep(blocks: unknown[]): string {
    const id = crypto.randomUUID();
    kept.set(id, blocks);
    if (kept.size > 200) kept.delete(kept.keys().next().value!);
    return Buffer.from(id).toString('base64');
}
const recall = (parts: Part[]): unknown[] | undefined => {
    const mark = parts.find((p) => p.thoughtSignature)?.thoughtSignature;
    return mark ? kept.get(Buffer.from(mark, 'base64url').toString()) : undefined;
};
const base64 = (data: string) => Buffer.from(data, 'base64url').toString('base64');
const textOf = (c?: Content) => (c?.parts ?? []).map((p) => p.text ?? '').join('\n').trim();

function read(ask: Ask) {
    const contents = [ask.contents].flat().filter((c) => c.parts?.length);
    const system = [textOf(ask.systemInstruction)];
    // Le chat glisse ses consignes dans le premier message : elles ont ici leur vraie place.
    if (contents.length > 2 && textOf(contents[0]).startsWith('[SYSTEME')) {
        system.push(textOf(contents[0]).replace(/^\[SYSTEME[^\]]*\]:?\s*/, ''));
        contents.splice(0, contents[1].role === 'model' ? 2 : 1);
    }
    if (ask.generationConfig?.responseMimeType === 'application/json') system.push('Réponds uniquement avec du JSON valide, sans bloc de code ni commentaire.');
    const tools = ask.tools ?? [];
    return {
        contents, system: system.filter(Boolean).join('\n\n'), search: tools.some((t) => t.googleSearch),
        functions: tools.flatMap((t) => t.functionDeclarations ?? []).map((f) => ({ name: f.name, description: f.description ?? '', schema: schema(f.parametersJsonSchema ?? f.parameters) })),
    };
}
const resultText = (p: Part) => { const r = p.functionResponse?.response; return typeof r === 'string' ? r : JSON.stringify(r ?? {}); };

/* ---------------- Claude ---------------- */
type Beta = Anthropic.Beta.BetaContentBlockParam;

function claudeMedia({ mimeType, data }: { mimeType: string; data: string }): Beta {
    if (mimeType === 'application/pdf') return { type: 'document', source: { type: 'base64', media_type: mimeType, data: base64(data) } };
    if (/^image\/(png|jpeg|webp|gif)$/.test(mimeType)) return { type: 'image', source: { type: 'base64', media_type: mimeType as 'image/png', data: base64(data) } };
    if (mimeType.startsWith('text/')) return { type: 'text', text: Buffer.from(data, 'base64url').toString() };
    throw new Problem('Claude ne sait pas lire ce type de fichier.', 422);
}

async function claude(key: string, ask: Ask, quick: boolean): Promise<Part[]> {
    const { contents, system, search, functions } = read(ask);
    const messages: Anthropic.Beta.BetaMessageParam[] = [];
    let calls: string[] = [];
    contents.forEach(({ role, parts = [] }, i) => {
        if (role === 'model') {
            const content = (recall(parts) as Beta[] | undefined) ?? parts.flatMap((p, j): Beta[] => (
                p.functionCall ? [{ type: 'tool_use', id: `appel_${i}_${j}`, name: p.functionCall.name, input: p.functionCall.args ?? {} }]
                    : p.text?.trim() ? [{ type: 'text', text: p.text }] : []));
            calls = content.flatMap((b) => (b.type === 'tool_use' ? [b.id] : []));
            if (content.length) messages.push({ role: 'assistant', content });
        } else {
            const content = parts.flatMap((p): Beta[] => (
                p.functionResponse ? [{ type: 'tool_result', tool_use_id: calls.shift() ?? '', content: resultText(p) }]
                    : p.inlineData ? [claudeMedia(p.inlineData)] : p.text?.trim() ? [{ type: 'text', text: p.text }] : []));
            if (content.length) messages.push({ role: 'user', content });
        }
    });
    const client = new Anthropic({ apiKey: key, authToken: null, timeout: 150_000, maxRetries: 1 });
    const params: Anthropic.Beta.MessageCreateParamsNonStreaming = {
        model: CLAUDE_MODEL, max_tokens: 16_000, messages, output_config: { effort: quick ? 'low' : 'medium' },
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        ...(system && { system }),
        ...(functions.length && {
            tools: functions.map((f) => ({ name: f.name, description: f.description, input_schema: f.schema })),
            tool_choice: { type: 'auto', disable_parallel_tool_use: true }, cache_control: { type: 'ephemeral' },
        }),
        ...(search && { tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5 }] }),
    };
    let answer = await client.beta.messages.create(params), text = '';
    const said = () => answer.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    for (let i = 0; answer.stop_reason === 'pause_turn' && i < 4; i++) {
        text += said();
        messages.push({ role: 'assistant', content: answer.content as Beta[] });
        answer = await client.beta.messages.create({ ...params, ...(answer.container && { container: answer.container.id }) });
    }
    if (answer.stop_reason === 'refusal') throw new Problem("Claude n'a pas voulu répondre à cette demande. Essaie de la formuler autrement.", 422);
    text += said();
    const call = answer.stop_reason === 'tool_use' && answer.content.find((b) => b.type === 'tool_use');
    if (call) return [{ functionCall: { name: call.name, args: call.input as Record<string, unknown> }, thoughtSignature: keep(answer.content) }];
    return [{ text }];
}

/* ---------------- ChatGPT ---------------- */
class ApiError extends Error {
    constructor(readonly status: number, readonly code: string) { super(`${status} ${code}`); }
}
async function openaiPost(path: string, key: string, body: FormData | object): Promise<any> {
    const form = body instanceof FormData;
    const res = await fetch(OPENAI + path, {
        method: 'POST', headers: { Authorization: `Bearer ${key}`, ...(!form && { 'Content-Type': 'application/json' }) },
        body: form ? body : JSON.stringify(body), signal: AbortSignal.timeout(150_000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, `${data.error?.type ?? ''} ${data.error?.code ?? ''}`);
    return data;
}

function openaiMedia({ mimeType, data }: { mimeType: string; data: string }) {
    const url = `data:${mimeType};base64,${base64(data)}`;
    if (/^image\/(png|jpeg|webp|gif)$/.test(mimeType)) return { type: 'input_image', image_url: url };
    if (mimeType === 'application/pdf') return { type: 'input_file', filename: 'document.pdf', file_data: url };
    if (mimeType.startsWith('text/')) return { type: 'input_text', text: Buffer.from(data, 'base64url').toString() };
    throw new Problem('ChatGPT ne sait pas lire ce type de fichier.', 422);
}

async function openai(key: string, ask: Ask, quick: boolean): Promise<Part[]> {
    const { contents, system, search, functions } = read(ask);
    const input: any[] = [];
    let calls: string[] = [];
    contents.forEach(({ role, parts = [] }, i) => {
        if (role === 'model') {
            const items = (recall(parts) as any[] | undefined) ?? parts.flatMap((p, j): any[] => (
                p.functionCall ? [{ type: 'function_call', call_id: `appel_${i}_${j}`, name: p.functionCall.name, arguments: JSON.stringify(p.functionCall.args ?? {}) }]
                    : p.text?.trim() ? [{ role: 'assistant', content: p.text }] : []));
            calls = items.flatMap((x) => (x.type === 'function_call' ? [x.call_id] : []));
            input.push(...items);
        } else {
            for (const p of parts) if (p.functionResponse) input.push({ type: 'function_call_output', call_id: calls.shift() ?? '', output: resultText(p) });
            const content = parts.flatMap((p): any[] => (p.inlineData ? [openaiMedia(p.inlineData)] : p.text?.trim() ? [{ type: 'input_text', text: p.text }] : []));
            if (content.length) input.push({ role: 'user', content });
        }
    });
    const answer = await openaiPost('/responses', key, {
        model: OPENAI_MODEL, input, store: false, max_output_tokens: 25_000, reasoning: { effort: quick ? 'low' : 'medium' },
        ...(system && { instructions: system }),
        ...(functions.length && { parallel_tool_calls: false, tools: functions.map((f) => ({ type: 'function', name: f.name, description: f.description, parameters: f.schema, strict: false })) }),
        ...(search && { tools: [{ type: 'web_search' }] }),
    });
    const output: any[] = answer.output ?? [];
    const call = answer.status === 'completed' && output.find((x) => x.type === 'function_call');
    if (call) return [{ functionCall: { name: call.name, args: JSON.parse(call.arguments || '{}') }, thoughtSignature: keep(output) }];
    const said = output.filter((x) => x.type === 'message').flatMap((x) => x.content ?? []);
    if (!said.some((c) => c.type === 'output_text') && said.some((c) => c.type === 'refusal')) throw new Problem("ChatGPT n'a pas voulu répondre à cette demande. Essaie de la formuler autrement.", 422);
    return [{ text: said.map((c) => (c.type === 'output_text' ? c.text : '')).join('') }];
}

async function transcribe(key: string, { mimeType, data }: { mimeType: string; data: string }): Promise<Part[]> {
    const kind = mimeType.split('/')[1].replace('x-m4a', 'm4a').replace('mpeg', 'mp3'), form = new FormData();
    form.set('model', 'gpt-transcribe');
    form.set('file', new File([Buffer.from(data, 'base64url')], `voix.${kind}`, { type: mimeType }));
    form.append('languages[]', 'fr');
    return [{ text: (await openaiPost('/audio/transcriptions', key, form)).text ?? '' }];
}

/* ---------------- Demander ---------------- */
/** Une panne chez le fournisseur, dite à Marion avec ce qu'elle peut faire. */
function explain(provider: 'claude' | 'openai', e: unknown): Problem {
    if (e instanceof Problem) return e;
    const name = NAME[provider], known = e instanceof Anthropic.APIError || e instanceof ApiError;
    const status = known ? Number(e.status ?? 0) : 0;
    const code = e instanceof ApiError ? e.code : e instanceof Anthropic.APIError ? `${e.type ?? ''} ${e.message}` : '';
    console.error(`${name} :`, status || (e as Error)?.name, e instanceof ApiError ? e.code : e instanceof Anthropic.APIError ? e.type : '');
    if (status === 402 || /insufficient_quota|credit_balance|credit balance|billing/i.test(code)) return new Problem(`Ta clé est bonne, mais ton compte ${name} n'a pas de crédit. Ajoutes-en sur ${CREDIT[provider]}, puis réessaie.`, 422);
    if (status === 401) return new Problem(`${name} refuse cette clé. Copie-la de nouveau en entier, ou crée-en une nouvelle.`, 422);
    if (status === 403 || status === 404) return new Problem(`Ta clé ${name} n'a pas accès au modèle dont Franck a besoin. Vérifie les droits de la clé, ou crée-en une nouvelle.`, 422);
    if (status === 429) return new Problem(`${name} reçoit trop de demandes. Réessaie dans une minute.`, 422);
    if (status >= 500) return new Problem(`${name} est débordé en ce moment. Réessaie dans quelques minutes.`, 422);
    if (!status) return new Problem(`${name} ne répond pas. Vérifie ta connexion internet, puis réessaie.`, 422);
    return new Problem(`${name} n'a pas compris la demande de Franck. Réessaie autrement.`, 422);
}

export async function think(provider: 'claude' | 'openai', key: string, ask: Ask, quick = false): Promise<Part[]> {
    try {
        const audio = [ask.contents].flat().flatMap((c) => c.parts ?? []).find((p) => p.inlineData?.mimeType.startsWith('audio/'))?.inlineData;
        if (audio && provider === 'claude') throw new Problem("Claude ne peut pas écouter d'audio. Écris ton message à Franck, ou ajoute aussi une clé Gemini dans Paramètres → IA.", 422);
        const parts = audio ? await transcribe(key, audio) : await (provider === 'claude' ? claude : openai)(key, ask, quick);
        if (!parts[0].functionCall && !parts[0].text?.trim()) throw new Problem(`${NAME[provider]} n'a rien répondu. Réessaie.`, 422);
        return parts;
    } catch (e) {
        throw explain(provider, e);
    }
}

/** Réponse en une fois, pour la Gazette, les recettes et la nuit. Null : c'est Gemini qui s'en charge. */
export async function answerJson(prompt: string, picture?: string): Promise<string | null> {
    const s = settings(), provider = active(s);
    if (provider === 'gemini') return null;
    const parts: Part[] = [...(picture ? [{ inlineData: { mimeType: 'image/jpeg', data: picture } }] : []), { text: prompt }];
    return (await think(provider, keyOf(provider, s), { contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json' } }))[0].text ?? '';
}

/* ---------------- Le guichet du serveur principal ---------------- */
const refuse = (message: string, code: number) => Response.json({ error: { code, message: `CERVEAU: ${message}`, status: 'CERVEAU' } }, { status: code });

export async function counter(req: Request, url: URL): Promise<Response> {
    const s = settings(), provider = active(s);
    if (!s.brainToken || req.headers.get('x-goog-api-key') !== s.brainToken || req.headers.has('origin')) return refuse('Accès refusé.', 401);
    const [, model = '', action = ''] = /\/models\/([\w.-]+):(\w+)$/.exec(url.pathname) ?? [];
    if (req.method !== 'POST' || !model || provider === 'gemini') return refuse('Demande inconnue.', 404);
    const raw = await req.text(), gemini = keyOf('gemini', s);
    // Images et, avec Claude, audio : seul Gemini sait faire, si Marion a aussi cette clé.
    const drawing = !/^(stream)?[gG]enerateContent$/.test(action);
    if (gemini && (drawing || (provider === 'claude' && /"mimeType":\s*"audio\//.test(raw)))) {
        const res = await fetch(`${GOOGLE}/v1beta/models/${model}:${action}${url.search}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': gemini }, body: raw, signal: AbortSignal.timeout(150_000) });
        return new Response(res.body, { status: res.status, headers: { 'Content-Type': res.headers.get('content-type') ?? 'application/json' } });
    }
    if (drawing) return refuse('La création d’images demande une clé Gemini (Paramètres → IA).', 422);
    try {
        const parts = await think(provider, keyOf(provider, s), JSON.parse(raw), /lite/.test(model));
        const out = { candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP', index: 0 }], modelVersion: provider === 'claude' ? CLAUDE_MODEL : OPENAI_MODEL };
        return action === 'streamGenerateContent' ? new Response(`data: ${JSON.stringify(out)}\n\n`, { headers: { 'Content-Type': 'text/event-stream' } }) : Response.json(out);
    } catch (e) {
        return e instanceof Problem ? refuse(e.message, e.status) : refuse("Le cerveau de Franck a eu un raté. Réessaie.", 422);
    }
}
