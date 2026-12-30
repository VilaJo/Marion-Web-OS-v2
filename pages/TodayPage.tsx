/**
 * « Ma journée » — l'accueil : le calendrier, la fournée du jour, ce qui est à encaisser et Franck.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Send } from 'lucide-react';
import { useTodoStore, useUIStore, useNotificationStore, useUndoStore } from '../stores';
import { useProjects, useSaveProject, queryKeys } from '../services/queries';
import { Invoice, Project, Task } from '../types';
import { formatCurrency } from '../utils';
import { appendAudit, effectiveStatus, isUnpaidInvoice, remainingDue } from '../utils/invoiceEngine';
import { loadStandaloneInvoices, upsertStandaloneInvoice } from '../utils/standaloneInvoicesStorage';
import { pickBatch } from '../utils/dailyBatch';
import { askFranck } from '../utils/askFranck';
import { anyOf, ofTheDay, usePerso } from '../hooks/usePerso';
import { useNewInvoice } from '../hooks/useNewInvoice';
import { Bun, Toque, bakeBun, burst, hop, isCalm, rain, speak } from '../components/chausson/art';
import { Duo, Parade } from '../components/chausson/Duo';
import { MonthlyMaintenanceBanner } from '../components/MonthlyMaintenanceBanner';
import { Calendar, Due } from '../components/chausson/Calendar';
import { Weather } from '../components/chausson/Weather';
import { Night } from '../components/chausson/Night';
import { YachtBar } from '../components/YachtBar';
import franckAvatar from '../assets/franck-avatar.png';

const isoDay = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const BATCH_KEY = 'eonora_fournee';
const readBatch = (day: string): string[] => {
    try {
        const saved = JSON.parse(localStorage.getItem(BATCH_KEY) || 'null');
        return saved?.day === day ? saved.ids : [];
    } catch {
        return [];
    }
};

const dueLabel = (dueDate: string | undefined, today: string) => {
    if (!dueDate) return 'Sans échéance';
    const days = Math.round((Date.parse(dueDate.slice(0, 10)) - Date.parse(today)) / 86_400_000);
    if (days < 0) return `En retard de ${-days} jour${days < -1 ? 's' : ''}`;
    if (days === 0) return "À payer aujourd'hui";
    if (days === 1) return 'À payer demain';
    return `À payer le ${new Date(`${dueDate.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long' })}`;
};

interface TrayItem { key: string; title: string; detail: string; done: boolean; toggle: () => void }
interface InvoiceRow { invoice: Invoice; project?: Project }

export const TodayPage: React.FC = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { data: projects = [], isSuccess } = useProjects();
    const saveProject = useSaveProject();
    const { todos, addTodo, toggleTodo } = useTodoStore();
    const { theme, setShowTodoPanel, setShowMondayBriefing } = useUIStore();
    const { addNotification } = useNotificationStore();
    const pushUndo = useUndoStore((s) => s.pushUndo);
    const newInvoice = useNewInvoice();
    const perso = usePerso();

    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        // L'heure affichée change à la minute, sans redessiner la page chaque seconde.
        const t = window.setInterval(() => setNow((was) => {
            const d = new Date();
            return Math.floor(d.getTime() / 60_000) === Math.floor(was.getTime() / 60_000) ? was : d;
        }), 1000);
        return () => window.clearInterval(t);
    }, []);
    const today = isoDay(now);
    const evening = theme === 'dark' || now.getHours() >= 19 || now.getHours() < 5;

    /* ---------------- La fournée ---------------- */
    const [batch, setBatch] = useState<string[]>(() => readBatch(today));
    const saveBatch = (ids: string[]) => {
        localStorage.setItem(BATCH_KEY, JSON.stringify({ day: today, ids }));
        setBatch(ids);
    };
    useEffect(() => {
        if (!isSuccess) return;
        const stored = readBatch(today);
        const known = new Set(projects.flatMap((p) => p.tasks.map((t) => t.id)));
        if (stored.some((id) => known.has(id))) setBatch(stored);
        else {
            const ids = pickBatch(projects, today, 6);
            if (ids.length) saveBatch(ids);
        }
    }, [isSuccess, projects, today]);

    const updateProject = (id: string, change: (p: Project) => Project) => {
        const current = queryClient.getQueryData<Project[]>(queryKeys.projects)?.find((p) => p.id === id);
        if (!current) return;
        saveProject.mutate({ project: change(current) }, {
            onError: () => addNotification('Pas enregistré', `Le changement sur « ${current.clientName} » n'a pas pu être enregistré.`, 'error'),
        });
    };

    const toggleTask = (p: Project, t: Task) => updateProject(p.id, (fresh) => {
        const tasks = fresh.tasks.map((x) => (x.id === t.id
            ? { ...x, completed: !t.completed, column: (t.completed ? 'todo' : 'done') as 'todo' | 'done' }
            : x));
        return { ...fresh, tasks, progress: Math.round((tasks.filter((x) => x.completed).length / tasks.length) * 100) };
    });

    const tray: TrayItem[] = [
        ...projects.flatMap((p) => p.tasks.filter((t) => batch.includes(t.id)).map((t) => ({
            key: t.id,
            title: t.title,
            detail: t.dueDate && t.dueDate < today && !t.completed ? `${p.clientName}, en retard` : p.clientName,
            done: t.completed,
            toggle: () => toggleTask(p, t),
        }))),
        ...todos.map((t) => ({
            key: t.id, title: t.text, detail: t.remindAt ? `${t.category}, ${t.remindAt}` : t.category || 'Perso', done: t.done,
            toggle: () => toggleTodo(t.id),
        })),
    ];
    const left = tray.filter((t) => !t.done).length;
    const endRef = useRef<HTMLDialogElement>(null);

    const bake = (item: TrayItem, el: HTMLElement) => {
        item.toggle();
        if (item.done) return;
        const bun = el.querySelector('svg'), calm = isCalm();
        if (bun) {
            bakeBun(bun);
            window.setTimeout(() => { burst(bun, 'mix', 10); speak(bun, anyOf(perso.done)); }, calm ? 0 : 850);
        }
        if (left === 1) {
            // Toute la plaque fait la vague avant la fête.
            if (!calm) el.parentElement?.querySelectorAll('svg').forEach((s, i) => window.setTimeout(() => hop(s), 1500 + i * 110));
            window.setTimeout(() => { endRef.current?.showModal(); rain(); }, calm ? 0 : 2500);
        }
    };

    const [draft, setDraft] = useState('');
    const addToTray = (e: React.FormEvent) => {
        e.preventDefault();
        if (!draft.trim()) return;
        addTodo({ text: draft.trim(), done: false, category: 'Perso' });
        setDraft('');
    };

    const nextBatch = pickBatch(projects, today, 4, batch);

    /* ---------------- À encaisser ---------------- */
    const [standalone, setStandalone] = useState(loadStandaloneInvoices);
    const invoiceModalOpen = useUIStore((s) => s.showGlobalInvoiceModal);
    useEffect(() => { if (!invoiceModalOpen) setStandalone(loadStandaloneInvoices()); }, [invoiceModalOpen]);

    const { toCollect, drafts, total } = useMemo(() => {
        const rows: InvoiceRow[] = [
            ...projects.flatMap((project) => project.invoices.map((invoice) => ({ invoice, project }))),
            ...standalone.map((invoice) => ({ invoice })),
        ].filter(({ invoice }) => isUnpaidInvoice(invoice));
        const issued = rows
            .filter(({ invoice }) => invoice.status !== 'Draft')
            .sort((a, b) => (a.invoice.dueDate || '9').localeCompare(b.invoice.dueDate || '9'));
        return {
            toCollect: issued,
            drafts: rows.length - issued.length,
            total: issued.reduce((sum, { invoice }) => sum + remainingDue(invoice), 0),
        };
    }, [projects, standalone]);

    const putInvoice = (invoice: Invoice, project?: Project) => {
        if (project) {
            updateProject(project.id, (p) => ({ ...p, invoices: p.invoices.map((i) => (i.id === invoice.id ? invoice : i)) }));
        } else {
            upsertStandaloneInvoice(invoice);
            setStandalone(loadStandaloneInvoices());
        }
    };

    const collect = ({ invoice, project }: InvoiceRow, el: Element) => {
        burst(el, 'pommes', 14);
        speak(el, anyOf(perso.paid).replace('{montant}', `${formatCurrency(remainingDue(invoice), 0)} ${invoice.currency || 'CHF'}`));
        const at = new Date().toISOString();
        putInvoice(appendAudit({ ...invoice, status: 'Paid', paidAt: at }, { action: 'pay', actor: 'Marion' }), project);
        pushUndo({ description: `Facture ${invoice.number} encaissée`, restore: () => putInvoice(invoice, project) });
    };

    const remind = ({ invoice, project }: InvoiceRow) => navigate('/emails', {
        state: {
            compose: {
                to: project?.profile?.email || '',
                subject: `Relance facture ${invoice.number}`,
                body:
                    `Bonjour,\n\nSauf erreur de ma part, la facture ${invoice.number} ` +
                    `(${formatCurrency(remainingDue(invoice), 2)} ${invoice.currency || 'CHF'}), échue le ` +
                    `${new Date(`${invoice.dueDate}T12:00:00`).toLocaleDateString('fr-CH')}, est toujours en attente de règlement.\n\n` +
                    `Merci de me confirmer la réception de ce message ou de procéder au paiement.\n\nCordialement,\nMarion`,
                invoiceHint: {
                    projectId: project?.id, invoiceId: invoice.id, invoiceNumber: invoice.number,
                    clientName: project?.clientName || invoice.clientDisplayName, amount: remainingDue(invoice),
                    currency: invoice.currency || 'CHF', dueDate: invoice.dueDate,
                },
            },
        },
    });

    const openInvoice = ({ invoice, project }: InvoiceRow) => {
        const ui = useUIStore.getState();
        ui.setCurrentInvoiceToEdit({ invoice, project });
        ui.setShowGlobalInvoiceModal(true);
    };

    /* ---------------- Sous chaque jour du calendrier ---------------- */
    const dues: Due[] = [
        ...projects.flatMap((p) => p.tasks.filter((t) => t.dueDate).map((t): Due => ({
            key: t.id, date: t.dueDate!.slice(0, 10), title: t.title, kind: 'task', done: t.completed,
            run: (el) => {
                toggleTask(p, t);
                if (!t.completed) { burst(el, 'mix', 8); speak(el, anyOf(perso.done)); }
            },
        }))),
        ...toCollect.filter(({ invoice }) => invoice.dueDate).map((row): Due => ({
            key: row.invoice.id, date: row.invoice.dueDate!.slice(0, 10), kind: 'invoice',
            title: `${row.project?.clientName || row.invoice.clientDisplayName || 'Sans dossier'}, ${formatCurrency(remainingDue(row.invoice), 0)}`,
            run: () => openInvoice(row),
        })),
    ];

    /* ---------------- Franck ---------------- */

    const [question, setQuestion] = useState('');
    const submitQuestion = (e: React.FormEvent) => {
        e.preventDefault();
        askFranck(question.trim());
        setQuestion('');
    };
    const late = toCollect.find(({ invoice }) => effectiveStatus(invoice) === 'Overdue');
    const ideas = [
        "Que dois-je faire en priorité aujourd'hui ?",
        late ? `Prépare une relance pour ${late.project?.clientName || late.invoice.clientDisplayName}` : 'Comment vont mes finances ?',
        'Crée une facture',
        'Ajoute un rendez-vous',
    ];

    return (
        <div className="pb-10">
            <section className="chausson-hero">
                <div className="chausson-wrap">
                    <div className="sem-tete">
                        <div className="flex-1 self-center py-3">
                            <h1>{now.toLocaleDateString('fr-CH', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase())}</h1>
                            <p>{ofTheDay(evening ? perso.evening : perso.hello)}</p>
                        </div>
                        <div className="flex items-center gap-7 pb-6">
                            <Weather />
                            <time className="sem-horloge">{now.toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' })}</time>
                        </div>
                        <div className="sem-duo"><Duo asleep={evening} words={perso.words} sleepWords={perso.asleep} /></div>
                    </div>
                </div>
            </section>
            <div className="vichy sem-nappe relative z-10"><Parade asleep={evening} words={evening ? perso.asleep : perso.words} /></div>
            <Calendar now={now} dues={dues} />
            <div className="mt-8"><MonthlyMaintenanceBanner projects={projects} /></div>

            <Night evening={evening} />

            <section className="mt-9">
                <div className="chausson-title">
                    <h2>La fournée du jour</h2>
                    <span>{tray.length === 0 ? perso.empty : left ? `${tray.length - left} sur ${tray.length} dorés` : perso.allDone}</span>
                </div>
                <div className="rounded-[34px] bg-orange-100 dark:bg-slate-900 p-4 md:p-5">
                    {tray.length === 0 && (
                        <p className="px-2 pb-4 text-lg">Ajoute une première tâche ci-dessous, ou demande à Franck de la noter.</p>
                    )}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        {tray.map((item, i) => (
                            <button
                                key={item.key}
                                type="button"
                                aria-pressed={item.done}
                                onClick={(e) => bake(item, e.currentTarget)}
                                style={{ animationDelay: `${Math.min(i, 9) * 80}ms` }}
                                className="chausson-pose group flex flex-col items-center text-center rounded-3xl px-2 pt-3 pb-4 hover:bg-white/60 dark:hover:bg-slate-800"
                            >
                                <Bun raw={!item.done} className="w-[86%] max-w-[140px] chausson-gigote" />
                                <span className="mt-2 text-lg font-extrabold leading-tight line-clamp-3">{item.title}</span>
                                <span className="text-[15px] text-slate-500 dark:text-slate-300">{item.detail}</span>
                                <span className={`mt-2 rounded-2xl px-4 py-1.5 text-[15px] font-extrabold ${item.done ? 'bg-white text-emerald-600' : 'bg-brand-orange text-white'}`}>
                                    {item.done ? 'Fait' : 'À faire'}
                                </span>
                            </button>
                        ))}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                        <form onSubmit={addToTray} className="flex flex-1 min-w-[260px] gap-2">
                            <input
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                aria-label="Nouvelle tâche"
                                placeholder="Ajouter une tâche"
                                className="flex-1 min-w-0 h-12 px-4"
                            />
                            <button type="submit" className="chausson-btn" aria-label="Ajouter la tâche"><Plus size={20} /></button>
                        </form>
                        {left === 0 && nextBatch.length > 0 && (
                            <button type="button" className="chausson-btn-soft" onClick={() => saveBatch([...batch, ...nextBatch])}>Encore une fournée</button>
                        )}
                        <button type="button" className="chausson-btn-soft" onClick={() => setShowTodoPanel(true)}>Ouvrir ma to-do</button>
                    </div>
                </div>
            </section>

            <div className="mt-10 grid lg:grid-cols-[1.65fr_1fr] gap-10">
                <section className="min-w-0">
                    <div className="chausson-title">
                        <h2>À encaisser</h2>
                        <span>{total > 0 ? `${formatCurrency(total, 0)} CHF` : 'Tout est payé'}</span>
                    </div>
                    {toCollect.slice(0, 6).map((row) => {
                        const overdue = effectiveStatus(row.invoice) === 'Overdue';
                        return (
                            <div key={row.invoice.id} className="flex flex-wrap items-center gap-3 py-3.5 border-t-2 border-orange-100 dark:border-slate-800">
                                <button type="button" onClick={() => openInvoice(row)} className="flex-1 min-w-[170px] text-left hover:underline">
                                    <span className="block text-lg font-extrabold">{row.project?.clientName || row.invoice.clientDisplayName || 'Sans dossier'}</span>
                                    <span className={`block text-[15px] ${overdue ? 'font-bold text-red-600 dark:text-red-300' : 'text-slate-500 dark:text-slate-300'}`}>
                                        {row.invoice.number}, {dueLabel(row.invoice.dueDate, today).replace(/^./, (c) => c.toLowerCase())}
                                    </span>
                                </button>
                                <strong className="chausson-display text-[21px] whitespace-nowrap">
                                    {formatCurrency(remainingDue(row.invoice), 0)} {row.invoice.currency || 'CHF'}
                                </strong>
                                {overdue && <button type="button" className="chausson-btn-soft" onClick={() => remind(row)}>Relancer</button>}
                                <button type="button" className="chausson-btn-honey" onClick={(e) => collect(row, e.currentTarget)}>Encaisser</button>
                            </div>
                        );
                    })}
                    <div className="mt-4 mb-6 flex flex-wrap gap-3">
                        <button type="button" className="chausson-btn" onClick={() => void newInvoice()}><Plus size={20} /> Nouvelle facture</button>
                        <button type="button" className="chausson-btn-soft" onClick={() => navigate('/finances')}>
                            {drafts ? `Facturation, ${drafts} brouillon${drafts > 1 ? 's' : ''} à envoyer` : 'Toute la facturation'}
                        </button>
                    </div>
                    <YachtBar projects={projects} standaloneInvoices={standalone} onOpenFinances={() => navigate('/finances')} />
                </section>

                <div className="min-w-0">
                    <section className="chausson-franck">
                        <button type="button" onClick={() => askFranck()} aria-label="Ouvrir la discussion avec Franck" className="chausson-chef relative mx-auto mt-11 block w-32">
                            <img src={franckAvatar} alt="" className="w-32 h-32 rounded-full object-cover" />
                            <Toque className="chausson-chef-toque absolute w-24 left-4 -top-[50px]" />
                        </button>
                        <h2 className="mt-3">Franck, chef pâtissier</h2>
                        <p className="mt-1 font-bold">{ofTheDay(perso.franck)}</p>
                        <form onSubmit={submitQuestion} className="mt-4 flex gap-2">
                            <input
                                value={question}
                                onChange={(e) => setQuestion(e.target.value)}
                                aria-label="Demande à Franck"
                                placeholder="Demande à Franck"
                                className="flex-1 min-w-0 h-12 px-4"
                            />
                            <button type="submit" className="chausson-btn" aria-label="Envoyer à Franck"><Send size={19} /></button>
                        </form>
                        <div className="mt-3 flex flex-wrap justify-center gap-2">
                            {ideas.map((idea) => (
                                <button key={idea} type="button" onClick={() => askFranck(idea)} className="rounded-2xl bg-white/70 hover:bg-white px-3.5 py-2 text-[15px] font-bold">
                                    {idea}
                                </button>
                            ))}
                            <button type="button" onClick={() => setShowMondayBriefing(true)} className="rounded-2xl bg-white/70 hover:bg-white px-3.5 py-2 text-[15px] font-bold">
                                Mon briefing
                            </button>
                        </div>
                    </section>
                </div>
            </div>

            <dialog ref={endRef} className="chausson-end">
                <div className="chausson-hug">
                    <Bun hat="toque" slippers="var(--slip)" className="w-[46%] -mr-[5%] chausson-calin heureux" />
                    <Bun hat="pomme" slippers="var(--slip2)" className="w-[46%] chausson-calin heureux" />
                </div>
                <div className="p-7">
                    <h2>{perso.endTitle}</h2>
                    {perso.endNote && <p className="mt-3 text-lg">{perso.endNote}</p>}
                    <button type="button" className="chausson-btn mt-5" onClick={() => endRef.current?.close()}>{perso.endButton}</button>
                </div>
            </dialog>
        </div>
    );
};

export default TodayPage;
