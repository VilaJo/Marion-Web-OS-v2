import { Project, ProjectStatus } from '../types';

/** Tâches ouvertes à mettre en avant : en retard, puis du jour, puis prioritaires, puis en cours. */
export function pickBatch(projects: Project[], today: string, size: number, exclude: string[] = []): string[] {
    const skip = new Set(exclude);
    return projects
        .filter((p) => p.status !== ProjectStatus.ARCHIVED)
        .flatMap((p) => p.tasks)
        .filter((t) => !t.completed && !skip.has(t.id))
        .map((t) => ({
            id: t.id,
            due: t.dueDate || '9999',
            rank: t.dueDate && t.dueDate < today ? 0 : t.dueDate?.startsWith(today) ? 1 : t.priority === 'High' ? 2 : t.column === 'doing' ? 3 : 4,
        }))
        .sort((a, b) => a.rank - b.rank || a.due.localeCompare(b.due))
        .slice(0, size)
        .map((t) => t.id);
}
