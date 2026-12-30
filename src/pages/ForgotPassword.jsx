import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle2, ArrowRight } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import FormField, { inputClassName } from '../components/auth/FormField';
import Button from '../components/ui/Button';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your work email address.');
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setLoading(true);
    // Production integration: await requestPasswordResetWithBackend(email.trim());
    window.setTimeout(() => {
      setLoading(false);
      setSent(true);
    }, 550);
  };

  return (
    <AuthLayout>
      {sent ? (
        <div className="text-center py-2">
          <div className="w-12 h-12 rounded-2xl bg-success-50 text-success-600 ring-1 ring-inset ring-success-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h1 className="font-editorial text-2xl font-semibold text-ink">
            Check your inbox
          </h1>
          <p className="text-sm text-ink-muted mt-2 leading-relaxed">
            If an account exists for <span className="font-semibold text-ink">{email}</span>,
            password reset instructions will be dispatched once the backend mail service is
            connected.
          </p>
          <p className="text-[11.5px] text-ink-muted mt-3 bg-surface-subtle border border-border rounded-xl px-3.5 py-2.5">
            Sandbox notice: No email was transmitted in this local preview.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-2.5 justify-center">
            <Link to="/login" className="w-full sm:w-auto">
              <Button className="w-full">
                <ArrowLeft className="w-4 h-4" />
                Back to Sign In
              </Button>
            </Link>
            <Button variant="secondary" onClick={() => setSent(false)}>
              Try another email
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <h1 className="font-editorial text-[26px] font-semibold text-ink tracking-tight">
            Reset your password
          </h1>
          <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
            Enter your registered work email address and we&apos;ll prepare a secure recovery
            link.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <FormField id="forgot-email" label="Work email" error={error} icon={Mail}>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="name@organization.com"
                autoComplete="email"
                className={inputClassName({ hasError: Boolean(error) })}
              />
            </FormField>

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Send Recovery Link
              {!loading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-border/80 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Sign In
            </Link>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
