import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound, Lock, Mail, User } from "lucide-react";
import { authService } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { BrandLogo } from "../components/ui/BrandLogo";
import { EmotionOrbCanvas } from "../components/three/EmotionOrbCanvas";

const checkPasswordRules = (pw: string) => ({
  length: pw.length >= 8,
  upper: /[A-Z]/.test(pw),
  lower: /[a-z]/.test(pw),
  number: /\d/.test(pw),
});

const AuthShell: React.FC<{
  mood: string;
  quote: string;
  children: React.ReactNode;
}> = ({ mood, quote, children }) => (
  <div className="min-h-screen moodscape-canvas paper-grain flex items-center justify-center p-4 sm:p-8">
    <div className="w-full max-w-5xl grid lg:grid-cols-12 gap-6 items-stretch">
      <motion.div
        initial={{ opacity: 0, x: -18 }}
        animate={{ opacity: 1, x: 0 }}
        className="hidden lg:flex lg:col-span-5 rounded-5xl bg-[#244D3B] text-[#FFF9F0] p-8 flex-col justify-between shadow-editorial overflow-hidden relative"
      >
        <div>
          <span className="text-[11px] uppercase tracking-[0.22em] text-[#D8E65B] font-semibold">
            The Living Moodscape
          </span>
          <h2 className="font-serif text-3xl font-semibold mt-3 leading-snug">
            A calm space to observe, reflect, and <span className="italic text-[#F07848]">reset</span>.
          </h2>
        </div>

        <EmotionOrbCanvas mood={mood} className="w-full h-64" showSparkles />

        <p className="font-serif italic text-sm text-[#FFF9F0]/80 leading-relaxed">
          “{quote}”
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="lg:col-span-7 editorial-card rounded-5xl p-7 sm:p-10 flex flex-col justify-center"
      >
        {children}
      </motion.div>
    </div>
  </div>
);

export const LoginPage: React.FC = () => {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await authService.login({ email, password });
      loginWithToken(data.access_token, data.user);
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Unable to sign in. Please verify your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      mood="Neutral"
      quote="Checking in with yourself is not about perfection—it's about noticing gently."
    >
      <div className="mb-7 flex justify-between items-center">
        <Link to="/">
          <BrandLogo size="sm" />
        </Link>
        <Link to="/register" className="text-xs font-medium text-[#F07848] hover:underline">
          Create account →
        </Link>
      </div>

      <h1 className="font-serif text-3xl font-semibold text-[#44382F]">Welcome Back</h1>
      <p className="text-sm text-[#44382F]/65 mt-1">
        Sign in to return to your Living Moodscape.
      </p>

      {error && (
        <div className="mt-4 p-3.5 rounded-2xl bg-[#FF725E]/12 border border-[#FF725E]/35 text-xs text-[#9E2818] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#44382F]/80 mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#44382F]/45 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/15 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-sm text-[#44382F]"
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label className="text-xs font-medium text-[#44382F]/80">Password</label>
            <Link to="/forgot-password" className="text-xs text-[#244D3B] hover:text-[#F07848]">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#44382F]/45 absolute left-3.5 top-3.5" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/15 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-sm text-[#44382F]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-full bg-[#244D3B] hover:bg-[#F07848] text-sm font-medium text-[#FFF9F0] shadow-sm disabled:opacity-50 transition flex items-center justify-center gap-2"
        >
          {loading ? "Signing in..." : "Sign In"}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </AuthShell>
  );
};

export const RegisterPage: React.FC = () => {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const rules = useMemo(() => checkPasswordRules(password), [password]);
  const allValid = rules.length && rules.upper && rules.lower && rules.number;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allValid) {
      setError("Please satisfy all password strength requirements.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const data = await authService.register({ name, email, password });
      loginWithToken(data.access_token, data.user);
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Registration failed. Please check your details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      mood="Happy"
      quote="Your private moodscape grows alongside your daily awareness—never stored as raw video."
    >
      <div className="mb-6 flex justify-between items-center">
        <Link to="/">
          <BrandLogo size="sm" />
        </Link>
        <Link to="/login" className="text-xs font-medium text-[#F07848] hover:underline">
          Already have an account?
        </Link>
      </div>

      <h1 className="font-serif text-3xl font-semibold text-[#44382F]">Begin Your Moodscape</h1>
      <p className="text-sm text-[#44382F]/65 mt-1">
        Create your private account in moments.
      </p>

      {error && (
        <div className="mt-4 p-3.5 rounded-2xl bg-[#FF725E]/12 border border-[#FF725E]/35 text-xs text-[#9E2818] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#44382F]/80 mb-1.5">Full Name</label>
          <div className="relative">
            <User className="w-4 h-4 text-[#44382F]/45 absolute left-3.5 top-3.5" />
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Roshini"
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/15 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-sm text-[#44382F]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#44382F]/80 mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#44382F]/45 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/15 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-sm text-[#44382F]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#44382F]/80 mb-1.5">Password</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#44382F]/45 absolute left-3.5 top-3.5" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/15 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-sm text-[#44382F]"
            />
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
            {[
              { ok: rules.length, label: "8+ characters" },
              { ok: rules.upper, label: "1 uppercase letter" },
              { ok: rules.lower, label: "1 lowercase letter" },
              { ok: rules.number, label: "1 number" },
            ].map((r) => (
              <div
                key={r.label}
                className={`flex items-center gap-1.5 ${
                  r.ok ? "text-[#244D3B] font-medium" : "text-[#44382F]/50"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{r.label}</span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-full bg-[#244D3B] hover:bg-[#F07848] text-sm font-medium text-[#FFF9F0] shadow-sm disabled:opacity-50 transition flex items-center justify-center gap-2"
        >
          {loading ? "Creating account..." : "Create Account"}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </AuthShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await authService.forgotPassword(email);
      setMessage(res.message);
      if (res.dev_reset_token) {
        setDevToken(res.dev_reset_token);
        setResetToken(res.dev_reset_token);
      }
      setStep("reset");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Could not process reset request.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await authService.resetPassword({
        email,
        reset_token: resetToken,
        new_password: newPassword,
      });
      setMessage(res.message);
      setTimeout(() => navigate("/login"), 1400);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Could not reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      mood="Surprised"
      quote="Take a quiet breath—recovery is just one step away."
    >
      <div className="mb-6 flex justify-between items-center">
        <Link to="/">
          <BrandLogo size="sm" />
        </Link>
        <Link to="/login" className="text-xs font-medium text-[#F07848] hover:underline">
          Back to Sign In
        </Link>
      </div>

      <h1 className="font-serif text-3xl font-semibold text-[#44382F]">Reset Password</h1>
      <p className="text-sm text-[#44382F]/65 mt-1">
        {step === "request"
          ? "Enter your account email to receive a reset token."
          : "Enter your reset token and choose a new strong password."}
      </p>

      {message && (
        <div className="mt-4 p-3.5 rounded-2xl bg-[#244D3B]/10 border border-[#244D3B]/25 text-xs text-[#244D3B] space-y-1">
          <p>{message}</p>
          {devToken && (
            <p className="font-mono text-[11px] break-all">
              Development Reset Token: {devToken}
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="mt-4 p-3.5 rounded-2xl bg-[#FF725E]/12 border border-[#FF725E]/35 text-xs text-[#9E2818]">
          {error}
        </div>
      )}

      {step === "request" ? (
        <form onSubmit={handleRequest} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#44382F]/80 mb-1.5">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#44382F]/45 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/15 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-sm text-[#44382F]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-full bg-[#244D3B] hover:bg-[#F07848] text-sm font-medium text-[#FFF9F0] transition"
          >
            {loading ? "Generating token..." : "Request Reset Token"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleReset} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#44382F]/80 mb-1.5">
              Reset Token
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#44382F]/45 absolute left-3.5 top-3.5" />
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/15 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-sm text-[#44382F]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#44382F]/80 mb-1.5">
              New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#44382F]/45 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="8+ chars, upper, lower, number"
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/15 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-sm text-[#44382F]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-full bg-[#244D3B] hover:bg-[#F07848] text-sm font-medium text-[#FFF9F0] transition"
          >
            {loading ? "Updating..." : "Set New Password"}
          </button>
        </form>
      )}
    </AuthShell>
  );
};
