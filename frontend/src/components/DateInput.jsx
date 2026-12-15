// A date field that looks the same on every phone. iPhone Safari draws an
// empty date input as a blank (sometimes collapsed) box, so when there is no
// value we show "Pick a date" ourselves, and a calendar icon always sits on
// the right. Tapping anywhere opens the system date picker.
export default function DateInput({ value, onChange, className = 'input', placeholder = 'Pick a date', ...rest }) {
  const empty = !value
  return (
    <span className="date-field relative block">
      <input type="date" value={value} onChange={onChange}
        className={`peer pr-12 ${className} ${empty ? 'text-transparent focus:text-primary' : ''}`} {...rest} />
      {empty && (
        <span className="pointer-events-none absolute inset-y-0 left-5 flex items-center text-base text-muted/80 peer-focus:hidden">{placeholder}</span>
      )}
      <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute right-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" />
      </svg>
    </span>
  )
}
