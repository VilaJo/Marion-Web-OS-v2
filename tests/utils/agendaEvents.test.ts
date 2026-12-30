import { describe, expect, it } from 'vitest';
import { EVENT_TYPES, GCAL_COLORID_MAP, TYPE_TO_COLORID, fromGoogle, fromInfomaniak, mergeEvents } from '../../utils/agendaEvents';
import type { CalendarEvent } from '../../types';

const raw = { title: 'Rdv', date: '2026-12-30', startTime: '10:00', duration: 45, googleEventId: 'g1', colorId: '5', location: 'Genève' };

describe('agendaEvents', () => {
    it('donne une couleur Google à chaque type, et retrouve le type depuis la couleur', () => {
        for (const type of EVENT_TYPES) expect(GCAL_COLORID_MAP[TYPE_TO_COLORID[type]]).toBe(type);
    });

    it('lit un rendez-vous Google avec son type et son lieu', () => {
        expect(fromGoogle(raw)).toMatchObject({ id: 'gcal-g1', type: 'Facturation', location: 'Genève', source: 'google', allDay: false });
        expect(fromGoogle({ ...raw, colorId: undefined }).type).toBe('To do pro');
    });

    it('reconnaît une journée entière', () => {
        expect(fromGoogle({ ...raw, startTime: '00:00', duration: 1440 }).allDay).toBe(true);
        expect(fromInfomaniak({ ...raw, id: 'i1', startTime: '00:00', duration: 60 }).allDay).toBe(false);
    });

    it("ne montre qu'une fois un rendez-vous créé dans l'app puis synchronisé", () => {
        const local = { id: 'e-1', title: 'Rdv', date: '2026-12-30', startTime: '10:00', duration: 45, type: 'Perso', googleEventId: 'g1', infomaniakEventId: 'i1' } as CalendarEvent;
        const out = mergeEvents([local], [fromGoogle(raw), fromGoogle({ ...raw, googleEventId: 'g2' }), fromInfomaniak({ ...raw, id: 'i1' }), fromInfomaniak({ ...raw, id: 'i2' })]);
        expect(out.map((e) => e.id)).toEqual(['e-1', 'gcal-g2', 'ical-i2']);
    });

    it("suit un déplacement fait dans Google, sans perdre un changement resté dans l'app", () => {
        const local = { id: 'e-1', title: 'Rdv', date: '2026-12-30', startTime: '10:00', duration: 45, type: 'Perso', source: 'local', googleEventId: 'g1' } as CalendarEvent;
        const online = { ...raw, startTime: '15:00', colorId: '', createdAt: '2026-12-01T10:00:00.000Z' };
        expect(mergeEvents([local], [fromGoogle({ ...online, updatedAt: '2026-12-05T08:00:00.000Z' })])).toEqual([
            expect.objectContaining({ id: 'e-1', source: 'local', startTime: '15:00', type: 'Perso', googleEventId: 'g1' }),
        ]);
        expect(mergeEvents([local], [fromGoogle({ ...online, updatedAt: '2026-12-01T10:00:01.000Z' })])[0].startTime).toBe('10:00');
        expect(mergeEvents([local], [])[0].startTime).toBe('10:00');
    });
});
