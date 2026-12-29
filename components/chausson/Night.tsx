/**
 * « Franck prépare la nuit » : ce qu'il a cuisiné, à goûter et valider.
 * Rien ne part sans un clic, puis dix secondes pour annuler.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useNotificationStore, useProjectStore, useUIStore } from '../../stores';
import { useOutboxStore } from '../../stores/useOutboxStore';
import { cuisine, cuisineKeys, useNight, type NightItem, type NightOptions, type NightView } from '../../services/cuisine';
import { apiFetch } from '../../services/api';
import { queryKeys, useEmailStatus, useSaveProject } from '../../services/queries';
import { requestNextInvoiceNumber } from '../../services/invoiceNumbering';
import { appendAudit, isUnpaidInvoice, withComputedTotals } from '../../utils/invoiceEngine';
import { loadStandaloneInvoices, upsertStandaloneInvoice } from '../../utils/standaloneInvoicesStorage';
import { formatCurrency } from '../../utils';
import type { Invoice, Project } from '../../types';
import { SIGNATURE_HTML } from '../email/signature';
import { Bun, burst, hop } from './art';

const VERB: Record<NightItem['kind'], string> = {
    mail: 'Envoyer la réponse', reminder: 'Envoyer la relance', invoice: 'Valider la facture', meeting: "Ajouter à l'agenda", note: "C'est noté",
};
const DONE: Record<NightItem['kind'], string> = {
    mail: 'Réponse envoyée', reminder: 'Relance envoyée', invoice: 'Brouillon créé', meeting: "Dans l'agenda", note: 'Lu',
};
const HINT: Record<NightItem['kind'], string> = {
    mail: 'Réponse à un e-mail', reminder: 'Facture en retard', invoice: 'Facture du mois', meeting: 'Rendez-vous proposé', note: 'Ton mot',
};
const CHOICES: { key: 'mails' | 'reminders' | 'invoices' | 'meetings'; label: string }[] = [
    { key: 'mails', label: 'Réponses aux e-mails' }, { key: 'reminders', label: 'Relances des factures en retard' },
    { key: 'invoices', label: 'Factures de maintenance du mois' }, { key: 'meetings', label: 'Rendez-vous proposés par les clients' },
];

async function sendMail(to: string, subject: string, body: string) {
    const res = await apiFetch('/api/v1/email/send', {
        method: 'POST', offlineQueue: false, body: JSON.stringify({ to, subject, body, signature_html: SIGNATURE_HTML }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.error || "L'e-mail n'est pas parti.");
}

export const Night: React.FC<{ evening: boolean }> = ({ evening }) => {
    const { data, isError } = useNight();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const saveProject = useSaveProject();
    const { data: mailbox } = useEmailStatus();
    const { addNotification } = useNotificationStore();
    const { waiting, sendLater, cancel } = useOutboxStore();
    const [current, setCurrent] = useState<string | null>(null);
    const [edits, setEdits] = useState<Record<string, { to?: string; body?: string }>>({});
    const [planning, setPlanning] = useState(false);
    const listRef = useRef<HTMLDivElement>(null);

    const cached = () => queryClient.getQueryData<Project[]>(queryKeys.projects) ?? [];
    const findInvoice = (item: Extract<NightItem, { kind: 'reminder' }>): Invoice | undefined => (item.projectId
        ? cached().find((p) => p.id === item.projectId)?.invoices : loadStandaloneInvoices())?.find((i) => i.id === item.invoiceId);

    const items = useMemo(() => (data?.items ?? []).filter((i) => {
        if (i.kind !== 'reminder' || i.status !== 'todo') return true;
        const invoice = findInvoice(i); // payée entre-temps : plus rien à relancer
        return !invoice || isUnpaidInvoice(invoice);
    }), [data?.items]);
    const todo = items.filter((i) => i.status === 'todo');
    const item = items.find((i) => i.id === current) ?? todo[0] ?? items[0];
    const sending = !!item && waiting.includes(item.id);

    const show = (view: NightView) => queryClient.setQueryData(cuisineKeys.night, view);
    const setStatus = async (id: string, status: NightItem['status']) => show(await cuisine<NightView>(`/night/${id}`, 'POST', { status }));
    const next = (id: string) => setCurrent(todo.find((i) => i.id !== id && !waiting.includes(i.id))?.id ?? id);
    const fail = (e: unknown) => addNotification('Pas fait', (e as Error).message, 'error');

    const saveInvoice = async (projectId: string, change: (list: Invoice[]) => Invoice[]) => {
        const project = cached().find((p) => p.id === projectId);
        if (!project) throw new Error('Ce dossier client est introuvable.');
        await saveProject.mutateAsync({ project: { ...project, invoices: change(project.invoices) } });
    };

    const approve = async (i: NightItem, button: HTMLElement) => {
        const bun = listRef.current?.querySelector(`[data-id="${i.id}"] svg`);
        try {
            if (i.kind === 'mail' || i.kind === 'reminder') {
                const to = (edits[i.id]?.to ?? i.to).trim(), body = edits[i.id]?.body ?? i.body;
                if (!/^\S+@\S+\.\S+$/.test(to)) throw new Error("Ajoute l'adresse e-mail du client.");
                if (body.includes('[à compléter]')) throw new Error('Il reste un passage [à compléter] dans le texte.');
                if (!mailbox?.connected) throw new Error("Connecte d'abord ta boîte dans E-mails.");
                sendLater(i.id, async () => {
                    try {
                        await sendMail(to, i.subject, body);
                    } catch (e) { fail(e); return; }
                    addNotification(DONE[i.kind], `À ${to}`, 'success');
                    // L'e-mail est parti : même si la suite échoue, il ne doit pas repartir.
                    await setStatus(i.id, 'done').catch(fail);
                    if (i.kind === 'reminder') {
                        const noted = (inv: Invoice) => inv.id !== i.invoiceId ? inv : appendAudit(
                            { ...inv, reminders: [...(inv.reminders ?? []), { level: i.level, sentAt: new Date().toISOString() }] },
                            { action: 'remind', actor: 'Marion', note: `Rappel ${i.level} envoyé à ${to}` });
                        const loose = !i.projectId && findInvoice(i);
                        if (loose) upsertStandaloneInvoice(noted(loose));
                        else await saveInvoice(i.projectId, (list) => list.map(noted)).catch(fail);
                    }
                });
            } else if (i.kind === 'invoice') {
                const client = cached().find((p) => p.id === i.projectId);
                // Le compteur ignore les anciennes factures : on saute les numéros déjà pris.
                const used = new Set([...cached().flatMap((p) => p.invoices), ...loadStandaloneInvoices()].map((inv) => inv.number));
                let number = await requestNextInvoiceNumber();
                for (let n = 0; used.has(number) && n < 500; n++) number = await requestNextInvoiceNumber();
                const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
                await saveInvoice(i.projectId, (list) => [...list, withComputedTotals({
                    id: `inv-${Date.now()}`, number, date: day(0), dueDate: day(30), paymentTermsDays: 30, amount: i.amount, currency: 'CHF', status: 'Draft', type: 'Invoice',
                    items: [{ id: `item-${Date.now()}`, desc: i.label, quantity: 1, price: i.amount }],
                    clientDisplayName: client?.clientName, clientAddress: client?.profile?.address,
                    history: [{ at: new Date().toISOString(), actor: 'Marion', action: 'create', note: 'Préparée par Franck' }],
                })]);
                await setStatus(i.id, 'done');
                addNotification('Brouillon créé', `${number} est prête à être envoyée depuis Facturation.`, 'finance', '/finances');
            } else if (i.kind === 'meeting') {
                if (localStorage.getItem('marion_gcal_connected') === 'true') {
                    const res = await apiFetch('/api/v1/gcal/events', { method: 'POST', offlineQueue: false, body: JSON.stringify(i.event) });
                    if (!res.ok) throw new Error("Google Agenda n'a pas accepté le rendez-vous. Reconnecte-le dans l'Agenda.");
                    void queryClient.invalidateQueries({ queryKey: queryKeys.events });
                } else {
                    useProjectStore.getState().addEvent({ ...i.event, id: `ev-${i.id}`, type: 'Call ou rdv pro', source: 'local' });
                }
                await setStatus(i.id, 'done');
            } else {
                await setStatus(i.id, 'done');
            }
        } catch (e) { fail(e); return; }
        hop(bun);
        burst(button, 'mix', 9);
        if (i.kind !== 'mail' && i.kind !== 'reminder') next(i.id);
    };

    const setAside = async (i: NightItem) => {
        try {
            await setStatus(i.id, 'skipped');
            next(i.id);
            addNotification('Mis de côté', i.title, 'info');
        } catch (e) { fail(e); }
    };

    if (isError || !data) return null;
    const showPlan = planning || (evening && !todo.length && !data.running);

    return (
        <section className="mt-9" aria-labelledby="nuit">
            <div className="chausson-title">
                <h2 id="nuit">{showPlan ? 'Je prépare quoi cette nuit ?' : data.running ? 'Franck est en cuisine' : 'Franck a cuisiné cette nuit'}</h2>
                <span role="status">
                    {showPlan ? 'Tu goûteras tout avant que ça parte' : data.running ? "Encore un instant" : todo.length ? `${todo.length} à goûter, rien n'est parti sans toi` : 'Rien à goûter'}
                </span>
            </div>

            {showPlan ? <Plan options={data.options} mailbox={!!mailbox?.connected} onSaved={(v) => { show(v); setPlanning(false); }} onClose={planning ? () => setPlanning(false) : undefined} /> : (
                <>
                    {item && (
                        <div className="nuit">
                            <div ref={listRef} className="flex flex-col gap-1">
                                {items.map((i) => (
                                    <button key={i.id} data-id={i.id} type="button" className="nuit-item" aria-current={i.id === item.id} onClick={() => setCurrent(i.id)}>
                                        <Bun raw={i.status === 'todo' && !waiting.includes(i.id)} />
                                        <span className="min-w-0">
                                            <b>{i.title}</b>
                                            <small className={i.status === 'done' ? 'font-extrabold text-emerald-700 dark:text-emerald-300' : ''}>
                                                {i.status === 'done' ? DONE[i.kind] : waiting.includes(i.id) ? 'Part dans un instant' : HINT[i.kind]}
                                            </small>
                                        </span>
                                    </button>
                                ))}
                            </div>
                            <div className="nuit-plat">
                                <h3>{item.title}</h3>
                                <p className="font-bold text-slate-500 dark:text-slate-300">{item.why}</p>
                                {(item.kind === 'mail' || item.kind === 'reminder') && (
                                    <>
                                        <label>Pour
                                            <input type="email" className="h-12 px-4 w-full mt-1.5" placeholder="Adresse du client" disabled={item.status === 'done' || sending}
                                                value={edits[item.id]?.to ?? item.to} onChange={(e) => setEdits({ ...edits, [item.id]: { ...edits[item.id], to: e.target.value } })} />
                                        </label>
                                        <label>{item.subject}
                                            <textarea rows={8} className="p-4 w-full mt-1.5" disabled={item.status === 'done' || sending}
                                                value={edits[item.id]?.body ?? item.body} onChange={(e) => setEdits({ ...edits, [item.id]: { ...edits[item.id], body: e.target.value } })} />
                                        </label>
                                    </>
                                )}
                                {item.kind === 'note' && <p className="whitespace-pre-wrap text-lg">{item.body}</p>}
                                {item.kind === 'invoice' && <p className="chausson-display text-3xl">{formatCurrency(item.amount, 2)} CHF</p>}
                                {item.kind === 'meeting' && (
                                    <p className="text-lg font-extrabold">
                                        {new Date(`${item.event.date}T12:00:00`).toLocaleDateString('fr-CH', { weekday: 'long', day: 'numeric', month: 'long' })} à {item.event.startTime}, {item.event.duration} minutes
                                    </p>
                                )}
                                <div className="flex flex-wrap items-center gap-2.5" aria-live="polite">
                                    {sending ? (
                                        <><span className="font-extrabold">Ça part dans quelques secondes.</span>
                                            <button type="button" className="chausson-btn-honey" onClick={() => cancel(item.id)}>Annuler l'envoi</button></>
                                    ) : item.status === 'done' ? (
                                        <span className="font-extrabold text-emerald-700 dark:text-emerald-300">{DONE[item.kind]}</span>
                                    ) : (
                                        <><button type="button" className="chausson-btn" onClick={(e) => void approve(item, e.currentTarget)}>{VERB[item.kind]}</button>
                                            {item.kind === 'note' && <button type="button" className="chausson-btn-soft" onClick={() => { void navigator.clipboard.writeText(item.body); addNotification('Copié', item.title, 'success'); }}>Copier</button>}
                                            {(item.kind === 'mail' || item.kind === 'reminder') && !mailbox?.connected && <button type="button" className="chausson-btn-soft" onClick={() => navigate('/emails')}>Connecter ma boîte</button>}
                                            <button type="button" className="chausson-btn-soft" onClick={() => void setAside(item)}>Pas maintenant</button></>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                    {data.problems.map((p) => <p key={p} className="mt-3 font-bold">{p}</p>)}
                    {!data.running && <button type="button" className="chausson-btn-soft mt-4" onClick={() => setPlanning(true)}>Choisir ce que Franck prépare</button>}
                </>
            )}
        </section>
    );
};

const Plan: React.FC<{ options: NightOptions; mailbox: boolean; onSaved: (v: NightView) => void; onClose?: () => void }> = ({ options, mailbox, onSaved, onClose }) => {
    const [draft, setDraft] = useState(options);
    const [saved, setSaved] = useState(false);
    const { relanceTemplatePolite, relanceTemplateFirm, relanceTemplateFinal } = useUIStore();
    const { addNotification } = useNotificationStore();
    useEffect(() => { setSaved(false); }, [draft]);

    const save = async (now: boolean) => {
        const body = { ...draft, templates: { polite: relanceTemplatePolite, firm: relanceTemplateFirm, final: relanceTemplateFinal } };
        try {
            let view = await cuisine<NightView>('/night/options', 'POST', body);
            if (now) view = await cuisine<NightView>('/night/cook', 'POST');
            setSaved(true);
            onSaved(view);
            addNotification(now ? 'Franck est en cuisine' : "C'est au four", now ? 'Il te prévient ici dès que c’est prêt.' : "Tu goûteras tout demain matin, à l'ouverture d'Eonora.", 'success');
        } catch (e) { addNotification('Pas enregistré', (e as Error).message, 'error'); }
    };

    return (
        <form className="rounded-[34px] bg-orange-100 dark:bg-slate-900 p-6" onSubmit={(e) => { e.preventDefault(); void save(false); }}>
            <div className="grid sm:grid-cols-2 gap-x-6">
                {CHOICES.map(({ key, label }) => (
                    <label key={key} className="flex items-center gap-3 min-h-12 text-lg font-bold cursor-pointer">
                        <input type="checkbox" className="w-6 h-6" checked={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })} />{label}
                    </label>
                ))}
            </div>
            {(draft.mails || draft.meetings) && (
                <p className="mt-1 font-bold text-slate-500 dark:text-slate-300">
                    {mailbox ? "Franck lira tes e-mails récents avec l'IA que tu as choisie. Avec Gemini, leur texte passe par Google." : "Ta boîte n'est pas connectée : ouvre d'abord E-mails."}
                </p>
            )}
            <label className="block mt-4 font-extrabold">Un mot pour Franck
                <input className="h-12 px-4 w-full mt-1.5" maxLength={600} value={draft.note} placeholder="Prépare trois idées de post Instagram"
                    onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
            </label>
            <div className="mt-4 flex flex-wrap gap-2.5">
                <button type="submit" className="chausson-btn">{saved ? 'Au four' : 'Mettre au four'}</button>
                <button type="button" className="chausson-btn-soft" onClick={() => void save(true)}>Préparer tout de suite</button>
                {onClose && <button type="button" className="chausson-btn-soft" onClick={onClose}>Fermer</button>}
            </div>
        </form>
    );
};
