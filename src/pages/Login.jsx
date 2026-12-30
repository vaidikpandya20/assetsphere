import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, ArrowRight, AlertCircle, ShieldCheck, UserPlus, Building2 } from 'lucide-react';
import Logo from '../components/ui/Logo';
import Button from '../components/ui/Button';
import FormField, { inputClassName } from '../components/auth/FormField';
import PasswordInput from '../components/auth/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getDashboardPathForRole } from '../config/roles';

export default function Login() {
  const { login, isLoading } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');

  const validate = () => {
    const errors = {};
    if (!identifier.trim()) {
      errors.identifier = 'Please enter your email, username, or Admin ID.';
    }
    if (!password) {
      errors.password = 'Please enter your password.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!validate()) return;

    try {
      const session = await login({
        identifier: identifier.trim(),
        password,
        rememberMe,
      });

      const isUnassignedIndividual =
        !session.user.isSuperAdmin && !session.user.organizationId;
      const defaultPath = isUnassignedIndividual
        ? '/individual/dashboard'
        : getDashboardPathForRole(session.user.role);

      const fromPath = location.state?.from;
      const targetPath =
        fromPath && fromPath !== '/login' && fromPath !== '/' && !isUnassignedIndividual
          ? session.user.isSuperAdmin || !fromPath.startsWith('/super-admin')
            ? fromPath
            : defaultPath
          : defaultPath;

      notify({
        title: `Welcome, ${session.user.fullName || session.user.name}`,
        description: isUnassignedIndividual
          ? 'Signed in to your individual account.'
          : `Signed in as ${session.user.title}.`,
        variant: 'success',
      });
      navigate(targetPath, { replace: true });
    } catch (error) {
      if (error?.status === 0 || error?.message === 'Failed to fetch') {
        setFormError(
          'Unable to reach the AssetSphere backend server. Ensure Express and MongoDB are running and try again.'
        );
      } else {
        setFormError(
          error?.message || 'Invalid credentials. Please try again.'
        );
      }
    }
  };

  return (
    <div className="min-h-screen as-3d-bg as-3d-stage flex flex-col justify-between px-4 sm:px-6 py-8">
      {/* Subtle Centered Brand Header */}
      <header className="relative z-10 w-full max-w-[460px] mx-auto flex justify-center">
        <Logo theme="light" size="lg" showTagline />
      </header>

      {/* Clean 3D-Elevated Login Card (No Decorative Landing Page) */}
      <main className="relative z-10 w-full max-w-[430px] mx-auto my-auto py-7 animate-fade-in">
        <div className="as-3d-card rounded-3xl p-6 sm:p-8">
          <div className="mb-6 text-center">
            <h1 className="font-editorial text-[28px] font-semibold text-ink tracking-tight leading-tight">
              Sign in
            </h1>
            <p className="text-sm text-ink-muted mt-1.5">
              Access your organization workspace or individual account.
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl bg-danger-50 border border-danger-100 px-3.5 py-3 text-xs text-danger-700"
            >
              <AlertCircle className="w-4 h-4 text-danger-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{formError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField
              id="login-identifier"
              label="Email, Username, or Admin ID"
              error={fieldErrors.identifier}
              icon={Mail}
            >
              <input
                id="login-identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                autoFocus
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (fieldErrors.identifier) {
                    setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                  }
                }}
                placeholder="you@organization.com, username, or Admin ID"
                aria-invalid={Boolean(fieldErrors.identifier)}
                className={inputClassName({ hasError: Boolean(fieldErrors.identifier) })}
              />
            </FormField>

            <PasswordInput
              id="login-password"
              name="password"
              label="Password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="Enter your password"
              error={fieldErrors.password}
              autoComplete="current-password"
            />

            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-border-strong cursor-pointer accent-brand-600"
                />
                Remember me
              </label>

              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-brand-600 hover:text-brand-800 transition-colors"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full shadow-[0_6px_18px_-6px_rgba(52,72,50,0.45)]"
              loading={isLoading}
              disabled={isLoading}
            >
              Sign In
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-border/80 flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-600 shrink-0" />
            <span>MongoDB · Argon2id · Server-side RBAC sessions</span>
          </div>
        </div>

        {/* Clear Three-Path Navigation (Compact & Uncluttered) */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Link
            to="/register/individual"
            className="as-3d-pill rounded-2xl px-3.5 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold text-ink hover:text-brand-800"
          >
            <UserPlus className="w-3.5 h-3.5 text-brand-600 shrink-0" />
            <span>Individual Account</span>
          </Link>
          <Link
            to="/register/organization"
            className="as-3d-pill rounded-2xl px-3.5 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold text-ink hover:text-brand-800"
          >
            <Building2 className="w-3.5 h-3.5 text-accent-500 shrink-0" />
            <span>Register Org</span>
          </Link>
        </div>
      </main>

      <footer className="relative z-10 w-full text-center text-[11.5px] text-ink-muted">
        &copy; {new Date().getFullYear()} AssetSphere
      </footer>
    </div>
  );
}
