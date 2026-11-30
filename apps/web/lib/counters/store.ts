'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { api as request, loadErrorMessage, usesServer } from '@/lib/apiClient';
import { todayISO } from '@/lib/dates';
import { newId } from '@/lib/id';
import { readJson, writeJson } from '@/lib/storage';
import { currentValue, MAX_VALUE, tidy, type Counter, type CounterInput, type CounterUpdate } from './model';

type CountersApi = {
    load(): Promise<Counter[]>;
    createCounter(input: CounterInput): Promise<Counter>;
    updateCounter(id: string, input: CounterUpdate): Promise<Counter>;
    deleteCounter(id: string): Promise<void>;
};

const KEY = 'cosmic.counters';
type Stored = { version: 1; counters: Counter[] };
function read(): Stored {
    const data = readJson<Stored>(KEY);
    return data?.version === 1 ? data : { version: 1, counters: [] };
}
const write = (data: Stored) => writeJson(KEY, data);

const localApi: CountersApi = {
    async load() {
        return read().counters;
    },
    async createCounter(input) {
        const d = read();
        const stamp = new Date().toISOString();
        const counter: Counter = {
            ...input,
            name: input.name.trim(),
            value: 0,
            id: newId(),
            order: d.counters.reduce((m, c) => Math.max(m, c.order), 0) + 1,
            createdAt: stamp,
            updatedAt: stamp,
        };
        if (!counter.unit) delete counter.unit;
        if (!counter.goal) delete counter.goal;
        d.counters.push(counter);
        write(d);
        return counter;
    },
    async updateCounter(id, input) {
        const d = read();
        const counter = d.counters.find((c) => c.id === id);
        if (!counter) throw new Error('not found');
        Object.assign(counter, input, { updatedAt: new Date().toISOString() });
        if ('unit' in input && !input.unit) delete counter.unit;
        if ('goal' in input && !input.goal) delete counter.goal;
        write(d);
        return counter;
    },
    async deleteCounter(id) {
        const d = read();
        d.counters = d.counters.filter((c) => c.id !== id);
        write(d);
    },
};

const enc = encodeURIComponent;
// JSON drops `undefined`, so a cleared unit or goal is sent as `null`.
const withNulls = (input: CounterUpdate) => ({
    ...input,
    ...('unit' in input && !input.unit ? { unit: null } : {}),
    ...('goal' in input && !input.goal ? { goal: null } : {}),
});
const httpApi: CountersApi = {
    load: () => request('/api/counters'),
    createCounter: (input) => request('/api/counters', { method: 'POST', body: input }),
    updateCounter: (id, input) => request(`/api/counters/${enc(id)}`, { method: 'PATCH', body: withNulls(input) }),
    deleteCounter: (id) => request(`/api/counters/${enc(id)}`, { method: 'DELETE' }),
};

const api = usesServer ? httpApi : localApi;
export const countersSynced = usesServer;

type State = { counters: Counter[]; loaded: boolean; error: string | null };
const initial: State = { counters: [], loaded: false, error: null };
let state = initial;
const listeners = new Set<() => void>();
let loading = false;

function set(next: Partial<State>) {
    state = { ...state, ...next };
    listeners.forEach((l) => l());
}

function load() {
    if (loading) return;
    loading = true;
    api.load()
        .then((counters) => set({ counters, loaded: true, error: null }))
        .catch((err) => {
            set({ loaded: true, error: loadErrorMessage(err, 'counters') });
            loading = false;
        });
}

const current = (counter: Counter) => state.counters.find((c) => c.id === counter.id) ?? counter;
const setLocal = (counter: Counter, patch: Partial<Counter>) =>
    set({ counters: state.counters.map((c) => (c.id === counter.id ? { ...c, ...patch } : c)), error: null });

/** Saves to one counter run in order, so quick taps can't land out of order and undo each other. */
const queues = new Map<string, Promise<unknown>>();

function persist(counter: Counter, input: CounterUpdate) {
    const next = (queues.get(counter.id) ?? Promise.resolve())
        .then(() => api.updateCounter(counter.id, input))
        .catch(() => {
            set({ error: "That change didn't save. Try again." });
            api.load()
                .then((counters) => set({ counters }))
                .catch(() => {});
        });
    queues.set(counter.id, next);
    return next;
}

/** Tapping + a few times in a row sends one save once the taps stop. */
const pending = new Map<string, { timer: ReturnType<typeof setTimeout>; flush: () => void }>();

function flushAll() {
    for (const entry of [...pending.values()]) {
        clearTimeout(entry.timer);
        entry.flush();
    }
}

if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flushAll);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushAll();
    });
}

function saveValueSoon(counter: Counter) {
    clearTimeout(pending.get(counter.id)?.timer);
    const flush = () => {
        pending.delete(counter.id);
        const latest = current(counter);
        void persist(counter, { value: latest.value, valueOn: latest.valueOn });
    };
    pending.set(counter.id, { timer: setTimeout(flush, 500), flush });
}

export function setValue(counter: Counter, value: number) {
    const clean = Math.max(-MAX_VALUE, Math.min(MAX_VALUE, tidy(value)));
    setLocal(counter, { value: clean, valueOn: todayISO() });
    saveValueSoon(counter);
}

/** Adds to today's count; a negative amount takes away. */
export function addToCounter(counter: Counter, amount: number) {
    const latest = current(counter);
    setValue(latest, currentValue(latest, todayISO()) + amount);
}

export async function createCounter(input: CounterInput): Promise<Counter | undefined> {
    try {
        const counter = await api.createCounter(input);
        set({ counters: [...state.counters, counter], error: null });
        return counter;
    } catch {
        set({ error: "That counter didn't save. Try again." });
        return undefined;
    }
}

export function updateCounter(counter: Counter, input: Partial<CounterInput>) {
    const patch: Partial<Counter> = { ...input };
    setLocal(counter, patch);
    return persist(counter, input);
}

export async function deleteCounter(counter: Counter) {
    clearTimeout(pending.get(counter.id)?.timer);
    pending.delete(counter.id);
    const before = state.counters;
    set({ counters: before.filter((c) => c.id !== counter.id) });
    try {
        await api.deleteCounter(counter.id);
    } catch {
        set({ counters: before, error: "That didn't delete. Try again." });
    }
}

export function dismissCountersError() {
    set({ error: null });
}

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
};

export function useCounters(): State {
    const snapshot = useSyncExternalStore(
        subscribe,
        () => state,
        () => initial,
    );
    useEffect(load, []);
    return snapshot;
}
