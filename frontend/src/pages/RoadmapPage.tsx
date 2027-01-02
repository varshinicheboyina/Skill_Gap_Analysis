import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Loader2,
  Map,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { JobRole, Roadmap } from '../types';
import { Badge, EmptyState, LoadingRows, PageHeader } from '../components/ui/Primitives';

export const RoadmapPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [jobs, setJobs] = useState<JobRole[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<number | ''>(
    searchParams.get('jobId') ? Number(searchParams.get('jobId')) : '',
  );
  const [durationDays, setDurationDays] = useState<30 | 60 | 90>(60);
  const [weeklyHours, setWeeklyHours] = useState(user?.weekly_goal_hours ?? 10);
  const [customFocus, setCustomFocus] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const paramId = searchParams.get('jobId');
    if (paramId) setSelectedJobId(Number(paramId));
  }, [searchParams]);

  useEffect(() => {
    setError('');
    Promise.all([api.get<Roadmap[]>('/roadmap/'), api.get<JobRole[]>('/jobs/')])
      .then(([rms, jList]) => {
        setRoadmaps(rms);
        setJobs(jList);
        if (rms.length > 0) setActiveId(rms[0].id);
        if (!searchParams.get('jobId') && jList.length > 0) setSelectedJobId(jList[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load roadmaps.'))
      .finally(() => setLoading(false));
  }, [searchParams]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError('');
    try {
      const created = await api.post<Roadmap>('/roadmap/generate', {
        job_id: selectedJobId ? Number(selectedJobId) : null,
        duration_days: durationDays,
        weekly_hours: weeklyHours,
        custom_focus: customFocus.trim(),
      });
      setRoadmaps((prev) => [created, ...prev]);
      setActiveId(created.id);
      setCustomFocus('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTask = async (taskId: number, current: boolean) => {
    setError('');
    try {
      const updated = await api.patch<Roadmap>(`/roadmap/tasks/${taskId}`, { is_completed: !current });
      setRoadmaps((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task status.');
    }
  };

  const handleDelete = async (roadmapId: number) => {
    setError('');
    try {
      await api.del(`/roadmap/${roadmapId}`);
      setRoadmaps((prev) => {
        const next = prev.filter((r) => r.id !== roadmapId);
        if (activeId === roadmapId) setActiveId(next[0]?.id ?? null);
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete roadmap.');
    }
  };

  if (loading) return <LoadingRows rows={4} />;

  const active = roadmaps.find((r) => r.id === activeId) || roadmaps[0] || null;
  const tasksByWeek = (active?.tasks || []).reduce<Record<number, typeof active.tasks>>((acc, t) => {
    (acc[t.week_number] ||= []).push(t);
    return acc;
  }, {});

  return (
    <div>
      <PageHeader
        title="Personalized Learning Roadmap"
        description="Generate a 30, 60, or 90-day milestone plan tailored to your exact skill gaps and weekly study budget."
      />

      {error && (
        <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Generator Bar */}
      <form onSubmit={handleGenerate} className="sb-surface mb-6 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Plus className="h-4 w-4 text-[#16C7B7]" />
          <h3 className="text-sm font-semibold text-[#F4F7FB]">Generate New Plan</h3>
        </div>
        <div className="grid gap-3 md:grid-cols-12">
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value ? Number(e.target.value) : '')}
            className="sb-input md:col-span-4"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} ({j.company})
              </option>
            ))}
          </select>

          <div className="flex rounded-[10px] bg-[#0B1120] p-1 md:col-span-3">
            {([30, 60, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDurationDays(d)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                  durationDays === d ? 'bg-[#16C7B7] text-[#06201E]' : 'text-[#94A3B8] hover:text-[#F4F7FB]'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>

          <input
            type="number"
            min={2}
            max={60}
            value={weeklyHours}
            onChange={(e) => setWeeklyHours(Number(e.target.value))}
            className="sb-input md:col-span-2"
            aria-label="Weekly study hours"
            title="Weekly study hours"
          />

          <button type="submit" disabled={generating} className="sb-btn-primary md:col-span-3">
            {generating && <Loader2 className="h-4 w-4 animate-spin" />}
            Generate Roadmap
          </button>
        </div>
        <input
          type="text"
          value={customFocus}
          onChange={(e) => setCustomFocus(e.target.value)}
          placeholder="Optional focus area (e.g., System Design interviews, Kubernetes deployment, portfolio capstone)..."
          className="sb-input mt-3 text-xs"
        />
      </form>

      {!active ? (
        <EmptyState
          icon={<Map className="h-6 w-6" />}
          title="No roadmaps yet"
          description="Use the generator above to build a structured 30, 60, or 90-day learning schedule from your skill gaps."
        />
      ) : (
        <div className="space-y-6">
          {/* Switcher if multiple roadmaps */}
          {roadmaps.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {roadmaps.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setActiveId(r.id)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                    r.id === active.id
                      ? 'border-[#16C7B7]/40 bg-[#16C7B7]/12 text-[#3AE0D1]'
                      : 'border-slate-400/15 bg-[#111B2E] text-[#94A3B8] hover:text-[#F4F7FB]'
                  }`}
                >
                  {r.title} ({r.completion_pct.toFixed(0)}%)
                </button>
              ))}
            </div>
          )}

          {/* Active Roadmap Summary */}
          <div className="sb-surface p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="teal">{active.duration_days}-Day Plan</Badge>
                  <Badge variant="indigo">
                    {active.generation_engine === 'groq_ai' ? 'Groq AI' : 'Gap-Grounded Engine'}
                  </Badge>
                </div>
                <h2 className="mt-2.5 text-xl font-bold text-[#F4F7FB]">{active.title}</h2>
                <p className="mt-1 flex items-center gap-3 text-xs text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {active.weekly_hours} hrs/week goal
                  </span>
                  <span>
                    {active.completed_hours.toFixed(1)} / {active.total_hours.toFixed(1)} hrs completed
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Completion</p>
                  <p className="font-mono text-2xl font-bold text-[#16C7B7]">
                    {active.completion_pct.toFixed(0)}%
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(active.id)}
                  className="rounded-lg border border-slate-400/15 p-2 text-[#94A3B8] hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-300"
                  title="Delete roadmap"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#0B1120]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#16C7B7] to-[#8B7CFF] transition-all duration-300"
                style={{ width: `${active.completion_pct}%` }}
              />
            </div>
          </div>

          {/* Weekly Timeline */}
          <div className="relative space-y-5 pl-6 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-px before:bg-slate-400/20">
            {Object.entries(tasksByWeek)
              .sort(([a], [b]) => Number(a) - Number(b))
              .map(([week, tasks]) => (
                <div key={week} className="relative">
                  <span className="absolute -left-6 top-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#16C7B7] bg-[#0B1120] font-mono text-[10px] font-bold text-[#16C7B7]">
                    {week}
                  </span>
                  <h3 className="mb-3 text-sm font-semibold text-[#CBD5E1]">Week {week}</h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {tasks.map((task) => (
                      <div
                        key={task.id}
                        className={`sb-surface p-4 transition-all ${
                          task.is_completed ? 'border-[#16C7B7]/30 opacity-85' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            onClick={() => handleToggleTask(task.id, task.is_completed)}
                            className="mt-0.5 shrink-0 text-[#16C7B7] transition-transform active:scale-90"
                            aria-label={`Mark ${task.title} complete`}
                          >
                            {task.is_completed ? (
                              <CheckCircle2 className="h-5 w-5" />
                            ) : (
                              <Circle className="h-5 w-5 text-[#64748B] hover:text-[#16C7B7]" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p
                                className={`text-sm font-semibold ${
                                  task.is_completed ? 'text-[#94A3B8] line-through' : 'text-[#F4F7FB]'
                                }`}
                              >
                                {task.title}
                              </p>
                              <Badge
                                variant={
                                  task.priority === 'high'
                                    ? 'danger'
                                    : task.priority === 'medium'
                                      ? 'warn'
                                      : 'neutral'
                                }
                              >
                                {task.estimated_hours.toFixed(1)}h
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs text-[#94A3B8]">{task.description}</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {task.resources.map((res, idx) => (
                                <a
                                  key={idx}
                                  href={res.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-400/15 bg-[#0B1120] px-2 py-1 text-[11px] text-[#CBD5E1] transition-colors hover:border-[#16C7B7]/40 hover:text-[#16C7B7]"
                                >
                                  {res.title}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
