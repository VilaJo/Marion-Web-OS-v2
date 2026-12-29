/** Lien avec « la cuisine », le petit service local : enregistrements, corbeille, Garde-manger, préparation de Franck. */
import { useQuery } from '@tanstack/react-query';
import type { Article, Gazette, Source } from '../cuisine/gazette';
import type { NightItem, NightOptions } from '../cuisine/night';
import type { Find, Recipe } from '../cuisine/pantry';

export type { Article, Find, Gazette, NightItem, NightOptions, Recipe, Source };

const base = () => {
    const port = Number(window.location.port);
    return `http://127.0.0.1:${(port && port !== 3000 ? port : 5003) + 1}`;
};

/** Le message d'une CuisineError est écrit pour Marion. */
export class CuisineError extends Error {}

export async function cuisine<T = any>(path: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET', body?: unknown): Promise<T> {
    const raw = body instanceof Blob;
    let res: Response;
    try {
        res = await fetch(base() + path, {
            method,
            headers: { 'X-Marion-Token': sessionStorage.getItem('marion_token') || '', ...(body && !raw ? { 'Content-Type': 'application/json' } : {}) },
            body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
        });
    } catch {
        throw new CuisineError("La cuisine ne répond pas. Ferme l'app avec Cmd + Q, puis rouvre-la.");
    }
    if (!res.ok) throw new CuisineError((await res.json().catch(() => ({}))).error || "Ça n'a pas marché. Réessaie.");
    return (res.headers.get('content-type')?.startsWith('image/') ? res.blob() : res.json()) as Promise<T>;
}

/** Le moteur d'IA choisi par Marion vit dans le navigateur : la cuisine doit le connaître. */
let sentPrefs = '';
async function shareAiPrefs() {
    const value = {
        mode: localStorage.getItem('marion_ai_mode') || 'cloud',
        model: localStorage.getItem('marion_ai_local_model') || 'qwen2.5:7b-instruct',
        fallback: localStorage.getItem('marion_ai_fallback_enabled') !== 'false',
    };
    if (sentPrefs === JSON.stringify(value)) return;
    await cuisine('/docs/ai_prefs', 'PUT', { value });
    sentPrefs = JSON.stringify(value);
}

export interface GazetteView { gazette: Gazette | null; today: string; running: boolean; error: string; sources: Source[] }
export interface NightView { items: NightItem[]; options: NightOptions; running: boolean; problems: string[]; cooked: boolean }
export const cuisineKeys = { gazette: ['cuisine', 'gazette'], finds: ['cuisine', 'finds'], night: ['cuisine', 'night'], trash: ['cuisine', 'trash'] } as const;

const pace = (running?: boolean) => (running ? 2500 : 10 * 60_000);

export const useGazette = () => useQuery({
    queryKey: cuisineKeys.gazette, refetchInterval: (q) => pace(q.state.data?.running),
    queryFn: async (): Promise<GazetteView> => { await shareAiPrefs(); return cuisine('/gazette'); },
});
export const useNight = () => useQuery({
    queryKey: cuisineKeys.night, refetchInterval: (q) => pace(q.state.data?.running),
    queryFn: async (): Promise<NightView> => { await shareAiPrefs(); return cuisine('/night'); },
});
export const useFinds = () => useQuery({ queryKey: cuisineKeys.finds, queryFn: () => cuisine<{ finds: Find[]; button: string }>('/finds') });

export const pictureBlob = (name: string) => cuisine<Blob>(`/image/${name}`);
/** Photo du garde-manger : l'accès demande la session, donc pas d'adresse directe. */
export const usePicture = (name: string) => useQuery({
    queryKey: ['cuisine', 'image', name], enabled: !!name, staleTime: Infinity, gcTime: Infinity,
    queryFn: async () => URL.createObjectURL(await pictureBlob(name)),
}).data;
