function Spinner({ label = 'Loading', className = '' }) {
  return (
    <div role="status" className={`inline-flex items-center gap-3 text-sm text-slate-500 ${className}`}>
      <span className="size-5 animate-spin rounded-full border-2 border-blue-600 border-r-transparent" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export default Spinner;
