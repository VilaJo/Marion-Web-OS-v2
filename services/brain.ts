/** Le cerveau de Franck : lequel est choisi, et comment en changer. */
import { apiFetch } from './api';
import { cuisine } from './cuisine';
import { activateCloudAiMode } from './geminiService';

export type Brain = 'claude' | 'openai' | 'gemini';
export interface BrainView { provider: Brain; ready: Record<Brain, boolean> }

export const BRAINS: { id: Brain; name: string; maker: string; price: string; url: string; site: string; hint: string }[] = [
    { id: 'claude', name: 'Claude', maker: 'Anthropic', price: 'Payant à l’usage, en plus d’un abonnement Claude Pro.', url: 'https://platform.claude.com/settings/keys', site: 'platform.claude.com', hint: 'sk-ant-…' },
    { id: 'openai', name: 'ChatGPT', maker: 'OpenAI', price: 'Payant à l’usage, en plus d’un abonnement ChatGPT.', url: 'https://platform.openai.com/api-keys', site: 'platform.openai.com', hint: 'sk-…' },
    { id: 'gemini', name: 'Gemini', maker: 'Google', price: 'Une offre gratuite existe, avec des limites.', url: 'https://aistudio.google.com/apikey', site: 'aistudio.google.com', hint: 'AIza…' },
];
/** Le début d'une clé dit souvent d'où elle vient. */
export const brainOfKey = (key: string): Brain | null => (/^sk-ant-/.test(key) ? 'claude' : /^sk-/.test(key) ? 'openai' : /^AIza/.test(key) ? 'gemini' : null);

export const readBrain = () => cuisine<BrainView>('/brain');

/** Vérifie la clé chez son fournisseur, l'enregistre sur ce Mac et l'adopte. Sans clé : reprend celle déjà enregistrée. */
export async function chooseBrain(provider: Brain, key?: string): Promise<void> {
    if (provider === 'gemini' && key) {
        const res = await apiFetch('/api/v1/ai/setup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: key }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) throw new Error(data.error || 'Gemini refuse cette clé. Copie-la de nouveau en entier.');
        await cuisine('/brain', 'POST', { provider });
    } else await cuisine('/brain', 'POST', { provider, key });
    activateCloudAiMode();
}

export async function forgetBrain(provider: Brain): Promise<void> {
    if (provider === 'openai') { await cuisine('/brain/openai', 'DELETE'); return; }
    const res = await apiFetch(provider === 'claude' ? '/api/v1/ai/claude/setup' : '/api/v1/ai/setup', { method: 'DELETE' });
    if (!res.ok) throw new Error("La clé n'a pas pu être supprimée. Réessaie.");
}
