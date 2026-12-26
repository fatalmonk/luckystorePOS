import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { Button } from './button';
import { cn } from '@/lib/utils';

export type ComboboxOption = { value: string; label: string };
interface ComboboxProps {
  label: string;
  allLabel: string;
  options: readonly ComboboxOption[];
  value: string | null;
  selectedLabel?: string | null;
  onValueChange: (value: string | null) => void;
  disabled?: boolean;
  className?: string;
}

/** Searchable single-choice filter built on the existing Radix popover. */
export function Combobox({ label, allLabel, options, value, selectedLabel, onValueChange, disabled, className }: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const term = search.trim().toLocaleLowerCase();
  const choices: { value: string | null; label: string }[] = [
    ...(!term ? [{ value: null, label: allLabel }] : []),
    ...options.filter(option => option.label.toLocaleLowerCase().includes(term)),
  ];
  const activeIndex = choices.length ? Math.min(active, choices.length - 1) : -1;
  const select = (next: string | null) => { onValueChange(next); setOpen(false); };
  const changeOpen = (next: boolean) => { setOpen(next); if (next) { setSearch(''); setActive(0); } };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!choices.length) return;
      const next = (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault(); select(choices[activeIndex].value);
    }
  };
  const displayLabel = value === null ? allLabel : options.find(option => option.value === value)?.label ?? selectedLabel ?? value;
  return <Popover open={open} onOpenChange={changeOpen}>
    <PopoverTrigger asChild>
      <Button type="button" variant="outline" aria-label={`${label}: ${displayLabel}`} disabled={disabled}
        className={cn('h-9 min-w-0 max-w-full justify-between gap-2 text-xs sm:text-sm', className)}>
        <span className="truncate">{displayLabel}</span>
        <ChevronsUpDown size={14} className="shrink-0 text-muted-foreground" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" collisionPadding={12} className="w-64 max-w-[calc(100vw-24px)] p-0" aria-label={`${label} options`}
      onOpenAutoFocus={event => { event.preventDefault(); inputRef.current?.focus(); }}>
      <div className="flex items-center gap-2 border-b border-border px-3">
        <Search size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />
        <input ref={inputRef} role="combobox" aria-label={`Search ${label.toLowerCase()}`} aria-expanded={open} aria-controls={listId}
          aria-autocomplete="list" aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          value={search} placeholder={`Search ${label.toLowerCase()}…`} onChange={event => { setSearch(event.target.value); setActive(0); }} onKeyDown={onKeyDown}
          className="h-11 w-full min-w-0 bg-transparent text-sm outline-none text-foreground placeholder:text-muted-foreground" />
      </div>
      <ul id={listId} role="listbox" aria-label={label} className="max-h-60 overflow-y-auto p-1">
        {choices.map((option, index) => <li key={option.value === null ? 'all' : `value:${option.value}`} id={`${listId}-${index}`} role="option" aria-selected={option.value === value}
          className={cn('flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-sm', index === activeIndex && 'bg-accent text-accent-foreground')}
          onPointerMove={() => setActive(index)} onMouseDown={event => event.preventDefault()} onClick={() => select(option.value)}>
          <span className="min-w-0 break-words">{option.label}</span>{option.value === value && <Check size={16} aria-hidden="true" className="shrink-0" />}
        </li>)}
      </ul>
      {choices.length === 0 && <p role="status" className="p-3 text-sm text-muted-foreground">No matching options.</p>}
    </PopoverContent>
  </Popover>;
}
