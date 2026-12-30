import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, CornerDownLeft, Layers, Laptop, User, LayoutDashboard } from 'lucide-react';
import { searchWorkspace } from '../../services/dashboardService';

const TYPE_ICONS = {
  Page: LayoutDashboard,
  Module: Layers,
  Asset: Laptop,
  Employee: User,
};

export default function QuickSearchModal({ open, onClose }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => searchWorkspace(query), [query]);

  if (!open) return null;

  const handleSelect = (path) => {
    onClose();
    navigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] p-4 bg-navy-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Global workspace search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-border shadow-[var(--shadow-popover)] overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 h-14 border-b border-border">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && results[0]) handleSelect(results[0].path);
            }}
            placeholder="Search employees, IT assets, or modules..."
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-medium text-slate-400 hover:text-ink px-1.5 py-0.5 rounded bg-slate-100 border border-border cursor-pointer"
          >
            Esc
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-2">
          <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {query.trim() ? `Matches (${results.length})` : 'Quick Jump'}
          </p>

          {results.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-ink-secondary">No results for &ldquo;{query}&rdquo;</p>
              <p className="text-xs text-ink-muted mt-1">
                Try searching for &ldquo;MacBook&rdquo;, &ldquo;People&rdquo;, or &ldquo;Neha&rdquo;.
              </p>
            </div>
          ) : (
            <ul className="space-y-0.5">
              {results.map((item) => {
                const Icon = TYPE_ICONS[item.type] || Layers;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(item.path)}
                      className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-left hover:bg-brand-50/70 group transition-colors cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-surface-subtle text-ink-secondary group-hover:bg-brand-100 group-hover:text-brand-800 flex items-center justify-center shrink-0 transition-colors">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium text-ink truncate">{item.label}</p>
                        <p className="text-xs text-ink-muted truncate">{item.hint}</p>
                      </div>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 shrink-0">
                        {item.type}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-brand-600 shrink-0" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="px-4 py-2.5 bg-surface-subtle border-t border-border flex items-center justify-between text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <CornerDownLeft className="w-3 h-3" /> Press Enter to jump to top match
          </span>
          <span>Workspace search</span>
        </div>
      </div>
    </div>
  );
}
