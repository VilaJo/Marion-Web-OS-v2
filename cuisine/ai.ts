/** Demandes de Franck à l'IA, avec le moteur choisi par Marion (Claude, ChatGPT, Gemini, ou Ollama sur le Mac). */
import { answerJson } from './brain';
import { db, getDoc } from './store';

const MODEL = 'gemini-3.8-flash';
const OLLAMA = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';

interface Prefs { mode: 'cloud' | 'local' | 'hybrid'; model: string; fallback: boolean }

function geminiKey(): string {
    for (const row of db.query('SELECT settings_json FROM workspaces ORDER BY id').all()) {
        try { const key = JSON.parse(row.settings_json || '{}').geminiApiKey; if (key) return String(key).trim(); } catch { /* ligne illisible */ }
    }
    return '';
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`IA indisponible (${res.status})`);
    return res.json();
}

async function ollama(prompt: string, model: string, picture?: string): Promise<string> {
    const out = await post(`${OLLAMA}/api/generate`, {}, { model, prompt, format: 'json', stream: false, ...(picture && { images: [picture] }) });
    return out.response;
}

async function gemini(prompt: string, picture?: string): Promise<string> {
    const key = geminiKey();
    if (!key) throw new Error('Aucune clé Gemini');
    const parts = [...(picture ? [{ inlineData: { mimeType: 'image/jpeg', data: picture } }] : []), { text: prompt }];
    const out = await post(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, { 'x-goog-api-key': key },
        { contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json' } });
    return (out.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
}

export type Ask = (prompt: string, picture?: Uint8Array) => Promise<Record<string, any>>;

export const askJson: Ask = async (prompt, picture) => {
    const prefs = getDoc<Prefs>('ai_prefs', { mode: 'cloud', model: '', fallback: true });
    const full = `${prompt}\n\nRéponds uniquement avec un objet JSON valide.`, image = picture && Buffer.from(picture).toString('base64');
    let text: string | undefined;
    if (prefs.mode !== 'cloud') {
        try { text = await ollama(full, prefs.model, image); } catch (e) { if (!prefs.fallback) throw e; }
    }
    text ??= await answerJson(full, image) ?? await gemini(full, image);
    const data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    if (!data || typeof data !== 'object') throw new Error('Réponse inattendue');
    return data;
};

/** Texte court sur une ligne, quoi que l'IA ait renvoyé. */
export const line = (v: unknown, size = 300): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/\s+/g, ' ').trim().slice(0, size);
export const words = (v: unknown, count: number, size = 30): string[] =>
    (Array.isArray(v) ? v : []).map((x) => line(x, size)).filter(Boolean).slice(0, count);
