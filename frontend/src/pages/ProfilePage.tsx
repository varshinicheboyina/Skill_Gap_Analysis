import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  GraduationCap,
  Loader2,
  Save,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import type { PortfolioSummary, User } from '../types';
import { Badge, EmptyState, LoadingRows, PageHeader } from '../components/ui/Primitives';

export const ProfilePage: React.FC = () => {
  const { setUser } = useAuth();
  const [portfolio, setPortfolio] = useState<PortfolioSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    headline: '',
    target_role: '',
    experience_level: 'Entry Level',
    location: '',
    bio: '',
    github_url: '',
    linkedin_url: '',
    portfolio_url: '',
  });

  useEffect(() => {
    api
      .get<PortfolioSummary>('/users/portfolio')
      .then((res) => {
        setPortfolio(res);
        setForm({
          full_name: res.user.full_name,
          headline: res.user.headline,
          target_role: res.user.target_role || '',
          experience_level: res.user.experience_level,
          location: res.user.location,
          bio: res.user.bio,
          github_url: res.user.github_url,
          linkedin_url: res.user.linkedin_url,
          portfolio_url: res.user.portfolio_url,
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load profile.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice('');
    setError('');
    try {
      const updated = await api.put<User>('/users/profile', form);
      setUser(updated);
      setPortfolio((prev) => (prev ? { ...prev, user: updated } : prev));
      setSavedNotice('Profile saved successfully.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    setError('');
    try {
      await api.downloadPdf('/resume/export-pdf', 'SkillBridge_AI_Career_Report.pdf');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export PDF report.');
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingRows rows={4} />;
  if (!portfolio) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-6 w-6" />}
        title="Unable to load profile"
        description={error || 'Please verify the backend API is running.'}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Profile & Career Portfolio"
        description="Manage your public career details, saved roles, completed credentials, and exportable readiness report."
        action={
          <button
            onClick={handleExportPdf}
            disabled={exporting}
            className="sb-btn-primary"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {exporting ? 'Exporting...' : 'Export PDF Report'}
          </button>
        }
      />

      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}
      {savedNotice && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-[#16C7B7]/30 bg-[#16C7B7]/10 px-4 py-3 text-sm text-[#86EFE5]">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {savedNotice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Editable Profile Form */}
        <form onSubmit={handleSave} className="sb-surface space-y-4 p-6 lg:col-span-6">
          <h3 className="text-base font-semibold text-[#F4F7FB]">Personal Information</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]" htmlFor="profile-name">Full Name</label>
              <input
                id="profile-name"
                required
                minLength={2}
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="sb-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]" htmlFor="profile-location">Location</label>
              <input
                id="profile-location"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="City, Country"
                className="sb-input"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#94A3B8]" htmlFor="profile-headline">Professional Headline</label>
            <input
              id="profile-headline"
              value={form.headline}
              onChange={(e) => setForm({ ...form, headline: e.target.value })}
              className="sb-input"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]" htmlFor="profile-role">Target Role</label>
              <input
                id="profile-role"
                value={form.target_role}
                onChange={(e) => setForm({ ...form, target_role: e.target.value })}
                className="sb-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]" htmlFor="profile-exp">Experience Level</label>
              <select
                id="profile-exp"
                value={form.experience_level}
                onChange={(e) => setForm({ ...form, experience_level: e.target.value })}
                className="sb-input"
              >
                <option>Student</option>
                <option>Entry Level</option>
                <option>Mid-Level</option>
                <option>Senior</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#94A3B8]" htmlFor="profile-bio">Career Bio</label>
            <textarea
              id="profile-bio"
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="sb-input resize-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]" htmlFor="profile-github">GitHub URL</label>
              <input
                id="profile-github"
                type="url"
                value={form.github_url}
                onChange={(e) => setForm({ ...form, github_url: e.target.value })}
                placeholder="https://github.com/..."
                className="sb-input text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]" htmlFor="profile-linkedin">LinkedIn URL</label>
              <input
                id="profile-linkedin"
                type="url"
                value={form.linkedin_url}
                onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
                placeholder="https://linkedin.com/in/..."
                className="sb-input text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]" htmlFor="profile-portfolio">Portfolio URL</label>
              <input
                id="profile-portfolio"
                type="url"
                value={form.portfolio_url}
                onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })}
                placeholder="https://..."
                className="sb-input text-xs"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="sb-btn-primary">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Profile
          </button>
        </form>

        {/* Live Career Portfolio Preview */}
        <div className="space-y-6 lg:col-span-6">
          <div className="sb-surface p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-lg font-bold text-[#F4F7FB]">{portfolio.user.full_name}</h3>
                <p className="text-xs text-[#94A3B8]">{portfolio.user.headline}</p>
                <p className="mt-1 text-[11px] text-[#64748B]">{portfolio.user.email}</p>
              </div>
              <Badge variant="teal">
                {portfolio.latest_match_score !== null
                  ? `${portfolio.latest_match_score.toFixed(0)}% Ready`
                  : `${portfolio.total_skills} Skills`}
              </Badge>
            </div>
            {portfolio.user.bio && (
              <p className="mt-3 text-xs leading-relaxed text-[#CBD5E1]">{portfolio.user.bio}</p>
            )}
            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              {portfolio.user.github_url && (
                <a
                  href={portfolio.user.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#3AE0D1] hover:underline"
                >
                  <Globe className="h-3.5 w-3.5" /> GitHub
                </a>
              )}
              {portfolio.user.linkedin_url && (
                <a
                  href={portfolio.user.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#AFA4FF] hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> LinkedIn
                </a>
              )}
              {portfolio.user.portfolio_url && (
                <a
                  href={portfolio.user.portfolio_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#FBBF24] hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Portfolio
                </a>
              )}
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-[#0B1120]/70 p-3.5 text-center">
              <div>
                <p className="font-mono text-lg font-bold text-[#F4F7FB]">{portfolio.total_skills}</p>
                <p className="text-[11px] text-[#94A3B8]">Skills</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-[#F4F7FB]">
                  {portfolio.completed_resources.length}
                </p>
                <p className="text-[11px] text-[#94A3B8]">Completed</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-[#F4F7FB]">
                  {portfolio.roadmap_stats.completed_tasks}/{portfolio.roadmap_stats.total_tasks}
                </p>
                <p className="text-[11px] text-[#94A3B8]">Roadmap</p>
              </div>
            </div>
          </div>

          <div className="sb-surface p-6">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#F4F7FB]">
              <Briefcase className="h-4 w-4 text-[#8B7CFF]" /> Saved Target Roles
            </h3>
            {portfolio.saved_jobs.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">Bookmark roles in Job Explorer to collect them here.</p>
            ) : (
              <div className="space-y-2">
                {portfolio.saved_jobs.map((j) => (
                  <div
                    key={j.id}
                    className="flex items-center justify-between rounded-xl border border-slate-400/12 bg-[#0B1120]/60 px-3.5 py-2.5 text-xs transition-colors hover:border-slate-400/25"
                  >
                    <div>
                      <p className="font-semibold text-[#F4F7FB]">{j.title}</p>
                      <p className="text-[#94A3B8]">{j.company}</p>
                    </div>
                    <Badge variant="neutral">{j.category}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          {portfolio.completed_resources.length > 0 && (
            <div className="sb-surface p-6">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#F4F7FB]">
                <GraduationCap className="h-4 w-4 text-[#16C7B7]" /> Completed Learning Resources
              </h3>
              <div className="space-y-2">
                {portfolio.completed_resources.slice(0, 5).map((r, idx) => (
                  <a
                    key={idx}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-400/12 bg-[#0B1120]/60 px-3.5 py-2.5 text-xs transition-colors hover:border-[#16C7B7]/35"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#F4F7FB]">{r.title}</p>
                      <p className="text-[11px] text-[#94A3B8]">{r.provider} · {r.skill_name}</p>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#16C7B7]" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
