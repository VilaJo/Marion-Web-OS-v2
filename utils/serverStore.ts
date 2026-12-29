/**
 * To-do, agenda, factures sans dossier… : gardés sur le Mac (donc dans les sauvegardes),
 * et plus seulement dans le navigateur. localStorage reste la copie de travail.
 */
import { cuisine } from '../services/cuisine';

type Doc = 'todos' | 'events' | 'standalone_invoices' | 'monthly_maintenance' | 'activities';

const KEYS: Record<Doc, string> = {
    todos: 'marion_daily_todos',
    events: 'marion_calendar_events',
    standalone_invoices: 'marion_standalone_invoices_v1',
    monthly_maintenance: 'marion_monthly_maintenance_v1',
    activities: 'marion_activities',
};
const TODO_DATE = 'marion_daily_todos_date';
const DIRTY = 'eonora_a_enregistrer';
const SYNCED = 'eonora_enregistre_sur_mac';

const read = (key: string): any => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const readDoc = (doc: Doc): any => {
    const value = read(KEYS[doc]);
    return doc === 'todos' ? value && { items: value, date: localStorage.getItem(TODO_DATE) || '' } : value;
};
const writeDoc = (doc: Doc, value: any) => {
    localStorage.setItem(KEYS[doc], JSON.stringify(doc === 'todos' ? value.items : value));
    if (doc === 'todos') localStorage.setItem(TODO_DATE, value.date);
};

const byId = (mine: any[], theirs: any[]) => [...theirs, ...mine.filter((m) => !theirs.some((t) => t.id === m.id))];

/** Que garder quand le navigateur et le Mac ont chacun leur version ? */
export function reconcile(local: any, saved: any, seen: { dirty: boolean; synced: boolean }): { value: any; push: boolean } {
    if (saved == null) return { value: local, push: local != null };
    if (local == null) return { value: saved, push: false };
    if (seen.synced) return seen.dirty ? { value: local, push: true } : { value: saved, push: false };
    // Première rencontre : on additionne, rien ne se perd.
    if (Array.isArray(local) && Array.isArray(saved)) return { value: byId(local, saved), push: true };
    if (Array.isArray(local.items) && Array.isArray(saved.items)) return { value: { ...saved, items: byId(local.items, saved.items) }, push: true };
    return { value: saved, push: false };
}

let ready = false;
const timers: Partial<Record<Doc, number>> = {};
const dirty = () => new Set<Doc>(read(DIRTY) || []);
const mark = (doc: Doc, on: boolean) => {
    const set = dirty();
    if (on) set.add(doc); else set.delete(doc);
    localStorage.setItem(DIRTY, JSON.stringify([...set]));
};

async function push(doc: Doc) {
    const value = readDoc(doc);
    await cuisine(`/docs/${doc}`, 'PUT', { value });
    if (JSON.stringify(readDoc(doc)) === JSON.stringify(value)) mark(doc, false);
}

/** À appeler après chaque écriture locale. */
export function saved(doc: Doc) {
    // Avant la première lecture du Mac, les écrans ne font que recopier l'ancienne version.
    if (!ready || typeof window === 'undefined') return;
    mark(doc, true);
    window.clearTimeout(timers[doc]);
    timers[doc] = window.setTimeout(() => { push(doc).catch(() => { /* reste à enregistrer : nouvel essai plus bas */ }); }, 300);
}

/** Lit la version du Mac et complète celle du navigateur. Vrai si la cuisine a répondu. */
export async function syncWithMac(): Promise<boolean> {
    try {
        const all = await cuisine<Partial<Record<Doc, any>>>('/docs');
        const synced = localStorage.getItem(SYNCED) === '1', waiting = dirty();
        for (const doc of Object.keys(KEYS) as Doc[]) {
            const { value, push: send } = reconcile(readDoc(doc), all[doc] ?? null, { dirty: waiting.has(doc), synced });
            if (value != null) writeDoc(doc, value);
            if (send) await push(doc);
        }
        localStorage.setItem(SYNCED, '1');
        return true;
    } catch {
        return false;
    } finally {
        ready = true;
    }
}
