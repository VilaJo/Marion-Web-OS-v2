/**
 * AppHeader - Main application header with toolbar
 *
 * Extracted from App.tsx for maintainability.
 * Contains: logo, navigation, toolbar buttons, notifications, Franck status.
 */

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useUIStore, useNotificationStore, useAuthStore } from '../stores';
import { NotificationCenterPanel } from './NotificationSystem';
import { Project } from '../types';
import { useOfflineStore } from '../stores/useOfflineStore';
import { useEmailStatus, useEmailUnseen } from '../services/queries';
import { apiFetch } from '../services/api';
import { BrainPicker } from './chausson/BrainPicker';

import {
    LayoutGrid, Bell, Settings,
    HelpCircle, Sparkles, MessageCircle, Wand2, Tent,
    StickyNote, Target, Menu, Search,
    Key, RefreshCw, CheckCircle, AlertTriangle, Loader2, X, Telescope,
    Code2, Trash2,
    Hammer, ChevronDown, BookOpen, Palette, Shield, ListTodo,
} from 'lucide-react';
import { MobileDrawer } from './MobileDrawer';
import { ThemeToggle } from './ThemeToggle';
import { rain } from './chausson/art';
import { Mark, Wordmark } from './chausson/Logo';
import { APP_NAME } from '../utils/brand';
import { askFranck } from '../utils/askFranck';
import franckAvatar from '../assets/franck-avatar.png';

interface AppHeaderProps {
    isConfigured: boolean | null;
    isBackendDown: boolean;
    onReconnect: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ isConfigured, isBackendDown, onReconnect }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const isActiveRoute = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');
    const isOnline = useOfflineStore((s) => s.isOnline);
    const queueCount = useOfflineStore((s) => s.queue.length);
    const isSyncing = useOfflineStore((s) => s.isSyncing);

    const {
        setShowChat,
        showNotifCenter, setShowNotifCenter,
        setShowMediaWorkshop, setShowNotes, setShowFileDispatcher,
        setShowGuide, setShowGoalsKPIs,
        setShowMondayBriefing, setShowGlobalSearch,
        setIsFocusMode,
        setDroppedFiles,
        setIsMobileMenuOpen,
        setAiMode, setAiFallbackEnabled,
        setShowAgendaModal,
        setShowTodoPanel,
    } = useUIStore();

    const {
        notifications, markAsRead, removeNotification, clearAll,
    } = useNotificationStore();

    const { setIsConfigured } = useAuthStore();

    // Email unseen badge
    const { data: emailStatusData } = useEmailStatus();
    const emailConnected = emailStatusData?.connected ?? false;
    const { data: unseenData } = useEmailUnseen(emailConnected);
    const unseenCount = unseenData?.count ?? 0;

    // Franck connection menu
    const [showFranckMenu, setShowFranckMenu] = useState(false);
    const [franckSetupError, setFranckSetupError] = useState('');
    const [franckSetupSuccess, setFranckSetupSuccess] = useState(false);
    const [franckProvider, setFranckProvider] = useState<'local' | 'cloud' | 'hybrid' | null>(null);
    const [franckLocalAvailable, setFranckLocalAvailable] = useState<boolean | null>(null);
    const [franckCloudAvailable, setFranckCloudAvailable] = useState<boolean | null>(null);
    const franckMenuRef = useRef<HTMLDivElement>(null);

    const getProviderLabel = (provider?: string | null) => {
        if (provider === 'local') return 'Local (Ollama)';
        if (provider === 'hybrid') return 'Hybride (Local -> Cloud)';
        return 'En ligne';
    };

    const applyAiStatus = (data: any) => {
        const preferred = localStorage.getItem('marion_ai_mode');
        if (preferred === 'local' || preferred === 'cloud' || preferred === 'hybrid') {
            setFranckProvider(preferred);
        } else {
            const provider = data?.provider;
            if (provider === 'local' || provider === 'cloud' || provider === 'hybrid') {
                setFranckProvider(provider);
            }
        }
        setFranckLocalAvailable(typeof data?.localAvailable === 'boolean' ? data.localAvailable : null);
        setFranckCloudAvailable(typeof data?.cloudAvailable === 'boolean' ? data.cloudAvailable : null);
    };

    const getAiStatusUrl = () => {
        const params = new URLSearchParams();
        const mode = localStorage.getItem('marion_ai_mode');
        const localModel = localStorage.getItem('marion_ai_local_model');
        const fallback = localStorage.getItem('marion_ai_fallback_enabled');
        if (mode) params.set('ai_mode', mode);
        if (localModel) params.set('local_model', localModel);
        if (fallback) params.set('fallback_enabled', fallback);
        const qs = params.toString();
        return `/api/v1/ai/check-status${qs ? `?${qs}` : ''}`;
    };

    // Close Franck menu on outside click
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (franckMenuRef.current && !franckMenuRef.current.contains(e.target as Node)) {
                setShowFranckMenu(false);
            }
        };
        if (showFranckMenu) document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, [showFranckMenu]);

    useEffect(() => {
        if (!showFranckMenu) return;
        let cancelled = false;
        const readAiStatus = async () => {
            try {
                const res = await apiFetch(getAiStatusUrl());
                const data = await res.json();
                if (!cancelled) {
                    const hasAnyEngine = !!(data?.cloudAvailable || data?.localAvailable);
                    setIsConfigured(!!data?.configured || hasAnyEngine);
                    applyAiStatus(data);
                }
            } catch {
                // silent; reconnect button already handles explicit errors
            }
        };
        readAiStatus();
        return () => {
            cancelled = true;
        };
    }, [showFranckMenu, setIsConfigured]);

    const onBrain = () => {
        setAiMode('cloud');
        setAiFallbackEnabled(true);
        setFranckProvider('cloud');
        setIsConfigured(true);
        setTimeout(() => setShowFranckMenu(false), 1500);
    };

    const [franckTestLoading, setFranckTestLoading] = useState(false);
    const [showAdvancedMenu, setShowAdvancedMenu] = useState(false);
    const advancedMenuRef = useRef<HTMLDivElement>(null);

    // Close "Avancé" dropdown when clicking outside
    useEffect(() => {
        if (!showAdvancedMenu) return;
        const handleClick = (e: MouseEvent) => {
            if (advancedMenuRef.current && !advancedMenuRef.current.contains(e.target as Node)) {
                setShowAdvancedMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, [showAdvancedMenu]);

    // "Avancé" — tous les outils secondaires regroupés dans un seul menu (v2.11.0 nav allégée)
    const ADVANCED_ITEMS: { label: string; icon: React.ElementType; color: string; desc: string; path?: string; run: () => void }[] = [
        { path: '/wp-studio', label: 'Atelier Refonte WP', icon: Hammer, color: 'text-eo-teal', desc: 'Screenshots → plan Cursor', run: () => navigate('/wp-studio') },
        { path: '/recipes', label: 'Recettes WP → React', icon: BookOpen, color: 'text-blue-500', desc: '12 patterns prêts à coller', run: () => navigate('/recipes') },
        { path: '/components', label: 'Catalog Marion', icon: Palette, color: 'text-eo-blue', desc: 'Tes snippets favoris', run: () => navigate('/components') },
        { path: '/stack-picker', label: 'Stack Picker', icon: Wand2, color: 'text-emerald-500', desc: 'Quelle stack pour ce projet ?', run: () => navigate('/stack-picker') },
        { path: '/skills', label: 'Mes compétences', icon: Target, color: 'text-eo-rose', desc: 'Radar 8 axes + skill du mois', run: () => navigate('/skills') },
        { path: '/audit-wp', label: 'Audit Prospect WP', icon: Shield, color: 'text-rose-500', desc: 'Lighthouse + pitch de vente', run: () => navigate('/audit-wp') },
        { path: '/prospection', label: 'Prospection', icon: Telescope, color: 'text-eo-blue', desc: 'Trouver de nouveaux clients', run: () => navigate('/prospection') },
        { path: '/prompts', label: 'Bibliothèque de Prompts', icon: Code2, color: 'text-eo-teal', desc: 'Tes prompts Cursor favoris', run: () => navigate('/prompts') },
        { label: 'Atelier Média', icon: Wand2, color: 'text-eo-teal', desc: 'Détourage & export visuels', run: () => setShowMediaWorkshop(true) },
        { label: 'Mode Focus', icon: Tent, color: 'text-blue-500', desc: 'Session de concentration minutée', run: () => setIsFocusMode(true) },
        { label: 'Objectifs & KPIs', icon: Target, color: 'text-eo-teal', desc: 'Suivi de tes objectifs du moment', run: () => setShowGoalsKPIs(true) },
        { label: 'Briefing du jour', icon: LayoutGrid, color: 'text-eo-rose', desc: 'Résumé Franck de ta journée', run: () => setShowMondayBriefing(true) },
        {
            label: 'Donner à Franck', icon: Sparkles, color: 'text-emerald-500', desc: 'Glisser des fichiers à analyser',
            run: () => {
                const input = document.createElement('input');
                input.type = 'file'; input.multiple = true;
                input.onchange = (e: any) => {
                    const files = Array.from(e.target.files || []) as File[];
                    if (files.length > 0) { setDroppedFiles(files); setShowFileDispatcher(true); }
                };
                input.click();
            },
        },
        { label: 'Notes rapides', icon: StickyNote, color: 'text-amber-500', desc: 'Mémos et brouillons du jour', run: () => setShowNotes(true) },
        { label: 'To-do du jour', icon: ListTodo, color: 'text-[#A05C08]', desc: 'Rappels Client / Finance / Perso', run: () => setShowTodoPanel(true) },
        { label: 'Connexion de Franck', icon: MessageCircle, color: 'text-emerald-500', desc: 'Clé, mode et test de connexion', run: () => setShowFranckMenu(true) },
        { path: '/settings', label: 'Paramètres', icon: Settings, color: 'text-slate-500', desc: 'Couleurs, factures, e-mails, sécurité', run: () => navigate('/settings') },
        { path: '/corbeille', label: 'Corbeille', icon: Trash2, color: 'text-slate-500', desc: 'Retrouver ce qui a été supprimé', run: () => navigate('/corbeille') },
        { label: 'Guide & Aide', icon: HelpCircle, color: 'text-slate-500', desc: "Comment utiliser l'app", run: () => setShowGuide(true) },
    ];
    const isAdvancedActive = ADVANCED_ITEMS.some(it => it.path && isActiveRoute(it.path));
    const handleFranckReconnect = async () => {
        setFranckSetupError('');
        setFranckSetupSuccess(false);
        setFranckTestLoading(true);
        try {
            const res = await apiFetch(getAiStatusUrl());
            const data = await res.json();
            const hasAnyEngine = !!(data?.cloudAvailable || data?.localAvailable);
            const effectivelyConfigured = !!data?.configured || hasAnyEngine;
            setIsConfigured(effectivelyConfigured);
            applyAiStatus(data);
            if (effectivelyConfigured) {
                setFranckSetupSuccess(true);
                setTimeout(() => {
                    setShowFranckMenu(false);
                    setFranckSetupSuccess(false);
                }, 1500);
            } else {
                setFranckSetupError('Franck n\'est pas configuré. Entre ta clé API ci-dessous.');
            }
        } catch {
            setFranckSetupError('Serveur injoignable. Vérifie que le terminal tourne.');
        } finally {
            setFranckTestLoading(false);
        }
    };

    const franckIsDown = isBackendDown || isConfigured === false;

    // Menu principal : des mots, pas seulement des icônes.
    const NAV: { label: string; active?: boolean; badge?: number; run: () => void }[] = [
        { label: 'Ma journée', active: location.pathname === '/', run: () => navigate('/') },
        { label: 'Clients', active: isActiveRoute('/clients') || isActiveRoute('/client'), run: () => navigate('/clients') },
        { label: 'Facturation', active: isActiveRoute('/finances'), run: () => navigate('/finances') },
        { label: 'Agenda', run: () => setShowAgendaModal(true) },
        { label: 'Garde-manger', active: isActiveRoute('/garde-manger'), run: () => navigate('/garde-manger') },
        { label: 'E-mails', active: isActiveRoute('/emails'), badge: unseenCount, run: () => navigate('/emails') },
    ];
    const openFranck = () => (franckIsDown ? setShowFranckMenu(!showFranckMenu) : askFranck());

    // Cinq clics sur le logo : pluie de chaussons.
    const logoClicks = useRef<number[]>([]);
    const handleLogo = () => {
        navigate('/');
        const t = Date.now();
        logoClicks.current = [...logoClicks.current.filter((c) => t - c < 2500), t];
        if (logoClicks.current.length === 5) { logoClicks.current = []; rain(); }
    };

    return (
        <>
        <header className="chausson-header sticky top-0 z-50">
            <div className="chausson-wrap flex items-center gap-2 h-[72px]">
                <button type="button" onClick={handleLogo} className="group flex items-center gap-2 shrink-0" aria-label={`${APP_NAME}, accueil`}>
                    <Mark className="chausson-gigote hidden sm:block w-12" />
                    <Wordmark className="text-[20px] sm:text-[25px] lg:hidden xl:inline-block" />
                </button>

                <nav aria-label="Menu principal" className="hidden lg:flex items-center ml-auto">
                    {NAV.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            onClick={item.run}
                            aria-current={item.active ? 'page' : undefined}
                            className="chausson-nav"
                        >
                            {item.label}
                            {!!item.badge && <span className="ml-1.5 rounded-full bg-[#FFC857] text-[#4A1520] text-[13px] font-extrabold px-2 py-0.5">{item.badge > 99 ? '99+' : item.badge}</span>}
                        </button>
                    ))}
                    <div ref={advancedMenuRef} className="relative">
                        <button
                            type="button"
                            onClick={() => setShowAdvancedMenu(v => !v)}
                            aria-expanded={showAdvancedMenu}
                            aria-haspopup="menu"
                            aria-current={isAdvancedActive ? 'page' : undefined}
                            className="chausson-nav"
                        >
                            Plus <ChevronDown size={16} className={`inline transition-transform ${showAdvancedMenu ? 'rotate-180' : ''}`} />
                        </button>
                        {showAdvancedMenu && (
                            <div className="absolute top-full right-0 mt-2 w-[620px] max-h-[calc(100vh-90px)] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-2xl p-3 z-50" role="menu">
                                <div className="grid grid-cols-2">
                                    {ADVANCED_ITEMS.map((it) => {
                                        const Icon = it.icon;
                                        return (
                                            <button
                                                key={it.label}
                                                type="button"
                                                role="menuitem"
                                                onClick={() => { it.run(); setShowAdvancedMenu(false); }}
                                                className={`text-left flex items-start gap-3 px-3 py-2 rounded-2xl ${it.path && isActiveRoute(it.path) ? 'bg-orange-100 dark:bg-slate-800' : 'hover:bg-orange-50 dark:hover:bg-slate-800'}`}
                                            >
                                                <Icon size={20} className="mt-0.5 shrink-0 text-brand-orange" />
                                                <span className="min-w-0">
                                                    <span className="block font-extrabold">{it.label}</span>
                                                    <span className="block text-sm text-slate-500 dark:text-slate-300">{it.desc}</span>
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="mt-2 pt-3 px-3 pb-1 border-t-2 border-orange-100 dark:border-slate-800"><ThemeToggle /></div>
                            </div>
                        )}
                    </div>
                </nav>

                <div className="flex items-center gap-1 ml-auto lg:ml-2">
                    <button type="button" onClick={() => setShowGlobalSearch(true)} className="chausson-icon" aria-label="Rechercher" title="Rechercher (⌘K)"><Search size={20} /></button>
                    <div className="relative">
                    <button type="button" onClick={() => setShowNotifCenter(!showNotifCenter)} className="chausson-icon" aria-label="Notifications" title="Notifications">
                        <Bell size={20} />
                        {notifications.some(n => !n.read) && <span className="absolute top-1.5 right-1.5 w-3 h-3 rounded-full bg-[#FFC857] border-2 border-white" />}
                    </button>
                </div>
                    <button type="button" onClick={openFranck} className="chausson-franck-btn" title={franckIsDown ? 'Franck n’est pas connecté' : 'Parler à Franck'}>
                        <img src={franckAvatar} alt="" className="w-9 h-9 rounded-full object-cover" />
                        <span className="hidden sm:inline">Franck</span>
                        {franckIsDown && <AlertTriangle size={16} aria-label="Non connecté" />}
                    </button>
                    <button type="button" onClick={() => setIsMobileMenuOpen(true)} className="chausson-icon lg:hidden" aria-label="Ouvrir le menu"><Menu size={24} /></button>
                </div>
            </div>
            {showNotifCenter && (
                <div className="absolute right-3 lg:right-6 top-[76px] w-[min(20rem,calc(100vw-1.5rem))] z-50 text-slate-800 dark:text-slate-100">
                    <NotificationCenterPanel notifications={notifications} onMarkRead={markAsRead} onDelete={removeNotification} onClearAll={clearAll} onNavigate={(link) => { navigate(link); setShowNotifCenter(false); }} />
                </div>
            )}
            <div ref={franckMenuRef} className="text-slate-800 dark:text-slate-100">
                {showFranckMenu && (
                        <div className="fixed right-3 lg:right-6 top-[76px] w-[min(22rem,calc(100vw-1.5rem))] max-h-[calc(100vh-6rem)] overflow-y-auto bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-5 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-serif text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                                    {franckIsDown 
                                        ? <><AlertTriangle size={16} className="text-amber-500" /> Franck — Non connecté</>
                                        : <><CheckCircle size={16} className="text-emerald-500" /> Franck — En ligne</>
                                    }
                                </h3>
                                <button onClick={() => setShowFranckMenu(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                                    <X size={16} className="text-slate-400" />
                                </button>
                            </div>

                            <div className="mb-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40">
                                <div className="text-[11px] uppercase tracking-wider font-bold text-slate-500 dark:text-slate-400 mb-1">Mode IA actif</div>
                                <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                    {getProviderLabel(franckProvider)}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                    Local: {franckLocalAvailable === null ? 'N/A' : franckLocalAvailable ? 'Disponible' : 'Indisponible'} · Cloud: {franckCloudAvailable === null ? 'N/A' : franckCloudAvailable ? 'Disponible' : 'Non configuré'}
                                </div>
                            </div>

                            {franckIsDown && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                                    {isBackendDown 
                                        ? "L'app ne répond pas. Ferme-la avec Cmd + Q, puis rouvre-la." 
                                        : (franckProvider === 'local'
                                            ? 'Le mode local est actif mais Ollama semble indisponible.'
                                            : 'Franck attend sa clé : choisis son cerveau ci-dessous.')}
                                </p>
                            )}

                            {/* Open chat button */}
                            {!franckIsDown && (
                                <button
                                    onClick={() => { setShowChat(true); setShowFranckMenu(false); }}
                                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 mb-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-sm font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors border border-emerald-200 dark:border-emerald-800"
                                >
                                    <MessageCircle size={14} /> Ouvrir le chat
                                </button>
                            )}

                            {/* Reconnect button */}
                            <button
                                onClick={handleFranckReconnect}
                                disabled={franckTestLoading}
                                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 mb-3 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors disabled:opacity-50"
                            >
                                {franckTestLoading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} {franckIsDown ? 'Réessayer la connexion' : 'Tester la connexion'}
                            </button>

                            {franckSetupError && <p className="mb-3 text-xs text-red-600 dark:text-red-300">{franckSetupError}</p>}
                            {franckSetupSuccess && <p className="mb-3 text-xs text-emerald-700 dark:text-emerald-300">Franck est connecté !</p>}
                            <div className="border-t border-slate-100 dark:border-slate-700 pt-3">
                                <BrainPicker onDone={onBrain} />
                            </div>
                        </div>
                )}
            </div>
        </header>

        <MobileDrawer />
        {!isOnline && (
            <div className="sticky top-0 z-40 w-full bg-amber-400/90 text-slate-900 dark:text-slate-900 text-xs md:text-sm px-3 md:px-6 py-1.5 md:py-2 text-center font-medium shadow-sm flex items-center justify-center gap-2">
                {isSyncing ? (
                    <>
                        <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                        Synchronisation en cours...
                    </>
                ) : (
                    <>
                        Mode hors-ligne
                        {queueCount > 0
                            ? ` — ${queueCount} modification${queueCount > 1 ? 's' : ''} en attente`
                            : ' — Les modifications seront synchronisées à la reconnexion.'}
                    </>
                )}
            </div>
        )}
        </>
    );
};

export default AppHeader;
