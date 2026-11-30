'use client';

import { useState, type CSSProperties } from 'react';
import { Button, Card, Icon, Input, Pill, ProgressRing, useLongPress } from '@bradydallama/ui';
import { HabitBadge } from '@/components/habits/HabitBadge';
import { countLabel, currentValue, formatCount, type Counter } from '@/lib/counters/model';
import { addToCounter, countersSynced, dismissCountersError, setValue, useCounters } from '@/lib/counters/store';
import { habitColor } from '@/lib/habits/model';
import { useToday } from '@/lib/tasks';
import { CounterEditor } from './CounterEditor';

export function CountersSection() {
    const today = useToday();
    const { counters, loaded, error } = useCounters();
    const [editing, setEditing] = useState<Counter | 'new' | null>(null);
    const [openId, setOpenId] = useState<string | null>(null);
    const ready = loaded && today;
    const sorted = [...counters].sort((a, b) => a.order - b.order);

    return (
        <section className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-md text-bubble">
                    Counters
                    {!countersSynced && (
                        <Pill tone="outline" className="text-xs" title="Saved in this browser in demo mode">
                            this device
                        </Pill>
                    )}
                </h2>
                {ready && counters.length > 0 && (
                    <button
                        type="button"
                        onClick={() => setEditing('new')}
                        className="text-xs text-bubble underline underline-offset-4"
                    >
                        + New counter
                    </button>
                )}
            </div>

            {ready && !error && counters.length === 0 ? (
                <Button icon="star-4" onClick={() => setEditing('new')} className="self-start">
                    Add a counter
                </Button>
            ) : (
                <Card className="flex flex-col gap-1 rounded-[30px] p-3">
                    {!ready && (
                        <div aria-hidden className="flex h-11 items-center gap-3">
                            <span className="size-10 rounded-full bg-current opacity-15" />
                            <span className="h-3 flex-1 rounded-full bg-current opacity-15" />
                        </div>
                    )}

                    {ready && (
                        <ul className="flex flex-col gap-2">
                            {sorted.map((counter) => (
                                <CounterRow
                                    key={counter.id}
                                    counter={counter}
                                    today={today}
                                    open={openId === counter.id}
                                    onToggle={() => setOpenId((id) => (id === counter.id ? null : counter.id))}
                                    onEdit={() => setEditing(counter)}
                                />
                            ))}
                        </ul>
                    )}

                    {error && (
                        <p role="alert" className="flex items-center justify-between gap-2 pt-1 text-xs">
                            <span className="opacity-80">{error}</span>
                            <button
                                type="button"
                                className="underline underline-offset-4"
                                onClick={dismissCountersError}
                            >
                                Dismiss
                            </button>
                        </p>
                    )}
                </Card>
            )}

            <CounterEditor
                counter={editing === 'new' ? null : editing}
                open={editing !== null}
                onClose={() => setEditing(null)}
                onDeleted={() => setOpenId(null)}
            />
        </section>
    );
}

function CounterRow({
    counter,
    today,
    open,
    onToggle,
    onEdit,
}: {
    counter: Counter;
    today: string;
    open: boolean;
    onToggle: () => void;
    onEdit: () => void;
}) {
    const value = currentValue(counter, today);
    const label = countLabel(counter, value);
    const { handlers, pressing } = useLongPress({ onTap: onToggle, onLongPress: onEdit });
    const step = formatCount(counter.step);

    return (
        <li className="flex flex-col gap-2">
            <div className="flex min-h-11 items-center gap-2">
                <button
                    type="button"
                    aria-expanded={open}
                    aria-label={`${counter.name}, ${label}`}
                    aria-description="Tap to enter an amount. Hold to edit."
                    aria-keyshortcuts="Shift+F10"
                    title="Tap to enter an amount. Hold to edit."
                    {...handlers}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl text-left"
                    style={{
                        ...handlers.style,
                        scale: pressing ? '0.97' : '1',
                        transition: pressing ? 'scale 500ms ease-in' : 'scale 150ms ease-out',
                    }}
                >
                    <CounterBadge counter={counter} value={value} />
                    <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate">{counter.name}</span>
                        <span className="text-sm tabular-nums opacity-80">{label}</span>
                    </span>
                </button>
                <StepButton counter={counter} sign={-1} label={`Take ${step} from ${counter.name}`} />
                <StepButton counter={counter} sign={1} label={`Add ${step} to ${counter.name}`} />
            </div>
            {open && <AmountForm counter={counter} value={value} />}
        </li>
    );
}

function CounterBadge({ counter, value }: { counter: Counter; value: number }) {
    const { fill, ink } = habitColor(counter.color);
    if (!counter.goal)
        return (
            // Same width as the ring, so names line up.
            <span className="grid w-12 shrink-0 place-items-center">
                <HabitBadge icon={counter.icon} color={counter.color} size="md" />
            </span>
        );
    const done = value >= counter.goal;
    return (
        <span className="shrink-0" style={{ '--progress-color': fill } as CSSProperties}>
            <ProgressRing value={Math.max(0, value / counter.goal)} size={48} thickness={4}>
                <span
                    aria-hidden
                    className="grid size-4 place-items-center rounded-full transition-[background-color] duration-200 [&_svg]:size-3"
                    // Same pairing as HabitBadge: the color on its readable ink, so light colors get a dark backing.
                    style={{ background: done ? fill : ink, color: done ? ink : fill }}
                >
                    <Icon name={done ? 'mark-check' : counter.icon} size="xs" />
                </span>
            </ProgressRing>
        </span>
    );
}

function StepButton({ counter, sign, label }: { counter: Counter; sign: 1 | -1; label: string }) {
    const { fill, ink } = habitColor(counter.color);
    return (
        <button
            type="button"
            aria-label={label}
            onClick={() => addToCounter(counter, sign * counter.step)}
            className="grid size-9 shrink-0 place-items-center rounded-full text-lg leading-none transition-[scale] duration-150 active:scale-90"
            style={{
                background: sign > 0 ? fill : 'var(--color-bubble)',
                color: sign > 0 ? ink : 'var(--color-text)',
                border: 'var(--border-outline) solid var(--color-bg)',
                boxShadow: `inset 0 0 0 var(--border-outline) ${fill}`,
            }}
        >
            <span aria-hidden>{sign > 0 ? '+' : '−'}</span>
        </button>
    );
}

function AmountForm({ counter, value }: { counter: Counter; value: number }) {
    const [amount, setAmount] = useState('');
    const parsed = Number(amount);
    const valid = amount.trim() !== '' && Number.isFinite(parsed) && parsed !== 0;

    return (
        <form
            className="flex flex-col gap-2 pb-1"
            onSubmit={(e) => {
                e.preventDefault();
                if (!valid) return;
                addToCounter(counter, parsed);
                setAmount('');
            }}
        >
            <div className="flex items-end gap-2">
                <Input
                    aria-label={`Amount to add to ${counter.name}`}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    placeholder={counter.unit ? `Add ${counter.unit}` : 'Add an amount'}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="min-w-0 flex-1"
                    autoFocus
                />
                <Button type="submit" size="sm" disabled={!valid}>
                    Add
                </Button>
            </div>
            <span className="flex items-center justify-between gap-2 text-xs opacity-80">
                <span>Use a minus sign to take some away.</span>
                {value !== 0 && (
                    <button type="button" className="underline underline-offset-4" onClick={() => setValue(counter, 0)}>
                        Reset to 0
                    </button>
                )}
            </span>
        </form>
    );
}
