import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  KeyRound,
  Building2,
  MapPin,
  Users,
  Lock,
  CheckCircle2,
  AlertCircle,
  User,
  Phone,
  ArrowRight,
} from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import FormField, { inputClassName } from '../components/auth/FormField';
import PasswordInput from '../components/auth/PasswordInput';
import PasswordStrength from '../components/auth/PasswordStrength';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import {
  getSampleInvitationCodes,
  validateInvitationCode,
} from '../services/invitationService';
import { getRoleMeta } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { joinOrganization, isLoading } = useAuth();
  const { notify } = useToast();

  const initialCode = searchParams.get('code') || '';
  const initialToken = searchParams.get('token') || null;

  const [code, setCode] = useState(initialCode);
  const [invitation, setInvitation] = useState(null);
  const [codeError, setCodeError] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});

  const samples = getSampleInvitationCodes();

  const runValidation = (targetCode, token = null) => {
    const res = validateInvitationCode(targetCode, token);
    if (!res.valid) {
      setInvitation(null);
      setCodeError(res.reason);
      return;
    }
    setInvitation(res.invitation);
    setCodeError('');
    setCode(res.invitation.code);
    setFullName((prev) => prev || res.invitation.fullName || '');
  };

  useEffect(() => {
    if (initialCode) {
      runValidation(initialCode, initialToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode, initialToken]);

  const handleAccept = async (e) => {
    e.preventDefault();
    const next = {};
    if (!fullName.trim()) next.fullName = 'Full name is required.';
    if (!phoneNumber.trim()) next.phoneNumber = 'Phone number is required.';
    if (!password || password.length < 8) next.password = 'Password must be at least 8 characters.';
    if (confirmPassword !== password) next.confirmPassword = 'Passwords do not match.';

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    try {
      const result = await joinOrganization({
        code: invitation.code,
        fullName,
        workEmail: invitation.email,
        phoneNumber,
      });
      notify({
        title: 'Invitation accepted',
        description: `Welcome to ${result.organization.name}.`,
        variant: 'success',
      });
      navigate('/registration-success', { state: { result } });
    } catch (err) {
      setCodeError(err?.message || 'Could not accept invitation.');
    }
  };

  return (
    <AuthLayout wide={Boolean(invitation)}>
      <div className="mb-5">
        <div className="w-11 h-11 rounded-2xl bg-accent-50 text-accent-600 ring-1 ring-inset ring-accent-200/70 flex items-center justify-center mb-3.5">
          <KeyRound className="w-5 h-5" />
        </div>
        <h1 className="font-editorial text-[26px] font-semibold text-ink tracking-tight">
          Accept organization invitation
        </h1>
        <p className="text-sm text-ink-muted mt-1 leading-relaxed">
          Enter the invitation code sent by your administrator. Your assigned role, branch, and
          department are locked by organization policy.
        </p>
      </div>

      {!invitation ? (
        <div className="space-y-4">
          <FormField id="accept-code" label="Invitation Code" error={codeError} icon={KeyRound}>
            <input
              id="accept-code"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (codeError) setCodeError('');
              }}
              placeholder="AS-MTS-HR27"
              className={`${inputClassName({ hasError: Boolean(codeError) })} font-mono uppercase tracking-wider`}
            />
          </FormField>

          <Button size="lg" className="w-full" onClick={() => runValidation(code)}>
            Verify Invitation
            <ArrowRight className="w-4 h-4" />
          </Button>

          {samples.length > 0 && (
            <div className="rounded-xl bg-surface-subtle border border-border p-3.5 text-[11.5px] text-ink-muted">
              <p className="font-semibold text-ink-secondary mb-2">
                Active sandbox invitation codes:
              </p>
              <div className="flex flex-wrap gap-2">
                {samples.map((s) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => runValidation(s.code)}
                    className="font-mono px-2.5 py-1 rounded-lg bg-white border border-border hover:border-brand-600 hover:text-brand-700 transition-colors cursor-pointer"
                  >
                    {s.code} · {getRoleMeta(s.role).shortLabel}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-center text-xs text-ink-muted pt-2">
            Need to register a brand new organization?{' '}
            <Link to="/register" className="font-semibold text-brand-700 hover:underline">
              Create Organization
            </Link>
          </p>
        </div>
      ) : (
        <form onSubmit={handleAccept} noValidate className="space-y-5">
          {/* Locked Invitation Summary */}
          <div className="rounded-2xl bg-brand-50/75 border border-brand-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-ink-muted inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> Organization
              </span>
              <p className="font-semibold text-ink mt-0.5">{invitation.organizationName}</p>
            </div>
            <div>
              <span className="text-ink-muted inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Branch
              </span>
              <p className="font-semibold text-ink mt-0.5">{invitation.branch}</p>
            </div>
            <div>
              <span className="text-ink-muted inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> Department
              </span>
              <p className="font-semibold text-ink mt-0.5">{invitation.department}</p>
            </div>
            <div>
              <span className="text-ink-muted inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" /> Locked Role
              </span>
              <div className="mt-0.5">
                <Badge variant={getRoleMeta(invitation.role).badgeVariant} size="xs">
                  {getRoleMeta(invitation.role).label}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-success-700 bg-success-50 border border-success-100 px-3.5 py-2.5 rounded-xl">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Valid invitation for <strong className="font-semibold">{invitation.email}</strong>.
              Invited by {invitation.invitedBy}.
            </span>
          </div>

          {codeError && (
            <div className="flex items-center gap-2 text-xs text-danger-700 bg-danger-50 border border-danger-100 px-3.5 py-2.5 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{codeError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField id="inv-name" label="Full Name" error={errors.fullName} icon={User}>
              <input
                id="inv-name"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setErrors((p) => ({ ...p, fullName: undefined }));
                }}
                placeholder="Your full name"
                className={inputClassName({ hasError: Boolean(errors.fullName) })}
              />
            </FormField>

            <FormField id="inv-phone" label="Phone Number" error={errors.phoneNumber} icon={Phone}>
              <input
                id="inv-phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => {
                  setPhoneNumber(e.target.value);
                  setErrors((p) => ({ ...p, phoneNumber: undefined }));
                }}
                placeholder="+91 98765 43210"
                className={inputClassName({ hasError: Boolean(errors.phoneNumber) })}
              />
            </FormField>

            <div>
              <PasswordInput
                id="inv-password"
                label="Create Password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors((p) => ({ ...p, password: undefined }));
                }}
                placeholder="Minimum 8 characters"
                error={errors.password}
              />
              <PasswordStrength password={password} />
            </div>

            <PasswordInput
              id="inv-confirm"
              label="Confirm Password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setErrors((p) => ({ ...p, confirmPassword: undefined }));
              }}
              placeholder="Re-enter password"
              error={errors.confirmPassword}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
            <button
              type="button"
              onClick={() => {
                setInvitation(null);
                setCode('');
              }}
              className="text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
            >
              Use a different code
            </button>
            <Button type="submit" size="lg" loading={isLoading}>
              Accept &amp; Join Workspace
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
