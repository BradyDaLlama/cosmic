/**
 * A running number with no history: protein eaten today, glasses of water, pages read.
 * A daily counter starts back at zero each day. With a goal it shows as a progress ring.
 */
import type { IconName } from '@bradydallama/ui';
import type { HabitColor } from '@/lib/habits/model';

export type CounterResets = 'daily' | 'never';

export type Counter = {
    id: string;
    name: string;
    icon: IconName;
    color: HabitColor;
    unit?: string;
    /** When set, the counter shows progress toward it. */
    goal?: number;
    /** How much one tap of + or − changes the count. */
    step: number;
    resets: CounterResets;
    value: number;
    /** The local day `value` was last changed, YYYY-MM-DD. A daily counter reads 0 on any other day. */
    valueOn?: string;
    order: number;
    createdAt: string;
    updatedAt: string;
};

export type CounterInput = Pick<Counter, 'name' | 'icon' | 'color' | 'step' | 'resets'> & {
    unit?: string;
    goal?: number;
};

export type CounterUpdate = Partial<CounterInput> & { value?: number; valueOn?: string };

export const COUNTER_RESETS: readonly CounterResets[] = ['daily', 'never'];
export const MAX_VALUE = 1_000_000_000;

export const currentValue = (counter: Counter, today: string) =>
    counter.resets === 'daily' && counter.valueOn !== today ? 0 : counter.value;

/** Rounds away float noise like 0.1 + 0.2. */
export const tidy = (n: number) => Math.round(n * 1000) / 1000;

export const formatCount = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

export function countLabel(counter: Counter, value: number): string {
    const unit = counter.unit ? ` ${counter.unit}` : '';
    return counter.goal
        ? `${formatCount(value)} / ${formatCount(counter.goal)}${unit}`
        : `${formatCount(value)}${unit}`;
}
