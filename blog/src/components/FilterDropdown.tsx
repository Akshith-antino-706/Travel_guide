import { useState, useRef, useEffect, useMemo } from 'react';

interface Option {
  value: string;
  label: string;
  icon?: string;
}

interface Props {
  placeholder: string;
  options: Option[];
  values: string[];
  onChange: (next: string[]) => void;
  multi?: boolean;
  searchable?: boolean;
  minWidth?: string;
}

export default function FilterDropdown({
  placeholder,
  options,
  values,
  onChange,
  multi = true,
  searchable = true,
  minWidth = '160px',
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open && searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    } else {
      setQuery('');
    }
  }, [open, searchable]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const buttonLabel = useMemo(() => {
    if (values.length === 0) return placeholder;
    if (!multi || values.length === 1) {
      const selected = options.find((o) => o.value === values[0]);
      return selected ? `${selected.icon ? selected.icon + ' ' : ''}${selected.label}` : placeholder;
    }
    return `${values.length} selected`;
  }, [values, options, placeholder, multi]);

  const toggle = (value: string) => {
    if (multi) {
      if (values.includes(value)) {
        onChange(values.filter((v) => v !== value));
      } else {
        onChange([...values, value]);
      }
    } else {
      onChange(values[0] === value ? [] : [value]);
      setOpen(false);
    }
  };

  const clearAll = () => onChange([]);

  return (
    <div ref={rootRef} className="relative" style={{ minWidth }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-900"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={`truncate ${values.length === 0 ? 'text-gray-500' : 'text-gray-900'}`}>
          {buttonLabel}
        </span>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform flex-shrink-0 ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-2 right-0 w-full min-w-[220px] bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
          {searchable && (
            <div className="p-2 border-b border-gray-100">
              <div className="relative">
                <svg
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-8 pr-2 py-1.5 text-sm bg-gray-50 border border-gray-200 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-gray-900"
                />
              </div>
            </div>
          )}

          <ul
            role="listbox"
            aria-multiselectable={multi}
            className="max-h-64 overflow-y-auto py-1"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-4 text-center text-sm text-gray-400">No matches</li>
            ) : (
              filteredOptions.map((opt) => {
                const selected = values.includes(opt.value);
                return (
                  <li key={opt.value} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onClick={() => toggle(opt.value)}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-gray-50 ${
                        selected ? 'bg-gray-50 text-gray-900' : 'text-gray-700'
                      }`}
                    >
                      {multi ? (
                        <span
                          className={`inline-flex items-center justify-center w-4 h-4 flex-shrink-0 rounded border ${
                            selected ? 'bg-gray-900 border-gray-900' : 'bg-white border-gray-300'
                          }`}
                        >
                          {selected && (
                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </span>
                      ) : (
                        selected && (
                          <svg className="w-4 h-4 flex-shrink-0 text-gray-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        )
                      )}
                      {opt.icon && <span className="flex-shrink-0">{opt.icon}</span>}
                      <span className="truncate">{opt.label}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>

          {multi && values.length > 0 && (
            <div className="px-2 py-1.5 border-t border-gray-100 flex items-center justify-between">
              <span className="text-xs text-gray-500">
                {values.length} selected
              </span>
              <button
                type="button"
                onClick={clearAll}
                className="text-xs text-gray-900 hover:underline font-medium"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
