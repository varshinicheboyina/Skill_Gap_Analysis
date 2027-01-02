import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Clock, GraduationCap, Target, TrendingUp } from 'lucide-react';
import { api } from '../lib/api';
import type { ProgressAnalyticsData } from '../types';
import { Badge, EmptyState, LoadingRows, PageHeader, StatCard } from '../components/ui/Primitives';

const TOOLTIP_STYLE = {
  backgroundColor: '#0B1120',
  border: '1px solid rgba(148,163,184,0.22)',
  borderRadius: 10,
  color: '#F4F7FB',
  fontSize: 12,
};

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<ProgressAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<ProgressAnalyticsData>('/analytics/progress')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load analytics.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingRows rows={4} />;
  if (error || !data) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-6 w-6" />}
        title={error ? 'Unable to load analytics' : 'No analytics available'}
        description={error || 'Run a skill gap analysis or complete learning tasks to populate visualizations.'}
      />
    );
  }

  const breakdown = data.latest_breakdown || [];
  const radarData = breakdown.slice(0, 8).map((b) => ({
    skill: b.skill_name.length > 14 ? `${b.skill_name.slice(0, 12)}…` : b.skill_name,
    you: b.user_level,
    required: b.required_level,
  }));

  const barCompare = breakdown.map((b) => ({
    skill: b.skill_name.length > 16 ? `${b.skill_name.slice(0, 14)}…` : b.skill_name,
    you: b.user_level,
    required: b.required_level,
  }));

  const matched = breakdown.filter((b) => b.status === 'matched').length;
  const weak = breakdown.filter((b) => b.status === 'weak').length;
  const missing = breakdown.filter((b) => b.status === 'missing').length;
  const pieData = [
    { name: 'Matched', value: matched, color: '#16C7B7' },
    { name: 'Weak', value: weak, color: '#F59E0B' },
    { name: 'Missing', value: missing, color: '#F43F5E' },
  ].filter((x) => x.value > 0);

  return (
    <div>
      <PageHeader
        title="Advanced & Progress Analytics"
        description="Every chart below connects directly to your real skill profile, gap analyses, and logged snapshots—zero fabricated history."
        meta={
          <Badge variant={data.has_real_history ? 'teal' : 'neutral'}>
            {data.timeline.length} Recorded Snapshot{data.timeline.length === 1 ? '' : 's'}
          </Badge>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Current Match"
          value={data.current_match_score !== null ? `${data.current_match_score.toFixed(1)}%` : '—'}
          subtext={
            data.previous_match_score !== null
              ? `Prev: ${data.previous_match_score.toFixed(1)}% (${data.score_delta && data.score_delta >= 0 ? '+' : ''}${data.score_delta}%)`
              : 'No previous analysis yet'
          }
          icon={<Target className="h-5 w-5" />}
          accent="teal"
        />
        <StatCard
          label="Skills Acquired"
          value={data.skills_acquired_count}
          subtext={`${data.skills_still_missing.length} missing on current target`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Learning Hours"
          value={`${data.learning_hours.toFixed(1)}h`}
          subtext={`${data.completed_courses} completed resources`}
          icon={<Clock className="h-5 w-5" />}
          accent="warn"
        />
        <StatCard
          label="Roadmap Completion"
          value={`${data.roadmap_completion_pct.toFixed(0)}%`}
          subtext={`${data.completed_tasks}/${data.total_tasks} tasks finished`}
          icon={<GraduationCap className="h-5 w-5" />}
          accent="teal"
        />
      </div>

      {/* Radar + Doughnut */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="sb-surface p-6 lg:col-span-7">
          <h3 className="text-base font-semibold text-[#F4F7FB]">Current vs. Required Skills Radar</h3>
          <p className="mt-0.5 text-xs text-[#94A3B8]">Up to 8 role requirements plotted on a 0–5 scale.</p>
          {radarData.length < 3 ? (
            <div className="flex h-72 items-center justify-center text-sm text-[#94A3B8]">
              Run a Skill Gap Analysis to display your skill radar chart.
            </div>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(148,163,184,0.18)" />
                  <PolarAngleAxis dataKey="skill" tick={{ fill: '#CBD5E1', fontSize: 11 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 5]} tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} />
                  <Radar name="Required Level" dataKey="required" stroke="#8B7CFF" fill="#8B7CFF" fillOpacity={0.22} />
                  <Radar name="Your Level" dataKey="you" stroke="#16C7B7" fill="#16C7B7" fillOpacity={0.35} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#CBD5E1' }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="sb-surface p-6 lg:col-span-5">
          <h3 className="text-base font-semibold text-[#F4F7FB]">Skill Status Distribution</h3>
          <p className="mt-0.5 text-xs text-[#94A3B8]">Matched, weak, and missing skills on latest role.</p>
          {pieData.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-sm text-[#94A3B8]">
              No analysis data yet.
            </div>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={62}
                    outerRadius={94}
                    paddingAngle={4}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Bar Comparison */}
      <div className="sb-surface mt-6 p-6">
        <h3 className="text-base font-semibold text-[#F4F7FB]">Individual Skill Comparison</h3>
        <p className="mt-0.5 text-xs text-[#94A3B8]">Your proficiency rating side-by-side with target role expectations.</p>
        {barCompare.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-[#94A3B8]">
            Run a Skill Gap Analysis to compare individual skills.
          </div>
        ) : (
          <div className="mt-4" style={{ height: Math.max(260, barCompare.length * 36) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barCompare} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" horizontal={false} />
                <XAxis type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fill: '#64748B', fontSize: 11 }} />
                <YAxis type="category" dataKey="skill" width={115} tick={{ fill: '#CBD5E1', fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="you" name="Your Level" fill="#16C7B7" radius={[0, 5, 5, 0]} barSize={12} />
                <Bar dataKey="required" name="Required Level" fill="#8B7CFF" radius={[0, 5, 5, 0]} barSize={12} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Real Progress Trend + Company Skill Demand */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="sb-surface p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#F4F7FB]">Historical Progress Trend</h3>
              <p className="mt-0.5 text-xs text-[#94A3B8]">Only real recorded snapshots are plotted.</p>
            </div>
            <Badge variant="teal">Verified Only</Badge>
          </div>
          {data.timeline.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-center text-sm text-[#94A3B8]">
              Complete an analysis, roadmap task, or course to record your first real snapshot.
            </div>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.timeline}>
                  <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#94A3B8', fontSize: 11 }} unit="%" />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="match_score"
                    name="Match Score %"
                    stroke="#16C7B7"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#16C7B7' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="sb-surface p-6 lg:col-span-6">
          <h3 className="text-base font-semibold text-[#F4F7FB]">Employer Skill Demand Across Curated Roles</h3>
          <p className="mt-0.5 text-xs text-[#94A3B8]">Percentage of benchmark job specs requesting each skill.</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.company_demand.slice(0, 8)} layout="vertical" margin={{ left: 10, right: 18 }}>
                <XAxis type="number" domain={[0, 100]} tick={{ fill: '#94A3B8', fontSize: 11 }} unit="%" />
                <YAxis type="category" dataKey="skill" width={100} tick={{ fill: '#CBD5E1', fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="demand_pct" name="Role Demand %" fill="#8B7CFF" radius={[0, 5, 5, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {data.skills_still_missing.length > 0 && (
        <div className="sb-surface mt-6 p-5">
          <h3 className="text-sm font-semibold text-[#F4F7FB]">Skills Still Missing for Current Target</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {data.skills_still_missing.map((s) => (
              <Badge key={s} variant="danger">
                {s}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
