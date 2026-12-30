/** Tous les rendez-vous de Marion (app, Google, Infomaniak) et de quoi les changer partout à la fois. */
import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { formatInTimeZone } from 'date-fns-tz';
import { CalendarEvent } from '../types';
import { useNotificationStore, useProjectStore, useUndoStore } from '../stores';
import { forget, trashCopy } from '../services/trash';
import {
    queryKeys, useCalendarSync, useCreateGoogleEvent, useCreateInfomaniakEvent, useDeleteGoogleEvent, useDeleteInfomaniakEvent,
    useGoogleCalendarEvents, useInfomaniakCalendarEvents, useInfomaniakCalendarSync, useUpdateGoogleEvent, useUpdateInfomaniakEvent,
} from '../services/queries';
import { TYPE_TO_COLORID, fromGoogle, fromInfomaniak, mergeEvents } from '../utils/agendaEvents';

const NONE: CalendarEvent[] = [];
const INFOMANIAK = ['events', 'infomaniak'];

/** L'agenda complet place les rendez-vous d'après cette heure d'origine : elle doit suivre chaque déplacement. */
const withOrigin = (e: CalendarEvent): CalendarEvent => {
    const tz = e.originalTimezone || localStorage.getItem('marion_agenda_timezone') || Intl.DateTimeFormat().resolvedOptions().timeZone;
    return {
        ...e,
        originalTimezone: tz,
        originalDateTime: formatInTimeZone(new Date(`${e.date}T${e.startTime}:00`), tz, "yyyy-MM-dd'T'HH:mm:ssXXX"),
    };
};

export function useAgendaEvents() {
    const client = useQueryClient();
    const local = useProjectStore((s) => s.events);
    const { data: google = NONE } = useGoogleCalendarEvents();
    const { data: infomaniak = NONE } = useInfomaniakCalendarEvents();
    const { data: googleSync } = useCalendarSync();
    const { data: infomaniakSync } = useInfomaniakCalendarSync();
    const addGoogle = useCreateGoogleEvent(), putGoogle = useUpdateGoogleEvent(), dropGoogle = useDeleteGoogleEvent();
    const addInfomaniak = useCreateInfomaniakEvent(), putInfomaniak = useUpdateInfomaniakEvent(), dropInfomaniak = useDeleteInfomaniakEvent();

    const events = useMemo(
        () => mergeEvents(local, [...google.map(fromGoogle), ...infomaniak.map(fromInfomaniak)]),
        [local, google, infomaniak],
    );

    const failed = (where: string, title: string) => () => {
        useNotificationStore.getState().addNotification('Agenda pas à jour', `« ${title} » n'a pas pu être changé dans ${where}.`, 'error');
        // On remontre ce que l'agenda en ligne contient vraiment.
        void client.invalidateQueries({ queryKey: queryKeys.events });
    };
    /** L'identifiant donné par Google ou Infomaniak rejoint le rendez-vous de l'app, même s'il a changé entre-temps. */
    const link = (id: string, ids: Partial<CalendarEvent>) => {
        const store = useProjectStore.getState(), current = store.events.find((e) => e.id === id);
        if (current) store.updateEvent({ ...current, ...ids });
    };

    const create = (draft: CalendarEvent) => {
        const event = withOrigin({ ...draft, source: 'local' });
        const store = useProjectStore.getState();
        store.addEvent(event);
        if (event.type === 'Call ou rdv pro') store.addActivity('meeting_scheduled', `Réunion: ${event.title}`, undefined, undefined, event.date);
        // Comme dans l'agenda complet : le perso reste dans l'app.
        if (event.type === 'Perso') return;
        const { title, date, startTime, duration, description = '' } = event;
        const body = { title, date, startTime, duration, description };
        if (googleSync?.connected) {
            addGoogle.mutateAsync({ ...body, colorId: TYPE_TO_COLORID[event.type] })
                .then((r) => r.event?.googleEventId && link(event.id, { googleEventId: r.event.googleEventId }))
                .catch(failed('Google', title));
        }
        if (infomaniakSync?.connected) {
            addInfomaniak.mutateAsync(body)
                .then((r) => r.event?.infomaniakEventId && link(event.id, { infomaniakEventId: r.event.infomaniakEventId }))
                .catch(failed('Infomaniak', title));
        }
    };

    const update = (changed: CalendarEvent) => {
        const event = changed.allDay ? changed : withOrigin(changed);
        const { title, date, startTime, duration, description, googleEventId, infomaniakEventId } = event;
        const colorId = TYPE_TO_COLORID[event.type];
        const shown = { title, date, startTime, duration, description, originalDateTime: event.originalDateTime, originalTimezone: event.originalTimezone };

        if (!event.source || event.source === 'local') useProjectStore.getState().updateEvent(event);
        if (googleEventId) {
            client.setQueryData<CalendarEvent[]>(queryKeys.events, (list) =>
                list?.map((e) => (e.googleEventId === googleEventId ? { ...e, ...shown, colorId } : e)));
            // Une journée entière n'envoie sa date que si elle change de jour.
            const moved = events.find((e) => e.id === event.id)?.date !== date;
            const when = !event.allDay ? { date, startTime, duration } : moved ? { date, allDay: true } : {};
            putGoogle.mutateAsync({ googleEventId, event: { title, description, colorId, ...when } }).catch(failed('Google', title));
        }
        if (infomaniakEventId) {
            client.setQueryData<CalendarEvent[]>(INFOMANIAK, (list) =>
                list?.map((e) => ((e.infomaniakEventId || e.id) === infomaniakEventId ? { ...e, ...shown } : e)));
            putInfomaniak.mutateAsync({ infomaniakEventId, event: { title, description, date, startTime, duration } }).catch(failed('Infomaniak', title));
        }
    };

    const remove = (event: CalendarEvent) => {
        const { title, googleEventId, infomaniakEventId } = event;
        if (!event.source || event.source === 'local') {
            const inTrash = trashCopy('rendez-vous', title, event);
            useProjectStore.getState().deleteEvent(event.id);
            useUndoStore.getState().pushUndo({
                description: `Rendez-vous « ${title} » supprimé`,
                restore: () => { create({ ...event, googleEventId: undefined, infomaniakEventId: undefined }); void inTrash.then(forget); },
            });
        }
        if (googleEventId) {
            client.setQueryData<CalendarEvent[]>(queryKeys.events, (list) => list?.filter((e) => e.googleEventId !== googleEventId));
            dropGoogle.mutateAsync(googleEventId).catch(failed('Google', title));
        }
        if (infomaniakEventId) {
            client.setQueryData<CalendarEvent[]>(INFOMANIAK, (list) => list?.filter((e) => (e.infomaniakEventId || e.id) !== infomaniakEventId));
            dropInfomaniak.mutateAsync(infomaniakEventId).catch(failed('Infomaniak', title));
        }
    };

    return {
        events, create, update, remove,
        connected: Boolean(googleSync?.connected || infomaniakSync?.connected),
        ready: Boolean(googleSync && infomaniakSync),
    };
}
