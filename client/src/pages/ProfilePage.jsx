import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  UserCircle2,
  Save,
  Lock,
  Bell,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { DEPARTMENTS, SECTIONS, LAB_BATCHES, TUTORIAL_BATCHES } from '../lib/constants';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();

  const [profile, setProfile] = useState({
    full_name: user?.full_name || '',
    department: user?.department || 'CSED',
    section: user?.section || 'A',
    lab_batch: user?.lab_batch || 'P1',
    tutorial_batch: user?.tutorial_batch || 'T1',
    reminder_enabled: Boolean(user?.reminder_enabled),
    reminder_time: user?.reminder_time || '17:00',
  });

  const [savingProfile, setSavingProfile] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const handleReminderToggle = async (checked) => {
    if (checked && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        showToast('Please allow browser notifications to receive daily reminders.', 'info');
      }
    }
    setProfile((prev) => ({ ...prev, reminder_enabled: checked }));
  };

  const sendTestNotification = async () => {
    if (typeof Notification === 'undefined') {
      showToast('Browser notifications are not supported here.', 'error');
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }
    if (perm === 'granted') {
      new Notification('MMMUT Attendance Test', {
        body: 'Daily reminders are active! You will be nudged to mark attendance.',
        icon: '/icon.svg',
      });
      showToast('Test notification sent!');
    } else {
      showToast('Notification permission denied by browser.', 'error');
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(profile),
      });
      setUser(res.user);
      showToast('Profile updated successfully!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword.length < 6) {
      showToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await apiRequest('/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify(pwdForm),
      });
      showToast(res.message);
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Identity Card */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center text-white shadow-glow">
            <UserCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold">{user?.full_name}</h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {user?.email} • <span className="font-mono">{user?.mobile}</span>
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 self-start sm:self-center">
          <CheckCircle2 className="w-4 h-4" /> Verified Student
        </span>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Academic Details & Reminder Form */}
        <form onSubmit={handleProfileSave} className="lg:col-span-7 glass-card p-6 space-y-4">
          <h3 className="text-base font-bold border-b border-slate-200 dark:border-white/10 pb-3">
            Academic & Reminder Settings
          </h3>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={profile.full_name}
              onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Department
              </label>
              <select
                value={profile.department}
                onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                className="input-field"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept} className="bg-white dark:bg-slate-900">
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Section
              </label>
              <select
                value={profile.section}
                onChange={(e) => setProfile({ ...profile, section: e.target.value })}
                className="input-field"
              >
                {SECTIONS.map((s) => (
                  <option key={s} value={s} className="bg-white dark:bg-slate-900">
                    Section {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Lab Batch
              </label>
              <select
                value={profile.lab_batch}
                onChange={(e) => setProfile({ ...profile, lab_batch: e.target.value })}
                className="input-field"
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
                Tutorial Batch
              </label>
              <select
                value={profile.tutorial_batch}
                onChange={(e) => setProfile({ ...profile, tutorial_batch: e.target.value })}
                className="input-field"
              >
                {TUTORIAL_BATCHES.map((t) => (
                  <option key={t} value={t} className="bg-white dark:bg-slate-900">
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Daily Reminder */}
          <div className="rounded-xl p-4 bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-cyan-400" />
                <div>
                  <p className="text-sm font-bold">Daily Marking Reminder</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Browser notification nudge (Mon–Sat)
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={profile.reminder_enabled}
                onChange={(e) => handleReminderToggle(e.target.checked)}
                className="w-5 h-5 accent-violet-600 rounded cursor-pointer"
              />
            </div>

            {profile.reminder_enabled && (
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500">Time:</span>
                  <input
                    type="time"
                    value={profile.reminder_time}
                    onChange={(e) => setProfile({ ...profile, reminder_time: e.target.value })}
                    className="input-field py-1.5 px-2.5 text-xs font-mono w-auto"
                  />
                </div>
                <button
                  type="button"
                  onClick={sendTestNotification}
                  className="btn-secondary text-xs py-1.5"
                >
                  Test Alert
                </button>
              </div>
            )}
          </div>

          <button type="submit" disabled={savingProfile} className="btn-primary w-full py-3">
            {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {savingProfile ? 'Saving Profile...' : 'Save Profile Changes'}
          </button>
        </form>

        {/* Change Password Card */}
        <form onSubmit={handlePasswordChange} className="lg:col-span-5 glass-card p-6 space-y-4 self-start">
          <h3 className="text-base font-bold border-b border-slate-200 dark:border-white/10 pb-3 flex items-center gap-2">
            <Lock className="w-4 h-4 text-violet-500" /> Change Password
          </h3>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Current Password
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                placeholder="Enter current password"
                className="input-field pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 p-1"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              New Password
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                placeholder="Min 6 characters"
                className="input-field pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 p-1"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              value={pwdForm.confirmPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
              placeholder="Re-enter new password"
              className="input-field"
              required
            />
          </div>

          <button type="submit" disabled={savingPwd} className="btn-secondary w-full py-3">
            {savingPwd ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            {savingPwd ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
