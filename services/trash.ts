/** Mettre à la corbeille. Sans réponse de la cuisine, rien n'est supprimé. */
import { cuisine } from './cuisine';
import { useNotificationStore } from '../stores/useNotificationStore';

export type TrashKind = 'client' | 'fichier' | 'depense' | 'note' | 'facture' | 'rendez-vous' | 'tache' | 'trouvaille';

export interface TrashItem { id: number; kind: TrashKind; label: string; from: string; deletedAt: string; payload: any }

/** Dossier ou fichier rangé dans les données de l'app. */
export const trashFile = (kind: TrashKind, label: string, path: string) => cuisine<{ id: number }>('/trash', 'POST', { kind, label, path });
export const trashExpense = (id: string, label: string) => cuisine<{ id: number }>('/trash', 'POST', { kind: 'depense', label, id });

/** Copie d'un élément que l'écran retire lui-même. */
export async function trashCopy(kind: TrashKind, label: string, payload: unknown): Promise<number | null> {
    try {
        return (await cuisine<{ id: number }>('/trash', 'POST', { kind, label, payload })).id;
    } catch {
        useNotificationStore.getState().addNotification('Corbeille indisponible', `« ${label} » n'a pas pu être gardé dans la corbeille.`, 'warning');
        return null;
    }
}
export const forget = (id: number | null) => (id ? cuisine(`/trash/${id}`, 'DELETE').catch(() => null) : null);
