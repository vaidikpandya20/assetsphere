import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  UserPlus,
  Mail,
  Phone,
  Globe,
  MapPin,
  User,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Lock,
} from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import FormField, { inputClassName } from '../components/auth/FormField';
import PasswordInput from '../components/auth/PasswordInput';
import PasswordStrength from '../components/auth/PasswordStrength';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { COMPANY_SIZE_OPTIONS, INDUSTRY_OPTIONS } from '../config/tenantStructure';
import {
  getSampleInvitationCodes,
  validateInvitationCode,
} from '../services/invitationService';
import { getRoleMeta } from '../config/roles';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[+\d][\d\s\-()]{6,18}$/;
const URL_PATTERN = /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(\/.*)?$/i;

const INITIAL_ORG = {
  name: '',
  email: '',
  industry: INDUSTRY_OPTIONS[0],
  companySize: COMPANY_SIZE_OPTIONS[2],
  country: 'India',
  state: '',
  city: '',
  website: '',
  contactNumber: '',
};

const INITIAL_OWNER = {
  fullName: '',
  workEmail: '',
  phoneNumber: '',
  password: '',
  confirmPassword: '',
};

const INITIAL_JOIN = {
  fullName: '',
  workEmail: '',
  phoneNumber: '',
  invitationCode: '',
  password: '',
  confirmPassword: '',
};

export default function Register() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'join' ? 'join' : 'create';

  const { registerOrganization, joinOrganization, isLoading } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState(initialMode);
  const [orgForm, setOrgForm] = useState(INITIAL_ORG);
  const [ownerForm, setOwnerForm] = useState(INITIAL_OWNER);
  const [joinForm, setJoinForm] = useState(INITIAL_JOIN);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [validatedInvite, setValidatedInvite] = useState(null);
  const [inviteError, setInviteError] = useState('');

  const sampleCodes = useMemo(() => getSampleInvitationCodes(), []);

  const clearError = (key) => {
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleValidateInvite = (overrideCode) => {
    const targetCode = overrideCode ?? joinForm.invitationCode;
    const res = validateInvitationCode(targetCode);
    if (!res.valid) {
      setValidatedInvite(null);
      setInviteError(res.reason);
      return null;
    }
    setValidatedInvite(res.invitation);
    setInviteError('');
    setErrors((prev) => ({ ...prev, invitationCode: undefined }));
    if (res.invitation.fullName && !joinForm.fullName) {
      setJoinForm((prev) => ({
        ...prev,
        invitationCode: targetCode.toUpperCase(),
        fullName: res.invitation.fullName,
        workEmail: prev.workEmail || res.invitation.email,
      }));
    } else if (overrideCode) {
      setJoinForm((prev) => ({
        ...prev,
        invitationCode: targetCode.toUpperCase(),
        workEmail: prev.workEmail || res.invitation.email,
      }));
    }
    return res.invitation;
  };

  const validateCreateOrg = () => {
    const next = {};
    if (!orgForm.name.trim()) next.orgName = 'Organization name is required.';
    if (!orgForm.email.trim()) {
      next.orgEmail = 'Organization email is required.';
    } else if (!EMAIL_PATTERN.test(orgForm.email.trim())) {
      next.orgEmail = 'Enter a valid organization email.';
    }
    if (!orgForm.industry) next.industry = 'Select an industry.';
    if (!orgForm.companySize) next.companySize = 'Select company size.';
    if (!orgForm.country.trim()) next.country = 'Country is required.';
    if (!orgForm.state.trim()) next.state = 'State / region is required.';
    if (!orgForm.city.trim()) next.city = 'City is required.';
    if (orgForm.website.trim() && !URL_PATTERN.test(orgForm.website.trim())) {
      next.website = 'Enter a valid website URL (e.g. https://company.com).';
    }
    if (!orgForm.contactNumber.trim()) {
      next.contactNumber = 'Contact number is required.';
    } else if (!PHONE_PATTERN.test(orgForm.contactNumber.trim())) {
      next.contactNumber = 'Enter a valid contact phone number.';
    }

    if (!ownerForm.fullName.trim()) next.ownerName = 'Owner full name is required.';
    if (!ownerForm.workEmail.trim()) {
      next.ownerEmail = 'Work email is required.';
    } else if (!EMAIL_PATTERN.test(ownerForm.workEmail.trim())) {
      next.ownerEmail = 'Enter a valid work email.';
    }
    if (!ownerForm.phoneNumber.trim()) {
      next.ownerPhone = 'Phone number is required.';
    } else if (!PHONE_PATTERN.test(ownerForm.phoneNumber.trim())) {
      next.ownerPhone = 'Enter a valid phone number.';
    }
    if (!ownerForm.password || ownerForm.password.length < 8) {
      next.ownerPassword = 'Password must be at least 8 characters.';
    }
    if (ownerForm.confirmPassword !== ownerForm.password) {
      next.ownerConfirm = 'Passwords do not match.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const validateJoinOrg = () => {
    const next = {};
    if (!joinForm.fullName.trim()) next.joinName = 'Full name is required.';
    if (!joinForm.workEmail.trim()) {
      next.joinEmail = 'Work email is required.';
    } else if (!EMAIL_PATTERN.test(joinForm.workEmail.trim())) {
      next.joinEmail = 'Enter a valid work email.';
    }
    if (!joinForm.phoneNumber.trim()) {
      next.joinPhone = 'Phone number is required.';
    } else if (!PHONE_PATTERN.test(joinForm.phoneNumber.trim())) {
      next.joinPhone = 'Enter a valid phone number.';
    }

    const validInvite = handleValidateInvite();
    if (!validInvite) {
      next.invitationCode = 'Enter a valid active invitation code.';
    } else if (
      joinForm.workEmail.trim() &&
      joinForm.workEmail.trim().toLowerCase() !== validInvite.email.toLowerCase()
    ) {
      next.joinEmail = `Invitation code is issued for ${validInvite.email}.`;
    }

    if (!joinForm.password || joinForm.password.length < 8) {
      next.joinPassword = 'Password must be at least 8 characters.';
    }
    if (joinForm.confirmPassword !== joinForm.password) {
      next.joinConfirm = 'Passwords do not match.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validateCreateOrg()) return;

    try {
      const result = await registerOrganization({
        organization: orgForm,
        owner: ownerForm,
      });
      notify({
        title: 'Organization registered',
        description: `${result.organization.name} created with you as Organization Owner.`,
        variant: 'success',
      });
      navigate('/registration-success', { state: { result } });
    } catch (error) {
      setFormError(error?.message || 'Unable to register organization.');
    }
  };

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validateJoinOrg()) return;

    try {
      const result = await joinOrganization({
        code: joinForm.invitationCode,
        fullName: joinForm.fullName,
        workEmail: joinForm.workEmail,
        phoneNumber: joinForm.phoneNumber,
      });
      notify({
        title: 'Invitation accepted',
        description: `Joined ${result.organization.name} as ${getRoleMeta(result.user.role).label}.`,
        variant: 'success',
      });
      navigate('/registration-success', { state: { result } });
    } catch (error) {
      setFormError(error?.message || 'Unable to accept invitation.');
    }
  };

  return (
    <AuthLayout
      wide
      topRight={
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span className="hidden sm:inline">Already registered?</span>
          <Link
            to="/login"
            className="font-semibold text-brand-700 hover:text-brand-800 px-3 py-1.5 rounded-lg hover:bg-sage/60 transition-colors"
          >
            Sign In
          </Link>
        </div>
      }
    >
      {/* Header */}
      <div className="mb-6">
        <Badge variant="green" size="xs" dot className="mb-2.5">
          Multi-Tenant Onboarding
        </Badge>
        <h1 className="font-editorial text-[28px] sm:text-[32px] font-semibold text-ink tracking-tight leading-tight">
          Create your AssetSphere account
        </h1>
        <p className="text-sm text-ink-muted mt-1.5">
          Set up a new independent organization workspace or join an existing team with an
          administrator invitation code.
        </p>
      </div>

      {/* Mode Switcher */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-7"
        role="tablist"
        aria-label="Registration type"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'create'}
          onClick={() => {
            setMode('create');
            setErrors({});
            setFormError('');
          }}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
            mode === 'create'
              ? 'bg-brand-50/80 border-brand-600 ring-1 ring-brand-600/30 shadow-xs'
              : 'bg-surface-subtle/60 border-border hover:border-border-strong'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                mode === 'create'
                  ? 'bg-brand-600 text-[#FAF9F4]'
                  : 'bg-white text-ink-secondary border border-border'
              }`}
            >
              <Building2 className="w-4 h-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">Create a New Organization</p>
              <p className="text-[11.5px] text-ink-muted">Become the Organization Owner</p>
            </div>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'join'}
          onClick={() => {
            setMode('join');
            setErrors({});
            setFormError('');
          }}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
            mode === 'join'
              ? 'bg-brand-50/80 border-brand-600 ring-1 ring-brand-600/30 shadow-xs'
              : 'bg-surface-subtle/60 border-border hover:border-border-strong'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                mode === 'join'
                  ? 'bg-brand-600 text-[#FAF9F4]'
                  : 'bg-white text-ink-secondary border border-border'
              }`}
            >
              <UserPlus className="w-4 h-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">Join Existing Organization</p>
              <p className="text-[11.5px] text-ink-muted">Requires an invitation code</p>
            </div>
          </div>
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl bg-danger-50 border border-danger-100 px-3.5 py-3 text-xs text-danger-700"
        >
          <AlertCircle className="w-4 h-4 text-danger-600 shrink-0 mt-0.5" />
          <p>{formError}</p>
        </div>
      )}

      {/* A. CREATE NEW ORGANIZATION */}
      {mode === 'create' ? (
        <form onSubmit={handleCreateSubmit} noValidate className="space-y-6">
          {/* Organization Details */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h2 className="text-sm font-semibold text-ink">Organization Details</h2>
              <span className="text-[11px] text-ink-muted">Isolated tenant identity</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                id="org-name"
                label="Organization Name"
                error={errors.orgName}
                icon={Building2}
              >
                <input
                  id="org-name"
                  type="text"
                  value={orgForm.name}
                  onChange={(e) => {
                    setOrgForm({ ...orgForm, name: e.target.value });
                    clearError('orgName');
                  }}
                  placeholder="Greenleaf Systems Pvt. Ltd."
                  className={inputClassName({ hasError: Boolean(errors.orgName) })}
                />
              </FormField>

              <FormField
                id="org-email"
                label="Organization Email"
                error={errors.orgEmail}
                icon={Mail}
              >
                <input
                  id="org-email"
                  type="email"
                  value={orgForm.email}
                  onChange={(e) => {
                    setOrgForm({ ...orgForm, email: e.target.value });
                    clearError('orgEmail');
                  }}
                  placeholder="ops@company.com"
                  className={inputClassName({ hasError: Boolean(errors.orgEmail) })}
                />
              </FormField>

              <FormField id="org-industry" label="Industry" error={errors.industry}>
                <select
                  id="org-industry"
                  value={orgForm.industry}
                  onChange={(e) => setOrgForm({ ...orgForm, industry: e.target.value })}
                  className={inputClassName({ hasError: Boolean(errors.industry), hasIcon: false })}
                >
                  {INDUSTRY_OPTIONS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="org-size" label="Company Size" error={errors.companySize}>
                <select
                  id="org-size"
                  value={orgForm.companySize}
                  onChange={(e) => setOrgForm({ ...orgForm, companySize: e.target.value })}
                  className={inputClassName({ hasError: Boolean(errors.companySize), hasIcon: false })}
                >
                  {COMPANY_SIZE_OPTIONS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="org-country" label="Country" error={errors.country} icon={MapPin}>
                <input
                  id="org-country"
                  type="text"
                  value={orgForm.country}
                  onChange={(e) => {
                    setOrgForm({ ...orgForm, country: e.target.value });
                    clearError('country');
                  }}
                  placeholder="India"
                  className={inputClassName({ hasError: Boolean(errors.country) })}
                />
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField id="org-state" label="State" error={errors.state}>
                  <input
                    id="org-state"
                    type="text"
                    value={orgForm.state}
                    onChange={(e) => {
                      setOrgForm({ ...orgForm, state: e.target.value });
                      clearError('state');
                    }}
                    placeholder="Karnataka"
                    className={inputClassName({ hasError: Boolean(errors.state), hasIcon: false })}
                  />
                </FormField>
                <FormField id="org-city" label="City" error={errors.city}>
                  <input
                    id="org-city"
                    type="text"
                    value={orgForm.city}
                    onChange={(e) => {
                      setOrgForm({ ...orgForm, city: e.target.value });
                      clearError('city');
                    }}
                    placeholder="Bengaluru"
                    className={inputClassName({ hasError: Boolean(errors.city), hasIcon: false })}
                  />
                </FormField>
              </div>

              <FormField
                id="org-website"
                label="Website"
                optional
                error={errors.website}
                icon={Globe}
              >
                <input
                  id="org-website"
                  type="url"
                  value={orgForm.website}
                  onChange={(e) => {
                    setOrgForm({ ...orgForm, website: e.target.value });
                    clearError('website');
                  }}
                  placeholder="https://company.com"
                  className={inputClassName({ hasError: Boolean(errors.website) })}
                />
              </FormField>

              <FormField
                id="org-phone"
                label="Contact Number"
                error={errors.contactNumber}
                icon={Phone}
              >
                <input
                  id="org-phone"
                  type="tel"
                  value={orgForm.contactNumber}
                  onChange={(e) => {
                    setOrgForm({ ...orgForm, contactNumber: e.target.value });
                    clearError('contactNumber');
                  }}
                  placeholder="+91 80 4120 8840"
                  className={inputClassName({ hasError: Boolean(errors.contactNumber) })}
                />
              </FormField>
            </div>
          </div>

          {/* Owner Account Details */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
              <h2 className="text-sm font-semibold text-ink">Owner Account Details</h2>
              <Badge variant="green" size="xs" dot>
                Auto-assigned: Organization Owner
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                id="owner-name"
                label="Full Name"
                error={errors.ownerName}
                icon={User}
              >
                <input
                  id="owner-name"
                  type="text"
                  value={ownerForm.fullName}
                  onChange={(e) => {
                    setOwnerForm({ ...ownerForm, fullName: e.target.value });
                    clearError('ownerName');
                  }}
                  placeholder="Full name"
                  className={inputClassName({ hasError: Boolean(errors.ownerName) })}
                />
              </FormField>

              <FormField
                id="owner-email"
                label="Work Email"
                error={errors.ownerEmail}
                icon={Mail}
              >
                <input
                  id="owner-email"
                  type="email"
                  value={ownerForm.workEmail}
                  onChange={(e) => {
                    setOwnerForm({ ...ownerForm, workEmail: e.target.value });
                    clearError('ownerEmail');
                  }}
                  placeholder="you@company.com"
                  className={inputClassName({ hasError: Boolean(errors.ownerEmail) })}
                />
              </FormField>

              <FormField
                id="owner-phone"
                label="Phone Number"
                error={errors.ownerPhone}
                icon={Phone}
              >
                <input
                  id="owner-phone"
                  type="tel"
                  value={ownerForm.phoneNumber}
                  onChange={(e) => {
                    setOwnerForm({ ...ownerForm, phoneNumber: e.target.value });
                    clearError('ownerPhone');
                  }}
                  placeholder="+91 98765 43210"
                  className={inputClassName({ hasError: Boolean(errors.ownerPhone) })}
                />
              </FormField>

              <div className="hidden md:flex items-end pb-1">
                <p className="text-[11.5px] text-ink-muted flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-brand-600 shrink-0" />
                  Passwords are never stored in browser storage.
                </p>
              </div>

              <div>
                <PasswordInput
                  id="owner-password"
                  label="Password"
                  autoComplete="new-password"
                  value={ownerForm.password}
                  onChange={(e) => {
                    setOwnerForm({ ...ownerForm, password: e.target.value });
                    clearError('ownerPassword');
                  }}
                  placeholder="Minimum 8 characters"
                  error={errors.ownerPassword}
                />
                <PasswordStrength password={ownerForm.password} />
              </div>

              <PasswordInput
                id="owner-confirm"
                label="Confirm Password"
                autoComplete="new-password"
                value={ownerForm.confirmPassword}
                onChange={(e) => {
                  setOwnerForm({ ...ownerForm, confirmPassword: e.target.value });
                  clearError('ownerConfirm');
                }}
                placeholder="Re-enter password"
                error={errors.ownerConfirm}
              />
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border">
            <p className="text-[11.5px] text-ink-muted">
              By creating an organization, you will be provisioned as{' '}
              <span className="font-semibold text-ink">Organization Owner</span>.
            </p>
            <Button type="submit" size="lg" loading={isLoading} className="sm:min-w-[230px]">
              Create Organization
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </div>
        </form>
      ) : (
        /* B. JOIN EXISTING ORGANIZATION */
        <form onSubmit={handleJoinSubmit} noValidate className="space-y-5">
          {/* Invitation Code Verification Block */}
          <div className="rounded-2xl bg-surface-subtle border border-border p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-accent-500" />
                Organization Invitation Code
              </p>
              <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                <Lock className="w-3 h-3" /> Role assigned by admin
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="join-code"
                type="text"
                value={joinForm.invitationCode}
                onChange={(e) => {
                  setJoinForm({ ...joinForm, invitationCode: e.target.value.toUpperCase() });
                  setValidatedInvite(null);
                  setInviteError('');
                  clearError('invitationCode');
                }}
                placeholder="e.g. AS-MTS-HR27"
                className={`${inputClassName({
                  hasError: Boolean(errors.invitationCode || inviteError),
                  hasIcon: false,
                })} font-mono uppercase tracking-wider flex-1`}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleValidateInvite()}
                className="shrink-0 h-10"
              >
                Validate Code
              </Button>
            </div>

            {(errors.invitationCode || inviteError) && (
              <p className="text-[11.5px] text-danger-600 flex items-center gap-1" role="alert">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {inviteError || errors.invitationCode}
              </p>
            )}

            {validatedInvite && (
              <div className="rounded-xl bg-success-50 border border-success-100 p-3.5 flex flex-wrap items-center justify-between gap-3 animate-fade-in">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-success-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold text-ink">
                      {validatedInvite.organizationName}
                    </p>
                    <p className="text-ink-secondary mt-0.5">
                      {validatedInvite.branch} · {validatedInvite.department} · Issued for{' '}
                      <span className="font-medium">{validatedInvite.email}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Lock className="w-3 h-3 text-success-700" />
                  <Badge variant={getRoleMeta(validatedInvite.role).badgeVariant} size="xs">
                    Assigned: {getRoleMeta(validatedInvite.role).label}
                  </Badge>
                </div>
              </div>
            )}

            {sampleCodes.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                <span>Sandbox test codes:</span>
                {sampleCodes.map((sc) => (
                  <button
                    key={sc.code}
                    type="button"
                    onClick={() => handleValidateInvite(sc.code)}
                    className="font-mono px-2 py-0.5 rounded-md bg-white border border-border hover:border-brand-600 hover:text-brand-700 transition-colors cursor-pointer"
                    title={`${sc.organizationName} (${getRoleMeta(sc.role).label})`}
                  >
                    {sc.code}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              id="join-name"
              label="Full Name"
              error={errors.joinName}
              icon={User}
            >
              <input
                id="join-name"
                type="text"
                value={joinForm.fullName}
                onChange={(e) => {
                  setJoinForm({ ...joinForm, fullName: e.target.value });
                  clearError('joinName');
                }}
                placeholder="Your full name"
                className={inputClassName({ hasError: Boolean(errors.joinName) })}
              />
            </FormField>

            <FormField
              id="join-email"
              label="Work Email"
              error={errors.joinEmail}
              icon={Mail}
            >
              <input
                id="join-email"
                type="email"
                value={joinForm.workEmail}
                onChange={(e) => {
                  setJoinForm({ ...joinForm, workEmail: e.target.value });
                  clearError('joinEmail');
                }}
                placeholder="name@organization.com"
                className={inputClassName({ hasError: Boolean(errors.joinEmail) })}
              />
            </FormField>

            <FormField
              id="join-phone"
              label="Phone Number"
              error={errors.joinPhone}
              icon={Phone}
            >
              <input
                id="join-phone"
                type="tel"
                value={joinForm.phoneNumber}
                onChange={(e) => {
                  setJoinForm({ ...joinForm, phoneNumber: e.target.value });
                  clearError('joinPhone');
                }}
                placeholder="+91 98765 43210"
                className={inputClassName({ hasError: Boolean(errors.joinPhone) })}
              />
            </FormField>

            <FormField id="join-role-locked" label="Assigned Role (Read-Only)" icon={Lock}>
              <input
                id="join-role-locked"
                type="text"
                readOnly
                disabled
                value={
                  validatedInvite
                    ? getRoleMeta(validatedInvite.role).label
                    : 'Assigned by organization admin'
                }
                className={`${inputClassName({ hasIcon: true })} bg-surface-subtle text-ink-secondary cursor-not-allowed`}
              />
            </FormField>

            <div>
              <PasswordInput
                id="join-password"
                label="Password"
                autoComplete="new-password"
                value={joinForm.password}
                onChange={(e) => {
                  setJoinForm({ ...joinForm, password: e.target.value });
                  clearError('joinPassword');
                }}
                placeholder="Minimum 8 characters"
                error={errors.joinPassword}
              />
              <PasswordStrength password={joinForm.password} />
            </div>

            <PasswordInput
              id="join-confirm"
              label="Confirm Password"
              autoComplete="new-password"
              value={joinForm.confirmPassword}
              onChange={(e) => {
                setJoinForm({ ...joinForm, confirmPassword: e.target.value });
                clearError('joinConfirm');
              }}
              placeholder="Re-enter password"
              error={errors.joinConfirm}
            />
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border">
            <p className="text-[11.5px] text-ink-muted">
              Users cannot assign or elevate their own role during registration.
            </p>
            <Button type="submit" size="lg" loading={isLoading} className="sm:min-w-[230px]">
              Join Organization
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
