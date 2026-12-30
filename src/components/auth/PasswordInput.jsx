import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import FormField, { inputClassName } from './FormField';

export default function PasswordInput({
  id,
  name,
  label = 'Password',
  value,
  onChange,
  placeholder = 'Enter your password',
  error,
  autoComplete = 'current-password',
  hint,
  className = '',
}) {
  const [visible, setVisible] = useState(false);

  return (
    <FormField
      id={id}
      label={label}
      error={error}
      hint={hint}
      icon={Lock}
      className={className}
    >
      <input
        id={id}
        name={name || id}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={inputClassName({
          hasError: Boolean(error),
          hasIcon: true,
          hasRightSlot: true,
        })}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </FormField>
  );
}
