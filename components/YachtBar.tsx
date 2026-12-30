/** Cap sur le yacht : le bateau avance avec le bénéfice net de l'année. */

import React, { useMemo } from 'react';
import { Boat, Bun } from './chausson/art';
import { usePerso } from '../hooks/usePerso';
import { Project, Invoice } from '../types';
import { formatCurrency, invoiceEffectiveAmount } from '../utils';
import { useExpenses } from '../services/queries';
import { loadStandaloneInvoices } from '../utils/standaloneInvoicesStorage';

const YACHT_PRICE = 300_000;

export interface YachtBarProps {
    projects: Project[];
    standaloneInvoices?: Invoice[];
    onOpenFinances?: () => void;
}

export const YachtBar: React.FC<YachtBarProps> = ({
    projects,
    standaloneInvoices,
    onOpenFinances,
}) => {
    const { data: expenses = [] } = useExpenses();

    const standalones = useMemo(
        () => standaloneInvoices ?? loadStandaloneInvoices(),
        [standaloneInvoices],
    );

    const { netProfit, yachtProgress } = useMemo(() => {
        const year = new Date().getFullYear();
        const allInvoices = [...standalones, ...projects.flatMap((p) => p.invoices)].filter(
            (i) => i.status !== 'Voided' && i.status !== 'Archived',
        );
        const totalRevenue = allInvoices
            .filter(
                (i) =>
                    i.status === 'Paid' &&
                    i.type === 'Invoice' &&
                    new Date(i.date).getFullYear() === year,
            )
            .reduce((sum, i) => sum + invoiceEffectiveAmount(i), 0);
        const totalExpenses = expenses
            .filter((e) => new Date(e.date).getFullYear() === year)
            .reduce((sum, e) => sum + e.amount, 0);
        const profit = totalRevenue - totalExpenses;
        const progress = Math.min(100, Math.max(0, (profit / YACHT_PRICE) * 100));
        return { netProfit: profit, yachtProgress: progress };
    }, [projects, standalones, expenses]);

    const { boat } = usePerso();

    return (
        <button type="button" onClick={onOpenFinances} className="chausson-sea" title="Ouvrir la facturation">
            <span className="absolute left-5 right-5 top-3.5 font-extrabold text-left">
                Cap sur le yacht : {formatCurrency(netProfit, 0)} sur {formatCurrency(YACHT_PRICE, 0)} CHF
                <span className="block text-[15px] font-medium">Bénéfice net {new Date().getFullYear()}, {yachtProgress.toFixed(1).replace('.', ',')} %</span>
            </span>
            <svg className="absolute inset-x-0 bottom-0 w-full h-10" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true">
                <path className="chausson-vagues" fill="var(--check)" d="M0 14q38-16 75 0t75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0v26H0z" />
            </svg>
            <span className="absolute bottom-[18px] w-[88px] -translate-x-1/2 transition-[left] duration-1000" style={{ left: `${10 + yachtProgress * 0.8}%` }}>
                <span className="chausson-tangue relative block">
                    <Bun hat="toque" className="absolute w-[36%] left-[60%] bottom-[36%]" />
                    <span className="relative block"><Boat name={boat} /></span>
                </span>
            </span>
        </button>
    );
};

export default YachtBar;
