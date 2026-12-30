/**
 * API Service - Centralized fetch wrapper with authentication
 *
 * Features:
 * - Automatic auth token injection
 * - 401 detection → session clear + reload
 * - Offline mutation queueing (POST/PUT/DELETE)
 * - Auto-sync when connectivity returns
 */

// Get auth token from sessionStorage
const getAuthToken = (): string | null => {
    return sessionStorage.getItem('marion_token');
};

/** Mutation methods that should be queued when offline */
const MUTATION_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH']);

/**
 * POSTs that are not durable data mutations — they must hit the live server
 * and return a payload immediately (e.g. Swiss QR image). Queueing them when
 * Safari falsely reports navigator.onLine === false silently breaks the UI
 * (synthetic {success:true} without image, and no InvoiceBuilder retry).
 */
const NEVER_OFFLINE_QUEUE = [
    '/api/v1/generate-qr',
];

export type ApiFetchOptions = RequestInit & {
    /** Override: false = never enqueue when offline (always attempt fetch). */
    offlineQueue?: boolean;
};

function shouldOfflineQueue(url: string, method: string, explicit?: boolean): boolean {
    if (explicit === false) return false;
    if (explicit === true) return MUTATION_METHODS.has(method);
    if (!MUTATION_METHODS.has(method)) return false;
    const path = url.split('?')[0];
    return !NEVER_OFFLINE_QUEUE.some((blocked) => path.endsWith(blocked) || path.includes(blocked));
}

/**
 * Authenticated fetch wrapper
 * Automatically adds X-Marion-Token header if available.
 * When offline and the request is a mutation, queues it for later replay.
 */
export const apiFetch = async (url: string, options: ApiFetchOptions = {}): Promise<Response> => {
    const { offlineQueue: offlineQueueOpt, ...fetchInit } = options;
    const headers = new Headers(fetchInit.headers);
    
    // Add auth token if available
    const token = getAuthToken();
    if (token) {
        headers.set('X-Marion-Token', token);
    }
    
    // Ensure Content-Type for JSON requests
    if (fetchInit.body && typeof fetchInit.body === 'string' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }

    const method = (fetchInit.method || 'GET').toUpperCase();
    // Un fichier joint ne peut pas être mis en attente : la copie serait vide.
    const canQueue = shouldOfflineQueue(url, method, offlineQueueOpt) && (!fetchInit.body || typeof fetchInit.body === 'string');

    // If offline and this is a queueable mutation, queue it
    if (canQueue && typeof navigator !== 'undefined' && !navigator.onLine) {
        try {
            const { useOfflineStore } = await import('../stores/useOfflineStore');
            useOfflineStore.getState().enqueue({
                url,
                method,
                body: typeof fetchInit.body === 'string' ? fetchInit.body : '',
                description: `${method} ${url.split('/').pop() || url}`,
            });
        } catch { /* store import failed — fall through to try fetch anyway */ }

        // Return a synthetic "queued" response
        return new Response(JSON.stringify({ queued: true, success: true }), {
            status: 202,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    try {
        const response = await fetch(url, {
            ...fetchInit,
            headers
        });
        
        // Handle 401 - redirect to login
        if (response.status === 401) {
            const data = await response.clone().json().catch(() => ({}));
            if (data.code === 'EXPIRED' || data.code === 'INVALID_TOKEN') {
                sessionStorage.removeItem('marion_token');
                window.location.reload();
            }
        }
        
        return response;
    } catch (err) {
        // Network error on a queueable mutation → queue it
        if (canQueue && err instanceof TypeError) {
            try {
                const { useOfflineStore } = await import('../stores/useOfflineStore');
                useOfflineStore.getState().enqueue({
                    url,
                    method,
                    body: typeof fetchInit.body === 'string' ? fetchInit.body : '',
                    description: `${method} ${url.split('/').pop() || url}`,
                });
                useOfflineStore.getState().setOnline(false);
            } catch { /* ignore */ }

            return new Response(JSON.stringify({ queued: true, success: true }), {
                status: 202,
                headers: { 'Content-Type': 'application/json' },
            });
        }
        throw err;
    }
};

/**
 * GET request helper
 */
export const apiGet = async <T = any>(url: string): Promise<T> => {
    const response = await apiFetch(url);
    if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Network error' }));
        throw new Error(error.error || `HTTP ${response.status}`);
    }
    return response.json();
};

/**
 * POST request helper
 */
export const apiPost = async <T = any>(url: string, body?: any): Promise<T> => {
    const response = await apiFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
    });
    if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Network error' }));
        throw new Error(error.error || `HTTP ${response.status}`);
    }
    return response.json();
};

/**
 * PUT request helper
 */
export const apiPut = async <T = any>(url: string, body?: any): Promise<T> => {
    const response = await apiFetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
    });
    if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Network error' }));
        throw new Error(error.error || `HTTP ${response.status}`);
    }
    return response.json();
};

/**
 * DELETE request helper
 */
export const apiDelete = async <T = any>(url: string): Promise<T> => {
    const response = await apiFetch(url, { method: 'DELETE' });
    if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Network error' }));
        throw new Error(error.error || `HTTP ${response.status}`);
    }
    return response.json();
};

/**
 * Logout - clear token and reload
 */
export const logout = () => {
    apiFetch('/api/v1/auth/logout', { method: 'POST' }).catch(() => {});
    sessionStorage.removeItem('marion_token');
    window.location.reload();
};

// ---------------------------------------------------------------------------
// Online/offline detection + auto-sync
// ---------------------------------------------------------------------------

/** Safari/macOS peut signaler navigator.onLine === false alors que Marion locale répond — on corrige avec une sonde HTTP. */
async function reconcileOnlineWithMarionBackend(): Promise<void> {
    try {
        const res = await fetch('/api/v1/version', {
            method: 'GET',
            cache: 'no-store',
            credentials: 'same-origin',
        });
        if (res.ok) {
            const { useOfflineStore } = await import('../stores/useOfflineStore');
            useOfflineStore.getState().setOnline(true);
        }
    } catch {
        /* Pas de réécriture forcée « hors ligne » : fetch GET ne touche pas au store ici */
    }
}

if (typeof window !== 'undefined') {
    const scheduleReconcile = () => void reconcileOnlineWithMarionBackend();

    scheduleReconcile();
    setTimeout(scheduleReconcile, 2000);
    setTimeout(scheduleReconcile, 5000);

    window.addEventListener('online', async () => {
        try {
            const { useOfflineStore } = await import('../stores/useOfflineStore');
            useOfflineStore.getState().setOnline(true);
            // Auto-replay queued mutations
            await useOfflineStore.getState().processQueue();
        } catch { /* ignore */ }
        scheduleReconcile();
    });

    window.addEventListener('offline', async () => {
        try {
            const { useOfflineStore } = await import('../stores/useOfflineStore');
            useOfflineStore.getState().setOnline(false);
        } catch { /* ignore */ }
        setTimeout(scheduleReconcile, 400);
    });
}

export default apiFetch;
