import { useId, useState } from "react";

// Shared form fields for the sign-in / sign-up pop-up. Built from your theme
// tokens (ink / navy / ivory / gold), so they follow the light and dark themes.

const base =
  "h-11 w-full rounded-xl border bg-ink px-4 text-[15px] text-ivory caret-gold-500 outline-none transition placeholder:text-ivory/35 focus:ring-4";
const okStyle = "border-navy-700 hover:border-ivory/30 focus:border-gold-500 focus:ring-gold-500/15";
const badStyle = "border-red-400/70 focus:border-red-400 focus:ring-red-400/15";

function CheckIcon({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0L3.3 9.7a1 1 0 111.4-1.4l3.8 3.8 6.8-6.8a1 1 0 011.4 0z"
        clipRule="evenodd"
      />
    </svg>
  );
}

// The line under a field: an error (red), a success note (green), or a hint (grey).
function Message({ id, error, success, hint }) {
  if (error) {
    return (
      <p id={id} role="alert" className="mt-1.5 text-xs text-red-400">
        {error}
      </p>
    );
  }
  if (success) {
    return (
      <p id={id} className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#22c55e]">
        <CheckIcon className="h-3.5 w-3.5" />
        {success}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={id} className="mt-1.5 text-xs text-ivory/55">
        {hint}
      </p>
    );
  }
  return null;
}

export function TextField({ label, error, success, hint, valid = false, inputRef, className = "", ...props }) {
  const id = useId();
  const msgId = `${id}-msg`;
  const hasMsg = Boolean(error || success || hint);
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ivory/80">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          aria-invalid={error ? true : undefined}
          aria-describedby={hasMsg ? msgId : undefined}
          className={`${base} ${error ? badStyle : okStyle} ${valid && !error ? "pr-11" : ""}`}
          {...props}
        />
        {valid && !error && (
          <span aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#22c55e]">
            <CheckIcon />
          </span>
        )}
      </div>
      <Message id={msgId} error={error} success={success} hint={hint} />
    </div>
  );
}

export function PasswordField({
  label,
  error,
  success,
  hint,
  inputRef,
  onKeyDown,
  onKeyUp,
  onBlur,
  children, // shown under the field, e.g. a strength meter
  className = "",
  ...props
}) {
  const id = useId();
  const msgId = `${id}-msg`;
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const hasMsg = Boolean(error || success || hint);
  const trackCaps = (e) => setCaps(Boolean(e.getModifierState?.("CapsLock")));

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ivory/80">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          type={show ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={hasMsg ? msgId : undefined}
          onKeyDown={(e) => {
            trackCaps(e);
            onKeyDown?.(e);
          }}
          onKeyUp={(e) => {
            trackCaps(e);
            onKeyUp?.(e);
          }}
          onBlur={(e) => {
            setCaps(false);
            onBlur?.(e);
          }}
          className={`${base} pr-12 ${error ? badStyle : okStyle}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-ivory/55 transition hover:bg-ivory/10 hover:text-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
            {show ? (
              <>
                <path d="M3 3l18 18" />
                <path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.2 9.6 6-.5.9-1.4 2.2-2.7 3.3M6.5 6.9C4.5 8.2 3.1 10.1 2.4 12c1.1 1.8 4.6 6 9.6 6 1.5 0 2.8-.4 4-.9" />
                <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
              </>
            ) : (
              <>
                <path d="M2.4 12C3.5 10.2 7 6 12 6s8.5 4.2 9.6 6c-1.1 1.8-4.6 6-9.6 6S3.5 13.8 2.4 12Z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </button>
      </div>
      {caps && <p className="mt-1.5 text-xs font-medium text-amber-500">Caps Lock is on</p>}
      <Message id={msgId} error={error} success={success} hint={hint} />
      {children}
    </div>
  );
}