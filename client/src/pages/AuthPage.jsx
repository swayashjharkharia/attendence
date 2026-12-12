import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GraduationCap,
  Eye,
  EyeOff,
  Loader2,
  Sun,
  Moon,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { DEPARTMENTS, SECTIONS, LAB_BATCHES, TUTORIAL_BATCHES } from '../lib/constants';

export default function AuthPage() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const { login, signup } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);

  // Signup state
  const [form, setForm] = useState({
    full_name: '',
    mobile: '',
    email: '',
    password: '',
    confirm_password: '',
    department: 'CSED',
    section: 'A',
    lab_batch: 'P1',
    tutorial_batch: 'T1',
  });
  const [showSignupPwd, setShowSignupPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  // Forgot password state
  const [forgotStep, setForgotStep] = useState(1); // 1 = verify, 2 = reset
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMobile, setForgotMobile] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetNewPwd, setResetNewPwd] = useState('');
  const [resetConfirmPwd, setResetConfirmPwd] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMsg('');
    setFieldErrors({});
    setForgotStep(1);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!identifier.trim() || !loginPassword) {
      setErrorMsg('Please enter your mobile/email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(identifier.trim(), loginPassword);
      showToast(`Welcome back, ${user.full_name.split(' ')[0]}!`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const errs = {};
    if (form.full_name.trim().length < 2) errs.full_name = 'Enter your full name.';
    if (!/^\d{10}$/.test(form.mobile.trim())) errs.mobile = 'Enter a valid 10-digit mobile number.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email address.';
    if (form.password.length < 6) errs.password = 'Password must be at least 6 characters.';
    if (form.password !== form.confirm_password) errs.confirm_password = 'Passwords do not match.';

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrorMsg(Object.values(errs)[0]);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const user = await signup(form);
      showToast(`Account created! Welcome to MMMUT Attendance, ${user.full_name.split(' ')[0]}.`);
    } catch (err) {
      setErrorMsg(err.message);
      if (err.errors) setFieldErrors(err.errors);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotVerify = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/auth/forgot-password/verify', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail, mobile: forgotMobile }),
      });
      setResetToken(data.resetToken);
      setForgotStep(2);
      showToast('Identity verified! Enter your new password.', 'info');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotReset = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/auth/forgot-password/reset', {
        method: 'POST',
        body: JSON.stringify({
          resetToken,
          newPassword: resetNewPwd,
          confirmPassword: resetConfirmPwd,
        }),
      });
      showToast(data.message);
      switchMode('login');
      setIdentifier(forgotEmail);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-8 relative">
      {/* Top Right Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        className="fixed top-4 right-4 z-20 p-2.5 rounded-xl glass-card hover:scale-105 transition-transform"
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? (
          <Sun className="w-5 h-5 text-amber-400" />
        ) : (
          <Moon className="w-5 h-5 text-violet-600" />
        )}
      </button>

      <div className="w-full max-w-5xl grid lg:grid-cols-12 gap-8 items-center">
        {/* Left Hero Branding */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-5 text-center lg:text-left space-y-5"
        >
          <div className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl glass-card">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center text-white shadow-glow">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div className="text-left">
              <p className="text-xs font-semibold text-violet-500 dark:text-cyan-400 uppercase tracking-wider">
                M.M.M.U.T. Gorakhpur
              </p>
              <p className="text-sm font-bold">B.Tech 1st Year • Even Sem 2026-27</p>
            </div>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
            Stay safely above{' '}
            <span className="bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 bg-clip-text text-transparent">
              75% Attendance
            </span>
          </h1>

          <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base max-w-md mx-auto lg:mx-0">
            Tailored to your exact MMMUT branch, section, lab batch (P1/P2), and tutorial batch (T1/T2). Track daily classes, skip limits, and semester trends effortlessly.
          </p>

          <div className="hidden lg:grid grid-cols-2 gap-3 pt-2">
            {[
              { title: 'Smart 75% Advisor', desc: 'Know exact classes to skip or attend' },
              { title: 'Batch-Filtered', desc: 'Shows only your P1/P2 & T1/T2 slots' },
              { title: 'Backdated Edits', desc: 'Interactive calendar & history logs' },
              { title: 'PDF & CSV Export', desc: 'Download semester reports anytime' },
            ].map((feat) => (
              <div key={feat.title} className="glass-card p-3.5 text-left">
                <p className="text-xs font-bold text-violet-500 dark:text-cyan-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {feat.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{feat.desc}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="lg:col-span-7 glass-card p-6 sm:p-8"
        >
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.05] mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2.5 text-sm font-bold rounded-lg transition-all ${
                  mode === 'login'
                    ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2.5 text-sm font-bold rounded-lg transition-all ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 dark:text-rose-300 text-sm font-medium"
            >
              {errorMsg}
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            {mode === 'login' && (
              <motion.form
                key="login"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                onSubmit={handleLoginSubmit}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Mobile Number or Email
                  </label>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. 9876543210 or student@mmmut.ac.in"
                    className="input-field"
                    autoComplete="username"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-semibold text-violet-500 hover:text-violet-400"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPwd ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="input-field pr-11"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPwd((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                      aria-label={showLoginPwd ? 'Hide password' : 'Show password'}
                    >
                      {showLoginPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-2">
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {submitting ? 'Signing in...' : 'Sign In to Dashboard'}
                </button>
              </motion.form>
            )}

            {mode === 'signup' && (
              <motion.form
                key="signup"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                onSubmit={handleSignupSubmit}
                className="space-y-4"
              >
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      placeholder="Aarav Sharma"
                      className={`input-field ${fieldErrors.full_name ? 'border-rose-500' : ''}`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Mobile Number (10 digits)
                    </label>
                    <input
                      type="tel"
                      maxLength={10}
                      value={form.mobile}
                      onChange={(e) =>
                        setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })
                      }
                      placeholder="9876543210"
                      className={`input-field font-mono ${fieldErrors.mobile ? 'border-rose-500' : ''}`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="aarav@example.com"
                      className={`input-field ${fieldErrors.email ? 'border-rose-500' : ''}`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Department
                    </label>
                    <select
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                      className="input-field"
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept} className="bg-white dark:bg-slate-900">
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Section
                      </label>
                      <select
                        value={form.section}
                        onChange={(e) => setForm({ ...form, section: e.target.value })}
                        className="input-field px-2.5"
                      >
                        {SECTIONS.map((s) => (
                          <option key={s} value={s} className="bg-white dark:bg-slate-900">
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Lab
                      </label>
                      <select
                        value={form.lab_batch}
                        onChange={(e) => setForm({ ...form, lab_batch: e.target.value })}
                        className="input-field px-2.5"
                      >
                        {LAB_BATCHES.map((b) => (
                          <option key={b} value={b} className="bg-white dark:bg-slate-900">
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Tut
                      </label>
                      <select
                        value={form.tutorial_batch}
                        onChange={(e) => setForm({ ...form, tutorial_batch: e.target.value })}
                        className="input-field px-2.5"
                      >
                        {TUTORIAL_BATCHES.map((t) => (
                          <option key={t} value={t} className="bg-white dark:bg-slate-900">
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showSignupPwd ? 'text' : 'password'}
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        placeholder="Min 6 characters"
                        className={`input-field pr-10 ${fieldErrors.password ? 'border-rose-500' : ''}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 p-1"
                      >
                        {showSignupPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPwd ? 'text' : 'password'}
                        value={form.confirm_password}
                        onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                        placeholder="Re-enter password"
                        className={`input-field pr-10 ${fieldErrors.confirm_password ? 'border-rose-500' : ''}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 p-1"
                      >
                        {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-2">
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {submitting ? 'Creating Account...' : 'Create Student Account'}
                </button>
              </motion.form>
            )}

            {mode === 'forgot' && (
              <motion.div
                key="forgot"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                >
                  <ArrowLeft className="w-4 h-4" /> Back to Sign In
                </button>

                <div>
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-violet-500" /> Quick Password Reset
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {forgotStep === 1
                      ? 'Verify your registered email and 10-digit mobile number to reset your password.'
                      : 'Choose a strong new password for your account.'}
                  </p>
                </div>

                {forgotStep === 1 ? (
                  <form onSubmit={handleForgotVerify} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Registered Email
                      </label>
                      <input
                        type="email"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="your@email.com"
                        className="input-field"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Registered Mobile Number
                      </label>
                      <input
                        type="tel"
                        maxLength={10}
                        value={forgotMobile}
                        onChange={(e) => setForgotMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="10-digit mobile"
                        className="input-field font-mono"
                        required
                      />
                    </div>
                    <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                      {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Verify Identity
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleForgotReset} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        New Password
                      </label>
                      <input
                        type="password"
                        value={resetNewPwd}
                        onChange={(e) => setResetNewPwd(e.target.value)}
                        placeholder="Min 6 characters"
                        className="input-field"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        value={resetConfirmPwd}
                        onChange={(e) => setResetConfirmPwd(e.target.value)}
                        placeholder="Re-enter new password"
                        className="input-field"
                        required
                      />
                    </div>
                    <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                      {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Reset Password
                    </button>
                  </form>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
