import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MailCheck, RefreshCw, CheckCircle2, ArrowRight } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { useToast } from '../context/ToastContext';

export default function VerifyEmail() {
  const location = useLocation();
  const navigate = useNavigate();
  const { notify } = useToast();

  const stateEmail = location.state?.email || 'owner@organization.com';
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);

  const handleDigit = (idx, value) => {
    const clean = value.replace(/\D/g, '').slice(-1);
    setCode((prev) => {
      const next = [...prev];
      next[idx] = clean;
      return next;
    });
    if (clean && idx < 5) {
      const nextEl = document.getElementById(`otp-${idx + 1}`);
      nextEl?.focus();
    }
  };

  const handleVerify = (e) => {
    e.preventDefault();
    const joined = code.join('');
    if (joined.length < 6) {
      notify({
        title: 'Enter 6-digit code',
        description: 'For sandbox verification, enter any 6 digits (e.g. 123456).',
        variant: 'warning',
      });
      return;
    }
    setVerified(true);
    notify({
      title: 'Email verified (Sandbox)',
      description: `${stateEmail} marked verified in this preview flow.`,
      variant: 'success',
    });
  };

  const handleResend = () => {
    setResending(true);
    window.setTimeout(() => {
      setResending(false);
      notify({
        title: 'Verification email resent',
        description: 'Simulated resend — live SMTP connects via Express backend.',
        variant: 'info',
      });
    }, 550);
  };

  return (
    <AuthLayout>
      {verified ? (
        <div className="text-center py-2">
          <div className="w-12 h-12 rounded-2xl bg-success-50 text-success-600 ring-1 ring-inset ring-success-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h1 className="font-editorial text-2xl font-semibold text-ink">
            Email verified
          </h1>
          <p className="text-sm text-ink-muted mt-2 leading-relaxed">
            Your work email <span className="font-semibold text-ink">{stateEmail}</span> is
            ready. You can now sign in to access your organization workspace.
          </p>
          <Button className="mt-6 w-full" size="lg" onClick={() => navigate('/login')}>
            Continue to Sign In
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      ) : (
        <div>
          <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200 flex items-center justify-center mb-4">
            <MailCheck className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="font-editorial text-[26px] font-semibold text-ink tracking-tight">
              Verify your email
            </h1>
            <Badge variant="accent" size="xs">
              Required
            </Badge>
          </div>
          <p className="text-sm text-ink-muted leading-relaxed">
            We&apos;ve queued a 6-digit verification code for{' '}
            <span className="font-semibold text-ink">{stateEmail}</span>.
          </p>

          <form onSubmit={handleVerify} className="mt-6 space-y-5">
            <div className="grid grid-cols-6 gap-2 sm:gap-2.5" aria-label="6-digit verification code">
              {code.map((digit, idx) => (
                <input
                  key={idx}
                  id={`otp-${idx}`}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleDigit(idx, e.target.value)}
                  className="h-12 text-center font-display text-lg font-bold text-ink rounded-xl bg-surface-subtle border border-border focus:outline-none focus:bg-white focus:border-brand-600 focus:ring-4 focus:ring-brand-600/12 tabular-nums"
                  aria-label={`Digit ${idx + 1}`}
                />
              ))}
            </div>

            <Button type="submit" size="lg" className="w-full">
              Verify Email Address
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <div className="mt-5 flex items-center justify-between text-xs text-ink-muted pt-4 border-t border-border/80">
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:text-brand-800 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
              Resend code
            </button>
            <Link to="/login" className="font-medium hover:text-ink">
              Skip to Sign In
            </Link>
          </div>
          <p className="text-[11px] text-ink-muted mt-3">
            Sandbox preview: Enter any 6 digits to simulate email verification. Production
            token verification runs on Node.js + PostgreSQL.
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
