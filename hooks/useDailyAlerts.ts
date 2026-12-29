/** Rappels de rendez-vous, retards de paiement et maintenances, actifs sur toutes les pages. */
import { useEffect } from 'react';
import { useNotificationStore, useProjectStore } from '../stores';
import { Project, ProjectStatus } from '../types';
import { isUnpaidInvoice } from '../utils/invoiceEngine';

function persistentSet(key: string): Set<string> {
    const raw = sessionStorage.getItem(key);
    const set = new Set<string>(raw ? JSON.parse(raw) : []);
    return new Proxy(set, {
        get(target, prop, receiver) {
            if (prop === 'add') {
                return (value: string) => {
                    target.add(value);
                    sessionStorage.setItem(key, JSON.stringify([...target]));
                    return target;
                };
            }
            const val = Reflect.get(target, prop, receiver);
            return typeof val === 'function' ? val.bind(target) : val;
        },
    });
}

const _notifiedEvents = persistentSet('_notifiedEvents');
const _notifiedInvoices = persistentSet('_notifiedInvoices');
const _notifiedInactiveClients = persistentSet('_notifiedInactiveClients');
const _notifiedMaintenance = persistentSet('_notifiedMaintenance');

export function useDailyAlerts(projects: Project[]) {
    const { events, activities } = useProjectStore();
    const { addNotification } = useNotificationStore();

    // Agenda notifications (15min / 1min before events)
    useEffect(() => {
        const checkSchedule = () => {
            const now = new Date();
            events.forEach(event => {
                const [hours, minutes] = event.startTime.split(':').map(Number);
                const [year, month, day] = event.date.split('-').map(Number);
                const eventDate = new Date(year, month - 1, day, hours, minutes, 0, 0);
                const diffMs = eventDate.getTime() - now.getTime();
                const diffMinutes = Math.ceil(diffMs / (1000 * 60));
                const isReminder = event.id.startsWith('reminder-');

                if (isReminder) {
                    if (diffMinutes === 30 && !_notifiedEvents.has(event.id + '_30min')) {
                        addNotification('🔔 Rappel', `"${event.title}" dans 30 minutes.`, 'deadline');
                        _notifiedEvents.add(event.id + '_30min');
                    }
                    return;
                }

                if (diffMinutes === 15 && !_notifiedEvents.has(event.id + '_15min')) {
                    addNotification('⏳ Bientôt', `"${event.title}" commence dans 15 minutes.`, 'info');
                    _notifiedEvents.add(event.id + '_15min');
                }

                if (diffMinutes === 1 && !_notifiedEvents.has(event.id + '_1min')) {
                    const notifType = event.type === 'Deadlines' ? 'deadline' : 'warning';
                    const title = event.type === 'Deadlines' ? '🔥 Deadline Imminente' : '🚀 Ça commence !';
                    addNotification(title, `"${event.title}" démarre dans 1 minute.`, notifType);
                    _notifiedEvents.add(event.id + '_1min');
                    const audio = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-software-interface-start-2574.mp3');
                    audio.volume = 0.3;
                    audio.play().catch(() => {});
                }
            });
        };
        const interval = setInterval(checkSchedule, 10000);
        return () => clearInterval(interval);
    }, [events, addNotification]);

    useEffect(() => {
        if (projects.length === 0) return;
        const today = new Date();
        const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;
        const now = Date.now();

        const newOverdue: string[] = [];
        projects.forEach(project => {
            project.invoices.forEach(inv => {
                if (inv.status !== 'Draft' && isUnpaidInvoice(inv) && inv.dueDate) {
                    const dueDate = new Date(inv.dueDate);
                    if (dueDate < todayStart && !_notifiedInvoices.has(inv.id)) {
                        newOverdue.push(`${inv.number} (${project.clientName})`);
                        _notifiedInvoices.add(inv.id);
                    }
                }
            });
        });
        if (newOverdue.length === 1) {
            addNotification('Retard de Paiement 💸', `Facture ${newOverdue[0]} en retard.`, 'finance', '/finances');
        } else if (newOverdue.length > 1) {
            addNotification('Retard de Paiement 💸', `${newOverdue.length} factures en retard : ${newOverdue.slice(0, 3).join(', ')}${newOverdue.length > 3 ? '…' : ''}.`, 'finance', '/finances');
        }

        const newInactive: string[] = [];
        const activeProjects = projects.filter(p => p.status === ProjectStatus.EN_COURS);
        activeProjects.forEach(project => {
            const projectActivities = activities.filter(a => a.projectId === project.id);
            const lastActivity = projectActivities.length > 0
                ? new Date(projectActivities[0].timestamp).getTime()
                : new Date(project.createdAt).getTime();
            if (now - lastActivity > TWO_WEEKS_MS && !_notifiedInactiveClients.has(project.id)) {
                newInactive.push(project.clientName);
                _notifiedInactiveClients.add(project.id);
            }
        });
        if (newInactive.length === 1) {
            addNotification('💤 Client en sommeil', `Aucune activité sur "${newInactive[0]}" depuis plus de 2 semaines.`, 'warning');
        } else if (newInactive.length > 1) {
            addNotification('💤 Clients en sommeil', `${newInactive.length} clients sans activité depuis 2+ semaines.`, 'warning');
        }
    }, [projects, activities, addNotification]);

    useEffect(() => {
        if (projects.length === 0) return;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const maintenanceProjects = projects.filter(p => p.phase === 'Maintenance' && p.maintenance);
        maintenanceProjects.forEach(project => {
            const maintenance = project.maintenance!;
            if (maintenance.freeMaintenanceEndDate) {
                const endDate = new Date(maintenance.freeMaintenanceEndDate);
                const oneMonthBefore = new Date(endDate);
                oneMonthBefore.setMonth(oneMonthBefore.getMonth() - 1);
                const daysUntilExpiry = Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                const notifKey = `maintenance_expiry_${project.id}_${maintenance.freeMaintenanceEndDate}`;
                if (today >= oneMonthBefore && today <= endDate && !_notifiedMaintenance.has(notifKey)) {
                    addNotification('🔧 Maintenance Expirante', `La maintenance offerte de "${project.clientName}" expire dans ${daysUntilExpiry} jours.`, 'warning', `/client/${encodeURIComponent(project.id)}`);
                    _notifiedMaintenance.add(notifKey);
                }
            }
            if (maintenance.billingDates?.length) {
                maintenance.billingDates.forEach(dateStr => {
                    const billingDate = new Date(dateStr);
                    const daysUntilBilling = Math.ceil((billingDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                    const notifKey = `billing_${project.id}_${dateStr}`;
                    if (daysUntilBilling === 1 && !_notifiedMaintenance.has(notifKey)) {
                        addNotification('💰 Facturation Demain', `N'oublie pas de facturer la maintenance de "${project.clientName}" demain.`, 'finance', `/client/${encodeURIComponent(project.id)}`);
                        _notifiedMaintenance.add(notifKey);
                    }
                    if (daysUntilBilling === 0 && !_notifiedMaintenance.has(notifKey + '_today')) {
                        addNotification('🔔 Facturation Aujourd\'hui', `C'est le jour de facturation pour la maintenance de "${project.clientName}" !`, 'finance', `/client/${encodeURIComponent(project.id)}`);
                        _notifiedMaintenance.add(notifKey + '_today');
                    }
                });
            }
        });
    }, [projects, addNotification]);
}
