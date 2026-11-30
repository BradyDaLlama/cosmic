'use client';

import { useEffect, useRef, useState } from 'react';
import {
    Button,
    ColorPicker,
    Dialog,
    IconPicker,
    iconNames,
    Input,
    Switch,
    type ColorSwatch,
    type IconName,
} from '@bradydallama/ui';
import { HabitBadge } from '@/components/habits/HabitBadge';
import type { Counter, CounterResets } from '@/lib/counters/model';
import { createCounter, deleteCounter, updateCounter } from '@/lib/counters/store';
import { HABIT_COLORS, habitColor, habitPresets, type HabitColor } from '@/lib/habits/model';

const SWATCHES: ColorSwatch[] = habitPresets.map((c) => ({ value: c, ...HABIT_COLORS[c] }));

const RESETS: { value: CounterResets; label: string; hint: string }[] = [
    { value: 'daily', label: 'Every day', hint: 'Starts back at 0 each morning.' },
    { value: 'never', label: 'Never', hint: 'Keeps counting until you reset it.' },
];

type CounterEditorProps = {
    counter: Counter | null;
    open: boolean;
    onClose: () => void;
    onDeleted?: () => void;
};

const positive = (text: string) => {
    const n = Number(text);
    return text.trim() !== '' && Number.isFinite(n) && n > 0 ? n : undefined;
};

export function CounterEditor({ counter, open, onClose, onDeleted }: CounterEditorProps) {
    const [name, setName] = useState('');
    const [unit, setUnit] = useState('');
    const [step, setStep] = useState('1');
    const [hasGoal, setHasGoal] = useState(false);
    const [goal, setGoal] = useState('');
    const [resets, setResets] = useState<CounterResets>('daily');
    const [color, setColor] = useState<HabitColor>('mint');
    const [icon, setIcon] = useState<IconName>('star-4');
    const [confirmDelete, setConfirmDelete] = useState(false);
    const nameRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!open) return;
        setName(counter?.name ?? '');
        setUnit(counter?.unit ?? '');
        setStep(String(counter?.step ?? 1));
        setHasGoal(!!counter?.goal);
        setGoal(counter?.goal ? String(counter.goal) : '');
        setResets(counter?.resets ?? 'daily');
        setColor(counter?.color ?? 'mint');
        setIcon(counter?.icon ?? 'star-4');
        setConfirmDelete(false);
        // The native dialog moves focus after autoFocus would run.
        if (!counter) requestAnimationFrame(() => nameRef.current?.focus());
    }, [open, counter]);

    const stepValue = positive(step);
    const goalValue = hasGoal ? positive(goal) : undefined;
    const canSave = !!name.trim() && !!stepValue && (!hasGoal || !!goalValue);

    const save = async () => {
        if (!stepValue) return;
        const input = {
            name: name.trim(),
            unit: unit.trim() || undefined,
            step: stepValue,
            goal: goalValue,
            resets,
            color,
            icon,
        };
        if (counter) void updateCounter(counter, input);
        else await createCounter(input);
        onClose();
    };

    const preview = habitColor(color);

    return (
        <Dialog open={open} onClose={onClose} variant="sheet" title={counter ? 'Edit counter' : 'New counter'}>
            <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (canSave) void save();
                }}
            >
                <div className="flex items-end gap-3">
                    <span className="mb-1.5">
                        <HabitBadge icon={icon} color={color} size="md" />
                    </span>
                    <Input
                        ref={nameRef}
                        label="Name"
                        placeholder="Protein"
                        value={name}
                        maxLength={120}
                        onChange={(e) => setName(e.target.value)}
                        className="flex-1"
                    />
                </div>

                <div className="flex gap-2">
                    <Input
                        label="Unit"
                        placeholder="g"
                        value={unit}
                        maxLength={20}
                        onChange={(e) => setUnit(e.target.value)}
                        className="w-24"
                    />
                    <Input
                        label="Each tap adds"
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        value={step}
                        onChange={(e) => setStep(e.target.value)}
                        className="min-w-0 flex-1"
                    />
                </div>

                <div className="flex flex-col gap-2">
                    <Switch label="Set a goal" checked={hasGoal} onChange={(e) => setHasGoal(e.target.checked)} />
                    {hasGoal && (
                        <>
                            <Input
                                label={unit.trim() ? `Goal (${unit.trim()})` : 'Goal'}
                                type="number"
                                inputMode="decimal"
                                step="any"
                                min="0"
                                placeholder="150"
                                value={goal}
                                onChange={(e) => setGoal(e.target.value)}
                            />
                            <p className="text-xs opacity-70">The counter shows as a ring that fills toward it.</p>
                        </>
                    )}
                </div>

                <fieldset className="flex flex-col gap-2">
                    <legend className="bd-field-label pb-2">Resets</legend>
                    <div className="flex gap-2">
                        {RESETS.map((r) => (
                            <Button
                                key={r.value}
                                type="button"
                                size="sm"
                                variant={resets === r.value ? 'primary' : 'ghost'}
                                aria-pressed={resets === r.value}
                                onClick={() => setResets(r.value)}
                            >
                                {r.label}
                            </Button>
                        ))}
                    </div>
                    <p className="text-xs opacity-70">{RESETS.find((r) => r.value === resets)?.hint}</p>
                </fieldset>

                <ColorPicker label="Color" swatches={SWATCHES} tools value={preview.fill} onChange={setColor} />

                <IconPicker
                    label="Icon"
                    icons={iconNames}
                    value={icon}
                    onChange={setIcon}
                    accent={preview.fill}
                    accentInk={preview.ink}
                    maxHeight="10rem"
                />

                <div className="flex items-center justify-between gap-2 pt-1">
                    {counter ? (
                        confirmDelete ? (
                            <span className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="danger"
                                    onClick={() => {
                                        void deleteCounter(counter);
                                        onClose();
                                        onDeleted?.();
                                    }}
                                >
                                    Delete counter
                                </Button>
                                <Button type="button" variant="ghost" onClick={() => setConfirmDelete(false)}>
                                    Cancel
                                </Button>
                            </span>
                        ) : (
                            <Button
                                type="button"
                                variant="secondary"
                                icon="mark-x"
                                onClick={() => setConfirmDelete(true)}
                            >
                                Delete
                            </Button>
                        )
                    ) : (
                        <span />
                    )}
                    {!confirmDelete && (
                        <Button type="submit" disabled={!canSave}>
                            {counter ? 'Save' : 'Add counter'}
                        </Button>
                    )}
                </div>
            </form>
        </Dialog>
    );
}
