/** 6-digit authenticator code field (lets phones offer the code from the app or an SMS). */
export default function CodeInput({ id, value, onChange, autoFocus = false }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        6-digit code
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        className="field text-center font-display text-2xl tracking-[0.5em]"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        autoFocus={autoFocus}
        required
      />
    </div>
  )
}
