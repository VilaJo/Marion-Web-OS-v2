import { useUIStore } from '../stores/useUIStore';

export const FRANCK_ASK = 'franck:ask';

/** Ouvre la discussion avec Franck et lui envoie la demande, s'il y en a une. */
export function askFranck(prompt?: string) {
    if (prompt) sessionStorage.setItem('franck_seed_prompt', prompt);
    useUIStore.getState().setShowChat(true);
    window.dispatchEvent(new Event(FRANCK_ASK));
}
