import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  AtSign,
  Phone,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Building2,
  ShieldCheck,
} from 'lucide-react';
import Logo from '../components/ui/Logo';
import Button from '../components/ui/Button';
import FormField, { inputClassName } from '../components/auth/FormField';
import PasswordInput from '../components/auth/PasswordInput';
import PasswordStrength from '../components/auth/PasswordStrength';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9._-]{3,30}$/;

export default function RegisterIndividual() {
  const { registerIndividual, isLoading } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    username: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState(null);

  const update = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const e = {};
    if (form.fullName.trim().length < 2) e.fullName = 'Enter your full name.';
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email address.';
    if (form.username.trim() && !USERNAME_RE.test(form.username.trim())) {
      e.username = '3–30 chars: letters, numbers, . _ - only.';
    }
    if (form.phoneNumber.trim().length < 7) e.phoneNumber = 'Enter a valid mobile number.';
    if (form.password.length < 8) e.password = 'Minimum 8 characters required.';
    else if (!/[a-z]/.test(form.password) || !/[A-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      e.password = 'Include uppercase, lowercase, and a number.';
    }
    if (form.confirmPassword !== form.password) e.confirmPassword = 'Passwords do not match.';
    if (!form.acceptTerms) e.acceptTerms = 'Please accept the Terms & Privacy Policy.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    setFormError('');
    if (!validate()) return;
    try {
      const res = await registerIndividual({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        username: form.username.trim() || undefined,
        phoneNumber: form.phoneNumber.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        acceptTerms: form.acceptTerms,
      });
      setSuccess(res.user);
      notify({
        title: 'Individual account created',
        description: 'You can now sign in and join an organization anytime.',
        variant: 'success',
      });
    } catch (err) {
      setFormError(err?.message || 'Unable to create your account right now.');
    }
  };

  return (
    <div className="min-h-screen as-3d-bg as-3d-stage flex flex-col justify-between px-4 sm:px-6 py-7">
      <header className="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between gap-4">
        <Link to="/login" className="focus-ring rounded-lg">
          <Logo theme="light" size="md" showTagline />
        </Link>
        <div className="flex items-center gap-2 text-xs">
          <Link
            to="/register/organization"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-ink-secondary hover:text-brand-800 hover:bg-white/70 transition-colors"
          >
            <Building2 className="w-3.5 h-3.5" />
            Register Organization
          </Link>
          <Link
            to="/login"
            className="font-semibold text-brand-700 hover:text-brand-800 px-3 py-1.5 rounded-lg as-3d-pill"
          >
            Sign In
          </Link>
        </div>
      </header>

      <main className="relative z-10 w-full max-w-[490px] mx-auto my-auto py-7 animate-fade-in">
        <div className="as-3d-card rounded-3xl p-6 sm:p-8">
          {success ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-success-50 text-success-600 ring-1 ring-inset ring-success-100 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h1 className="font-editorial text-2xl font-semibold text-ink">Account created</h1>
                <p className="text-sm text-ink-muted mt-1.5">
                  Your personal AssetSphere account (<strong className="text-ink">{success.email}</strong>) is saved in MongoDB with no organization attached yet.
                </p>
              </div>
              <div className="rounded-xl bg-surface-subtle border border-border p-3.5 text-left text-xs space-y-1.5">
                <p><span className="text-ink-muted">Name:</span> <strong className="text-ink">{success.fullName}</strong></p>
                {success.username && (
                  <p><span className="text-ink-muted">Username:</span> <strong className="font-mono text-brand-700">@{success.username}</strong></p>
                )}
                <p><span className="text-ink-muted">Role:</span> <strong className="text-ink">Employee (Unassigned Individual)</strong></p>
              </div>
              <Button size="lg" className="w-full" onClick={() => navigate('/login')}>
                Continue to Sign In <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-700 bg-brand-50 ring-1 ring-inset ring-brand-200 px-2.5 py-0.5 rounded-full mb-2.5">
                  <User className="w-3 h-3" /> Personal Account
                </span>
                <h1 className="font-editorial text-[26px] font-semibold text-ink tracking-tight leading-tight">
                  Create individual account
                </h1>
                <p className="text-sm text-ink-muted mt-1.5">
                  Register without creating an organization. You can join an organization later via invitation code.
                </p>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 rounded-xl bg-danger-50 border border-danger-100 px-3.5 py-3 text-xs text-danger-700"
                >
                  <AlertCircle className="w-4 h-4 text-danger-600 shrink-0 mt-0.5" />
                  <p>{formError}</p>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <FormField id="ind-name" label="Full name" error={errors.fullName} icon={User}>
                  <input
                    id="ind-name"
                    type="text"
                    value={form.fullName}
                    onChange={(e) => update('fullName', e.target.value)}
                    placeholder="e.g. Riya Sharma"
                    className={inputClassName({ hasError: Boolean(errors.fullName) })}
                  />
                </FormField>

                <FormField id="ind-email" label="Email address" error={errors.email} icon={Mail}>
                  <input
                    id="ind-email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => update('email', e.target.value)}
                    placeholder="you@example.com"
                    className={inputClassName({ hasError: Boolean(errors.email) })}
                  />
                </FormField>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <FormField id="ind-username" label="Username (optional)" error={errors.username} icon={AtSign}>
                    <input
                      id="ind-username"
                      type="text"
                      autoComplete="username"
                      value={form.username}
                      onChange={(e) => update('username', e.target.value)}
                      placeholder="riya.sharma"
                      className={inputClassName({ hasError: Boolean(errors.username) })}
                    />
                  </FormField>

                  <FormField id="ind-phone" label="Mobile number" error={errors.phoneNumber} icon={Phone}>
                    <input
                      id="ind-phone"
                      type="tel"
                      value={form.phoneNumber}
                      onChange={(e) => update('phoneNumber', e.target.value)}
                      placeholder="+91 98765 43210"
                      className={inputClassName({ hasError: Boolean(errors.phoneNumber) })}
                    />
                  </FormField>
                </div>

                <div>
                  <PasswordInput
                    id="ind-password"
                    label="Password"
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => update('password', e.target.value)}
                    placeholder="8+ chars, upper, lower & number"
                    error={errors.password}
                  />
                  {form.password && (
                    <div className="mt-2">
                      <PasswordStrength password={form.password} />
                    </div>
                  )}
                </div>

                <PasswordInput
                  id="ind-confirm"
                  label="Confirm password"
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={(e) => update('confirmPassword', e.target.value)}
                  placeholder="Re-enter your password"
                  error={errors.confirmPassword}
                />

                <div>
                  <label className="inline-flex items-start gap-2.5 text-xs text-ink-secondary cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={form.acceptTerms}
                      onChange={(e) => update('acceptTerms', e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded border-border-strong cursor-pointer accent-brand-600"
                    />
                    <span>
                      I agree to the AssetSphere <strong className="text-ink">Terms of Service</strong> and <strong className="text-ink">Privacy Policy</strong>.
                    </span>
                  </label>
                  {errors.acceptTerms && (
                    <p className="text-[11px] text-danger-600 mt-1">{errors.acceptTerms}</p>
                  )}
                </div>

                <Button type="submit" size="lg" className="w-full" loading={isLoading} disabled={isLoading}>
                  Create Individual Account
                  {!isLoading && <ArrowRight className="w-4 h-4" />}
                </Button>
              </form>

              <div className="mt-5 pt-4 border-t border-border/80 flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
                <ShieldCheck className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                <span>Argon2id hashed · No privileged roles can be self-assigned</span>
              </div>
            </>
          )}
        </div>

        <p className="mt-5 text-center text-xs text-ink-muted">
          Setting up a company workspace?{' '}
          <Link to="/register/organization" className="font-semibold text-brand-700 hover:underline">
            Register an Organization
          </Link>
        </p>
      </main>

      <footer className="relative z-10 text-center text-[11.5px] text-ink-muted">
        &copy; {new Date().getFullYear()} AssetSphere · One Platform. Smarter Organizations.
      </footer>
    </div>
  );
}
