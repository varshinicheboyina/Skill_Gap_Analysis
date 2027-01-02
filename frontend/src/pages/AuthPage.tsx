import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import { BrandLogo, Modal } from '../components/ui/Primitives';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getPasswordStrength(pw: string): { label: string; score: number; color: string } {
  if (!pw) return { label: '', score: 0, color: 'bg-slate-600' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: 'Weak', score: 25, color: 'bg-[#F43F5E]' };
  if (score === 2) return { label: 'Fair', score: 50, color: 'bg-[#F59E0B]' };
  if (score === 3) return { label: 'Good', score: 75, color: 'bg-[#8B7CFF]' };
  return { label: 'Strong', score: 100, color: 'bg-[#16C7B7]' };
}

export const AuthPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const modeParam = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const nextParam = searchParams.get('next');
  const safeNext = nextParam && nextParam.startsWith('/app') ? nextParam : '/app';

  const [mode, setMode] = useState<'login' | 'register'>(modeParam);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [targetRole, setTargetRole] = useState('Full-Stack Software Engineer');
  const [experienceLevel, setExperienceLevel] = useState('Entry Level');

  const [emailStatus, setEmailStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const { login, register, startDemo } = useAuth();
  const navigate = useNavigate();

  // Keep mode synchronized when navigating via links (e.g. /auth?mode=register)
  useEffect(() => {
    setMode(modeParam);
    setError('');
    setSuccess('');
  }, [modeParam]);

  // Live email availability check during registration
  useEffect(() => {
    if (mode !== 'register') {
      setEmailStatus('idle');
      return;
    }
    const trimmed = email.trim();
    if (!EMAIL_RE.test(trimmed)) {
      setEmailStatus('idle');
      return;
    }
    setEmailStatus('checking');
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.get<{ available: boolean; valid: boolean }>(
          `/auth/check-email?email=${encodeURIComponent(trimmed)}`,
        );
        setEmailStatus(res.valid ? (res.available ? 'available' : 'taken') : 'idle');
      } catch {
        setEmailStatus('idle');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [email, mode]);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError('');
    setSuccess('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    const params = new URLSearchParams(searchParams);
    params.set('mode', nextMode);
    setSearchParams(params, { replace: true });
  };

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedEmail = email.trim();
    if (!EMAIL_RE.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (emailStatus === 'taken') {
        setError('An account with this email is already registered. Please sign in instead.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please re-enter your confirm password.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(trimmedEmail, password, rememberMe);
        setSuccess('Signed in successfully. Redirecting to your dashboard...');
      } else {
        await register({
          full_name: fullName.trim(),
          email: trimmedEmail,
          password,
          target_role: targetRole.trim() || undefined,
          experience_level: experienceLevel,
        });
        setSuccess('Account created! Redirecting to your personal dashboard...');
      }
      navigate(safeNext, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to authenticate. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await startDemo();
      navigate('/app', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load demo workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#0B1120] px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16C7B7]/50"
        >
          <BrandLogo />
        </button>
        <button type="button" onClick={() => navigate('/')} className="sb-btn-ghost text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </button>
      </div>

      <div className="mx-auto grid w-full max-w-5xl items-center gap-10 py-10 lg:grid-cols-12">
        <div className="hidden lg:col-span-6 lg:block">
          <h1 className="text-4xl font-bold leading-tight text-[#F4F7FB]">
            Turn career ambiguity into an explainable plan.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#94A3B8]">
            Your account stores your extracted skills, gap analyses, bookmarked courses, 30/60/90-day roadmap milestones, and real progress snapshots securely on our FastAPI backend.
          </p>
          <div className="mt-8 space-y-3.5 text-sm text-[#CBD5E1]">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#16C7B7]" /> PBKDF2-SHA256 salted password hashing (310,000 iterations)
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#16C7B7]" /> JWT sessions with isolated per-user workspaces
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#16C7B7]" /> Optional Remember Me session duration control
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="sb-surface p-6 sm:p-8">
            <div className="mb-6 flex rounded-xl bg-[#0B1120] p-1" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-all duration-150 ${
                  mode === 'login'
                    ? 'bg-[#152238] text-[#F4F7FB] shadow-sm'
                    : 'text-[#94A3B8] hover:text-[#F4F7FB]'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-all duration-150 ${
                  mode === 'register'
                    ? 'bg-[#152238] text-[#F4F7FB] shadow-sm'
                    : 'text-[#94A3B8] hover:text-[#F4F7FB]'
                }`}
              >
                Sign Up
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div
                role="status"
                className="mb-4 flex items-start gap-2 rounded-xl border border-[#16C7B7]/35 bg-[#16C7B7]/10 px-4 py-3 text-xs text-[#86EFE5]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === 'register' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]" htmlFor="full-name">
                    Full Name
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Priya Sharma"
                    className="sb-input"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]" htmlFor="email">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="sb-input"
                />
                {mode === 'register' && emailStatus !== 'idle' && (
                  <p
                    className={`mt-1.5 flex items-center gap-1.5 text-[11px] ${
                      emailStatus === 'available'
                        ? 'text-[#3AE0D1]'
                        : emailStatus === 'taken'
                          ? 'text-rose-300'
                          : 'text-[#94A3B8]'
                    }`}
                  >
                    {emailStatus === 'checking' && <Loader2 className="h-3 w-3 animate-spin" />}
                    {emailStatus === 'available' && <CheckCircle2 className="h-3 w-3" />}
                    {emailStatus === 'taken' && <AlertCircle className="h-3 w-3" />}
                    {emailStatus === 'checking'
                      ? 'Checking email availability...'
                      : emailStatus === 'available'
                        ? 'Email is available'
                        : 'This email is already registered.'}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#CBD5E1]" htmlFor="password">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="text-xs font-medium text-[#16C7B7] transition-colors hover:text-[#3AE0D1] hover:underline focus:outline-none"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                    className="sb-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] transition-colors hover:bg-[#152238] hover:text-[#F4F7FB]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === 'register' && password && (
                  <div className="mt-2">
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#0B1120]">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${strength.color}`}
                        style={{ width: `${strength.score}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">
                      Strength: <span className="font-medium text-[#CBD5E1]">{strength.label}</span>
                    </p>
                  </div>
                )}
              </div>

              {mode === 'register' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]" htmlFor="confirm-password">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="sb-input pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] transition-colors hover:bg-[#152238] hover:text-[#F4F7FB]"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      title={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {confirmPassword && password !== confirmPassword && (
                    <p className="mt-1 text-[11px] text-rose-300">Passwords do not match.</p>
                  )}
                </div>
              )}

              {mode === 'login' && (
                <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#94A3B8] select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-500/40 bg-[#0B1120] accent-[#16C7B7]"
                  />
                  <span>Remember me on this device (7-day session vs. current browser session)</span>
                </label>
              )}

              {mode === 'register' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]" htmlFor="target-role">
                      Target Role
                    </label>
                    <input
                      id="target-role"
                      type="text"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="sb-input"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]" htmlFor="exp-level">
                      Experience Level
                    </label>
                    <select
                      id="exp-level"
                      value={experienceLevel}
                      onChange={(e) => setExperienceLevel(e.target.value)}
                      className="sb-input"
                    >
                      <option>Student</option>
                      <option>Entry Level</option>
                      <option>Mid-Level</option>
                      <option>Senior</option>
                    </select>
                  </div>
                </div>
              )}

              <button type="submit" disabled={submitting} className="sb-btn-primary w-full py-2.5">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === 'login' ? 'Sign In to Dashboard' : 'Create Free Workspace'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-[#94A3B8]">
              {mode === 'login' ? (
                <>
                  New to SkillBridge AI?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-semibold text-[#16C7B7] hover:underline"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-[#16C7B7] hover:underline"
                  >
                    Sign in
                  </button>
                </>
              )}
            </p>

            <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#64748B]">
              <span className="h-px flex-1 bg-slate-400/15" />
              or explore first
              <span className="h-px flex-1 bg-slate-400/15" />
            </div>

            <button
              type="button"
              onClick={handleDemo}
              disabled={submitting}
              className="sb-btn-secondary w-full"
            >
              Launch Labeled Demo Workspace
            </button>
          </div>
        </div>
      </div>

      <div className="text-center text-xs text-[#64748B]">
        SkillBridge AI · Built for students and career builders
      </div>

      {/* Honest Forgot Password Notice Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Password Recovery"
      >
        <div className="space-y-4 text-sm text-[#CBD5E1]">
          <div className="flex items-start gap-3 rounded-xl border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 p-4 text-xs leading-relaxed text-[#E2DCFF]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#AFA4FF]" />
            <p>
              Automated email password recovery is <strong>not enabled</strong> in this local deployment because no SMTP or transactional email provider is configured on the backend.
            </p>
          </div>
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            If you are testing locally and forgot your password, you can create a new account or explore the labeled Demo Workspace immediately. To enable email resets in production, configure an email provider and token-based reset endpoint in the FastAPI backend.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setForgotOpen(false);
                switchMode('register');
              }}
              className="sb-btn-secondary text-xs"
            >
              Create New Account
            </button>
            <button type="button" onClick={() => setForgotOpen(false)} className="sb-btn-primary text-xs">
              Got It
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
