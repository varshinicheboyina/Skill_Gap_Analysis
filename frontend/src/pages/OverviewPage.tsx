import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  Layers,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { api } from '../lib/api';
import type { OverviewData } from '../types';
import { Badge, EmptyState, LoadingRows, PageHeader, StatCard } from '../components/ui/Primitives';

export const OverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    api
      .get<OverviewData>('/analytics/overview')
      .then(setData)
      .catch((e) => setError(e.message || 'Failed to load dashboard overview.'))
      .finally(() => setLoading(false));
  }, []);

  const handleExport = async () => {
    setExporting(true);
    setExportError('');
    try {
      await api.downloadPdf('/resume/export-pdf', 'SkillBridge_AI_Career_Report.pdf');
    } catch (e) {
      setExportError(e instanceof Error ? e.message : 'Failed to export PDF report.');
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingRows rows={4} />;
  if (error || !data) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-6 w-6" />}
        title="Unable to load overview"
        description={error || 'Check that the backend API is running.'}
      />
    );
  }

  const pieData = [
    { name: 'Matched', value: data.matched_skills, color: '#16C7B7' },
    { name: 'Weak', value: data.weak_skills, color: '#F59E0B' },
    { name: 'Missing', value: data.missing_skills, color: '#F43F5E' },
  ].filter((x) => x.value > 0);

  const gapSuggestions = (data.latest_analysis?.breakdown || [])
    .filter((b) => b.status === 'missing' || b.status === 'weak')
    .slice(0, 4);

  return (
    <div>
      <PageHeader
        title="Career Readiness Overview"
        description={
          data.target_role
            ? `Live snapshot benchmarked against ${data.target_role}${data.target_company ? ` at ${data.target_company}` : ''}.`
            : 'Upload your resume and select a target role to activate personalized readiness tracking.'
        }
        meta={
          <>
            {data.is_demo ? (
              <Badge variant="warn">Demo Sample Data</Badge>
            ) : (
              <Badge variant="teal">Your Live Workspace</Badge>
            )}
            <Badge variant="indigo">{data.total_learning_hours}h Logged</Badge>
          </>
        }
        action={
          <>
            <button onClick={handleExport} disabled={exporting} className="sb-btn-secondary">
              <Download className="h-4 w-4" />
              {exporting ? 'Exporting...' : 'Export PDF Report'}
            </button>
            <button onClick={() => navigate('/app/resume')} className="sb-btn-primary">
              Analyze Resume <ArrowRight className="h-4 w-4" />
            </button>
          </>
        }
      />

      {exportError && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{exportError}</span>
        </div>
      )}

      {/* Primary KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Readiness Score"
          value={data.career_readiness_score !== null ? `${data.career_readiness_score.toFixed(1)}%` : '—'}
          subtext={data.target_role ? `Target: ${data.target_role}` : 'Run an analysis to score'}
          icon={<Target className="h-5 w-5" />}
          accent="teal"
        />
        <StatCard
          label="Skills Identified"
          value={data.skills_identified}
          subtext={`${data.matched_skills} matched against current target`}
          icon={<Layers className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Missing Skills"
          value={data.missing_skills}
          subtext={`${data.weak_skills} skills need deeper fluency`}
          icon={<AlertTriangle className="h-5 w-5" />}
          accent={data.missing_skills > 0 ? 'danger' : 'teal'}
        />
        <StatCard
          label="Learning Progress"
          value={`${data.learning_progress_pct.toFixed(0)}%`}
          subtext={`${data.completed_tasks}/${data.total_tasks} roadmap tasks · ${data.completed_resources} resources done`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="warn"
        />
      </div>

      {/* Main Grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Readiness & Latest Analysis */}
        <div className="sb-surface p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#F4F7FB]">Skill Alignment Summary</h3>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {data.latest_analysis
                  ? `${data.latest_analysis.job_title} · ${data.latest_analysis.company}`
                  : 'No skill gap analysis saved yet'}
              </p>
            </div>
            <button
              onClick={() => navigate('/app/skill-gap')}
              className="text-xs font-semibold text-[#16C7B7] hover:underline"
            >
              Open Full Report →
            </button>
          </div>

          {data.latest_analysis && pieData.length > 0 ? (
            <div className="mt-5 grid items-center gap-6 sm:grid-cols-12">
              <div className="relative h-52 sm:col-span-5">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1120',
                        border: '1px solid rgba(148,163,184,0.2)',
                        borderRadius: 10,
                        color: '#F4F7FB',
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-bold text-[#F4F7FB]">
                    {data.latest_analysis.match_score.toFixed(0)}%
                  </span>
                  <span className="text-[11px] text-[#94A3B8]">Match</span>
                </div>
              </div>
              <div className="space-y-3 sm:col-span-7">
                <p className="text-sm leading-relaxed text-[#CBD5E1]">{data.latest_analysis.summary}</p>
                <div className="flex flex-wrap gap-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#3AE0D1]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#16C7B7]" /> {data.matched_skills} Matched
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#FBBF24]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" /> {data.weak_skills} Weak
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#FB7185]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F43F5E]" /> {data.missing_skills} Missing
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-xl bg-[#0B1120]/70 p-6 text-center">
              <p className="text-sm text-[#CBD5E1]">
                Select a target role in Job Explorer to generate your first weighted match score.
              </p>
              <button onClick={() => navigate('/app/jobs')} className="sb-btn-primary mt-4">
                Browse Job Roles
              </button>
            </div>
          )}
        </div>

        {/* Recommended Next Actions */}
        <div className="sb-surface p-6 lg:col-span-5">
          <h3 className="text-base font-semibold text-[#F4F7FB]">Recommended Next Actions</h3>
          <p className="mt-0.5 text-xs text-[#94A3B8]">Highest-leverage steps based on your live profile.</p>
          <div className="mt-4 space-y-3">
            {data.recommended_actions.map((action, idx) => (
              <button
                key={idx}
                onClick={() => navigate(action.route)}
                className="flex w-full items-start justify-between gap-3 rounded-xl border border-slate-400/12 bg-[#0B1120]/60 p-3.5 text-left transition-colors hover:border-[#16C7B7]/40 hover:bg-[#0B1120]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16C7B7]" />
                    <span className="truncate text-sm font-medium text-[#F4F7FB]">{action.title}</span>
                  </div>
                  <p className="mt-1 pl-6 text-xs text-[#94A3B8]">{action.detail}</p>
                </div>
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Learning Suggestions & Skill Categories */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="sb-surface p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#F4F7FB]">Priority Skill Learning Suggestions</h3>
              <p className="mt-0.5 text-xs text-[#94A3B8]">Derived directly from your missing and weak skills.</p>
            </div>
            <button
              onClick={() => navigate('/app/learning')}
              className="text-xs font-semibold text-[#16C7B7] hover:underline"
            >
              Open Learning Hub →
            </button>
          </div>
          {gapSuggestions.length === 0 ? (
            <p className="mt-5 text-sm text-[#94A3B8]">
              No active gaps yet. Run a Skill Gap Analysis to see targeted YouTube, book, and course recommendations.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {gapSuggestions.map((g) => (
                <button
                  key={g.skill_name}
                  onClick={() => navigate(`/app/learning?skill=${encodeURIComponent(g.skill_name)}`)}
                  className="rounded-xl border border-slate-400/12 bg-[#0B1120]/60 p-4 text-left transition-colors hover:border-[#8B7CFF]/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#F4F7FB]">
                      <BookOpen className="h-4 w-4 text-[#8B7CFF]" />
                      {g.skill_name}
                    </span>
                    <Badge variant={g.status === 'missing' ? 'danger' : 'warn'}>{g.status}</Badge>
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-[#94A3B8]">
                    Your level: {g.user_level}/5 · Target: {g.required_level}/5
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sb-surface p-6 lg:col-span-5">
          <h3 className="text-base font-semibold text-[#F4F7FB]">Skill Inventory by Category</h3>
          <p className="mt-0.5 text-xs text-[#94A3B8]">Actual skills logged across resume and manual edits.</p>
          {data.category_distribution.length === 0 ? (
            <p className="mt-5 text-sm text-[#94A3B8]">No skills logged yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.category_distribution.slice(0, 6).map((cat) => {
                const pct = Math.min(100, Math.round((cat.count / Math.max(data.skills_identified, 1)) * 100));
                return (
                  <div key={cat.category}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-[#CBD5E1]">{cat.category}</span>
                      <span className="font-mono text-[#94A3B8]">{cat.count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#0B1120]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#16C7B7] to-[#8B7CFF]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
