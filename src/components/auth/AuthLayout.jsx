import { Link } from 'react-router-dom';
import { ShieldCheck, Layers } from 'lucide-react';
import Logo from '../ui/Logo';

export default function AuthLayout({
  children,
  wide = false,
  topRight,
  footerNote,
}) {
  return (
    <div className="min-h-screen ivory-surface-bg flex flex-col justify-between px-4 sm:px-6 lg:px-8 py-6">
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between gap-4">
        <Link to="/login" className="focus-ring rounded-lg">
          <Logo theme="light" size="md" />
        </Link>
        {topRight || (
          <Link
            to="/login"
            className="text-xs font-semibold text-brand-700 hover:text-brand-800 transition-colors"
          >
            Back to Sign In
          </Link>
        )}
      </header>

      <main
        className={`w-full mx-auto my-auto py-6 sm:py-8 animate-fade-in ${
          wide ? 'max-w-4xl' : 'max-w-[480px]'
        }`}
      >
        <div className="bg-white rounded-3xl border border-border shadow-[var(--shadow-card)] p-6 sm:p-8 lg:p-9">
          {children}
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-ink-muted">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
            Role-based access &amp; tenant isolation
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-accent-500" />
            Multi-tenant ready
          </span>
        </div>
        <span>
          {footerNote || `© ${new Date().getFullYear()} AssetSphere · One Platform. Smarter Organizations.`}
        </span>
      </footer>
    </div>
  );
}
