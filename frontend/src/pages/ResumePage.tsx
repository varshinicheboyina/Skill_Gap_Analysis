import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { ResumeRecord, UserSkill } from '../types';
import { Badge, LoadingRows, PageHeader } from '../components/ui/Primitives';

const CATEGORIES = [
  'Programming Languages',
  'Frontend',
  'Backend & APIs',
  'Databases',
  'Data & AI',
  'Cloud & DevOps',
  'Cybersecurity',
  'Tools & Practices',
  'Design & Product',
  'Soft Skills',
  'General',
];

export const ResumePage: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [skills, setSkills] = useState<UserSkill[]>([]);
  const [latestResume, setLatestResume] = useState<ResumeRecord | null>(null);
  const [history, setHistory] = useState<ResumeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Add manual skill form
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('Programming Languages');
  const [newProf, setNewProf] = useState(3);

  const loadData = useCallback(async () => {
    try {
      const [sList, res, hist] = await Promise.all([
        api.get<UserSkill[]>('/skills/'),
        api.get<ResumeRecord | null>('/resume/latest'),
        api.get<ResumeRecord[]>('/resume/history'),
      ]);
      setSkills(sList);
      setLatestResume(res);
      setHistory(hist);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load resume workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleUpload = async (file: File) => {
    setError('');
    setNotice('');
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF files (.pdf) are supported. Please convert your resume to PDF first.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File exceeds the 10 MB size limit.');
      return;
    }

    setUploading(true);
    setProgress(25);
    const timer = window.setInterval(() => {
      setProgress((p) => (p < 85 ? p + 12 : p));
    }, 220);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const result = await api.upload<ResumeRecord>('/resume/upload', formData);
      setProgress(100);
      setLatestResume(result);
      setHistory((prev) => [result, ...prev.filter((h) => h.id !== result.id)].slice(0, 10));
      setNotice(
        `Parsed ${result.filename} (${result.page_count} page${result.page_count > 1 ? 's' : ''}, ${result.word_count} words) · Extracted ${result.extracted_skills.length} unique skills (${result.added_skills_count} newly added).`,
      );
      const updatedSkills = await api.get<UserSkill[]>('/skills/');
      setSkills(updatedSkills);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Resume parsing failed.');
    } finally {
      window.clearInterval(timer);
      setUploading(false);
      window.setTimeout(() => setProgress(0), 600);
    }
  };

  const handleDeleteResume = async (resumeId: number) => {
    setError('');
    try {
      await api.del(`/resume/${resumeId}`);
      const nextHist = history.filter((h) => h.id !== resumeId);
      setHistory(nextHist);
      if (latestResume?.id === resumeId) {
        setLatestResume(nextHist[0] || null);
      }
      setNotice('Removed resume upload from history.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete resume.');
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    setError('');
    try {
      await api.downloadPdf('/resume/export-pdf', 'SkillBridge_AI_Career_Report.pdf');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to export PDF report.');
    } finally {
      setExporting(false);
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setError('');
    try {
      await api.post<UserSkill>('/skills/', {
        name: newName.trim(),
        category: newCat,
        proficiency: newProf,
      });
      setNewName('');
      setNotice(`Saved skill "${newName.trim()}" to your profile.`);
      setSkills(await api.get<UserSkill[]>('/skills/'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add skill.');
    }
  };

  const handleUpdateProficiency = async (skill: UserSkill, level: number) => {
    try {
      const updated = await api.put<UserSkill>(`/skills/${skill.id}`, { proficiency: level });
      setSkills((prev) => prev.map((s) => (s.id === skill.id ? updated : s)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update skill rating.');
    }
  };

  const handleDeleteSkill = async (skillId: number) => {
    try {
      await api.del(`/skills/${skillId}`);
      setSkills((prev) => prev.filter((s) => s.id !== skillId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete skill.');
    }
  };

  const grouped = skills.reduce<Record<string, UserSkill[]>>((acc, s) => {
    (acc[s.category] ||= []).push(s);
    return acc;
  }, {});

  if (loading) return <LoadingRows rows={4} />;

  return (
    <div>
      <PageHeader
        title="Resume Analysis & Skill Inventory"
        description="Upload a text-based PDF resume to extract, deduplicate, and categorize your skills, then fine-tune proficiency ratings manually."
        meta={
          latestResume && (
            <Badge variant={latestResume.extraction_engine === 'groq_ai' ? 'teal' : 'indigo'}>
              Engine: {latestResume.extraction_engine === 'groq_ai' ? 'Groq AI' : 'Taxonomy NLP Fallback'}
            </Badge>
          )
        }
        action={
          <button
            onClick={handleExportPdf}
            disabled={exporting}
            className="sb-btn-secondary"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {exporting ? 'Exporting...' : 'Export PDF Report'}
          </button>
        }
      />

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#16C7B7]/30 bg-[#16C7B7]/10 px-4 py-3 text-sm text-[#86EFE5]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Upload Dropzone + Latest Summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files[0];
            if (file) void handleUpload(file);
          }}
          className={`sb-surface flex flex-col items-center justify-center border-2 border-dashed p-8 text-center transition-all lg:col-span-7 ${
            dragging ? 'border-[#16C7B7] bg-[#16C7B7]/[0.06]' : 'border-slate-400/25'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUpload(file);
              e.target.value = '';
            }}
          />
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#16C7B7]/12 text-[#16C7B7]">
            {uploading ? <Loader2 className="h-7 w-7 animate-spin" /> : <UploadCloud className="h-7 w-7" />}
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#F4F7FB]">
            {uploading ? 'Parsing PDF & Extracting Skills...' : 'Drag & drop your PDF resume here'}
          </h3>
          <p className="mt-1.5 max-w-md text-xs text-[#94A3B8]">
            Accepts unlocked, text-based PDF files up to 10 MB. Parsed securely with PyMuPDF; duplicates are automatically merged.
          </p>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="sb-btn-primary mt-5"
          >
            Choose PDF File
          </button>

          {progress > 0 && (
            <div className="mt-5 w-full max-w-sm">
              <div className="h-2 overflow-hidden rounded-full bg-[#0B1120]">
                <div
                  className="h-full rounded-full bg-[#16C7B7] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">{progress}%</p>
            </div>
          )}
        </div>

        {/* Latest Resume Summary & Suggestions */}
        <div className="sb-surface p-6 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-[#8B7CFF]" />
            <h3 className="text-base font-semibold text-[#F4F7FB]">Latest Analysis Summary</h3>
          </div>
          {latestResume ? (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl bg-[#0B1120]/70 p-3.5 text-xs">
                <p className="font-semibold text-[#F4F7FB]">{latestResume.filename}</p>
                <p className="mt-1 text-[#94A3B8]">
                  {latestResume.page_count} page(s) · {latestResume.word_count} words ·{' '}
                  {latestResume.extracted_skills.length} skills extracted
                </p>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Resume Improvement Suggestions
                </p>
                <div className="space-y-2">
                  {latestResume.suggestions.slice(0, 4).map((s, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-400/12 bg-[#0B1120]/50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F4F7FB]">{s.title}</span>
                        <Badge
                          variant={s.priority === 'high' ? 'danger' : s.priority === 'medium' ? 'warn' : 'neutral'}
                        >
                          {s.priority}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[#94A3B8]">{s.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-[#94A3B8]">
              No PDF uploaded yet. Upload your resume on the left to inspect extracted keywords and tailored improvement suggestions.
            </p>
          )}
        </div>
      </div>

      {/* Add Manual Skill Bar */}
      <form onSubmit={handleAddSkill} className="sb-surface mt-6 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F4F7FB]">Add or Update a Skill Manually</h3>
          <span className="text-xs text-[#94A3B8]">Total logged: {skills.length}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g., PostgreSQL, Docker, PyTorch..."
            className="sb-input sm:col-span-4"
          />
          <select
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            className="sb-input sm:col-span-3"
          >
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            value={newProf}
            onChange={(e) => setNewProf(Number(e.target.value))}
            className="sb-input sm:col-span-3"
          >
            <option value={1}>1/5 · Awareness</option>
            <option value={2}>2/5 · Beginner</option>
            <option value={3}>3/5 · Intermediate</option>
            <option value={4}>4/5 · Proficient</option>
            <option value={5}>5/5 · Expert</option>
          </select>
          <button type="submit" className="sb-btn-primary sm:col-span-2">
            <Plus className="h-4 w-4" /> Save
          </button>
        </div>
      </form>

      {/* Categorized Skills Grid */}
      <div className="mt-6 space-y-5">
        {Object.keys(grouped).length === 0 ? (
          <div className="sb-surface p-10 text-center text-sm text-[#94A3B8]">
            Your skill inventory is currently empty. Upload a PDF resume or add skills above.
          </div>
        ) : (
          Object.entries(grouped)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([category, items]) => (
              <div key={category} className="sb-surface p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#F4F7FB]">{category}</h3>
                  <Badge variant="neutral">{items.length}</Badge>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((skill) => (
                    <div
                      key={skill.id}
                      className="rounded-xl border border-slate-400/12 bg-[#0B1120]/65 p-3.5 transition-colors hover:border-slate-400/25"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#F4F7FB]">{skill.name}</p>
                          <span className="text-[11px] capitalize text-[#64748B]">Source: {skill.source}</span>
                        </div>
                        <button
                          onClick={() => handleDeleteSkill(skill.id)}
                          className="rounded-lg p-1 text-[#64748B] transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                          aria-label={`Remove ${skill.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-[#3AE0D1]">
                          Level {skill.proficiency}/5
                        </span>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => handleUpdateProficiency(skill, lvl)}
                              title={`Set ${skill.name} proficiency to ${lvl}/5`}
                              className={`h-6 w-6 rounded-md font-mono text-[11px] font-semibold transition-colors ${
                                lvl <= skill.proficiency
                                  ? 'bg-[#16C7B7] text-[#06201E]'
                                  : 'bg-[#152238] text-[#64748B] hover:text-[#F4F7FB]'
                              }`}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
        )}
      </div>

      {/* Upload History */}
      {history.length > 0 && (
        <div className="sb-surface mt-6 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F4F7FB]">Recent Resume Uploads</h3>
            <Badge variant="neutral">{history.length}</Badge>
          </div>
          <div className="divide-y divide-slate-400/10">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs first:pt-1 last:pb-1"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#F4F7FB]">{item.filename}</p>
                  <p className="mt-0.5 text-[#94A3B8]">
                    {item.page_count} page(s) · {item.word_count} words · {item.extracted_skills.length} skills ·{' '}
                    {new Date(item.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={item.extraction_engine === 'groq_ai' ? 'teal' : 'indigo'}>
                    {item.extraction_engine === 'groq_ai' ? 'Groq AI' : 'Taxonomy'}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => handleDeleteResume(item.id)}
                    className="rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                    aria-label={`Delete ${item.filename}`}
                    title="Remove from history"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
