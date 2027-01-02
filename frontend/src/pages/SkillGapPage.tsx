import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GitCompareArrows,
  History,
  Info,
  Loader2,
  Map,
} from 'lucide-react';
import { api } from '../lib/api';
import type { JobRole, SkillGapAnalysis, SkillGapItem } from '../types';
import { Badge, EmptyState, LoadingRows, PageHeader } from '../components/ui/Primitives';

const SkillCard: React.FC<{ item: SkillGapItem; onFindResources: (skill: string) => void }> = ({
  item,
  onFindResources,
}) => {
  const badgeVariant =
    item.status === 'matched' ? 'teal' : item.status === 'weak' ? 'warn' : 'danger';
  const barColor =
    item.status === 'matched'
      ? 'bg-[#16C7B7]'
      : item.status === 'weak'
        ? 'bg-[#F59E0B]'
        : 'bg-[#F43F5E]';

  return (
    <div className="sb-surface-interactive p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="text-base font-semibold text-[#F4F7FB]">{item.skill_name}</h4>
          <p className="text-xs text-[#64748B]">
            {item.category} · Weight {item.weight.toFixed(1)}x
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <Badge variant={badgeVariant}>{item.status}</Badge>
          <Badge variant="neutral">{item.priority} priority</Badge>
        </div>
      </div>

      {/* Level Comparison Bar */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between font-mono text-[11px]">
          <span className="text-[#CBD5E1]">
            Your Level: {item.user_level}/5 · Required: {item.required_level}/5
          </span>
          <span className="text-[#3AE0D1]">{item.credit_pct.toFixed(0)}% credit</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[#0B1120]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
            style={{ width: `${Math.max(4, item.credit_pct)}%` }}
          />
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[#CBD5E1]">{item.explanation}</p>
      <p className="mt-1.5 text-xs text-[#94A3B8]">{item.recommendation}</p>

      {item.status !== 'matched' ? (
        <button
          onClick={() => onFindResources(item.skill_name)}
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#16C7B7] transition-colors hover:text-[#3AE0D1] hover:underline"
        >
          <BookOpen className="h-3.5 w-3.5" /> Find tutorials, books &amp; courses →
        </button>
      ) : (
        <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#3AE0D1]">
          <CheckCircle2 className="h-3.5 w-3.5" /> Target met
        </span>
      )}
    </div>
  );
};

export const SkillGapPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState<JobRole[]>([]);
  const [history, setHistory] = useState<SkillGapAnalysis[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<number | ''>('');
  const [analysis, setAnalysis] = useState<SkillGapAnalysis | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'missing' | 'weak' | 'matched'>('all');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    Promise.all([
      api.get<JobRole[]>('/jobs/'),
      api.get<SkillGapAnalysis | null>('/matching/latest'),
      api.get<SkillGapAnalysis[]>('/matching/history'),
    ])
      .then(([jList, latest, hist]) => {
        setJobs(jList);
        setHistory(hist);
        const paramId = Number(searchParams.get('jobId'));
        if (paramId) {
          setSelectedJobId(paramId);
          const matchingHist = hist.find((h) => h.job_id === paramId);
          setAnalysis(matchingHist || latest);
        } else if (latest) {
          setSelectedJobId(latest.job_id);
          setAnalysis(latest);
        } else if (jList.length > 0) {
          setSelectedJobId(jList[0].id);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load skill gap data.');
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  const handleAnalyze = async () => {
    if (!selectedJobId) return;
    setRunning(true);
    setError('');
    try {
      const res = await api.post<SkillGapAnalysis>('/matching/analyze', { job_id: Number(selectedJobId) });
      setAnalysis(res);
      setHistory((prev) => [res, ...prev.filter((h) => h.id !== res.id)].slice(0, 15));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Skill gap analysis failed.');
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingRows rows={4} />;

  const breakdown = analysis?.breakdown || [];
  const missingItems = breakdown.filter((b) => b.status === 'missing');
  const weakItems = breakdown.filter((b) => b.status === 'weak');
  const matchedItems = breakdown.filter((b) => b.status === 'matched');
  const filtered =
    statusFilter === 'missing'
      ? missingItems
      : statusFilter === 'weak'
        ? weakItems
        : statusFilter === 'matched'
          ? matchedItems
          : breakdown;

  const findResources = (skillName: string) =>
    navigate(`/app/learning?skill=${encodeURIComponent(skillName)}`);

  return (
    <div>
      <PageHeader
        title="Skill Gap Analysis"
        description="Compare your verified skills against employer requirements using transparent, weighted scoring—zero hidden heuristics."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(Number(e.target.value))}
              className="sb-input w-auto min-w-[230px]"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} — {j.company}
                </option>
              ))}
            </select>
            <button onClick={handleAnalyze} disabled={running || !selectedJobId} className="sb-btn-primary">
              {running && <Loader2 className="h-4 w-4 animate-spin" />}
              Run Analysis
            </button>
          </div>
        }
      />

      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!analysis ? (
        <EmptyState
          icon={<GitCompareArrows className="h-6 w-6" />}
          title="No analysis generated yet"
          description="Choose a target role above and click Run Analysis to compute your explainable match score and skill-by-skill breakdown."
          action={
            <button onClick={handleAnalyze} disabled={running || !selectedJobId} className="sb-btn-primary">
              Analyze Selected Role
            </button>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Score Hero Card */}
          <div className="sb-surface p-6">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="indigo">
                    {analysis.data_source === 'live_api' ? 'Verified Live' : 'Curated Benchmark'}
                  </Badge>
                  <Badge variant="neutral">{analysis.category}</Badge>
                </div>
                <h2 className="mt-3 text-xl font-bold text-[#F4F7FB]">
                  {analysis.job_title} · <span className="text-[#94A3B8]">{analysis.company}</span>
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{analysis.summary}</p>
                <p className="mt-3 flex items-start gap-2 rounded-xl bg-[#0B1120]/70 px-3.5 py-2.5 text-xs text-[#94A3B8]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#16C7B7]" />
                  <span>{analysis.scoring_methodology}</span>
                </p>
              </div>
              <div className="flex flex-col items-start gap-4 lg:col-span-4 lg:items-end">
                <div className="rounded-2xl border border-[#16C7B7]/30 bg-[#0B1120]/80 px-6 py-4 text-center">
                  <p className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Weighted Match</p>
                  <p className="mt-1 font-mono text-4xl font-bold text-[#16C7B7]">
                    {analysis.match_score.toFixed(1)}%
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => navigate(`/app/roadmap?jobId=${analysis.job_id}`)}
                    className="sb-btn-secondary text-xs"
                  >
                    <Map className="h-3.5 w-3.5" /> Build Roadmap
                  </button>
                  <button
                    onClick={() => navigate('/app/analytics')}
                    className="sb-btn-secondary text-xs"
                  >
                    View Charts <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-400/12 pt-4">
              {[
                { key: 'all', label: `All (${breakdown.length})` },
                { key: 'missing', label: `Missing (${analysis.missing_count})` },
                { key: 'weak', label: `Weak (${analysis.weak_count})` },
                { key: 'matched', label: `Matched (${analysis.matched_count})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key as typeof statusFilter)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    statusFilter === tab.key
                      ? 'bg-[#16C7B7] text-[#06201E]'
                      : 'bg-[#0B1120] text-[#94A3B8] hover:bg-[#152238] hover:text-[#F4F7FB]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Separated Matched / Weak / Missing Sections when viewing All */}
          {statusFilter === 'all' ? (
            <div className="space-y-6">
              {[
                { key: 'missing', title: 'Missing Skills', subtitle: 'Not currently present in your profile', items: missingItems, badge: 'danger' as const },
                { key: 'weak', title: 'Weak Skills (Needs Depth)', subtitle: 'Present in your profile, below target proficiency', items: weakItems, badge: 'warn' as const },
                { key: 'matched', title: 'Matched Skills', subtitle: 'Meets or exceeds role target proficiency', items: matchedItems, badge: 'teal' as const },
              ].map(
                (section) =>
                  section.items.length > 0 && (
                    <section key={section.key}>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#F4F7FB]">{section.title}</h3>
                          <p className="text-xs text-[#94A3B8]">{section.subtitle}</p>
                        </div>
                        <Badge variant={section.badge}>{section.items.length}</Badge>
                      </div>
                      <div className="grid gap-4 md:grid-cols-2">
                        {section.items.map((item) => (
                          <SkillCard key={item.skill_name} item={item} onFindResources={findResources} />
                        ))}
                      </div>
                    </section>
                  ),
              )}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filtered.map((item) => (
                <SkillCard key={item.skill_name} item={item} onFindResources={findResources} />
              ))}
            </div>
          )}

          {/* Analysis History */}
          {history.length > 1 && (
            <div className="sb-surface p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#F4F7FB]">
                <History className="h-4 w-4 text-[#8B7CFF]" /> Recent Analyses
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {history.slice(0, 6).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setAnalysis(h);
                      setSelectedJobId(h.job_id);
                    }}
                    className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all duration-150 ${
                      h.id === analysis.id
                        ? 'border-[#16C7B7]/45 bg-[#16C7B7]/10'
                        : 'border-slate-400/12 bg-[#0B1120]/60 hover:border-slate-400/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-[#F4F7FB]">{h.job_title}</span>
                      <span className="font-mono font-bold text-[#16C7B7]">{h.match_score.toFixed(0)}%</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                      {h.company} · {new Date(h.created_at).toLocaleDateString()}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
