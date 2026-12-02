import { Loader2 } from 'lucide-react';

const STYLES = {
  primary: 'bg-blue-700 hover:bg-blue-800 text-white border-transparent shadow-xs',
  navy: 'bg-slate-900 hover:bg-slate-800 text-white border-transparent shadow-xs',
  secondary: 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300 shadow-xs',
  danger: 'bg-rose-600 hover:bg-rose-700 text-white border-transparent shadow-xs',
  ghost: 'bg-transparent hover:bg-slate-100 text-slate-700 border-transparent',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-sm',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed ${
        STYLES[variant] || STYLES.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}
