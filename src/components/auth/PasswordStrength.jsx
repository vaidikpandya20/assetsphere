export function evaluatePasswordStrength(password = '') {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (!password) return { score: 0, label: '', color: 'bg-border' };
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-danger-600' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-warning-600' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-brand-500' };
  return { score: 4, label: 'Strong', color: 'bg-success-600' };
}

export default function PasswordStrength({ password }) {
  if (!password) return null;
  const { score, label, color } = evaluatePasswordStrength(password);

  return (
    <div className="mt-1.5 space-y-1">
      <div className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1 rounded-full transition-colors ${
              step <= score ? color : 'bg-border'
            }`}
          />
        ))}
      </div>
      <p className="text-[11px] text-ink-muted">
        Strength: <span className="font-semibold text-ink-secondary">{label}</span> · Use 8+
        chars with uppercase, number &amp; symbol
      </p>
    </div>
  );
}
