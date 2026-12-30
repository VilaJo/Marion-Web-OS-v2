/** Règles communes à l'agenda complet et au calendrier de l'accueil : couleurs de Marion et fusion des sources. */
import type { CalendarEvent } from '../types';

export type EventType = CalendarEvent['type'];

/** Couleurs choisies par Marion dans Google Agenda. */
export const EVENT_COLORS: Record<EventType, string> = {
    'Deadlines': '#D50000',
    'Call ou rdv pro': '#039BE5',
    'To do pro': '#3F51B5',
    'Anniversaire': '#7986CB',
    'Facturation': '#F6BF26',
    'Perso': '#8E24AA',
    'Maintenances': '#E8616A',
    'Sport': '#33B679',
};
export const EVENT_TYPES = Object.keys(EVENT_COLORS) as EventType[];

export const GCAL_COLORID_MAP: Record<string, EventType> = {
    '11': 'Deadlines',
    '7': 'Call ou rdv pro',
    '9': 'To do pro',
    '1': 'Anniversaire',
    '4': 'Maintenances',
    '5': 'Facturation',
    '3': 'Perso',
    '2': 'Sport',
};
export const TYPE_TO_COLORID: Record<string, string> = Object.fromEntries(
    Object.entries(GCAL_COLORID_MAP).map(([id, type]) => [type, id]),
);

/** Un événement tel que le serveur le renvoie. */
type RawEvent = Partial<CalendarEvent> & Pick<CalendarEvent, 'title' | 'date' | 'startTime'>;

const fromServer = (e: RawEvent): Omit<CalendarEvent, 'id'> => ({
    title: e.title,
    date: e.date,
    startTime: e.startTime,
    duration: e.duration || 60,
    allDay: e.allDay ?? (e.startTime === '00:00' && (e.duration || 0) >= 1440),
    type: (e.colorId && GCAL_COLORID_MAP[e.colorId]) || 'To do pro',
    colorId: e.colorId,
    description: e.description,
    location: e.location,
    originalTimezone: e.originalTimezone,
    originalDateTime: e.originalDateTime,
});

export const fromGoogle = (e: RawEvent): CalendarEvent => ({
    ...fromServer(e),
    id: `gcal-${e.googleEventId}`,
    meetLink: e.meetLink,
    source: 'google',
    googleEventId: e.googleEventId,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
});

export const fromInfomaniak = (e: RawEvent): CalendarEvent => ({
    ...fromServer(e),
    id: `ical-${e.infomaniakEventId || e.id}`,
    source: 'infomaniak',
    infomaniakEventId: e.infomaniakEventId || e.id,
});

/** Changé dans Google après sa création. Sinon l'app garde sa version : elle peut contenir un changement jamais envoyé. */
const changedInGoogle = (e: CalendarEvent) => Date.parse(e.updatedAt ?? '') - Date.parse(e.createdAt ?? '') > 60_000;

const withGoogle = (local: CalendarEvent, g?: CalendarEvent): CalendarEvent => (!g || !changedInGoogle(g) ? local : {
    ...local,
    title: g.title, date: g.date, startTime: g.startTime, duration: g.duration, allDay: g.allDay,
    description: g.description, location: g.location,
    type: g.colorId && GCAL_COLORID_MAP[g.colorId] ? g.type : local.type,
    originalTimezone: g.originalTimezone, originalDateTime: g.originalDateTime,
});

/** Un rendez-vous créé dans l'app puis envoyé à Google ou Infomaniak n'apparaît qu'une fois. */
export function mergeEvents(local: CalendarEvent[], external: CalendarEvent[]): CalendarEvent[] {
    const google = new Set(local.map((e) => e.googleEventId).filter(Boolean));
    const online = new Map(external.filter((e) => e.source === 'google').map((e) => [e.googleEventId, e]));
    const infomaniak = new Set(local.map((e) => e.infomaniakEventId).filter(Boolean));
    return [
        ...local.map((e) => (e.googleEventId ? withGoogle(e, online.get(e.googleEventId)) : e)),
        ...external.filter((e) =>
            !(e.source === 'google' && e.googleEventId && google.has(e.googleEventId))
            && !(e.source === 'infomaniak' && e.infomaniakEventId && infomaniak.has(e.infomaniakEventId))),
    ];
}
