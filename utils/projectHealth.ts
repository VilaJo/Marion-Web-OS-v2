/**
 * Project health & display helpers — extracted from components/ProjectCard.tsx
 * so they can be reused by the Clients explorer (ClientsFolderTree, ClientsTable)
 * without importing the full card component.
 */

import { Project, ProjectStatus } from '../types';
import { invoiceEffectiveAmount } from '../utils';
import { isUnpaidInvoice } from './invoiceEngine';

/** Couleurs dossier = rail sidebar Dashboard / Roadmap */
export const FOLDER_STATUS_COLOR: Record<ProjectStatus, string> = {
    [ProjectStatus.EN_COURS]: '#3B8A4B',
    [ProjectStatus.MAINTENANCE]: '#9A4A6B',
    [ProjectStatus.ASSOCIATION]: '#A05C08',
    [ProjectStatus.PROSPECT]: '#D42A3C',
    [ProjectStatus.ARCHIVED]: '#8F5E5C',
};

/** Dégradé avatar aligné sur le dossier (fiches / tableau) */
export const FOLDER_STATUS_AVATAR: Record<ProjectStatus, string> = {
    [ProjectStatus.EN_COURS]: 'from-[#3B8A4B] to-[#2C7446]',
    [ProjectStatus.MAINTENANCE]: 'from-[#9A4A6B] to-[#7C3853]',
    [ProjectStatus.ASSOCIATION]: 'from-[#A05C08] to-[#844A0A]',
    [ProjectStatus.PROSPECT]: 'from-[#D42A3C] to-[#A81F30]',
    [ProjectStatus.ARCHIVED]: 'from-[#8F5E5C] to-[#683A42]',
};

export const getFolderStatusColor = (status: ProjectStatus): string =>
    FOLDER_STATUS_COLOR[status] ?? FOLDER_STATUS_COLOR[ProjectStatus.PROSPECT];

export const getFolderStatusAvatar = (status: ProjectStatus): string =>
    FOLDER_STATUS_AVATAR[status] ?? FOLDER_STATUS_AVATAR[ProjectStatus.PROSPECT];

export const getProjectHealth = (project: Project): 'good' | 'warning' | 'danger' => {
    const overdueInvoices = project.invoices.filter(i =>
        isUnpaidInvoice(i) && i.status !== 'Draft' && i.dueDate && new Date(i.dueDate) < new Date()
    ).length;
    const pendingTasks = project.tasks.filter(t => !t.completed).length;
    const hasOverdueTasks = project.tasks.some(t =>
        !t.completed && t.dueDate && new Date(t.dueDate) < new Date()
    );

    if (overdueInvoices > 0 || hasOverdueTasks) return 'danger';
    if (pendingTasks > 10 || project.invoices.some(i => isUnpaidInvoice(i) && i.status !== 'Draft')) return 'warning';
    return 'good';
};

export const getPendingAmount = (project: Project): number => {
    return project.invoices
        .filter(isUnpaidInvoice)
        .reduce((sum, inv) => {
            const eff = invoiceEffectiveAmount(inv);
            const paid = inv.payments?.reduce((p, pay) => p + pay.amount, 0) || 0;
            return sum + Math.max(0, eff - paid);
        }, 0);
};

export const getTotalRevenue = (project: Project): number => {
    return project.invoices
        .filter(i => i.status === 'Paid')
        .reduce((sum, inv) => sum + invoiceEffectiveAmount(inv), 0);
};

export const getNextDeadline = (project: Project): { title: string; date: string } | null => {
    const taskWithDeadline = project.tasks
        .filter(t => !t.completed && t.dueDate)
        .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())[0];

    if (taskWithDeadline) {
        return { title: taskWithDeadline.title, date: taskWithDeadline.dueDate! };
    }
    return null;
};

/** Jours entiers entre aujourd'hui et une date (0 = aujourd'hui), selon le calendrier local. */
export const daysFromToday = (dateString: string): number => {
    const d = new Date(dateString);
    const now = new Date();
    return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
};

export const formatRelativeDate = (dateString: string): string => {
    const date = new Date(dateString);
    const diffDays = daysFromToday(dateString);

    if (diffDays === 0) return "aujourd'hui";
    if (diffDays === 1) return "demain";
    if (diffDays > 1 && diffDays <= 7) return `dans ${diffDays}j`;
    if (diffDays > 7) return date.toLocaleDateString('fr-CH', { day: 'numeric', month: 'short' });
    if (diffDays === -1) return "hier";
    return `il y a ${Math.abs(diffDays)}j`;
};

interface StatusColorSet {
    primary: string;
    secondary: string;
    cardBg: string;
    border: string;
    glow1: string;
    glow2: string;
    bar: string;
    barHover: string;
    avatarBg: string;
    avatarText: string;
    progress: string;
    hoverBorder: string;
    hoverShadow: string;
    hoverText: string;
}

export const getStatusColors = (status: ProjectStatus): StatusColorSet => {
    const hex = getFolderStatusColor(status);
    switch (status) {
        case ProjectStatus.EN_COURS:
            return {
                primary: hex, secondary: '#2C7446',
                cardBg: 'bg-[#3B8A4B]/5 dark:bg-[#3B8A4B]/10',
                border: 'border-[#3B8A4B]/25 dark:border-[#3B8A4B]/30',
                glow1: 'bg-[#3B8A4B]/40', glow2: 'bg-[#9A4A6B]/30',
                bar: 'bg-[#3B8A4B]',
                barHover: 'from-[#3B8A4B] to-[#2C7446]',
                avatarBg: FOLDER_STATUS_AVATAR[status],
                avatarText: 'text-white',
                progress: 'from-[#3B8A4B] to-[#2C7446]',
                hoverBorder: 'hover:border-[#3B8A4B]/50',
                hoverShadow: 'hover:shadow-none',
                hoverText: 'group-hover:text-[#3B8A4B]',
            };
        case ProjectStatus.MAINTENANCE:
            return {
                primary: hex, secondary: '#7C3853',
                cardBg: 'bg-[#9A4A6B]/5 dark:bg-[#9A4A6B]/10',
                border: 'border-[#9A4A6B]/25 dark:border-[#9A4A6B]/30',
                glow1: 'bg-[#9A4A6B]/40', glow2: 'bg-[#3B8A4B]/25',
                bar: 'bg-[#9A4A6B]',
                barHover: 'from-[#9A4A6B] to-[#7C3853]',
                avatarBg: FOLDER_STATUS_AVATAR[status],
                avatarText: 'text-white',
                progress: 'from-[#9A4A6B] to-[#7C3853]',
                hoverBorder: 'hover:border-[#9A4A6B]/50',
                hoverShadow: 'hover:shadow-none',
                hoverText: 'group-hover:text-[#9A4A6B]',
            };
        case ProjectStatus.ASSOCIATION:
            return {
                primary: hex, secondary: '#844A0A',
                cardBg: 'bg-[#A05C08]/5 dark:bg-[#A05C08]/10',
                border: 'border-[#A05C08]/25 dark:border-[#A05C08]/30',
                glow1: 'bg-[#A05C08]/40', glow2: 'bg-[#3B8A4B]/25',
                bar: 'bg-[#A05C08]',
                barHover: 'from-[#A05C08] to-[#844A0A]',
                avatarBg: FOLDER_STATUS_AVATAR[status],
                avatarText: 'text-white',
                progress: 'from-[#A05C08] to-[#844A0A]',
                hoverBorder: 'hover:border-[#A05C08]/50',
                hoverShadow: 'hover:shadow-none',
                hoverText: 'group-hover:text-[#A05C08]',
            };
        case ProjectStatus.PROSPECT:
            return {
                primary: hex, secondary: '#A81F30',
                cardBg: 'bg-[#D42A3C]/5 dark:bg-[#D42A3C]/10',
                border: 'border-[#D42A3C]/25 dark:border-[#D42A3C]/30',
                glow1: 'bg-[#D42A3C]/40', glow2: 'bg-[#9A4A6B]/25',
                bar: 'bg-[#D42A3C]',
                barHover: 'from-[#D42A3C] to-[#A81F30]',
                avatarBg: FOLDER_STATUS_AVATAR[status],
                avatarText: 'text-white',
                progress: 'from-[#D42A3C] to-[#A81F30]',
                hoverBorder: 'hover:border-[#D42A3C]/50',
                hoverShadow: 'hover:shadow-none',
                hoverText: 'group-hover:text-[#D42A3C]',
            };
        case ProjectStatus.ARCHIVED:
            return {
                primary: hex, secondary: '#683A42',
                cardBg: 'bg-[#8F5E5C]/5 dark:bg-[#8F5E5C]/10',
                border: 'border-[#8F5E5C]/25 dark:border-[#8F5E5C]/30',
                glow1: 'bg-[#8F5E5C]/40', glow2: 'bg-slate-400/30',
                bar: 'bg-[#8F5E5C]',
                barHover: 'from-[#8F5E5C] to-[#683A42]',
                avatarBg: FOLDER_STATUS_AVATAR[status],
                avatarText: 'text-white',
                progress: 'from-[#8F5E5C] to-[#683A42]',
                hoverBorder: 'hover:border-[#8F5E5C]/50',
                hoverShadow: 'hover:shadow-none',
                hoverText: 'group-hover:text-[#8F5E5C]',
            };
        default: {
            const _exhaustive: never = status;
            return _exhaustive;
        }
    }
};
