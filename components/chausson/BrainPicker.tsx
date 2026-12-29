import React, { useEffect, useId, useState } from 'react';
import { Check, ExternalLink, Eye, EyeOff, Loader2 } from 'lucide-react';
import { BRAINS, brainOfKey, chooseBrain, forgetBrain, readBrain, type Brain, type BrainView } from '../../services/brain';

/** Choisir Claude, ChatGPT ou Gemini, puis coller sa clé. Sert à l'accueil, dans les réglages et dans le menu de Franck. */
export const BrainPicker: React.FC<{ onDone: (name: string) => void; onForget?: () => void }> = ({ onDone, onForget }) => {
    const [view, setView] = useState<BrainView | null>(null);
    const [pick, setPick] = useState<Brain | null>(null);
    const [key, setKey] = useState('');
    const [shown, setShown] = useState(false);
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
    const id = useId();

    const refresh = () => readBrain().then((v) => { setView(v); if (v.ready[v.provider]) setPick((p) => p ?? v.provider); }, () => {});
    useEffect(() => { refresh(); }, []);

    const brain = BRAINS.find((b) => b.id === pick);
    const saved = !!pick && !!view?.ready[pick], inUse = saved && view?.provider === pick;

    const run = async (work: () => Promise<void>, done: string) => {
        setBusy(true); setNote(null);
        try { await work(); setKey(''); setNote({ ok: true, text: done }); await refresh(); return true; }
        catch (e) { setNote({ ok: false, text: e instanceof Error && e.message !== 'Failed to fetch' ? e.message : "L'app ne répond pas. Ferme-la avec Cmd + Q, puis rouvre-la." }); return false; }
        finally { setBusy(false); }
    };
    const connect = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!brain || busy) return;
        if (!key.trim() && !saved) { setNote({ ok: false, text: `Colle d'abord ta clé ${brain.name}.` }); return; }
        if (await run(() => chooseBrain(brain.id, key.trim() || undefined), `Franck réfléchit maintenant avec ${brain.name}.`)) onDone(brain.name);
    };

    return (
        <form onSubmit={connect} className="brain">
            <div role="radiogroup" aria-label="Le cerveau de Franck" className="brain-choices">
                {BRAINS.map((b) => (
                    <label key={b.id} className={pick === b.id ? 'on' : ''}>
                        <input type="radio" name={id} checked={pick === b.id} disabled={busy} onChange={() => { setPick(b.id); setNote(null); }} />
                        <b>{b.name}</b><small>{b.maker}</small>
                        {view?.ready[b.id] && <span title="Clé enregistrée" aria-label="Clé enregistrée"><Check size={13} strokeWidth={3} /></span>}
                    </label>
                ))}
            </div>
            {brain && (
                <>
                    {inUse
                        ? <p>Franck utilise {brain.name}. Colle une autre clé seulement pour la remplacer.</p>
                        : saved ? <p>Ta clé {brain.name} est déjà enregistrée.</p> : (
                            <ol>
                                <li>Ouvre <a href={brain.url} target="_blank" rel="noopener noreferrer">{brain.site} <ExternalLink size={12} className="inline" /></a> et connecte-toi.</li>
                                <li>Crée une clé API, puis copie-la.</li>
                                <li>Colle-la ici.</li>
                            </ol>
                        )}
                    <label htmlFor={`${id}k`} className="sr-only">Clé {brain.name}</label>
                    <div className="brain-key">
                        <input id={`${id}k`} type={shown ? 'text' : 'password'} value={key} disabled={busy} placeholder={brain.hint} autoComplete="off" spellCheck={false}
                            onChange={(e) => { const v = e.target.value, owner = brainOfKey(v.trim()); setKey(v); setNote(null); if (owner) setPick(owner); }} />
                        <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? 'Cacher la clé' : 'Montrer la clé'}>{shown ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                    </div>
                    {(!inUse || key.trim()) && (
                        <button type="submit" disabled={busy} className="chausson-btn w-full">
                            {busy ? <><Loader2 size={18} className="animate-spin" /> Franck essaie la clé…</> : saved && !key.trim() ? `Passer à ${brain.name}` : `Connecter ${brain.name}`}
                        </button>
                    )}
                </>
            )}
            <p role="status" className={note ? (note.ok ? 'brain-ok' : 'brain-no') : 'sr-only'}>{note?.text}</p>
            {brain && <small className="brain-fine">{brain.price} Ta clé reste sur ce Mac. Ce que tu confies à Franck est envoyé à {brain.maker} pour qu'il réponde.</small>}
            {onForget && saved && brain && (
                <button type="button" disabled={busy} className="brain-forget"
                    onClick={async () => { if (await run(() => forgetBrain(brain.id), `Clé ${brain.name} supprimée.`)) onForget(); }}>Supprimer la clé {brain.name}</button>
            )}
        </form>
    );
};
