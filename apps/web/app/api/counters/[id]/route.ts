import { deleteCounter, updateCounter } from '@/lib/server/counters';
import { readJson, withUser } from '@/lib/server/userRoute';

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = (request: Request, { params }: Ctx) =>
    withUser(request, async (email) => updateCounter(email, (await params).id, await readJson(request)));

export const DELETE = (request: Request, { params }: Ctx) =>
    withUser(request, async (email) => deleteCounter(email, (await params).id));
