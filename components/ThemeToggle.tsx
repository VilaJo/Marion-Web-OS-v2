/** Ambiance (couleurs), Jour / Soir et mode calme. */
import React, { useState } from 'react';
import { useUIStore } from '../stores';
import { isCalm, setCalm } from './chausson/art';
import { replayOpening } from './chausson/Opening';

const AMBIANCES = [
    { id: 'pomme', label: "Pomme d'amour", color: '#D42A3C' },
    { id: 'miel', label: 'Miel doré', color: '#FFBE55' },
    { id: 'framboise', label: 'Framboise', color: '#FF9DB0' },
];

const Choice: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => (
    <button
        type="button"
        aria-pressed={on}
        onClick={onClick}
        className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-2xl font-bold ${
            on ? 'bg-brand-orange text-white' : 'bg-orange-50 dark:bg-slate-800 hover:bg-orange-100 dark:hover:bg-slate-700'
        }`}
    >
        {children}
    </button>
);

export const ThemeToggle: React.FC = () => {
    const theme = useUIStore((s) => s.theme);
    const setTheme = useUIStore((s) => s.setTheme);
    const [ambiance, setAmbiance] = useState(() => document.documentElement.dataset.a || 'pomme');
    const [calm, setCalmState] = useState(isCalm);

    const choose = (id: string) => {
        localStorage.setItem('eonora_ambiance', id);
        document.documentElement.dataset.a = id;
        setAmbiance(id);
    };

    return (
        <div className="space-y-3 text-base">
            <div role="group" aria-label="Ambiance" className="flex flex-wrap items-center gap-2">
                {AMBIANCES.map((a) => (
                    <Choice key={a.id} on={ambiance === a.id} onClick={() => choose(a.id)}>
                        <span className="w-4 h-4 rounded-full border-2 border-white" style={{ backgroundColor: a.color }} />
                        {a.label}
                    </Choice>
                ))}
            </div>
            <div role="group" aria-label="Moment et mouvement" className="flex flex-wrap items-center gap-2">
                <Choice on={theme !== 'dark'} onClick={() => setTheme('light')}>Jour</Choice>
                <Choice on={theme === 'dark'} onClick={() => setTheme('dark')}>Soir</Choice>
                <Choice on={calm} onClick={() => { setCalm(!calm); setCalmState(isCalm()); }}>Mode calme</Choice>
                {!calm && <Choice on={false} onClick={replayOpening}>Revoir l'ouverture</Choice>}
            </div>
        </div>
    );
};
