'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import {
    AiModel,
    displayModelName,
    filterAiModels,
    formatContextLength,
    formatPrice,
    groupAiModels,
    providerLabel,
} from '../../../lib/aiModels';

interface ModelPickerProps {
    models: AiModel[];
    value: string;
    onChange: (modelId: string) => void;
    loading?: boolean;
    stale?: boolean;
}

export default function ModelPicker({ models, value, onChange, loading = false, stale = false }: ModelPickerProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [highlighted, setHighlighted] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    const selected = useMemo(() => models.find(model => model.id === value), [models, value]);
    const filtered = useMemo(() => filterAiModels(models, query), [models, query]);
    const groups = useMemo(() => groupAiModels(filtered), [filtered]);
    const flat = useMemo(() => groups.flatMap(([, groupModels]) => groupModels), [groups]);
    const indexById = useMemo(() => {
        const indexes = new Map<string, number>();
        flat.forEach((model, index) => indexes.set(model.id, index));
        return indexes;
    }, [flat]);

    useEffect(() => {
        if (!open) return;
        const handlePointerDown = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handlePointerDown);
        return () => document.removeEventListener('mousedown', handlePointerDown);
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const focusTimer = window.setTimeout(() => searchRef.current?.focus(), 0);
        return () => window.clearTimeout(focusTimer);
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const item = listRef.current?.querySelector<HTMLElement>(`[data-model-index="${highlighted}"]`);
        item?.scrollIntoView({ block: 'nearest' });
    }, [highlighted, open]);

    const close = () => {
        setOpen(false);
        setQuery('');
    };

    const handleToggle = () => {
        if (!open) {
            setQuery('');
            setHighlighted(0);
        }
        setOpen(prev => !prev);
    };

    const handleQueryChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        setQuery(event.target.value);
        setHighlighted(0);
    };

    const choose = (model: AiModel) => {
        onChange(model.id);
        close();
    };

    const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setHighlighted(prev => Math.min(prev + 1, Math.max(flat.length - 1, 0)));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setHighlighted(prev => Math.max(prev - 1, 0));
        } else if (event.key === 'Enter') {
            event.preventDefault();
            const model = flat[highlighted];
            if (model) choose(model);
        } else if (event.key === 'Escape') {
            event.preventDefault();
            close();
        }
    };

    const triggerLabel = selected ? displayModelName(selected.name) : value || 'Select model';

    return (
        <div ref={containerRef} className="relative flex-shrink-0">
            <button
                type="button"
                onClick={handleToggle}
                aria-haspopup="listbox"
                aria-expanded={open}
                className="flex max-w-[170px] items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-[#b4b4b4] transition-colors hover:bg-[#2f2f2f] hover:text-[#ececec] md:max-w-[260px] md:px-3"
                title={selected?.name || triggerLabel}
            >
                <span className="truncate">{triggerLabel}</span>
                <ChevronDown className={`h-4 w-4 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="fixed left-3 right-3 top-[60px] z-[80] overflow-hidden rounded-xl border border-[rgba(255,255,255,0.12)] bg-[#2a2a2a] shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[380px]">
                    <div className="border-b border-[rgba(255,255,255,0.08)] p-2">
                        <div className="flex items-center gap-2 rounded-lg bg-[#212121] px-2.5 py-2">
                            <Search className="h-4 w-4 flex-shrink-0 text-[#8f8f8f]" />
                            <input
                                ref={searchRef}
                                value={query}
                                onChange={handleQueryChange}
                                onKeyDown={handleSearchKeyDown}
                                placeholder="Search models..."
                                className="w-full bg-transparent text-sm text-[#ececec] outline-none placeholder:text-[#8f8f8f]"
                            />
                        </div>
                    </div>

                    <div ref={listRef} className="max-h-[min(60vh,420px)] overflow-y-auto py-1">
                        {loading && models.length === 0 && (
                            <div className="px-3 py-6 text-center text-sm text-[#8f8f8f]">Loading models...</div>
                        )}

                        {!loading && flat.length === 0 && (
                            <div className="px-3 py-6 text-center text-sm text-[#8f8f8f]">
                                No models match your search.
                            </div>
                        )}

                        {groups.map(([provider, groupModels]) => (
                            <div key={provider}>
                                <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-[#8f8f8f]">
                                    {providerLabel(provider)}
                                </div>
                                {groupModels.map(model => {
                                    const index = indexById.get(model.id) ?? 0;
                                    const isSelected = model.id === value;
                                    const isHighlighted = index === highlighted;
                                    const context = formatContextLength(model.context_length);
                                    const meta = [
                                        context ? `${context} ctx` : '',
                                        model.prompt_price != null ? `${formatPrice(model.prompt_price)}/M in` : '',
                                    ].filter(Boolean).join(' · ');

                                    return (
                                        <button
                                            key={model.id}
                                            type="button"
                                            data-model-index={index}
                                            onMouseEnter={() => setHighlighted(index)}
                                            onClick={() => choose(model)}
                                            className={`flex w-full items-center gap-2 px-3 py-2 text-left transition-colors ${isHighlighted ? 'bg-[#3a3a3a]' : 'hover:bg-[#333333]'}`}
                                        >
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-[13px] font-medium text-[#ececec]">
                                                    {displayModelName(model.name)}
                                                </span>
                                                <span className="block truncate text-[11px] text-[#8f8f8f]">
                                                    {meta || model.id}
                                                </span>
                                            </span>
                                            {isSelected && <Check className="h-4 w-4 flex-shrink-0 text-[#10a37f]" />}
                                        </button>
                                    );
                                })}
                            </div>
                        ))}
                    </div>

                    <div className="flex items-center justify-between border-t border-[rgba(255,255,255,0.08)] px-3 py-2 text-[11px] text-[#8f8f8f]">
                        <span>{flat.length} models</span>
                        <span>{stale ? 'offline list' : 'OpenRouter'}</span>
                    </div>
                </div>
            )}
        </div>
    );
}
