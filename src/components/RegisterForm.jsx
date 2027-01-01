import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Turnstile } from "@marsidev/react-turnstile";
import { useAuth } from "../context/AuthContext.jsx";
import { useBotGuard } from "../hooks/useBotGuard.js";
import HoneyPotField from "./HoneyPotField.jsx";
import { PasswordField, TextField } from "./AuthFields.jsx";

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// How strong a password looks, 0 to 4. The server's only rule is 6+ characters,
// so this never blocks anyone; it just nudges people towards a better one.
function strengthOf(pw) {
  if (!pw) return { score: 0, label: "" };
  if (pw.length < 6) return { score: 0, label: "Too short" };
  let score = 1;
  if (pw.length >= 10) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  return { score, label: ["", "Weak", "Fair", "Good", "Strong"][score] };
}

const METER_COLORS = ["bg-ivory/15", "bg-red-400", "bg-amber-400", "bg-emerald-400", "bg-emerald-500"];

function StrengthMeter({ password }) {
  const { score, label } = strengthOf(password);
  if (!password) return null;
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <span
            key={n}
            className={`h-1 flex-1 rounded-full transition-colors duration-300 ${score >= n ? METER_COLORS[score] : "bg-ivory/15"}`}
          />
        ))}
      </div>
      <p className="mt-1 text-xs text-ivory/60">
        Password strength: <span className="font-medium text-ivory/80">{label}</span>
      </p>
    </div>
  );
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * The registration form itself, with no page chrome around it, so it can be
 * dropped into a full page (Register.jsx) or into AuthModal.jsx.
 *
 * onSuccess: called right after a successful registration (e.g. to close
 *   the modal)
 * onSwitchToLogin: if provided, "Sign in" opens the login modal instead of
 *   navigating to /login.
 */
export default function RegisterForm({ onSuccess, onSwitchToLogin }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [touched, setTouched] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const turnstileRef = useRef(null);
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { honeypot, setHoneypot, isBot } = useBotGuard();

  // Put the blinking cursor in the first field as soon as the form appears.
  // Skipped on phones and tablets, where it would pop the keyboard open uninvited.
  useEffect(() => {
    if (window.matchMedia?.("(pointer: coarse)").matches) return;
    const id = setTimeout(() => nameRef.current?.focus(), 150);
    return () => clearTimeout(id);
  }, []);

  const touch = (key) => () => setTouched((t) => ({ ...t, [key]: true }));

  const nameOk = name.trim().length >= 2;
  const emailOk = EMAIL_OK.test(email.trim());
  const passwordOk = password.length >= 6;
  const matches = confirmPassword.length > 0 && confirmPassword === password;

  const nameError = touched.name && !nameOk ? "Please enter your name." : "";
  const emailError = touched.email && !emailOk ? "Enter a valid email address." : "";
  const passwordError = touched.password && !passwordOk ? "Use at least 6 characters." : "";
  const confirmError = confirmPassword && confirmPassword !== password && touched.confirm ? "Passwords don't match." : "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (isBot()) {
      setError("Could not create account. Please try again.");
      return;
    }

    // Our own checks, shown next to the field, instead of the browser's pop-up bubbles.
    if (!nameOk || !emailOk || !passwordOk) {
      setTouched({ name: true, email: true, password: true, confirm: true });
      (!nameOk ? nameRef : !emailOk ? emailRef : passwordRef).current?.focus();
      return;
    }

    if (password !== confirmPassword) {
      setTouched((t) => ({ ...t, confirm: true }));
      setError("Passwords do not match.");
      return;
    }

    if (!captchaToken) {
      setError("Please complete the captcha.");
      return;
    }

    setLoading(true);
    try {
      await register(name, email, password, captchaToken);
      onSuccess?.();
      if (location.state?.from) {
        navigate(location.state.from);
      } else if (!onSuccess) {
        // Full-page /register with nowhere to return to: go home.
        // In the modal (onSuccess provided), stay on the current page.
        navigate("/");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not create account.");
      // Tokens are single-use — reset the widget so they can retry.
      turnstileRef.current?.reset();
      setCaptchaToken("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
      <HoneyPotField value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />

      <p className="text-sm leading-relaxed text-ivory/65">
        Your library, receipts and free titles in one place.
      </p>

      <TextField
        label="Name"
        inputRef={nameRef}
        type="text"
        name="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={touch("name")}
        autoComplete="name"
        placeholder="Juan Dela Cruz"
        valid={nameOk}
        error={nameError}
      />

      <TextField
        label="Email"
        inputRef={emailRef}
        type="email"
        name="email"
        inputMode="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onBlur={touch("email")}
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="username@gmail.com"
        valid={emailOk}
        error={emailError}
      />

      <PasswordField
        label="Password"
        inputRef={passwordRef}
        name="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        onBlur={touch("password")}
        autoComplete="new-password"
        error={passwordError}
        hint={password ? undefined : "At least 6 characters"}
      >
        <StrengthMeter password={password} />
      </PasswordField>

      <PasswordField
        label="Confirm password"
        name="confirmPassword"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        onBlur={touch("confirm")}
        autoComplete="new-password"
        error={confirmError}
        success={matches ? "Passwords match" : undefined}
      />

      <div className="min-h-[65px]">
        <Turnstile
          ref={turnstileRef}
          siteKey={TURNSTILE_SITE_KEY}
          onSuccess={setCaptchaToken}
          onExpire={() => setCaptchaToken("")}
          onError={() => setCaptchaToken("")}
          options={{ theme: "dark" }}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-2.5 text-sm text-red-400">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || !captchaToken}
        aria-busy={loading}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-gold-400 to-gold-500 text-sm font-bold text-ink shadow-[0_10px_30px_-10px] shadow-gold-500/60 transition hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] disabled:opacity-50 disabled:hover:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
      >
        {loading && <Spinner />}
        {loading ? "Creating your account…" : "Create account"}
      </button>

      {!captchaToken && !loading && (
        <p className="text-center text-xs text-ivory/55">Complete the security check above to continue.</p>
      )}

      <p className="text-center text-xs leading-relaxed text-ivory/55">
        By creating an account you agree to our{" "}
        <Link to="/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ivory/85">
          Terms
        </Link>{" "}
        and{" "}
        <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ivory/85">
          Privacy Policy
        </Link>
        .
      </p>

      <p className="border-t border-navy-700/60 pt-3.5 text-center text-sm text-ivory/60">
        Already have an account?{" "}
        {onSwitchToLogin ? (
          <button type="button" onClick={onSwitchToLogin} className="font-semibold text-gold-400 hover:text-gold-300">
            Sign in
          </button>
        ) : (
          <Link to="/login" state={location.state} className="font-semibold text-gold-400 hover:text-gold-300">
            Sign in
          </Link>
        )}
      </p>
    </form>
  );
}