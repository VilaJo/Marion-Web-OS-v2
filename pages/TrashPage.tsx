/** Corbeille : retrouver ce qui a été supprimé, ou l'effacer pour de bon. */
import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNotificationStore, useProjectStore, useTodoStore } from '../stores';
import { cuisine, cuisineKeys } from '../services/cuisine';
import { queryKeys, useSaveProject } from '../services/queries';
import { forget, type TrashItem, type TrashKind } from '../services/trash';
import { upsertStandaloneInvoice } from '../utils/standaloneInvoicesStorage';
import type { Project } from '../types';

const KIND: Record<TrashKind, string> = {
    client: 'Dossier client', fichier: 'Fichier', depense: 'Dépense', note: 'Note', facture: 'Facture', 'rendez-vous': 'Rendez-vous', tache: 'Tâche', trouvaille: 'Trouvaille',
};

const TrashPage: React.FC = () => {
    const queryClient = useQueryClient();
    const { addNotification } = useNotificationStore();
    const saveProject = useSaveProject();
    const { data, error, isLoading } = useQuery({ queryKey: cuisineKeys.trash, queryFn: () => cuisine<{ items: TrashItem[] }>('/trash'), staleTime: 0 });
    const items = data?.items ?? [];
    const refresh = () => queryClient.invalidateQueries({ queryKey: cuisineKeys.trash });

    const putBack = async (item: TrashItem) => {
        const { kind, payload } = item;
        if (kind === 'tache') useTodoStore.getState().addTodo(payload);
        else if (kind === 'rendez-vous') useProjectStore.getState().addEvent(payload);
        else if (kind === 'trouvaille') await cuisine('/finds', 'POST', { restore: payload });
        else if (kind === 'facture' && !payload.projectId) upsertStandaloneInvoice(payload.invoice);
        else if (kind === 'facture') {
            const project = queryClient.getQueryData<Project[]>(queryKeys.projects)?.find((p) => p.id === payload.projectId);
            if (!project) throw new Error("Le dossier de ce client n'est plus là. Restaure-le d'abord.");
            await saveProject.mutateAsync({ project: { ...project, invoices: [...project.invoices.filter((i) => i.id !== payload.invoice.id), payload.invoice] } });
        } else {
            await cuisine(`/trash/${item.id}`, 'POST');
            return;
        }
        await forget(item.id);
    };

    const act = async (run: () => Promise<unknown>, title: string, label: string) => {
        try {
            await run();
            addNotification(title, label, 'success');
            for (const queryKey of [queryKeys.projects, queryKeys.expenses, queryKeys.notes, cuisineKeys.finds]) void queryClient.invalidateQueries({ queryKey });
        } catch (e) {
            addNotification('Pas fait', (e as Error).message, 'error');
        }
        void refresh();
    };

    return (
        <div className="pb-10 pt-9 max-w-4xl">
            <div className="chausson-title">
                <h2>Corbeille</h2>
                <span>{items.length ? `${items.length} élément${items.length > 1 ? 's' : ''}` : ''}</span>
            </div>
            {error && <p className="text-lg font-bold">{error.message}</p>}
            {!error && !isLoading && !items.length && <p className="text-lg">La corbeille est vide.</p>}
            <ul>
                {items.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center gap-3 py-3.5 border-t-2 border-orange-100 dark:border-slate-800">
                        <span className="flex-1 min-w-[200px]">
                            <b className="block text-lg font-extrabold">{item.label}</b>
                            <span className="text-slate-500 dark:text-slate-300">
                                {KIND[item.kind] ?? item.kind}, supprimé le {new Date(item.deletedAt).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long' })}
                            </span>
                        </span>
                        <button type="button" className="chausson-btn" onClick={() => void act(() => putBack(item), 'Restauré', item.label)}>Restaurer</button>
                        <button type="button" className="chausson-btn-soft" onClick={() => {
                            if (window.confirm(`Effacer « ${item.label} » pour toujours ?`)) void act(() => cuisine(`/trash/${item.id}`, 'DELETE'), 'Effacé', item.label);
                        }}>Effacer pour toujours</button>
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default TrashPage;
