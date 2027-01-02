import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, Loader2, LogOut, Save, Server, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import type { IntegrationStatus, User } from '../types';
import { Badge, PageHeader } from '../components/ui/Primitives';

export const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, setUser, logout } = useAuth();
  const [weeklyGoal, setWeeklyGoal] = useState(user?.weekly_goal_hours ?? 10);
  const [notificationsEnabled, setNotificationsEnabled] = useState(user?.notifications_enabled ?? true);
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [statusError, setStatusError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setWeeklyGoal(user.weekly_goal_hours);
      setNotificationsEnabled(user.notifications_enabled);
    }
  }, [user]);

  useEffect(() => {
    api
      .get<IntegrationStatus>('/users/integrations-status')
      .then(setStatus)
      .catch((err) => setStatusError(err instanceof Error ? err.message : 'Unable to fetch integration status.'));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const updated = await api.put<User>('/users/profile', {
        weekly_goal_hours: weeklyGoal,
        notifications_enabled: notificationsEnabled,
      });
      setUser(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Integrations"
        description="Adjust your learning targets, notification preferences, account session, and inspect live backend API integration modes."
      />

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}
      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-[#16C7B7]/30 bg-[#16C7B7]/10 px-4 py-3 text-sm text-[#86EFE5]">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Preferences updated.
        </div>
      )}

      <div className="sb-surface p-6">
        <h3 className="text-base font-semibold text-[#F4F7FB]">Learning Goals &amp; Notifications</h3>
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div>
            <label className="flex items-center justify-between text-xs font-medium text-[#CBD5E1]">
              <span>Weekly Learning Goal</span>
              <span className="font-mono text-[#16C7B7]">{weeklyGoal} hrs / week</span>
            </label>
            <input
              type="range"
              min={2}
              max={40}
              value={weeklyGoal}
              onChange={(e) => setWeeklyGoal(Number(e.target.value))}
              className="mt-3 w-full accent-[#16C7B7]"
            />
            <p className="mt-1.5 text-xs text-[#64748B]">
              Used as the default pacing budget when generating 30/60/90-day roadmaps.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-400/14 bg-[#0B1120]/60 p-4">
            <div>
              <p className="text-sm font-medium text-[#F4F7FB]">In-App Notifications</p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Alerts for completed resume parses, analyses, and roadmaps.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNotificationsEnabled((v) => !v)}
              className={`h-6 w-11 shrink-0 rounded-full transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16C7B7]/50 ${
                notificationsEnabled ? 'bg-[#16C7B7]' : 'bg-slate-600'
              }`}
              aria-pressed={notificationsEnabled}
              aria-label="Toggle in-app notifications"
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white transition-transform duration-150 ${
                  notificationsEnabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>

        <button onClick={handleSave} disabled={saving} className="sb-btn-primary mt-6">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Preferences
        </button>
      </div>

      {/* Account & Session */}
      <div className="sb-surface flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#16C7B7]" />
            <h3 className="text-base font-semibold text-[#F4F7FB]">Account &amp; Session</h3>
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Signed in as <span className="font-medium text-[#CBD5E1]">{user?.full_name}</span> ({user?.email}).
            {user?.is_demo ? ' You are currently exploring the labeled Demo Workspace.' : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/');
          }}
          className="sb-btn-secondary shrink-0 border-rose-500/25 text-rose-200 hover:border-rose-400/50 hover:bg-rose-500/10"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>

      {/* Transparent API Status */}
      <div className="sb-surface p-6">
        <div className="flex items-center gap-2">
          <Server className="h-5 w-5 text-[#8B7CFF]" />
          <h3 className="text-base font-semibold text-[#F4F7FB]">Backend API Integration Status</h3>
        </div>
        <p className="mt-1 text-xs text-[#94A3B8]">
          All API keys are configured strictly via backend environment variables (`.env`) and never exposed to the browser.
        </p>

        {statusError && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {statusError}
          </div>
        )}

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {status &&
            [
              { title: 'Groq AI Engine', info: status.groq_ai, ok: status.groq_ai.configured },
              { title: 'YouTube Data API v3', info: status.youtube_api, ok: status.youtube_api.configured },
              { title: 'Books Catalog API', info: status.books_api, ok: true },
              { title: 'Job Role Data Feed', info: status.jobs_feed, ok: true },
            ].map(({ title, info, ok }) => (
              <div
                key={title}
                className="rounded-xl border border-slate-400/14 bg-[#0B1120]/70 p-4 transition-colors hover:border-slate-400/28"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F7FB]">
                    <KeyRound className="h-4 w-4 text-[#94A3B8]" /> {title}
                  </span>
                  <Badge variant={ok ? 'teal' : 'warn'}>{info.mode}</Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{info.note}</p>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
