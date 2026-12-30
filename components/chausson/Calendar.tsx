/** Le calendrier de l'accueil : la semaine en grand, avec les rendez-vous, les tâches et les factures de chaque jour. */
import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { CalendarEvent } from '../../types';
import { useUIStore } from '../../stores';
import { useAgendaEvents } from '../../hooks/useAgendaEvents';
import { EVENT_COLORS, EVENT_TYPES, EventType } from '../../utils/agendaEvents';
import { Bun, bakeBun, burst, hop } from './art';

export interface Due { key: string; date: string; title: string; kind: 'task' | 'invoice'; done?: boolean; run: (el: HTMLElement) => void }
type View = 'jour' | 'semaine' | 'mois';
const VIEWS: View[] = ['jour', 'semaine', 'mois'];
const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240];
/** Tâches et factures montrées sous un jour de la semaine ; le reste s'ouvre avec le jour. */
const ROOM = 3;

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const noon = (day: string) => new Date(`${day}T12:00:00`);
const plus = (day: string, n: number) => { const d = noon(day); d.setDate(d.getDate() + n); return iso(d); };
const monday = (day: string) => plus(day, -((noon(day).getDay() + 6) % 7));
const say = (day: string, o: Intl.DateTimeFormatOptions) => noon(day).toLocaleDateString('fr-CH', o);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fullDate = (day: string) => say(day, { weekday: 'long', day: 'numeric', month: 'long' });
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const clock = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const long = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${pad(m % 60)}` : ''}`);
const tint = (type: EventType) => ({ '--c': EVENT_COLORS[type] ?? EVENT_COLORS['To do pro'] }) as React.CSSProperties;

export const Calendar: React.FC<{ now: Date; dues: Due[] }> = ({ now, dues }) => {
    const { events, create, update, remove, connected, ready } = useAgendaEvents();
    const openAgenda = useUIStore((s) => s.setShowAgendaModal);
    const today = iso(now), nowMin = now.getHours() * 60 + now.getMinutes();
    const [view, setView] = useState<View>('semaine');
    /** Jour regardé ; vide : aujourd'hui, même après minuit. */
    const [picked, setPicked] = useState('');
    const day = picked || today;
    const look = (d: string) => setPicked(d === today ? '' : d);
    const openDay = (d: string) => { look(d); setView('jour'); };
    const [hidden, setHidden] = useState<EventType[]>([]);
    const [dragged, setDragged] = useState<CalendarEvent | null>(null);
    const [over, setOver] = useState('');
    const [open, setOpen] = useState<CalendarEvent | null>(null);
    const [draft, setDraft] = useState<CalendarEvent | null>(null);
    const [sure, setSure] = useState(false);
    const dialog = useRef<HTMLDialogElement>(null), root = useRef<HTMLElement>(null);

    useEffect(() => {
        const el = dialog.current;
        if (!el) return;
        if ((open || draft) && !el.open) el.showModal();
        if (!open && !draft && el.open) el.close();
    }, [open, draft]);
    const close = () => { setOpen(null); setDraft(null); setSure(false); };

    /** Un rendez-vous répété chez Infomaniak partage un seul identifiant : le changer ici déplacerait toute la série. */
    const repeated = (e: CalendarEvent) => Boolean(e.infomaniakEventId) && events.filter((x) => x.infomaniakEventId === e.infomaniakEventId).length > 1;
    const locked = (e: CalendarEvent) => repeated(e) || Boolean(e.allDay && e.infomaniakEventId);

    const on = (d: string) => events
        .filter((e) => e.date === d && !hidden.includes(e.type))
        .sort((a, b) => Number(!!b.allDay) - Number(!!a.allDay) || (a.startTime || '').localeCompare(b.startTime || ''));
    const next = on(today).find((e) => !e.allDay && minutes(e.startTime) > nowMin);
    const duesOn = (d: string) => dues.filter((x) => x.date === d).sort((a, b) => Number(!!a.done) - Number(!!b.done));
    const add = (date: string) => setDraft({ id: '', title: '', date, startTime: '10:00', duration: 60, type: 'Call ou rdv pro' });

    const celebrate = (id: string, type: EventType) => window.setTimeout(() => {
        const el = [...(root.current?.querySelectorAll('.sem-ev') ?? [])].find((x) => x.getAttribute('data-id') === id);
        if (!el) return;
        hop(el);
        if (type === 'Anniversaire') burst(el, 'coeurs', 18); else burst(el, 'mix', 8);
    }, 60);

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        if (!draft?.title.trim()) return;
        const event = { ...draft, title: draft.title.trim(), id: draft.id || `e-${Date.now()}` };
        if (draft.id) update(event); else create(event);
        setHidden((h) => h.filter((t) => t !== event.type));
        look(event.date);
        close();
        celebrate(event.id, event.type);
    };

    const drop = (d: string) => {
        if (dragged && dragged.date !== d) { update({ ...dragged, date: d }); celebrate(dragged.id, dragged.type); }
        setDragged(null);
        setOver('');
    };

    const step = (dir: number) => {
        const d = noon(day);
        look(view === 'mois' ? iso(new Date(d.getFullYear(), d.getMonth() + dir, 1, 12)) : plus(day, dir * (view === 'semaine' ? 7 : 1)));
    };

    const card = (e: CalendarEvent) => {
        const isToday = e.date === today, start = minutes(e.startTime || '00:00'), end = start + e.duration;
        const past = isToday && !e.allDay && end <= nowMin, live = isToday && !e.allDay && start <= nowMin && end > nowMin;
        const wait = e === next ? start - nowMin : 0;
        return (
            <div
                key={`${e.id}-${e.date}-${e.startTime}`}
                data-id={e.id}
                role="button"
                tabIndex={0}
                style={tint(e.type)}
                className={`sem-ev ${e.allDay ? 'is-full' : ''} ${past ? 'is-past' : ''} ${wait || live ? 'is-next' : ''}`}
                draggable={!e.allDay && !locked(e)}
                onDragStart={(ev) => { ev.dataTransfer.setData('text/plain', e.id); ev.dataTransfer.effectAllowed = 'move'; setDragged(e); }}
                onDragEnd={() => { setDragged(null); setOver(''); }}
                onClick={() => setOpen(e)}
                onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setOpen(e); } }}
            >
                <small>
                    <span>{e.allDay ? 'Toute la journée' : isToday ? `${e.startTime} à ${clock(end)}` : e.startTime}</span>
                    {live && <span className="sem-now">en cours</span>}
                    {wait > 0 && <span className="sem-now">dans {wait < 60 ? `${wait} min` : `${Math.round(wait / 60)} h`}</span>}
                </small>
                <b>{e.title}</b>
                {isToday && e.location && <small>{e.location}</small>}
            </div>
        );
    };

    const dueRow = (d: Due) => (
        <button
            key={d.key}
            type="button"
            className="sem-due"
            aria-pressed={d.kind === 'task' ? !!d.done : undefined}
            onClick={(e) => {
                const bun = e.currentTarget.querySelector('svg');
                if (bun && !d.done) bakeBun(bun);
                d.run(e.currentTarget);
            }}
        >
            {d.kind === 'invoice' ? <i>CHF</i> : <Bun raw={!d.done} />}
            <span>{d.title}</span>
        </button>
    );

    const first = monday(day), week = Array.from({ length: 7 }, (_, i) => plus(first, i));
    const away = view === 'mois' ? day.slice(0, 7) !== today.slice(0, 7) : view === 'semaine' ? first !== monday(today) : day !== today;
    const label = view === 'mois' ? cap(say(day, { month: 'long', year: 'numeric' }))
        : view === 'semaine' && away ? `Dès le ${say(first, { day: 'numeric', month: 'long' })}` : '';

    const monthDays = () => {
        const d = noon(day), last = iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)), days: string[] = [];
        for (let x = monday(iso(new Date(d.getFullYear(), d.getMonth(), 1, 12))); x <= last || days.length % 7; x = plus(x, 1)) days.push(x);
        return days;
    };

    const dayView = () => {
        const list = on(day), timed = list.filter((e) => !e.allDay), todo = duesOn(day);
        const hour = (e: CalendarEvent) => Math.floor(minutes(e.startTime) / 60);
        const from = Math.min(8, ...timed.map(hour)), to = Math.max(20, ...timed.map(hour));
        return (
            <div className="sem-jour">
                <section>
                    <h2>{cap(fullDate(day))}</h2>
                    {list.filter((e) => e.allDay).map(card)}
                    {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((h) => (
                        <div key={h} className="sem-heure"><span>{pad(h)}:00</span><div>{timed.filter((e) => hour(e) === h).map(card)}</div></div>
                    ))}
                </section>
                <section>
                    <h2>À faire ce jour</h2>
                    {todo.length ? todo.map(dueRow) : <p>Rien au four ce jour-là.</p>}
                </section>
            </div>
        );
    };

    const typeChips = (pressed: (t: EventType) => boolean, onPick: (t: EventType) => void) => EVENT_TYPES.map((t) => (
        <button key={t} type="button" className="sem-type" style={tint(t)} aria-pressed={pressed(t)} onClick={() => onPick(t)}><i />{t}</button>
    ));

    return (
        <section ref={root} className="sem" aria-label="Calendrier">
            <div className="sem-bar">
                <div className="sem-types" role="group" aria-label="Types affichés">
                    {typeChips((t) => !hidden.includes(t), (t) => setHidden((h) => (h.includes(t) ? h.filter((x) => x !== t) : [...h, t])))}
                </div>
                <div className="sem-nav">
                    {label && <h2>{label}</h2>}
                    <button type="button" className="sem-fleche" aria-label="Précédent" onClick={() => step(-1)}><ChevronLeft size={20} /></button>
                    {away && <button type="button" className="sem-retour" onClick={() => setPicked('')}>Aujourd'hui</button>}
                    <button type="button" className="sem-fleche" aria-label="Suivant" onClick={() => step(1)}><ChevronRight size={20} /></button>
                    <div className="sem-vues">
                        {VIEWS.map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{cap(v)}</button>)}
                    </div>
                    <button type="button" className="chausson-btn" onClick={() => add(view === 'semaine' && away ? first : day)}><Plus size={19} /> Ajouter</button>
                </div>
            </div>

            {ready && !connected && (
                <p className="sem-lien">
                    Ton agenda en ligne n'est pas connecté. <button type="button" onClick={() => openAgenda(true)}>Le connecter dans l'agenda</button>
                </p>
            )}

            {view === 'semaine' && (
                <div className="sem-grille" style={{ '--cols': week.map((d) => `minmax(0,${d === today ? 1.75 : 1}fr)`).join(' ') } as React.CSSProperties}>
                    {week.map((d) => {
                        const list = on(d), todo = duesOn(d);
                        return (
                            <div
                                key={d}
                                data-jour={d}
                                className={`sem-col ${d === today ? 'is-today' : ''} ${over === d ? 'is-over' : ''}`}
                                onDragOver={(e) => { if (!dragged) return; e.preventDefault(); if (over !== d) setOver(d); }}
                                onDrop={(e) => { e.preventDefault(); drop(d); }}
                            >
                                <button type="button" className="sem-date" aria-label={`Ouvrir ${fullDate(d)}`} onClick={() => openDay(d)}>
                                    <strong>{noon(d).getDate()}</strong><span>{d === today ? "Aujourd'hui" : cap(say(d, { weekday: 'long' }))}</span>
                                </button>
                                {list.length ? list.map(card) : <p>Rien de prévu</p>}
                                <button type="button" className="sem-plus" onClick={() => add(d)}>+ Ajouter</button>
                                {todo.length > 0 && (
                                    <div className="sem-dues">
                                        {todo.slice(0, ROOM).map(dueRow)}
                                        {todo.length > ROOM && <button type="button" className="sem-reste" onClick={() => openDay(d)}>et {todo.length - ROOM} de plus</button>}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {view === 'mois' && (
                <div className="sem-mois">
                    {week.map((d) => <h3 key={d}>{cap(say(d, { weekday: 'long' }))}</h3>)}
                    {monthDays().map((d) => {
                        const list = on(d);
                        return (
                            <button
                                key={d}
                                type="button"
                                className={`${d.slice(0, 7) !== day.slice(0, 7) ? 'is-out' : ''} ${d === today ? 'is-today' : ''}`}
                                aria-label={`${say(d, { day: 'numeric', month: 'long' })}, ${list.length} rendez-vous`}
                                onClick={() => openDay(d)}
                            >
                                <strong>{noon(d).getDate()}</strong>
                                {list.slice(0, 3).map((e) => <span key={`${e.id}-${e.startTime}`} style={tint(e.type)}>{e.title}</span>)}
                                {list.length > 3 && <em>et {list.length - 3} de plus</em>}
                            </button>
                        );
                    })}
                </div>
            )}

            {view === 'jour' && dayView()}

            <dialog ref={dialog} className="sem-fiche" style={open ? tint(open.type) : undefined} onClose={close} onClick={(e) => { if (e.target === dialog.current) close(); }}>
                {open && !draft && (
                    <>
                        <div className="sem-fiche-tete"><h2>{open.title}</h2>{open.type}</div>
                        <p>{cap(fullDate(open.date))}{open.allDay ? ', toute la journée' : `, ${open.startTime} à ${clock(minutes(open.startTime) + open.duration)}`}</p>
                        {open.location && <p>{open.location}</p>}
                        {open.meetLink && <p><a href={open.meetLink} target="_blank" rel="noreferrer">Rejoindre la visio</a></p>}
                        {open.description && <p className="sem-notes">{open.description.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')}</p>}
                        {locked(open) && <p>{repeated(open) ? 'Ce rendez-vous se répète' : "Cette journée entière vient d'Infomaniak"} : change-le directement dans Infomaniak.</p>}
                        <div className="sem-actions">
                            {!locked(open) && (
                                <>
                                    <button type="button" className="chausson-btn" onClick={() => { setDraft(open); setOpen(null); }}>Modifier</button>
                                    <button type="button" className="chausson-btn-soft" onClick={() => { if (!sure) { setSure(true); return; } remove(open); close(); }}>
                                        {sure ? 'Oui, supprimer' : 'Supprimer'}
                                    </button>
                                </>
                            )}
                            <button type="button" className="chausson-btn-soft ml-auto" onClick={close}>Fermer</button>
                        </div>
                    </>
                )}
                {draft && (
                    <form onSubmit={save}>
                        <h2>{draft.id ? 'Modifier' : 'Nouveau rendez-vous'}</h2>
                        <label>Titre<input autoFocus required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
                        {draft.source !== 'infomaniak' && (
                            <div className="sem-choix" role="group" aria-label="Type">
                                {typeChips((t) => draft.type === t, (t) => setDraft({ ...draft, type: t }))}
                            </div>
                        )}
                        {!draft.allDay && (
                            <>
                                <label>Jour<input type="date" required value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></label>
                                <div className="grid grid-cols-2 gap-3">
                                    <label>Début<input type="time" required value={draft.startTime} onChange={(e) => setDraft({ ...draft, startTime: e.target.value })} /></label>
                                    <label>Durée
                                        <select value={draft.duration} onChange={(e) => setDraft({ ...draft, duration: Number(e.target.value) })}>
                                            {[...new Set([...DURATIONS, draft.duration])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{long(m)}</option>)}
                                        </select>
                                    </label>
                                </div>
                            </>
                        )}
                        <label>Notes<textarea rows={2} value={draft.description ?? ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
                        <div className="sem-actions">
                            <button type="submit" className="chausson-btn">Enregistrer</button>
                            <button type="button" className="chausson-btn-soft" onClick={close}>Annuler</button>
                        </div>
                    </form>
                )}
            </dialog>
        </section>
    );
};
