/** Charge to-do, agenda et factures depuis le Mac avant d'afficher l'app. */
import { useEffect, useState } from 'react';
import { useMonthlyMaintenanceStore, useProjectStore, useTodoStore } from '../stores';
import { loadSavedActivities, loadSavedEvents } from '../stores/useProjectStore';
import { loadMonthlyMaintenanceState } from '../utils/monthlyMaintenance';
import { syncWithMac } from '../utils/serverStore';

const reload = () => {
    useTodoStore.getState().loadFromStorage();
    const fromCalendars = useProjectStore.getState().events.filter((e) => e.source && e.source !== 'local');
    useProjectStore.setState({ events: [...loadSavedEvents(), ...fromCalendars], activities: loadSavedActivities() });
    useMonthlyMaintenanceStore.setState(loadMonthlyMaintenanceState());
};

export function useServerStore(isAuthenticated: boolean): boolean {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        if (!isAuthenticated) return;
        let timer = 0, over = false;
        const attempt = async () => {
            const ok = await syncWithMac();
            if (over) return;
            if (ok) reload();
            else timer = window.setTimeout(attempt, 20_000);
            setReady(true);
        };
        void attempt();
        // La cuisine démarre parfois après l'app : on n'attend pas indéfiniment.
        const limit = window.setTimeout(() => setReady(true), 4000);
        return () => { over = true; window.clearTimeout(timer); window.clearTimeout(limit); };
    }, [isAuthenticated]);
    return ready || !isAuthenticated;
}
