function EmptyState({ title, description, children }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-600">
        <span className="text-xl" aria-hidden="true">⌁</span>
      </div>
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {description && <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{description}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

export default EmptyState;
