import { useState } from 'react';
import { ShieldAlert, ArrowRight, LogOut } from 'lucide-react';
import AuthLayout from './AuthLayout';
import PasswordInput from './PasswordInput';
import PasswordStrength from './PasswordStrength';
import Button from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function ForcePasswordChange() {
  const { user, changePassword, logout, isLoading } = useAuth();
  const { notify } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!currentPassword) {
      setError('Enter your initial/current password.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    try {
      await changePassword({ currentPassword, newPassword, confirmPassword });
      notify({
        title: 'Password updated',
        description: 'Your account is now secured with your new password.',
        variant: 'success',
      });
    } catch (err) {
      setError(err?.message || 'Could not update password.');
    }
  };

  return (
    <AuthLayout>
      <div className="w-12 h-12 rounded-2xl bg-warning-50 text-warning-600 ring-1 ring-inset ring-warning-100 flex items-center justify-center mb-4">
        <ShieldAlert className="w-6 h-6" />
      </div>
      <h1 className="font-editorial text-[26px] font-semibold text-ink tracking-tight">
        Change initial password
      </h1>
      <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
        Hi <strong className="text-ink">{user?.fullName || user?.name}</strong>. For platform
        security, please replace your initial seeded password before accessing AssetSphere.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl bg-danger-50 border border-danger-100 px-3.5 py-2.5 text-xs text-danger-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <PasswordInput
          id="force-current-pw"
          label="Current / Initial Password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder="Enter current password"
        />
        <div>
          <PasswordInput
            id="force-new-pw"
            label="New Password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 8 characters"
          />
          <PasswordStrength password={newPassword} />
        </div>
        <PasswordInput
          id="force-confirm-pw"
          label="Confirm New Password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter new password"
        />

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Button type="submit" size="lg" className="flex-1" loading={isLoading}>
            Update Password
            {!isLoading && <ArrowRight className="w-4 h-4" />}
          </Button>
          <Button type="button" variant="secondary" size="lg" onClick={logout}>
            <LogOut className="w-4 h-4" />
            Sign out
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
