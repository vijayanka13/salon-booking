import { forwardRef, useEffect } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { cn } from '../../lib/utils';

/* ---------- Button ---------- */
const variants = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 focus-visible:ring-brand-500',
  secondary: 'bg-white text-stone-800 border border-stone-300 hover:bg-stone-100 focus-visible:ring-stone-400',
  ghost: 'text-stone-700 hover:bg-stone-100 focus-visible:ring-stone-400',
  danger: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-500',
};
const sizes = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-11 px-6 text-base' };

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, className, children, disabled, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});

/* ---------- Form fields ---------- */
export const Label = ({ className, ...props }) => (
  <label className={cn('mb-1.5 block text-sm font-medium text-stone-700', className)} {...props} />
);

const fieldBase =
  'w-full rounded-lg border bg-white px-3 text-sm shadow-sm transition-colors placeholder:text-stone-400 ' +
  'focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 disabled:bg-stone-100';

export const Input = forwardRef(function Input({ className, error, ...props }, ref) {
  return (
    <input
      ref={ref}
      aria-invalid={!!error}
      className={cn(fieldBase, 'h-10', error ? 'border-red-400' : 'border-stone-300', className)}
      {...props}
    />
  );
});

export const Textarea = forwardRef(function Textarea({ className, error, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      aria-invalid={!!error}
      className={cn(fieldBase, 'py-2', error ? 'border-red-400' : 'border-stone-300', className)}
      {...props}
    />
  );
});

export const Select = forwardRef(function Select({ className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(fieldBase, 'h-10 border-stone-300 pr-8', className)} {...props}>
      {children}
    </select>
  );
});

export const Field = ({ label, htmlFor, error, hint, children }) => (
  <div>
    {label && <Label htmlFor={htmlFor}>{label}</Label>}
    {children}
    {error ? (
      <p className="mt-1 text-xs text-red-600">{error}</p>
    ) : (
      hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>
    )}
  </div>
);

/* ---------- Card ---------- */
export const Card = ({ className, ...props }) => (
  <div className={cn('rounded-xl border border-stone-200 bg-white shadow-sm', className)} {...props} />
);
export const CardHeader = ({ className, ...props }) => <div className={cn('p-5 pb-0', className)} {...props} />;
export const CardTitle = ({ className, ...props }) => (
  <h3 className={cn('text-lg font-semibold text-stone-900', className)} {...props} />
);
export const CardContent = ({ className, ...props }) => <div className={cn('p-5', className)} {...props} />;

/* ---------- Badge ---------- */
const badgeTones = {
  booked: 'bg-sky-50 text-sky-700 ring-sky-200',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  cancelled: 'bg-stone-100 text-stone-600 ring-stone-200',
  'no-show': 'bg-amber-50 text-amber-800 ring-amber-200',
  neutral: 'bg-stone-100 text-stone-700 ring-stone-200',
  brand: 'bg-brand-50 text-brand-700 ring-brand-200',
};
export const Badge = ({ tone = 'neutral', className, children }) => (
  <span
    className={cn(
      'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset',
      badgeTones[tone] || badgeTones.neutral,
      className
    )}
  >
    {children}
  </span>
);

/* ---------- Feedback ---------- */
export const Spinner = ({ className, label = 'Loading…' }) => (
  <div className={cn('flex items-center justify-center gap-2 py-10 text-stone-500', className)} role="status">
    <Loader2 className="h-5 w-5 animate-spin" />
    <span className="text-sm">{label}</span>
  </div>
);

export const ErrorAlert = ({ message, onRetry, className }) =>
  message ? (
    <div
      role="alert"
      className={cn('flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800', className)}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">{message}</div>
      {onRetry && (
        <button onClick={onRetry} className="font-medium underline underline-offset-2">
          Retry
        </button>
      )}
    </div>
  ) : null;

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
    {Icon && <Icon className="mb-3 h-8 w-8 text-stone-400" />}
    <p className="font-medium text-stone-800">{title}</p>
    {description && <p className="mt-1 max-w-sm text-sm text-stone-500">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-stone-900/50" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative w-full rounded-t-2xl bg-white shadow-xl sm:rounded-2xl',
          size === 'sm' ? 'sm:max-w-sm' : 'sm:max-w-lg'
        )}
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <h2 className="text-base font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-stone-500 hover:bg-stone-100" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-stone-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', variant = 'danger', loading, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Keep
          </Button>
          <Button variant={variant} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone-600">{message}</p>
    </Modal>
  );
}

/* ---------- Pagination ---------- */
export function Pagination({ meta, onPageChange }) {
  if (!meta || meta.totalPages <= 1) return null;
  const { page, totalPages, total, limit } = meta;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-sm text-stone-500">
        Showing <span className="font-medium text-stone-800">{from}–{to}</span> of{' '}
        <span className="font-medium text-stone-800">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="h-4 w-4" /> Prev
        </Button>
        <span className="text-sm text-stone-600">
          Page {page} of {totalPages}
        </span>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export const PageHeader = ({ title, description, actions }) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900">{title}</h1>
      {description && <p className="mt-1 text-sm text-stone-500">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);
