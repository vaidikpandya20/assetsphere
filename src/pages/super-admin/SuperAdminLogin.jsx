import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, User, ArrowRight, AlertCircle, Lock, Database } from 'lucide-react';
import { SaBadge, SaButton, SaField, SaLogo, SaPasswordInput } from './saUi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import '../../styles/superAdminTheme.css';

export default function SuperAdminLogin() {
  const { loginSuperAdmin, isLoading } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const prevBg = document.body.style.backgroundColor;
    document.body.style.backgroundColor = '#111214';
    return () => {
      document.body.style.backgroundColor = prevBg;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Enter your Super Admin ID or email and password.');
      return;
    }

    try {
      const session = await loginSuperAdmin({
        identifier: identifier.trim(),
        password,
        rememberMe,
      });
      notify({
        title: 'Control Center unlocked',
        description: `Authenticated as ${session.user.fullName}.`,
        variant: 'success',
      });
      const target =
        location.state?.from && location.state.from.startsWith('/super-admin/')
          ? location.state.from
          : '/super-admin/dashboard';
      navigate(target, { replace: true });
    } catch (err) {
      setError(
        err?.message ||
          'Authentication failed. Only authorized Super Admin accounts may access this portal.'
      );
    }
  };

  return (
    <div className="sa-theme min-h-screen relative flex flex-col justify-between px-4 sm:px-6 py-7 overflow-hidden">
      <div className="absolute inset-0 sa-grid-bg pointer-events-none" aria-hidden="true" />
      <div
        className="absolute -top-44 left-1/2 -translate-x-1/2 w-[680px] h-[360px] rounded-full bg-[#8F1D2C]/18 blur-[120px] pointer-events-none"
        aria-hidden="true"
      />

      <header className="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between">
        <SaLogo subtitle="Platform Control Center" />
        <Link
          to="/login"
          className="text-xs font-medium text-[#A5A5AA] hover:text-[#F5F5F5] transition-colors"
        >
          Organization Portal →
        </Link>
      </header>

      <main className="relative z-10 w-full max-w-[430px] mx-auto my-auto py-8 animate-fade-in">
        <div className="rounded-2xl bg-[#202124] border border-[#343438] shadow-2xl shadow-black/60 overflow-hidden">
          <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#B3263A] to-transparent" />

          <div className="p-7 sm:p-8">
            <div className="flex items-center justify-between mb-5">
              <div className="w-11 h-11 rounded-xl bg-[#171719] border border-[#343438] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-[#D94B55]" />
              </div>
              <SaBadge variant="crimson">
                <Lock className="w-3 h-3" /> Restricted Access
              </SaBadge>
            </div>

            <h1 className="font-display text-2xl font-bold text-[#F5F5F5] tracking-tight">
              Platform Control Center
            </h1>
            <p className="text-xs text-[#A5A5AA] mt-1.5 leading-relaxed">
              Authorized Super Admin accounts only. Every authentication attempt and database
              action is written to the tamper-resistant audit chain.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl bg-[#D94B55]/10 border border-[#D94B55]/35 px-3.5 py-3 text-xs text-[#F29BA1]"
              >
                <AlertCircle className="w-4 h-4 text-[#D94B55] shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <SaField label="Admin ID or Email">
                <div className="relative">
                  <User className="w-4 h-4 text-[#76767D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="sa-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Admin ID or email"
                    className="sa-input pl-9"
                  />
                </div>
              </SaField>

              <SaPasswordInput
                id="sa-password"
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                autoComplete="current-password"
              />

              <label className="inline-flex items-center gap-2 text-xs text-[#A5A5AA] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#8F1D2C] cursor-pointer"
                />
                Keep session active on this device
              </label>

              <SaButton type="submit" size="lg" className="w-full" loading={isLoading}>
                Authenticate to Control Center
                {!isLoading && <ArrowRight className="w-4 h-4" />}
              </SaButton>
            </form>

            <div className="mt-6 pt-4 border-t border-[#2E2F34] flex items-center justify-between text-[11px] text-[#76767D]">
              <span className="inline-flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-[#36966B]" />
                MongoDB · Argon2id
              </span>
              <span>No public signup</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 w-full max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#76767D]">
        <span>&copy; {new Date().getFullYear()} AssetSphere Platform Governance</span>
        <span>Independent security boundary · CSRF + HTTP-only cookies</span>
      </footer>
    </div>
  );
}
