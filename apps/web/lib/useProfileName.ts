'use client';

import { useEffect, useState } from 'react';
import { usesServer } from '@/lib/apiClient';
import { readJson, writeJson } from '@/lib/storage';

const KEY = 'cosmic.profile.name';

/** The signed-in user's first name from Google, remembered so it shows straight away on the next visit. */
export function useProfileName(): string | null {
    const [name, setName] = useState<string | null>(null);

    useEffect(() => {
        if (!usesServer) return;
        setName(readJson<string>(KEY));
        fetch('/api/auth/me', { credentials: 'include' })
            .then((res) => res.json() as Promise<{ name?: string | null }>)
            .then((me) => {
                setName(me.name ?? null);
                writeJson(KEY, me.name ?? null);
            })
            .catch(() => undefined);
    }, []);

    return name;
}
