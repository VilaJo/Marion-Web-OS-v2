/** Envois validés par Marion : dix secondes pour changer d'avis avant le vrai départ. */
import { create } from 'zustand';

export const SEND_DELAY = 10_000;
const timers = new Map<string, number>();

interface OutboxState {
    waiting: string[];
    sendLater: (id: string, run: () => Promise<void>) => void;
    cancel: (id: string) => void;
}

export const useOutboxStore = create<OutboxState>((set, get) => ({
    waiting: [],
    sendLater: (id, run) => {
        if (get().waiting.includes(id)) return;
        set({ waiting: [...get().waiting, id] });
        timers.set(id, window.setTimeout(async () => {
            timers.delete(id);
            try { await run(); } finally { set({ waiting: get().waiting.filter((w) => w !== id) }); }
        }, SEND_DELAY));
    },
    cancel: (id) => {
        if (!timers.has(id)) return; // déjà parti
        window.clearTimeout(timers.get(id));
        timers.delete(id);
        set({ waiting: get().waiting.filter((w) => w !== id) });
    },
}));
