/**
 * Petits mots personnels (surnoms, commentaires des chaussons).
 * Ils viennent du fichier local perso.json, jamais du code : le dépôt est public.
 */
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../services/api';
import { useAuthStore } from '../stores';

const DEFAULTS = {
    /** Un bonjour par jour, à tour de rôle. */
    hello: ['Coucou Marion'],
    evening: ['Bonne soirée Marion'],
    /** Bulles quand on touche les chaussons. */
    words: ['Coucou !', 'Attention, ça chatouille !', 'Qui a mangé la compote ?'],
    asleep: ['Chut, on dort au chaud'],
    done: ['Doré à point !', 'Croustillant, bravo !', 'Ça sent bon la pomme !', 'Et un de plus !'],
    /** {montant} est remplacé par la somme encaissée. */
    paid: ['{montant} dans la caisse, le bateau avance !'],
    allDone: 'Toute la fournée est dorée.',
    empty: 'Rien au four pour le moment.',
    franck: ['Il connaît tes clients, tes factures et ton agenda. Dis-lui quoi faire.'],
    loading: [] as string[],
    rain: 'Pluie de chaussons !',
    boat: 'Eonora',
    gazette: 'La Gazette du matin',
    /** Mots à taper au clavier pour déclencher la pluie. */
    secrets: ['chausson'],
    endTitle: 'Fournée terminée !',
    endNote: '',
    endButton: 'À demain',
};
export type Perso = typeof DEFAULTS;

/** Le mot du jour : change chaque matin, reste le même toute la journée. */
export const ofTheDay = (list: string[]) => list[Math.floor(Date.now() / 86_400_000) % list.length];
export const anyOf = (list: string[]) => list[Math.floor(Math.random() * list.length)];

export function usePerso(): Perso {
    // Pas avant la connexion : le serveur refuserait, et les surnoms manqueraient toute la session.
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
    const { data } = useQuery({
        queryKey: ['perso'],
        enabled: isAuthenticated,
        queryFn: async (): Promise<Partial<Perso>> => {
            const res = await apiFetch('/api/v1/settings/perso');
            if (!res.ok) throw new Error(`perso ${res.status}`);
            return res.json();
        },
        staleTime: Infinity,
    });
    return { ...DEFAULTS, ...data };
}
