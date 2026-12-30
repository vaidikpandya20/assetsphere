import { useState } from 'react';
import { HelpCircle, ChevronDown } from 'lucide-react';

/**
 * Collapsible plain-English guide so every user and evaluator can quickly
 * understand what a module does, why it matters, what data it uses, and what
 * result it shows — without cluttering daily operations.
 */
export default function HowItWorks({
  title = 'How this page works',
  whatItDoes,
  whyUseful,
  dataUsed,
  result,
  dark = false,
}) {
  const [open, setOpen] = useState(false);

  const shellCls = dark
    ? 'rounded-2xl bg-[#171719] border border-[#343438] text-[#D4D4D8]'
    : 'rounded-2xl bg-white/85 border border-border text-ink-secondary shadow-[var(--shadow-card)]';

  const labelCls = dark ? 'text-[#E06C7A]' : 'text-brand-700';
  const headingCls = dark ? 'text-[#F5F5F5]' : 'text-ink';
  const borderCls = dark ? 'border-[#2B2B2F]' : 'border-border/80';

  return (
    <div className={shellCls}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer"
      >
        <span className={`inline-flex items-center gap-2 ${headingCls}`}>
          <HelpCircle className={`w-4 h-4 shrink-0 ${labelCls}`} />
          {title}
        </span>
        <ChevronDown
          className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''} ${
            dark ? 'text-[#A5A5AA]' : 'text-ink-muted'
          }`}
        />
      </button>

      {open && (
        <div className={`px-4 pb-4 pt-3 border-t ${borderCls} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs animate-fade-in`}>
          <div>
            <p className={`text-[10.5px] font-semibold uppercase tracking-wider mb-1 ${labelCls}`}>
              What it does
            </p>
            <p className="leading-relaxed">{whatItDoes}</p>
          </div>
          <div>
            <p className={`text-[10.5px] font-semibold uppercase tracking-wider mb-1 ${labelCls}`}>
              Why it is useful
            </p>
            <p className="leading-relaxed">{whyUseful}</p>
          </div>
          <div>
            <p className={`text-[10.5px] font-semibold uppercase tracking-wider mb-1 ${labelCls}`}>
              Information used
            </p>
            <p className="leading-relaxed">{dataUsed}</p>
          </div>
          <div>
            <p className={`text-[10.5px] font-semibold uppercase tracking-wider mb-1 ${labelCls}`}>
              Result shown
            </p>
            <p className="leading-relaxed">{result}</p>
          </div>
        </div>
      )}
    </div>
  );
}
