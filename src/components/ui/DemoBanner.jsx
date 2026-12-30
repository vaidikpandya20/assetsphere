import { FlaskConical, Info } from 'lucide-react';

export default function DemoBanner({ compact = false, message }) {
  if (compact) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200/80 px-2.5 py-1 text-[11px] font-medium">
        <FlaskConical className="w-3 h-3 shrink-0" />
        <span>Demo Mode</span>
      </div>
    );
  }

  return (
    <div className="flex items-start sm:items-center gap-2.5 rounded-xl bg-brand-50/70 border border-brand-200/60 px-3.5 py-2.5 text-xs text-brand-900">
      <Info className="w-4 h-4 text-brand-600 shrink-0 mt-0.5 sm:mt-0" />
      <p className="leading-relaxed">
        {message || (
          <>
            <span className="font-semibold">Development Preview:</span> Displaying synthetic
            demonstration data via the isolated demo session. Production authentication and
            PostgreSQL/Prisma endpoints will connect through <code className="px-1 py-0.5 rounded bg-white/80 text-[11px] font-mono border border-brand-200/60">src/services/</code>.
          </>
        )}
      </p>
    </div>
  );
}
