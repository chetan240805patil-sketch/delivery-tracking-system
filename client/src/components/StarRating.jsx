// Reusable interactive or read-only five-star rating display.
function StarRating({ value = 0, onChange, disabled = false, label = 'Rate this order' }) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((rating) => (
        <button
          key={rating}
          type="button"
          disabled={disabled}
          aria-label={`${rating} ${rating === 1 ? 'star' : 'stars'}`}
          aria-pressed={rating === value}
          onClick={() => onChange?.(rating)}
          className={`rounded-md p-1 text-2xl leading-none transition-colors disabled:cursor-default ${rating <= value ? 'text-amber-400' : 'text-slate-300'} ${disabled ? '' : 'hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'}`}
        >
          <span aria-hidden="true">★</span>
        </button>
      ))}
    </div>
  );
}

export default StarRating;
