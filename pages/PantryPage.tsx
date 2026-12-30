/**
 * Garde-manger : la Gazette du matin, les trouvailles de Marion et la recette de Franck.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { useNotificationStore, useUndoStore } from '../stores';
import { queryKeys, useProjects, useSaveProject } from '../services/queries';
import { apiFetch } from '../services/api';
import { cuisine, cuisineKeys, pictureBlob, useFinds, useGazette, usePicture, type Article, type Find, type GazetteView, type Recipe } from '../services/cuisine';
import { forget } from '../services/trash';
import { usePerso } from '../hooks/usePerso';
import { Bun, burst, hop } from '../components/chausson/art';
import { MoodboardItem, Project, ProjectStatus, Task, WorkflowPhase } from '../types';

const SHOWN = 6;
const longDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-CH', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = (iso: string) => (iso ? `, ${new Date(`${iso}T12:00:00`).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long' })}` : '');
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const Picture: React.FC<{ name: string; alt?: string; className?: string }> = ({ name, alt = '', className }) => {
    const src = usePicture(name);
    return src ? <img src={src} alt={alt} className={className} /> : null;
};

const Swatches: React.FC<{ colors: string[]; className?: string }> = ({ colors, className = '' }) => {
    const { addNotification } = useNotificationStore();
    return (
        <div className={`gz-colors ${className}`}>
            {colors.map((c) => (
                <button key={c} type="button" style={{ background: c }} title={`Copier ${c}`} aria-label={`Copier la couleur ${c}`}
                    onClick={() => { void navigator.clipboard.writeText(c); addNotification('Couleur copiée', c, 'success'); }} />
            ))}
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const PantryPage: React.FC = () => {
    const perso = usePerso();
    const queryClient = useQueryClient();
    const { addNotification } = useNotificationStore();
    const pushUndo = useUndoStore((s) => s.pushUndo);
    const { data, error } = useGazette();
    const { data: pantry } = useFinds();
    const finds = pantry?.finds ?? [];
    const tilesRef = useRef<HTMLDivElement>(null);

    const [open, setOpen] = useState<string | null>(null);
    const [picked, setPicked] = useState<string[]>([]);
    const [search, setSearch] = useState('');
    const [link, setLink] = useState('');
    const [busy, setBusy] = useState(false);
    const [over, setOver] = useState(false);

    const showGazette = (view: GazetteView) => queryClient.setQueryData(cuisineKeys.gazette, view);
    const reloadFinds = () => queryClient.invalidateQueries({ queryKey: cuisineKeys.finds });
    const problem = (e: unknown) => addNotification('Pas gardé', (e as Error).message, 'error');

    /* ---------------- Gazette ---------------- */
    const gazette = data?.gazette;
    const visible = (gazette?.articles ?? []).filter((a) => !gazette!.dismissed.includes(a.id)).slice(0, SHOWN);
    const reading = visible.find((a) => a.id === open);
    const findOf = (a: Article) => finds.find((f) => f.articleId === a.id);

    const toggleKeep = async (a: Article, el: Element) => {
        const kept = findOf(a);
        try {
            if (kept) await forget((await cuisine<{ trashId: number }>(`/finds/${kept.id}`, 'DELETE')).trashId);
            else { await cuisine('/finds', 'POST', { articleId: a.id }); burst(el, 'mix', 9); }
            await reloadFinds();
        } catch (e) { problem(e); }
    };
    const dismiss = async (a: Article) => {
        setOpen(null);
        try {
            showGazette(await cuisine('/gazette', 'POST', { id: a.id }));
            pushUndo({ description: 'Noté, Franck en montrera moins comme ça', restore: async () => { showGazette(await cuisine('/gazette', 'POST', { id: a.id, undo: true })); } });
        } catch (e) { problem(e); }
    };

    /* ---------------- Trouvailles ---------------- */
    const add = async (work: () => Promise<unknown>) => {
        setBusy(true);
        try {
            await work();
            setSearch('');
            await reloadFinds();
            hop(tilesRef.current?.querySelector('button'));
            // Franck ajoute ses mots-clés quelques secondes plus tard.
            window.setTimeout(reloadFinds, 9000);
            return true;
        } catch (e) { problem(e); return false; } finally { setBusy(false); }
    };
    const addPictures = (files: File[]) => {
        const images = files.filter((f) => f.type.startsWith('image/'));
        if (!images.length) return addNotification('Pas gardé', 'Glisse une image : capture d’écran, JPG ou PNG.', 'warning');
        return add(async () => { for (const f of images) await cuisine('/finds/picture', 'POST', f); });
    };
    const addLink = async (url: string) => { if (await add(() => cuisine('/finds', 'POST', { url }))) setLink(''); };

    const latest = useRef({ addPictures, addLink });
    latest.current = { addPictures, addLink };
    useEffect(() => {
        const onPaste = (e: ClipboardEvent) => {
            const files = [...(e.clipboardData?.files ?? [])], text = e.clipboardData?.getData('text').trim() ?? '';
            if (files.length) { e.preventDefault(); void latest.current.addPictures(files); }
            else if (/^https?:\/\/\S+$/.test(text) && !(e.target as Element).closest?.('input,textarea')) void latest.current.addLink(text);
        };
        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, []);

    const dropZone = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); };
    const onDrop = (e: React.DragEvent) => {
        dropZone(e);
        setOver(false);
        const url = e.dataTransfer.getData('text/uri-list').split('\n')[0];
        if (e.dataTransfer.files.length) void addPictures([...e.dataTransfer.files]);
        else if (/^https?:/.test(url)) void addLink(url);
    };

    const remove = async (f: Find) => {
        try {
            const { trashId } = await cuisine<{ trashId: number }>(`/finds/${f.id}`, 'DELETE');
            setPicked((p) => p.filter((id) => id !== f.id));
            await reloadFinds();
            pushUndo({ description: `« ${f.title} » à la corbeille`, restore: async () => { await cuisine('/finds', 'POST', { restore: f }); await forget(trashId); await reloadFinds(); } });
        } catch (e) { problem(e); }
    };

    const wanted = plain(search).split(/[\s,:]+/).filter(Boolean);
    const shown = finds.filter((f) => { const text = plain([f.title, f.source, f.idea, ...f.tags].join(' ')); return wanted.every((w) => text.includes(w)); });
    const chosen = picked.map((id) => finds.find((f) => f.id === id)).filter((f) => !!f);

    return (
        <div className="pb-10" onDragEnter={(e) => { dropZone(e); setOver(true); }} onDragOver={dropZone} onDragLeave={dropZone} onDrop={onDrop}>
            <section className="chausson-hero">
                <div className="chausson-wrap grid grid-cols-[minmax(0,1fr)_120px] sm:grid-cols-[minmax(0,1fr)_190px] gap-5 items-end pt-4">
                    <div className="pb-7">
                        <h1 className="text-[42px] lg:text-[58px] leading-[1.02]">Le garde-manger</h1>
                        <p className="mt-3 text-xl max-w-[46ch]">Tout ce qui te donne faim, au frais. Et les nouvelles du matin.</p>
                    </div>
                    <Bun hat="pomme" slippers="var(--slip2)" className="w-full" />
                </div>
            </section>
            <div className="vichy" />

            {error && <p className="mt-9 text-lg font-bold">{error.message}</p>}
            {data && (
                <section className="mt-10 mb-14" aria-labelledby="gz">
                    <header className="gz-mast">
                        <h2 id="gz">{perso.gazette}</h2>
                        <p>{gazette ? `${longDay(gazette.day).replace(/^./, (c) => c.toUpperCase())}, choisie par Franck pour toi` : 'Le premier numéro se prépare'}</p>
                    </header>
                    <p role="status" className="text-center font-bold empty:hidden mb-5">
                        {data.running ? 'Franck lit les nouvelles, le numéro du jour arrive dans une minute.'
                            : data.error || (gazette && !gazette.translated ? "Franck n'a pas pu écrire en français ce matin : voici les titres d'origine." : '')}
                    </p>
                    <div className="gz-news">
                        {visible.map((a, n) => (
                            <article key={a.id} className={n ? '' : 'gz-lead'}>
                                <button type="button" className="gz-open" onClick={() => setOpen(a.id)}>
                                    <span className="gz-photo"><Picture name={a.image} /></span>
                                    <span className="gz-text"><b>{a.title}</b><span>{a.deck}</span><small>{a.source}{shortDay(a.date)}</small></span>
                                </button>
                                <button type="button" className="gz-keep" aria-pressed={!!findOf(a)} aria-label={`Garder : ${a.title}`} onClick={(e) => void toggleKeep(a, e.currentTarget)}>
                                    {findOf(a) ? 'Gardé' : 'Garder'}
                                </button>
                            </article>
                        ))}
                    </div>
                    {!data.running && (data.error || (gazette && !gazette.translated)) && (
                        <p className="mt-6 text-center"><button type="button" className="chausson-btn-soft" onClick={() => cuisine('/gazette/refresh', 'POST').then(showGazette, problem)}>Refaire le numéro du jour</button></p>
                    )}
                    <Sites view={data} onChange={showGazette} />
                </section>
            )}

            <section aria-labelledby="tr" className={over ? 'rounded-[34px] ring-4 ring-brand-orange ring-offset-8' : ''}>
                <div className="chausson-title">
                    <h2 id="tr">Tes trouvailles</h2>
                    <span role="status">{busy ? 'On range…' : wanted.length ? `${shown.length} sur ${finds.length}` : finds.length ? `${finds.length} gardée${finds.length > 1 ? 's' : ''}` : ''}</span>
                </div>
                <div className="flex flex-wrap gap-2.5 mb-5">
                    <input className="h-[50px] px-4 flex-[1_1_280px]" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Chercher dans tes trouvailles" placeholder="Chercher : menu, bleu, restaurant" />
                    <form className="flex gap-2 flex-[1_1_320px]" onSubmit={(e) => { e.preventDefault(); if (link.trim()) void addLink(link.trim()); }}>
                        <input className="h-[50px] px-4 flex-1 min-w-0" value={link} onChange={(e) => setLink(e.target.value)} aria-label="Lien à garder" placeholder="Coller un lien à garder" />
                        <button type="submit" className="chausson-btn" disabled={busy}>Garder</button>
                    </form>
                    <label className="chausson-btn-soft cursor-pointer"><Plus size={20} /> Image
                        <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void addPictures([...(e.target.files ?? [])]); e.target.value = ''; }} />
                    </label>
                </div>
                {!finds.length && <p className="text-lg max-w-[60ch]">Garde un article ci-dessus, colle un lien Pinterest, ou glisse ici une capture d'écran.</p>}
                {!!finds.length && !shown.length && <p className="text-lg">Rien sous ce mot. Essaie une couleur ou un type de page.</p>}
                <div ref={tilesRef} className="gz-tiles">
                    {shown.map((f) => (
                        <div key={f.id} className="relative">
                            <button type="button" className="gz-tile" aria-pressed={picked.includes(f.id)}
                                onClick={(e) => { setPicked((p) => (p.includes(f.id) ? p.filter((x) => x !== f.id) : [...p, f.id].slice(-3))); hop(e.currentTarget.firstElementChild); }}>
                                <span className="gz-thumb">{f.image ? <Picture name={f.image} /> : <Bun className="w-1/2 mx-auto" />}</span>
                                <b>{f.title}</b><small>{f.source}</small>
                            </button>
                            <span className="absolute top-2.5 right-2.5 flex gap-1.5">
                                {f.url && <a className="gz-mini" href={f.url} target="_blank" rel="noopener noreferrer">Voir</a>}
                                <button type="button" className="gz-mini" aria-label={`Mettre à la corbeille : ${f.title}`} onClick={() => void remove(f)}><X size={18} /></button>
                            </span>
                        </div>
                    ))}
                </div>
                {pantry && <KeepButton href={pantry.button} />}
            </section>

            <RecipeCard finds={chosen} onClear={() => setPicked([])} />
            {reading && (
                <Reader article={reading} kept={!!findOf(reading)} onClose={() => setOpen(null)} onKeep={(el) => void toggleKeep(reading, el)} onDismiss={() => void dismiss(reading)}
                    onNext={() => setOpen(visible[(visible.indexOf(reading) + 1) % visible.length].id)} />
            )}
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* Lecture d'un article                                                */
/* ------------------------------------------------------------------ */

const Reader: React.FC<{ article: Article; kept: boolean; onClose: () => void; onKeep: (el: Element) => void; onDismiss: () => void; onNext: () => void }> = ({ article: a, kept, onClose, onKeep, onDismiss, onNext }) => {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
    useEffect(() => { ref.current?.scrollTo(0, 0); }, [a.id]);
    return (
        <dialog ref={ref} className="chausson-end gz-reader" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-labelledby="gz-r">
            <button type="button" className="gz-close" onClick={() => ref.current?.close()}>Fermer</button>
            <Picture name={a.image} className="gz-cover" />
            <div className="p-6 sm:px-9 sm:pb-8">
                <h2 id="gz-r">{a.title}</h2>
                <p className="mt-2 font-bold opacity-75">Photo et article : {a.source}{shortDay(a.date)}</p>
                {a.points.length ? <ul>{a.points.map((p) => <li key={p}>{p}</li>)}</ul> : <p className="my-4 text-lg">{a.deck}</p>}
                {a.advice && <p className="gz-advice">Pour toi : {a.advice}</p>}
                <Swatches colors={a.colors} className="my-4" />
                <div className="flex flex-wrap gap-2.5">
                    <button type="button" className={kept ? 'chausson-btn-honey' : 'chausson-btn'} aria-pressed={kept} onClick={(e) => onKeep(e.currentTarget)}>{kept ? 'Gardé' : 'Garder'}</button>
                    <a className="chausson-btn-soft" href={a.url} target="_blank" rel="noopener noreferrer">Lire l'article</a>
                    <button type="button" className="chausson-btn-soft" onClick={onDismiss}>Pas pour moi</button>
                    <button type="button" className="chausson-btn-soft" onClick={onNext}>Suivant</button>
                </div>
            </div>
        </dialog>
    );
};

/* ------------------------------------------------------------------ */
/* Sites suivis et bouton du navigateur                                */
/* ------------------------------------------------------------------ */

const Sites: React.FC<{ view: GazetteView; onChange: (v: GazetteView) => void }> = ({ view, onChange }) => {
    const [url, setUrl] = useState('');
    const [message, setMessage] = useState('');
    const change = async (method: 'POST' | 'DELETE', address: string) => {
        setMessage(method === 'POST' ? 'Franck va voir ce site…' : '');
        try {
            onChange(await cuisine<GazetteView>('/sources', method, { url: address }));
            setMessage(method === 'POST' ? 'Ajouté, Franck le lira dès demain matin.' : '');
            if (method === 'POST') setUrl('');
        } catch (e) { setMessage((e as Error).message); }
    };
    return (
        <details className="mt-8">
            <summary className="cursor-pointer font-extrabold underline underline-offset-4 w-fit min-h-11">Choisir les sites que Franck lit</summary>
            <ul className="flex flex-wrap gap-2.5 my-3">
                {view.sources.map((s) => (
                    <li key={s.url} className="flex items-center gap-1 rounded-2xl bg-orange-100 dark:bg-slate-900 pl-4 font-bold">{s.name}
                        <button type="button" className="grid place-items-center w-11 h-11" aria-label={`Ne plus lire ${s.name}`} onClick={() => void change('DELETE', s.url)}><X size={18} /></button>
                    </li>
                ))}
            </ul>
            <form className="flex gap-2 max-w-xl" onSubmit={(e) => { e.preventDefault(); if (url.trim()) void change('POST', url.trim()); }}>
                <input className="h-12 px-4 flex-1 min-w-0" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Adresse d'un site à suivre" placeholder="monblogprefere.com" />
                <button type="submit" className="chausson-btn-soft">Ajouter</button>
            </form>
            <p role="status" className="mt-2 font-bold empty:hidden">{message}</p>
        </details>
    );
};

const KeepButton: React.FC<{ href: string }> = ({ href }) => {
    const ref = useRef<HTMLAnchorElement>(null);
    // React refuse les liens « javascript: » : l'adresse du favori est posée à la main.
    useEffect(() => { ref.current?.setAttribute('href', href); }, [href]);
    return (
        <div className="mt-7 flex flex-wrap items-center gap-3">
            <a ref={ref} className="chausson-btn-honey" draggable onClick={(e) => e.preventDefault()}>Garder</a>
            <span className="flex-1 min-w-[260px] max-w-[70ch]">Glisse ce bouton dans la barre des favoris de ton navigateur. Sur Pinterest ou ailleurs, un clic dessus range l'image affichée ici.</span>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* Recette                                                             */
/* ------------------------------------------------------------------ */

const loadImage = async (blob: Blob) => { const img = new Image(); img.src = URL.createObjectURL(blob); await img.decode(); return img; };

/** Image réduite pour le moodboard du client. */
async function smallPicture(name: string): Promise<string> {
    const img = await loadImage(await pictureBlob(name)), scale = Math.min(1, 640 / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
}

/** Planche à montrer au client : les images, puis la palette. */
async function board(names: string[], palette: string[]): Promise<Blob> {
    const c = Object.assign(document.createElement('canvas'), { width: 1500, height: 860 }), g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1500, 860);
    const w = (1480 - 20 * names.length) / names.length;
    for (const [i, name] of names.entries()) {
        const img = await loadImage(await pictureBlob(name)), s = Math.max(w / img.width, 660 / img.height);
        g.drawImage(img, (img.width - w / s) / 2, (img.height - 660 / s) / 2, w / s, 660 / s, 20 + i * (w + 20), 20, w, 660);
    }
    palette.forEach((p, i) => { g.fillStyle = p; g.fillRect(20 + (i * 1460) / palette.length, 700, 1460 / palette.length + 1, 140); });
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("La planche n'a pas pu être créée."))), 'image/jpeg', 0.88));
}

const RecipeCard: React.FC<{ finds: Find[]; onClear: () => void }> = ({ finds, onClear }) => {
    const queryClient = useQueryClient();
    const { data: projects = [] } = useProjects();
    const saveProject = useSaveProject();
    const { addNotification } = useNotificationStore();
    const pushUndo = useUndoStore((s) => s.pushUndo);
    const active = useMemo(() => projects.filter((p) => p.status !== ProjectStatus.ARCHIVED), [projects]);
    const [projectId, setProjectId] = useState('');
    const project = active.find((p) => p.id === projectId);
    const [recipe, setRecipe] = useState<Recipe | null>(null);
    const [busy, setBusy] = useState(false);
    const ids = finds.map((f) => f.id).join();
    useEffect(() => { setRecipe(null); }, [ids]);

    const run = async (work: () => Promise<void>) => {
        setBusy(true);
        try { await work(); } catch (e) { addNotification('Pas fait', (e as Error).message, 'error'); } finally { setBusy(false); }
    };
    const mixIt = () => run(async () => setRecipe(await cuisine<Recipe>('/recipe', 'POST', { ids: finds.map((f) => f.id), client: project?.clientName })));

    const addTo = (target: Project, r: Recipe, el: Element) => run(async () => {
        const stamp = Date.now();
        const tasks: Task[] = r.sections.map((s, i) => ({
            id: `task-${stamp}-${i}`, title: s.title, description: s.how, completed: false, column: 'todo', priority: 'Medium', phase: WorkflowPhase.DESIGN,
        }));
        const pictures = await Promise.all(finds.filter((f) => f.image).map(async (f, i): Promise<MoodboardItem> => ({ id: `mb-${stamp}-i${i}`, type: 'image', url: await smallPicture(f.image), name: f.title })));
        const items: MoodboardItem[] = [
            ...pictures,
            ...r.palette.map((hex, i): MoodboardItem => ({ id: `mb-${stamp}-c${i}`, type: 'color', hex })),
            ...[...new Set([r.fonts.title, r.fonts.body])].map((name, i): MoodboardItem => ({ id: `mb-${stamp}-f${i}`, type: 'font', name })),
        ];
        const fresh = () => queryClient.getQueryData<Project[]>(queryKeys.projects)?.find((p) => p.id === target.id) ?? target;
        const p = fresh();
        await saveProject.mutateAsync({ project: { ...p, tasks: [...p.tasks, ...tasks], moodboard: [...(p.moodboard ?? []), ...items] } });
        burst(el, 'mix', 10);
        const mine = new Set([...tasks, ...items].map((x) => x.id));
        pushUndo({
            description: `Recette ajoutée à ${p.clientName}, ${tasks.length} tâche${tasks.length > 1 ? 's' : ''}`,
            restore: () => { const now = fresh(); saveProject.mutate({ project: { ...now, tasks: now.tasks.filter((t) => !mine.has(t.id)), moodboard: now.moodboard?.filter((m) => !mine.has(m.id)) } }); },
        });
    });

    const share = (target: Project, r: Recipe) => run(async () => {
        const names = finds.filter((f) => f.image).map((f) => f.image);
        if (!names.length) throw new Error("Ces trouvailles n'ont pas d'image à montrer.");
        const form = new FormData();
        form.append('projectId', target.id);
        form.append('type', 'image');
        form.append('title', r.name);
        form.append('description', 'Une piste de style : couleurs et ambiance. Dis-moi ce que tu en penses.');
        form.append('visible', 'true');
        form.append('file', await board(names, r.palette), 'planche.jpg');
        const res = await apiFetch('/api/v1/portal/deliverable', { method: 'POST', body: form });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "La planche n'est pas arrivée dans le portail.");
        addNotification('Planche déposée', `${target.clientName} la verra dans son espace client.`, 'success');
    });

    return (
        <section className="gz-recipe" aria-live="polite" aria-busy={busy}>
            <h2>{recipe ? recipe.name : "De l'idée au site"}</h2>
            {!finds.length ? <p className="mt-1.5">Choisis jusqu'à trois trouvailles. Franck les marie en une direction pour ton client.</p> : (
                <>
                    <p className="mt-1.5 font-bold">{finds.map((f) => f.title).join(' + ')}</p>
                    {recipe && (
                        <>
                            <Swatches colors={recipe.palette} className="my-5 !h-[76px]" />
                            <div className="grid md:grid-cols-2 gap-6 mb-5">
                                <div><b>Les polices</b>
                                    <p className="mt-1 text-lg">{recipe.fonts.title} pour les titres, {recipe.fonts.body} pour les textes.</p>
                                    {!recipe.ai && <p className="mt-2">Franck n'a pas pu réfléchir (IA indisponible) : voici les couleurs de tes trouvailles.</p>}
                                </div>
                                <div><b>Les sections à construire</b>
                                    <ol className="mt-1 pl-5 list-decimal space-y-1.5">{recipe.sections.map((s) => <li key={s.title}><b>{s.title}</b><br />{s.how}</li>)}</ol>
                                </div>
                            </div>
                        </>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2.5 items-center">
                        <select className="h-12 px-4 max-w-full" value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="Client">
                            <option value="">Pour quel client ?</option>
                            {active.map((p) => <option key={p.id} value={p.id}>{p.clientName}</option>)}
                        </select>
                        {!recipe && <button type="button" className="chausson-btn" disabled={busy} onClick={() => void mixIt()}>{busy ? 'Franck mélange…' : 'Demander la recette à Franck'}</button>}
                        {recipe && <button type="button" className="chausson-btn" disabled={busy || !project} onClick={(e) => project && void addTo(project, recipe, e.currentTarget)}>{project ? `Ajouter à ${project.clientName}` : 'Choisis un client'}</button>}
                        {recipe && project?.portalSettings?.enabled && <button type="button" className="chausson-btn-soft" disabled={busy} onClick={() => void share(project, recipe)}>Montrer au client</button>}
                        {recipe && <button type="button" className="chausson-btn-soft" disabled={busy} onClick={() => void mixIt()}>Une autre idée</button>}
                        <button type="button" className="chausson-btn-soft" onClick={onClear}>Tout désélectionner</button>
                    </div>
                </>
            )}
        </section>
    );
};

export default PantryPage;
