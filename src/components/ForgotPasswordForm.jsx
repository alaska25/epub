import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useBotGuard } from "../hooks/useBotGuard.js";
import HoneyPotField from "./HoneyPotField.jsx";

/**
 * Requests a reset email. No page chrome, so it can be dropped into a full
 * page (ForgotPassword.jsx) or into AuthModal.jsx.
 *
 * onBackToLogin: if provided, "Back to sign in" switches the modal back to
 *   login instead of navigating to /login.
 */
export default function ForgotPasswordForm({ onBackToLogin }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { forgotPassword } = useAuth();
  const { honeypot, setHoneypot, isBot } = useBotGuard();
  const emailId = useId();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (isBot()) {
      // Show the same success state a real request gets rather than
      // revealing a bot check exists.
      setSent(true);
      return;
    }

    setLoading(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.message || "Could not send reset email.");
    } finally {
      setLoading(false);
    }
  };

  const backClass =
    "block w-full text-center text-sm font-semibold text-gold-500 hover:text-gold-400";
  const backToLogin = onBackToLogin ? (
    <button type="button" onClick={onBackToLogin} className={backClass}>
      Back to sign in
    </button>
  ) : (
    <Link to="/login" className={backClass}>
      Back to sign in
    </Link>
  );

  if (sent) {
    return (
      <div className="space-y-5">
        <div role="status" className="rounded-xl border border-navy-700 bg-white/60 px-4 py-5 text-center">
          <p className="text-base font-semibold text-ivory">Check your email</p>
          <p className="mt-2 text-sm leading-relaxed text-ivory/70">
            If an account exists for <span className="break-all font-medium text-ivory">{email}</span>,
            we've sent a link to reset your password.
          </p>
        </div>
        {backToLogin}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <HoneyPotField value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />

      <p className="text-sm leading-relaxed text-ivory/60">
        Enter the email on your account and we'll send you a link to reset your password.
      </p>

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
          placeholder="you@example.com"
          className="h-11 w-full rounded-xl border border-navy-700 bg-white/60 px-4 text-base text-ivory placeholder:text-ivory/40 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/40 sm:text-sm"
        />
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
        {loading ? "Sending…" : "Send reset link"}
      </button>

      {backToLogin}
    </form>
  );
}