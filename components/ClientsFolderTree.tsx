/**
 * ClientsFolderTree — Linear folder sidebar for the Dashboard clients explorer
 */

import React from 'react';
import { Folder, FolderOpen } from 'lucide-react';
import { Project, ProjectStatus } from '../types';
import { FOLDER_STATUS_COLOR } from '../utils/projectHealth';

export interface ClientsFolderTreeProps {
    projects: Project[];
    selected: string; // status value or 'Tous'
    onSelect: (status: string) => void;
}

const FOLDER_ORDER: ProjectStatus[] = [
    ProjectStatus.EN_COURS,
    ProjectStatus.MAINTENANCE,
    ProjectStatus.ASSOCIATION,
    ProjectStatus.PROSPECT,
    ProjectStatus.ARCHIVED,
];

const STATUS_DOT = FOLDER_STATUS_COLOR;

export const ClientsFolderTree: React.FC<ClientsFolderTreeProps> = ({ projects, selected, onSelect }) => {
    const countFor = (status: ProjectStatus | 'Tous'): number => {
        if (status === 'Tous') return projects.length;
        return projects.filter((p) => p.status === status).length;
    };

    return (
        <>
            {/* Mobile: horizontal chip strip */}
            <nav aria-label="Dossiers clients" className="flex md:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <FolderChip
                    label="Tous"
                    count={countFor('Tous')}
                    isSelected={selected === 'Tous'}
                    onClick={() => onSelect('Tous')}
                />
                {FOLDER_ORDER.map((status) => (
                    <FolderChip
                        key={status}
                        label={status}
                        count={countFor(status)}
                        isSelected={selected === status}
                        emphasized={status === ProjectStatus.EN_COURS}
                        dot={STATUS_DOT[status]}
                        onClick={() => onSelect(status)}
                    />
                ))}
            </nav>

            {/* Desktop: vertical folder list — Linear */}
            <nav
                aria-label="Dossiers clients"
                className="hidden md:flex md:flex-col w-full rounded-2xl overflow-hidden fun-sticker fun-sticker-grape dark:border dark:border-[#5F3049] dark:bg-[#371630] dark:shadow-none"
            >
                <div className="px-3 py-2.5 border-b border-slate-100 dark:border-[#5F3049] flex items-center justify-between">
                    <p className="text-[13px] font-bold text-[#7D4B50] dark:text-[#8F5E5C]">
                        Tes dossiers
                    </p>
                    <span className="text-[10px] tabular-nums text-slate-400 dark:text-[#8F5E5C]">
                        {countFor('Tous')}
                    </span>
                </div>

                <div className="p-1.5 space-y-0.5">
                    <FolderNode
                        label="Tous"
                        count={countFor('Tous')}
                        isSelected={selected === 'Tous'}
                        onClick={() => onSelect('Tous')}
                    />

                    <div className="my-1.5 mx-1.5 border-t border-slate-100 dark:border-[#5F3049]" />

                    {FOLDER_ORDER.map((status) => (
                        <FolderNode
                            key={status}
                            label={status}
                            count={countFor(status)}
                            isSelected={selected === status}
                            emphasized={status === ProjectStatus.EN_COURS}
                            dot={STATUS_DOT[status]}
                            onClick={() => onSelect(status)}
                        />
                    ))}
                </div>
            </nav>
        </>
    );
};

interface FolderChipProps {
    label: string;
    count: number;
    isSelected: boolean;
    emphasized?: boolean;
    dot?: string;
    onClick: () => void;
}

const FolderChip: React.FC<FolderChipProps> = ({ label, count, isSelected, emphasized, dot, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        aria-current={isSelected ? 'true' : undefined}
        className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-all border ${
            emphasized ? 'font-bold' : 'font-semibold'
        } ${
            isSelected
                ? 'bg-[#E8616A] text-white border-[3px] border-[#4A1520] shadow-[3px_3px_0_#4A1520] dark:bg-white/[0.08] dark:text-white dark:border-[#7A4A62] dark:shadow-none'
                : 'bg-[#FFF8F2] dark:bg-[#371630] text-[#4A1520] dark:text-[#8F5E5C] border-[3px] border-[#4A1520] dark:border-[#5F3049]'
        }`}
    >
        {dot && (
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: dot }} />
        )}
        {label}
        <span className={`text-[10px] tabular-nums ${isSelected ? 'opacity-70' : 'text-slate-400 dark:text-[#8F5E5C]'}`}>
            {count}
        </span>
    </button>
);

interface FolderNodeProps {
    label: string;
    count: number;
    isSelected: boolean;
    emphasized?: boolean;
    dot?: string;
    onClick: () => void;
}

const FolderNode: React.FC<FolderNodeProps> = ({ label, count, isSelected, emphasized, dot, onClick }) => {
    const Icon = isSelected ? FolderOpen : Folder;

    return (
        <button
            type="button"
            onClick={onClick}
            aria-current={isSelected ? 'true' : undefined}
            className={`relative w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-left transition-colors ${
                isSelected
                    ? 'bg-[#FFF1E8] text-[#D42A3C] dark:bg-white/[0.06] dark:text-white'
                    : 'text-slate-600 dark:text-[#8F5E5C] hover:bg-[#FFF8F3] dark:hover:bg-white/[0.03]'
            }`}
        >
            {isSelected && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[#D42A3C] dark:bg-[#9A4A6B]" />
            )}
            {dot ? (
                <span className="w-1.5 h-1.5 rounded-full shrink-0 ml-0.5" style={{ backgroundColor: dot }} />
            ) : (
                <Icon
                    size={14}
                    className={isSelected ? 'text-slate-700 dark:text-slate-200 shrink-0' : 'text-slate-400 dark:text-[#8F5E5C] shrink-0'}
                />
            )}
            <span className={`flex-1 truncate text-[13px] ${emphasized || isSelected ? 'font-medium' : 'font-normal'}`}>
                {label}
            </span>
            <span
                className={`text-[11px] tabular-nums min-w-[20px] text-right ${
                    isSelected
                        ? 'text-slate-500 dark:text-[#8F5E5C]'
                        : 'text-slate-400 dark:text-[#8F5E5C]'
                }`}
            >
                {count}
            </span>
        </button>
    );
};

export default ClientsFolderTree;
