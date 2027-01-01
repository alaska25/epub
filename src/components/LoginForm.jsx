import { useId, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useBotGuard } from "../hooks/useBotGuard.js";
import HoneyPotField from "./HoneyPotField.jsx";
import PasswordInput from "./PasswordInput.jsx";
import GoogleLoginButton from "./GoogleLoginButton.jsx";

/**
 * The sign-in form itself, with no page chrome around it, so it can be
 * dropped into a full page (Login.jsx) or into AuthModal.jsx.
 *
 * onSuccess: called right after a successful login (e.g. to close the modal)
 * onSwitchToRegister / onSwitchToForgot: if provided, those links switch the
 *   modal to that mode instead of navigating to a separate page.
 */
export default function LoginForm({ onSuccess, onSwitchToRegister, onSwitchToForgot }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { honeypot, setHoneypot, isBot } = useBotGuard();
  const emailId = useId();

  // Shared by both the email/password flow and the Google flow, so a
  // successful sign-in behaves identically no matter which one was used.
  const handleAuthSuccess = (data) => {
    onSuccess?.();

    if (location.state?.from) {
      navigate(location.state.from);
    } else if (data.role === "superadmin") {
      navigate("/admin/dashboard");
    } else if (data.role === "admin") {
      navigate("/admin/books");
    } else if (!onSuccess) {
      // Full-page /login with nowhere to return to: go home.
      // In the modal (onSuccess provided), stay on the current page.
      navigate("/");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (isBot()) {
      // Fail with a generic message rather than revealing a bot check exists.
      setError("Could not sign in. Please try again.");
      return;
    }

    setLoading(true);
    try {
      const data = await login(email, password);
      handleAuthSuccess(data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not sign in.");
    } finally {
      setLoading(false);
    }
  };

  const forgotClass =
    "absolute right-0 top-0 text-sm font-medium leading-5 text-gold-500 hover:text-gold-400";
  const switchClass = "font-semibold text-gold-500 hover:text-gold-400";

  return (
    <div className="space-y-5">
      <p className="text-sm text-ivory/60">Your library, receipts and free titles in one place.</p>

      <GoogleLoginButton onSuccess={handleAuthSuccess} onError={setError} />

      <div className="flex items-center gap-3 text-xs text-ivory/60">
        <div className="h-px flex-1 bg-navy-700" />
        or
        <div className="h-px flex-1 bg-navy-700" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <HoneyPotField value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />

        <div>
          <label htmlFor={emailId} className="mb-1.5 block text-sm font-medium leading-5 text-ivory/80">
            Email
          </label>
          <input
            id={emailId}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="username@gmail.com"
            className="h-11 w-full rounded-xl border border-navy-700 bg-white/60 px-4 text-sm text-ivory placeholder:text-ivory/40 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/40"
          />
        </div>

        {/* The link sits on the password label row, but stays after the input in tab order. */}
        <div className="relative [&_input]:h-11 [&_input]:rounded-xl [&_input]:bg-white/60 [&_input]:text-sm [&_label]:font-medium [&_label]:text-ivory/80">
          <PasswordInput
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
          {onSwitchToForgot ? (
            <button type="button" onClick={onSwitchToForgot} className={forgotClass}>
              Forgot password?
            </button>
          ) : (
            <Link to="/forgot-password" className={forgotClass}>
              Forgot password?
            </Link>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 px-3.5 py-2.5 text-sm text-red-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="h-11 w-full rounded-xl bg-gold-500 px-6 text-sm font-semibold text-ink hover:bg-gold-400 disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>

        <p className="text-center text-sm text-ivory/60">
          New to Adyoolau?{" "}
          {onSwitchToRegister ? (
            <button type="button" onClick={onSwitchToRegister} className={switchClass}>
              Create an account
            </button>
          ) : (
            <Link to="/register" state={location.state} className={switchClass}>
              Create an account
            </Link>
          )}
        </p>
      </form>
    </div>
  );
}