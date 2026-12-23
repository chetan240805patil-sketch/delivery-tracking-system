import { useToast } from '../hooks/useToast.js';

const styles = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-red-200 bg-red-50 text-red-900',
  info: 'border-blue-200 bg-white text-slate-900',
};

function Toaster() {
  const { toasts, removeToast } = useToast();

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto flex items-start justify-between gap-4 rounded-xl border px-4 py-3 text-sm shadow-lg ${styles[toast.type] || styles.info}`}
        >
          <p className="leading-5">{toast.message}</p>
          <button
            type="button"
            className="rounded-md px-1 text-lg leading-5 opacity-60 hover:opacity-100"
            aria-label="Dismiss notification"
            onClick={() => removeToast(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export default Toaster;
