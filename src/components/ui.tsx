import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

export function Card({ children }: { children: ReactNode }) {
  return <div className="card">{children}</div>;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'alt' | 'danger';
}

export function Button({ variant = 'primary', className, ...rest }: ButtonProps) {
  const cls = ['btn', variant === 'alt' ? 'alt' : '', variant === 'danger' ? 'del' : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return <button className={cls} {...rest} />;
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function TextField({ label, ...rest }: TextFieldProps) {
  return (
    <label className="field">
      {label}
      <input {...rest} />
    </label>
  );
}
