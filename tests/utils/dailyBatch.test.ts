import { describe, expect, it } from 'vitest';
import { pickBatch } from '../../utils/dailyBatch';
import { Project, ProjectStatus } from '../../types';

const project = (status: ProjectStatus, tasks: object[]) => ({ status, tasks } as unknown as Project);

describe('pickBatch', () => {
    const projects = [
        project(ProjectStatus.EN_COURS, [
            { id: 'normal' },
            { id: 'haute', priority: 'High' },
            { id: 'faite', completed: true, dueDate: '2026-01-01' },
            { id: 'jour', dueDate: '2026-01-10' },
        ]),
        project(ProjectStatus.PROSPECT, [{ id: 'retard', dueDate: '2026-01-02' }]),
        project(ProjectStatus.ARCHIVED, [{ id: 'archive', dueDate: '2026-01-02' }]),
    ];

    it('met le retard d’abord, sans tâches faites ni archivées', () => {
        expect(pickBatch(projects, '2026-01-10', 9)).toEqual(['retard', 'jour', 'haute', 'normal']);
    });

    it('respecte la taille et les tâches déjà choisies', () => {
        expect(pickBatch(projects, '2026-01-10', 1, ['retard'])).toEqual(['jour']);
    });
});
