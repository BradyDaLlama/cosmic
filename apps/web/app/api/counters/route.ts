import { createCounter, listCounters } from '@/lib/server/counters';
import { readJson, withUser } from '@/lib/server/userRoute';

export const GET = (request: Request) => withUser(request, (email) => listCounters(email));

export const POST = (request: Request) =>
    withUser(request, async (email) => createCounter(email, await readJson(request)));
