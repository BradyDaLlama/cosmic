import { COUNTER_RESETS, MAX_VALUE, type Counter } from '@/lib/counters/model';
import { collections, type CounterDoc } from './db';
import { invalid, isDate, isNumber, isString, newId, notFound, oneOf, optionalText, requiredText } from './userRoute';

const toCounter = ({ email: _e, _id, ...rest }: CounterDoc): Counter => ({ ...rest, id: _id }) as Counter;

type Fields = Pick<CounterDoc, 'name' | 'icon' | 'color' | 'step' | 'resets' | 'unit' | 'goal' | 'value' | 'valueOn'>;
type Parsed = Partial<Fields> & { clearUnit?: boolean; clearGoal?: boolean };

function positive(v: unknown, field: string): number {
    if (!isNumber(v) || v <= 0 || v > MAX_VALUE) throw invalid(`${field} must be a number above 0.`);
    return v;
}

function fields(body: Record<string, unknown>, partial: boolean): Parsed {
    const out: Parsed = {};
    if (!partial || 'name' in body) out.name = requiredText(body.name, 'name');
    if (!partial || 'icon' in body) {
        if (!isString(body.icon, 40) || !body.icon) throw invalid('icon is required.');
        out.icon = body.icon;
    }
    if (!partial || 'color' in body) {
        if (!isString(body.color, 32) || !body.color) throw invalid('color is required.');
        out.color = body.color;
    }
    if (!partial || 'step' in body) out.step = positive(body.step ?? 1, 'step');
    if (!partial || 'resets' in body) out.resets = oneOf(body.resets ?? 'daily', COUNTER_RESETS, 'resets');
    if ('unit' in body) {
        const unit = optionalText(body.unit, 'unit', 20);
        if (unit) out.unit = unit;
        else out.clearUnit = true;
    }
    if ('goal' in body) {
        if (body.goal === null || body.goal === undefined) out.clearGoal = true;
        else out.goal = positive(body.goal, 'goal');
    }
    if ('value' in body) {
        if (!isNumber(body.value) || Math.abs(body.value) > MAX_VALUE) throw invalid('value must be a number.');
        out.value = body.value;
    }
    if ('valueOn' in body) {
        if (!isDate(body.valueOn)) throw invalid('valueOn must be YYYY-MM-DD.');
        out.valueOn = body.valueOn;
    }
    return out;
}

export async function listCounters(email: string): Promise<Counter[]> {
    const counters = await collections.counters();
    return (await counters.find({ email }).sort({ order: 1 }).toArray()).map(toCounter);
}

export async function createCounter(email: string, body: Record<string, unknown>): Promise<Counter> {
    const counters = await collections.counters();
    const last = await counters.find({ email }).sort({ order: -1 }).limit(1).next();
    const { clearUnit: _u, clearGoal: _g, ...f } = fields(body, false);
    const stamp = new Date().toISOString();
    const doc: CounterDoc = {
        ...(f as Fields),
        value: f.value ?? 0,
        _id: newId(),
        email,
        order: (last?.order ?? 0) + 1,
        createdAt: stamp,
        updatedAt: stamp,
    };
    await counters.insertOne(doc);
    return toCounter(doc);
}

export async function updateCounter(email: string, id: string, body: Record<string, unknown>): Promise<Counter> {
    const counters = await collections.counters();
    const { clearUnit, clearGoal, ...f } = fields(body, true);
    const unset = {
        ...(clearUnit ? { unit: '' as const } : {}),
        ...(clearGoal ? { goal: '' as const } : {}),
    };
    const doc = await counters.findOneAndUpdate(
        { _id: id, email },
        {
            $set: { ...f, updatedAt: new Date().toISOString() },
            ...(Object.keys(unset).length ? { $unset: unset } : {}),
        },
        { returnDocument: 'after' },
    );
    if (!doc) throw notFound();
    return toCounter(doc);
}

export async function deleteCounter(email: string, id: string): Promise<void> {
    const counters = await collections.counters();
    const { deletedCount } = await counters.deleteOne({ _id: id, email });
    if (!deletedCount) throw notFound();
}
