import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  PlayCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import type { LearningResourceItem, RecommendationsResponse } from '../types';
import { Badge, EmptyState, LoadingRows, PageHeader } from '../components/ui/Primitives';

const DIFFICULTIES = ['All', 'Beginner', 'Intermediate', 'Advanced'];
const TYPES: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'All Sources' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'book', label: 'Books' },
  { key: 'course', label: 'Courses' },
  { key: 'saved', label: 'Saved & Completed' },
];

export const LearningHubPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [skillFilter, setSkillFilter] = useState<string>(searchParams.get('skill') || 'All');
  const [difficulty, setDifficulty] = useState('All');
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [items, setItems] = useState<LearningResourceItem[]>([]);
  const [gapSkills, setGapSkills] = useState<string[]>([]);
  const [integrations, setIntegrations] = useState<RecommendationsResponse['integrations'] | null>(null);

  useEffect(() => {
    const paramSkill = searchParams.get('skill');
    if (paramSkill) {
      setSkillFilter(paramSkill);
      setTypeFilter('all');
    }
  }, [searchParams]);

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (typeFilter === 'saved') {
        const saved = await api.get<LearningResourceItem[]>('/recommendations/saved');
        setItems(saved);
      } else {
        const params = new URLSearchParams();
        if (skillFilter !== 'All') params.set('skill', skillFilter);
        params.set('difficulty', difficulty);
        params.set('type', typeFilter);
        const res = await api.get<RecommendationsResponse>(`/recommendations/?${params.toString()}`);
        setItems(res.items);
        setGapSkills(res.gap_skills);
        setIntegrations(res.integrations);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load learning recommendations.');
    } finally {
      setLoading(false);
    }
  }, [skillFilter, difficulty, typeFilter]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const toggleFlag = async (item: LearningResourceItem, field: 'is_saved' | 'is_completed') => {
    setError('');
    try {
      const nextVal = !item[field];
      const updated = await api.post<LearningResourceItem>('/recommendations/bookmark', {
        resource_key: item.resource_key,
        skill_name: item.skill_name,
        resource_type: item.resource_type,
        title: item.title,
        provider: item.provider,
        url: item.url,
        difficulty: item.difficulty,
        duration: item.duration,
        price_status: item.price_status,
        description: item.description,
        thumbnail_url: item.thumbnail_url,
        source_mode: item.source_mode,
        is_saved: field === 'is_saved' ? nextVal : item.is_saved,
        is_completed: field === 'is_completed' ? nextVal : item.is_completed,
        logged_hours:
          field === 'is_completed' && nextVal ? Math.max(item.logged_hours || 0, 2) : item.logged_hours,
      });
      setItems((prev) =>
        typeFilter === 'saved' && !updated.is_saved && !updated.is_completed
          ? prev.filter((x) => x.resource_key !== item.resource_key)
          : prev.map((x) => (x.resource_key === item.resource_key ? { ...x, ...updated } : x)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update resource status.');
    }
  };

  const logExtraHours = async (item: LearningResourceItem, delta: number) => {
    if (!item.id) return;
    setError('');
    const nextHours = Math.max(0, Number(((item.logged_hours || 0) + delta).toFixed(1)));
    try {
      const updated = await api.patch<LearningResourceItem>(`/recommendations/${item.id}/status`, {
        logged_hours: nextHours,
      });
      setItems((prev) =>
        prev.map((x) => (x.resource_key === item.resource_key ? { ...x, ...updated } : x)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log learning hours.');
    }
  };

  const skillOptions = Array.from(new Set(['All', ...gapSkills, ...(skillFilter !== 'All' ? [skillFilter] : [])]));

  return (
    <div>
      <PageHeader
        title="AI Learning Hub"
        description="Targeted YouTube tutorials, Open Library / Google Books titles, and verified online courses mapped directly to your weak and missing skills."
        meta={
          integrations && (
            <>
              <Badge variant="neutral">
                YouTube: {integrations.youtube_mode === 'youtube_api' ? 'Live API' : 'Real Search URLs'}
              </Badge>
              <Badge variant="indigo">
                Books: {integrations.books_mode === 'google_books' ? 'Google Books API' : 'Open Library API'}
              </Badge>
              <Badge variant="teal">Courses: Verified Platforms</Badge>
            </>
          )
        }
      />

      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="sb-surface mb-6 space-y-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          {TYPES.map((t) => (
            <button
              key={t.key}
              onClick={() => setTypeFilter(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                typeFilter === t.key
                  ? 'bg-[#16C7B7] text-[#06201E]'
                  : 'bg-[#0B1120] text-[#94A3B8] hover:bg-[#152238] hover:text-[#F4F7FB]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {typeFilter !== 'saved' && (
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-400/12 pt-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#94A3B8]">Skill:</span>
              <select
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
                className="sb-input w-auto py-1.5 text-xs"
              >
                {skillOptions.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#94A3B8]">Difficulty:</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="sb-input w-auto py-1.5 text-xs"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingRows rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title={typeFilter === 'saved' ? 'No saved resources yet' : 'No matching resources found'}
          description={
            typeFilter === 'saved'
              ? 'Bookmark tutorials, books, or courses to track them here and log learning progress.'
              : 'Try broadening your difficulty or skill filter.'
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const Icon =
              item.resource_type === 'youtube'
                ? PlayCircle
                : item.resource_type === 'book'
                  ? BookOpen
                  : GraduationCap;
            const iconTone =
              item.resource_type === 'youtube'
                ? 'bg-rose-500/12 text-rose-300'
                : item.resource_type === 'book'
                  ? 'bg-[#8B7CFF]/12 text-[#AFA4FF]'
                  : 'bg-[#16C7B7]/12 text-[#3AE0D1]';
            return (
              <div
                key={item.resource_key}
                className="sb-surface-interactive flex flex-col justify-between overflow-hidden"
              >
                {item.thumbnail_url && (
                  <div className="h-36 w-full overflow-hidden bg-[#0B1120]">
                    <img
                      src={item.thumbnail_url}
                      alt={item.title}
                      className="h-full w-full object-cover opacity-90 transition-transform duration-300 hover:scale-105"
                      loading="lazy"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconTone}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <Badge variant="neutral">{item.skill_name}</Badge>
                    </div>
                    <Badge variant={item.price_status.toLowerCase().includes('free') ? 'teal' : 'indigo'}>
                      {item.price_status}
                    </Badge>
                  </div>

                  <h3 className="mt-3.5 text-sm font-semibold leading-snug text-[#F4F7FB]">{item.title}</h3>
                  <p className="mt-1 text-xs font-medium text-[#94A3B8]">{item.provider}</p>
                  <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-[#64748B]">
                    {item.description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8]">
                    <span>{item.difficulty}</span>
                    {item.duration && <span>· {item.duration}</span>}
                    {item.source_mode && (
                      <span className="rounded bg-[#0B1120] px-1.5 py-0.5 font-mono text-[10px] text-[#64748B]">
                        {item.source_mode.replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>

                  {item.id && (item.is_saved || item.is_completed) && (
                    <div className="mt-3 flex items-center justify-between rounded-lg bg-[#0B1120]/70 px-2.5 py-1.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 text-[#CBD5E1]">
                        <Clock className="h-3 w-3 text-[#16C7B7]" />
                        <span className="font-mono">{(item.logged_hours || 0).toFixed(1)}h</span> logged
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void logExtraHours(item, 1)}
                          className="rounded bg-[#152238] px-2 py-0.5 font-mono text-[10px] text-[#3AE0D1] transition-colors hover:bg-[#16C7B7] hover:text-[#06201E]"
                          title="Log +1 hour"
                        >
                          +1h
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex items-center gap-2 border-t border-slate-400/12 pt-3.5">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="sb-btn-primary flex-1 py-2 text-xs"
                    >
                      Open <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      onClick={() => void toggleFlag(item, 'is_saved')}
                      className={`rounded-[10px] border p-2 transition-all duration-150 ${
                        item.is_saved
                          ? 'border-[#8B7CFF]/40 bg-[#8B7CFF]/15 text-[#AFA4FF]'
                          : 'border-slate-400/15 bg-[#0B1120] text-[#64748B] hover:border-slate-400/30 hover:text-[#F4F7FB]'
                      }`}
                      title={item.is_saved ? 'Remove bookmark' : 'Save resource'}
                      aria-label={item.is_saved ? 'Remove bookmark' : 'Save resource'}
                    >
                      <Bookmark className="h-4 w-4" fill={item.is_saved ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      onClick={() => void toggleFlag(item, 'is_completed')}
                      className={`rounded-[10px] border p-2 transition-all duration-150 ${
                        item.is_completed
                          ? 'border-[#16C7B7]/40 bg-[#16C7B7]/15 text-[#16C7B7]'
                          : 'border-slate-400/15 bg-[#0B1120] text-[#64748B] hover:border-slate-400/30 hover:text-[#F4F7FB]'
                      }`}
                      title={item.is_completed ? 'Completed' : 'Mark completed'}
                      aria-label={item.is_completed ? 'Mark incomplete' : 'Mark completed'}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
