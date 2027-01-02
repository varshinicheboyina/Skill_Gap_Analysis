import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  Building2,
  GitCompareArrows,
  MapPin,
  Search,
} from 'lucide-react';
import { api } from '../lib/api';
import type { JobRole } from '../types';
import { Badge, EmptyState, LoadingRows, Modal, PageHeader } from '../components/ui/Primitives';

const CATEGORIES = ['All', 'Software Engineering', 'Data & AI', 'Frontend', 'Cloud & DevOps', 'Cybersecurity'];

interface CompareResult {
  skills: string[];
  roles: Array<{
    job: JobRole;
    match_score: number;
    matched_count: number;
    weak_count: number;
    missing_count: number;
    skills_map: Record<string, { status: string; required_level: number; user_level: number }>;
  }>;
}

export const JobsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState<JobRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState('All');
  const [selectedJob, setSelectedJob] = useState<JobRole | null>(null);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareResult, setCompareResult] = useState<CompareResult | null>(null);
  const [analyzingId, setAnalyzingId] = useState<number | null>(null);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) {
      setQuery(qParam);
    }
  }, [searchParams]);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (category !== 'All') params.set('category', category);
      const data = await api.get<JobRole[]>(`/jobs/?${params.toString()}`);
      setJobs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load job roles.');
    } finally {
      setLoading(false);
    }
  }, [query, category]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadJobs(), 180);
    return () => window.clearTimeout(t);
  }, [loadJobs]);

  const toggleSave = async (job: JobRole) => {
    setError('');
    try {
      if (job.is_saved) {
        await api.del(`/jobs/${job.id}/save`);
      } else {
        await api.post(`/jobs/${job.id}/save`);
      }
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, is_saved: !j.is_saved } : j)));
      if (selectedJob?.id === job.id) {
        setSelectedJob({ ...selectedJob, is_saved: !job.is_saved });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update bookmark.');
    }
  };

  const toggleCompare = (jobId: number) => {
    setCompareIds((prev) => {
      if (prev.includes(jobId)) return prev.filter((id) => id !== jobId);
      if (prev.length >= 3) return prev;
      return [...prev, jobId];
    });
  };

  const runCompare = async () => {
    if (compareIds.length < 2) return;
    setComparing(true);
    setError('');
    try {
      const res = await api.post<CompareResult>('/jobs/compare', { job_ids: compareIds });
      setCompareResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to compare selected roles.');
    } finally {
      setComparing(false);
    }
  };

  const runGapAnalysis = async (jobId: number) => {
    setAnalyzingId(jobId);
    setError('');
    try {
      await api.post('/matching/analyze', { job_id: jobId });
      navigate(`/app/skill-gap?jobId=${jobId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Skill gap analysis failed.');
    } finally {
      setAnalyzingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Job Explorer"
        description="Search target roles and companies, inspect required skill matrices, compare up to 3 roles side by side, and launch explainable gap analyses."
        meta={
          <Badge variant="neutral">Curated Example Benchmarks (clearly distinguished from live job boards)</Badge>
        }
        action={
          compareIds.length >= 2 && (
            <button onClick={runCompare} disabled={comparing} className="sb-btn-primary">
              <GitCompareArrows className="h-4 w-4" />
              {comparing ? 'Comparing...' : `Compare ${compareIds.length} Roles`}
            </button>
          )
        }
      />

      {error && (
        <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="sb-surface mb-6 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search job titles, companies, or skills (e.g., Python, Docker, ML)..."
              className="sb-input pl-10"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
                  category === cat
                    ? 'bg-[#16C7B7] text-[#06201E]'
                    : 'bg-[#0B1120] text-[#94A3B8] hover:bg-[#152238] hover:text-[#F4F7FB]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingRows rows={4} />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-6 w-6" />}
          title="No matching roles found"
          description="Try clearing your search or selecting a broader category."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {jobs.map((job) => {
            const selectedForCompare = compareIds.includes(job.id);
            return (
              <div
                key={job.id}
                className={`sb-surface-interactive flex flex-col justify-between p-5 ${
                  selectedForCompare ? 'ring-1 ring-[#8B7CFF]' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Badge variant="indigo">
                        {job.data_source === 'live_api' ? 'Verified Live' : 'Curated Example'}
                      </Badge>
                      <h3 className="mt-2.5 truncate text-base font-semibold text-[#F4F7FB]">{job.title}</h3>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#94A3B8]">
                        <Building2 className="h-3.5 w-3.5" /> {job.company}
                      </p>
                    </div>
                    <button
                      onClick={() => toggleSave(job)}
                      className={`rounded-lg p-2 transition-colors ${
                        job.is_saved
                          ? 'bg-[#16C7B7]/15 text-[#16C7B7]'
                          : 'bg-[#0B1120] text-[#64748B] hover:text-[#F4F7FB]'
                      }`}
                      aria-label={job.is_saved ? 'Unsave role' : 'Save role'}
                    >
                      <Bookmark className="h-4 w-4" fill={job.is_saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#94A3B8]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {job.location}
                    </span>
                    <span>{job.level}</span>
                    <span className="font-mono text-[#CBD5E1]">{job.salary_range}</span>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#94A3B8]">{job.description}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {job.required_skills.slice(0, 5).map((s) => (
                      <span
                        key={s.name}
                        className="rounded-md border border-slate-400/15 bg-[#0B1120]/70 px-2 py-0.5 font-mono text-[11px] text-[#CBD5E1]"
                      >
                        {s.name}
                      </span>
                    ))}
                    {job.required_skills.length > 5 && (
                      <span className="px-1 py-0.5 text-[11px] text-[#64748B]">
                        +{job.required_skills.length - 5} more
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-400/12 pt-4">
                  <div className="mb-3 flex items-center justify-between text-xs">
                    <span className="text-[#94A3B8]">Quick Fit Estimate</span>
                    <span className="font-mono font-semibold text-[#16C7B7]">
                      {job.quick_match_score !== null ? `${job.quick_match_score.toFixed(0)}%` : 'Add skills'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => runGapAnalysis(job.id)}
                      disabled={analyzingId === job.id}
                      className="sb-btn-primary flex-1 whitespace-nowrap px-3 py-2 text-xs"
                    >
                      {analyzingId === job.id ? 'Analyzing...' : 'Analyze Gap'}
                    </button>
                    <button
                      onClick={() => setSelectedJob(job)}
                      className="sb-btn-secondary whitespace-nowrap px-2.5 py-2 text-xs"
                    >
                      Details
                    </button>
                    <button
                      onClick={() => toggleCompare(job.id)}
                      className={`whitespace-nowrap rounded-[10px] border px-2.5 py-2 text-xs font-medium transition-colors ${
                        selectedForCompare
                          ? 'border-[#8B7CFF] bg-[#8B7CFF]/15 text-[#C4BCFF]'
                          : 'border-slate-400/15 bg-[#0B1120] text-[#94A3B8] hover:text-[#F4F7FB]'
                      }`}
                      title="Select up to 3 roles to compare"
                    >
                      {selectedForCompare ? 'Added' : 'Compare'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Role Detail Modal */}
      <Modal
        open={Boolean(selectedJob)}
        onClose={() => setSelectedJob(null)}
        title={selectedJob ? `${selectedJob.title} — ${selectedJob.company}` : ''}
        wide
      >
        {selectedJob && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo">
                {selectedJob.data_source === 'live_api' ? 'Verified Live Job' : 'Curated Example Role'}
              </Badge>
              <Badge variant="neutral">{selectedJob.category}</Badge>
              <Badge variant="neutral">{selectedJob.level}</Badge>
              <Badge variant="teal">{selectedJob.salary_range}</Badge>
            </div>
            <p className="text-sm leading-relaxed text-[#CBD5E1]">{selectedJob.description}</p>
            <p className="text-xs italic text-[#64748B]">{selectedJob.source_note}</p>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Key Responsibilities
              </h4>
              <ul className="space-y-1.5 text-sm text-[#CBD5E1]">
                {selectedJob.responsibilities.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#16C7B7]" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Required Skills &amp; Target Levels
              </h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {selectedJob.required_skills.map((s) => (
                  <div
                    key={s.name}
                    className="flex items-center justify-between rounded-xl border border-slate-400/12 bg-[#0B1120]/70 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#F4F7FB]">{s.name}</p>
                      <p className="text-[11px] text-[#64748B]">{s.category}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[#16C7B7]">Target {s.required_level}/5</p>
                      <p className="text-[10px] uppercase text-[#94A3B8]">{s.priority} priority</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button onClick={() => toggleSave(selectedJob)} className="sb-btn-secondary">
                {selectedJob.is_saved ? 'Remove Bookmark' : 'Save Role'}
              </button>
              <button onClick={() => runGapAnalysis(selectedJob.id)} className="sb-btn-primary">
                Run Skill Gap Analysis
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Role Comparison Modal */}
      <Modal
        open={Boolean(compareResult)}
        onClose={() => setCompareResult(null)}
        title="Side-by-Side Role Comparison"
        wide
      >
        {compareResult && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-400/15">
                  <th className="py-3 pr-4 font-semibold text-[#94A3B8]">Skill</th>
                  {compareResult.roles.map((r) => (
                    <th key={r.job.id} className="px-3 py-3 text-center">
                      <p className="text-sm font-semibold text-[#F4F7FB]">{r.job.title}</p>
                      <p className="text-[11px] font-normal text-[#94A3B8]">{r.job.company}</p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#16C7B7]">
                        {r.match_score.toFixed(0)}% match
                      </p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-400/10">
                {compareResult.skills.map((skill) => (
                  <tr key={skill}>
                    <td className="py-2.5 pr-4 font-medium text-[#CBD5E1]">{skill}</td>
                    {compareResult.roles.map((r) => {
                      const info = r.skills_map[skill];
                      if (!info) {
                        return (
                          <td key={r.job.id} className="px-3 py-2.5 text-center text-[#475569]">
                            —
                          </td>
                        );
                      }
                      const badge =
                        info.status === 'matched'
                          ? 'teal'
                          : info.status === 'weak'
                            ? 'warn'
                            : 'danger';
                      return (
                        <td key={r.job.id} className="px-3 py-2.5 text-center">
                          <Badge variant={badge}>
                            {info.user_level}/{info.required_level} {info.status}
                          </Badge>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
};
