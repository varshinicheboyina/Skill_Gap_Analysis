import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileSearch,
  GitCompareArrows,
  Layers,
  Map,
  MessageSquareText,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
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
import { useAuth } from '../context/AuthContext';
import { Badge, BrandLogo } from '../components/ui/Primitives';

const SAMPLE_RADAR = [
  { skill: 'TypeScript', you: 3, target: 4 },
  { skill: 'React', you: 4, target: 4 },
  { skill: 'Python', you: 4, target: 4 },
  { skill: 'PostgreSQL', you: 1, target: 3 },
  { skill: 'Docker', you: 1, target: 3 },
  { skill: 'Testing', you: 2, target: 3 },
];

const SAMPLE_DEMAND = [
  { skill: 'Python', demand: 75 },
  { skill: 'SQL', demand: 67 },
  { skill: 'Docker', demand: 67 },
  { skill: 'TypeScript', demand: 33 },
  { skill: 'REST APIs', demand: 58 },
];

const FEATURES = [
  {
    icon: FileSearch,
    title: 'Resume Intelligence',
    desc: 'Drag-and-drop PDF parsing with PyMuPDF and Groq AI extraction. Deduplicates synonyms, flags missing metrics, and lets you edit every proficiency rating.',
  },
  {
    icon: GitCompareArrows,
    title: 'Explainable Gap Engine',
    desc: 'Transparent weighted scoring compares your verified skills against target roles—classifying matched, weak, and missing requirements with clear rationale.',
  },
  {
    icon: BarChart3,
    title: 'Career Readiness Analytics',
    desc: 'Interactive radar, doughnut, and comparison charts grounded strictly in real snapshots—zero fabricated history charts or vanity scores.',
  },
  {
    icon: BookOpen,
    title: 'Verified Learning Hub',
    desc: 'Discover tutorials via YouTube Data API or real search URLs, books from Open Library / Google Books, and verified Coursera, edX, AWS, Microsoft Learn & NPTEL links.',
  },
  {
    icon: Map,
    title: '30 / 60 / 90-Day Roadmaps',
    desc: 'Turn exact skill gaps into weekly milestones with estimated study hours, curated resources, and persistent completion tracking.',
  },
  {
    icon: MessageSquareText,
    title: 'Context-Aware AI Coach',
    desc: 'Ask what to learn next, evaluate readiness, or improve resume bullets using your live profile context with privacy safeguards.',
  },
];

const STEPS = [
  {
    num: '01',
    icon: Upload,
    title: 'Upload Your Resume',
    desc: 'Import a PDF resume to automatically extract and categorize your technical stack, then fine-tune proficiency ratings honestly.',
  },
  {
    num: '02',
    icon: Compass,
    title: 'Compare Against Target Roles',
    desc: 'Pick curated role benchmarks, run explainable skill-gap analysis, and uncover exact weighted readiness scores.',
  },
  {
    num: '03',
    icon: Layers,
    title: 'Execute Your Roadmap',
    desc: 'Follow curated videos, books, and courses across a structured 30/60/90-day plan while tracking real score improvements.',
  },
];

const SAMPLE_RESOURCES = [
  {
    type: 'YouTube',
    title: 'PostgreSQL Indexing & Query Planning',
    provider: 'YouTube Search · Real Tutorial Links',
    meta: 'Free · Beginner–Intermediate',
    icon: PlayCircle,
    tone: 'text-rose-300 bg-rose-500/12',
  },
  {
    type: 'Book',
    title: 'Designing Data-Intensive Applications',
    provider: 'Martin Kleppmann · Open Library',
    meta: 'Reference · Advanced',
    icon: BookOpen,
    tone: 'text-[#AFA4FF] bg-[#8B7CFF]/12',
  },
  {
    type: 'Course',
    title: 'Deploy Cloud-Native Apps with Docker',
    provider: 'Microsoft Learn · Verified Path',
    meta: 'Free · 4 hrs',
    icon: ExternalLink,
    tone: 'text-[#3AE0D1] bg-[#16C7B7]/12',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, startDemo } = useAuth();
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState('');

  const handleAnalyzeCta = () => {
    navigate(user ? '/app/resume' : '/auth?mode=register');
  };

  const handleTryDemo = async () => {
    setDemoError('');
    setDemoLoading(true);
    try {
      await startDemo();
      navigate('/app');
    } catch {
      setDemoError('Could not connect to the SkillBridge backend. Please verify the API server is running.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F4F7FB]">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-400/12 bg-[#0B1120]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#top" className="focus:outline-none">
            <BrandLogo />
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#94A3B8] md:flex">
            <a href="#how-it-works" className="transition-colors hover:text-[#F4F7FB]">
              How It Works
            </a>
            <a href="#features" className="transition-colors hover:text-[#F4F7FB]">
              Features
            </a>
            <a href="#analytics-preview" className="transition-colors hover:text-[#F4F7FB]">
              Analytics
            </a>
            <a href="#learning-preview" className="transition-colors hover:text-[#F4F7FB]">
              Learning Hub
            </a>
            <a href="#why" className="transition-colors hover:text-[#F4F7FB]">
              Why Us
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {user ? (
              <button onClick={() => navigate('/app')} className="sb-btn-primary px-3.5 py-2 text-xs sm:px-4 sm:py-2.5 sm:text-sm">
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <>
                <button
                  onClick={() => navigate('/auth?mode=login')}
                  className="sb-btn-ghost px-3 py-2 text-xs sm:text-sm"
                >
                  Login
                </button>
                <button
                  onClick={() => navigate('/auth?mode=register')}
                  className="sb-btn-primary px-3.5 py-2 text-xs sm:px-4 sm:py-2.5 sm:text-sm"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative overflow-hidden border-b border-slate-400/10">
        <div
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            background:
              'radial-gradient(circle at 20% 25%, rgba(22,199,183,0.16), transparent 45%), radial-gradient(circle at 82% 20%, rgba(139,124,255,0.14), transparent 42%)',
          }}
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6"
          >
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-[#F4F7FB] sm:text-5xl lg:text-[54px]">
              Know Your Skills. Discover Your Gaps. Build Your Future.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg">
              SkillBridge AI transforms your resume into an explainable career readiness profile—benchmarking your stack against target roles, surfacing verified learning resources, and generating actionable 30/60/90-day roadmaps.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button onClick={handleAnalyzeCta} className="sb-btn-primary px-6 py-3 text-[15px]">
                Get Started / Sign Up <ArrowRight className="h-4 w-4" />
              </button>
              {!user && (
                <button
                  onClick={() => navigate('/auth?mode=login')}
                  className="sb-btn-secondary px-5 py-3 text-[15px]"
                >
                  Login
                </button>
              )}
              {!user && (
                <button
                  onClick={handleTryDemo}
                  disabled={demoLoading}
                  className="sb-btn-ghost text-sm text-[#3AE0D1] hover:text-[#16C7B7]"
                >
                  {demoLoading ? 'Loading demo...' : 'Try Demo Workspace'}
                </button>
              )}
            </div>
            {demoError && (
              <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {demoError}
              </p>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#16C7B7]" /> Explainable weighted scoring
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#16C7B7]" /> Verified links, zero fake IDs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#16C7B7]" /> PDF report export
              </span>
            </div>
          </motion.div>

          {/* Product Illustration + Preview */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08 }}
            className="relative lg:col-span-6"
          >
            <div className="overflow-hidden rounded-2xl border border-slate-400/18 bg-[#111B2E] shadow-elevated">
              <div className="relative h-64 sm:h-72">
                <img
                  src="/assets/hero-pathway.jpg"
                  alt="Abstract pathway illustrating skill progression inside SkillBridge AI"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111B2E] via-[#111B2E]/25 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
                  <div>
                    <Badge variant="teal">Sample Preview</Badge>
                    <p className="mt-1.5 text-sm font-semibold text-[#F4F7FB]">
                      Full-Stack Software Engineer Readiness
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#16C7B7]/30 bg-[#0B1120]/85 px-3.5 py-2 backdrop-blur-sm">
                    <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Match</p>
                    <p className="font-mono text-xl font-bold text-[#16C7B7]">68.4%</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 divide-x divide-slate-400/12 border-t border-slate-400/12 bg-[#152238]/70 px-2 py-4 text-center">
                <div>
                  <p className="font-mono text-lg font-bold text-[#F4F7FB]">5</p>
                  <p className="text-[11px] text-[#16C7B7]">Matched Skills</p>
                </div>
                <div>
                  <p className="font-mono text-lg font-bold text-[#F4F7FB]">2</p>
                  <p className="text-[11px] text-[#FBBF24]">Weak Skills</p>
                </div>
                <div>
                  <p className="font-mono text-lg font-bold text-[#F4F7FB]">3</p>
                  <p className="text-[11px] text-[#FB7185]">Missing Skills</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#16C7B7]">Workflow</p>
          <h2 className="mt-2 text-3xl font-bold text-[#F4F7FB]">
            From raw resume to an actionable career plan
          </h2>
          <p className="mt-3 text-sm text-[#94A3B8] sm:text-base">
            Every recommendation traces back to your actual skill profile and selected employer benchmarks.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map(({ num, icon: Icon, title, desc }) => (
            <div key={num} className="sb-surface-interactive p-6">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#16C7B7]/12 text-[#16C7B7]">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="font-mono text-2xl font-bold text-slate-600">{num}</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#F4F7FB]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-slate-400/10 bg-[#111B2E]/60 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#16C7B7]">Platform Capabilities</p>
            <h2 className="mt-2 text-3xl font-bold text-[#F4F7FB]">
              Built like a serious career intelligence product
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="sb-surface p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#16C7B7]/35"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B7CFF]/12 text-[#AFA4FF]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#F4F7FB]">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Skill Analytics Preview */}
      <section id="analytics-preview" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#16C7B7]">Analytics Preview</p>
            <h2 className="mt-2 text-3xl font-bold text-[#F4F7FB]">
              See exactly where you stand
            </h2>
          </div>
          <Badge variant="neutral">Illustrative Sample Benchmark</Badge>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="sb-surface p-6">
            <h3 className="text-sm font-semibold text-[#F4F7FB]">Current vs. Target Proficiency</h3>
            <p className="mt-1 text-xs text-[#94A3B8]">Skill proficiency scale from 0 (missing) to 5 (expert).</p>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={SAMPLE_RADAR}>
                  <PolarGrid stroke="rgba(148,163,184,0.18)" />
                  <PolarAngleAxis dataKey="skill" tick={{ fill: '#CBD5E1', fontSize: 12 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 5]} tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} />
                  <Radar name="Target Role" dataKey="target" stroke="#8B7CFF" fill="#8B7CFF" fillOpacity={0.22} />
                  <Radar name="Your Profile" dataKey="you" stroke="#16C7B7" fill="#16C7B7" fillOpacity={0.35} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B1120',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: 10,
                      color: '#F4F7FB',
                      fontSize: 12,
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="sb-surface p-6">
            <h3 className="text-sm font-semibold text-[#F4F7FB]">Most Requested Benchmark Skills</h3>
            <p className="mt-1 text-xs text-[#94A3B8]">Percentage of curated roles requiring each capability.</p>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={SAMPLE_DEMAND} layout="vertical" margin={{ left: 16, right: 24 }}>
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} unit="%" />
                  <YAxis type="category" dataKey="skill" tick={{ fill: '#CBD5E1', fontSize: 12 }} width={86} />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                    contentStyle={{
                      backgroundColor: '#0B1120',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: 10,
                      color: '#F4F7FB',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="demand" name="Role Demand %" fill="#16C7B7" radius={[0, 6, 6, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* Learning Recommendations Preview */}
      <section id="learning-preview" className="border-y border-slate-400/10 bg-[#111B2E]/60 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#16C7B7]">Learning Hub</p>
            <h2 className="mt-2 text-3xl font-bold text-[#F4F7FB]">
              Honest, verified resources for every gap
            </h2>
            <p className="mt-3 text-sm text-[#94A3B8]">
              When API keys aren&apos;t configured, SkillBridge AI links to real YouTube search URLs, Open Library entries, and canonical learning platforms—never fabricated video IDs.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {SAMPLE_RESOURCES.map(({ type, title, provider, meta, icon: Icon, tone }) => (
              <div key={title} className="sb-surface-interactive p-5">
                <div className="flex items-center justify-between">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${tone}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <Badge variant="neutral">{type}</Badge>
                </div>
                <h3 className="mt-4 text-sm font-semibold text-[#F4F7FB]">{title}</h3>
                <p className="mt-1 text-xs text-[#94A3B8]">{provider}</p>
                <p className="mt-3 font-mono text-[11px] text-[#3AE0D1]">{meta}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why SkillBridge AI */}
      <section id="why" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#16C7B7]">Why SkillBridge AI</p>
            <h2 className="mt-2 text-3xl font-bold text-[#F4F7FB]">
              Designed for accuracy, trust, and measurable growth
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
              Most career apps hide opaque scores behind hype. SkillBridge AI keeps every calculation explainable, separates demo benchmarks from live data, and lets you own your skill profile completely.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {[
              { icon: ShieldCheck, title: 'No Hallucinated History', text: 'Progress timelines only chart real recorded analyses, completed tasks, and logged study hours.' },
              { icon: Sparkles, title: 'Groq AI + Local Fallback', text: 'Accelerate with Groq LLM when configured, or run transparently on our deterministic skill engine.' },
              { icon: FileSearch, title: 'Explainable Methodology', text: 'Every match score reveals weight, target level, your level, and exact credit percentage.' },
              { icon: Layers, title: 'Full Export & Ownership', text: 'Download polished PDF readiness reports and curate a shareable career portfolio.' },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="sb-surface-interactive p-5">
                <Icon className="h-5 w-5 text-[#16C7B7]" />
                <h3 className="mt-3 text-sm font-semibold text-[#F4F7FB]">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div
          className="rounded-2xl border border-[#16C7B7]/25 px-6 py-12 text-center sm:px-12"
          style={{
            background:
              'linear-gradient(135deg, rgba(22,199,183,0.12) 0%, rgba(21,34,56,0.95) 55%, rgba(139,124,255,0.14) 100%)',
          }}
        >
          <h2 className="mx-auto max-w-2xl text-2xl font-bold text-[#F4F7FB] sm:text-3xl">
            Ready to close the gap to your next role?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#CBD5E1]">
            Create a free workspace in seconds, upload your PDF resume, and inspect your personalized career blueprint.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <button onClick={handleAnalyzeCta} className="sb-btn-primary px-6 py-3">
              Analyze My Resume <ArrowRight className="h-4 w-4" />
            </button>
            {!user && (
              <button onClick={handleTryDemo} disabled={demoLoading} className="sb-btn-secondary px-6 py-3">
                Explore Demo Workspace
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-400/12 bg-[#080D19] py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <BrandLogo />
            <p className="mt-2 text-xs text-[#64748B]">
              AI-powered career readiness &amp; explainable skill-gap intelligence.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-[#94A3B8]">
            <a href="#how-it-works" className="hover:text-[#F4F7FB]">Workflow</a>
            <a href="#features" className="hover:text-[#F4F7FB]">Features</a>
            <a href="#analytics-preview" className="hover:text-[#F4F7FB]">Analytics</a>
            <button onClick={() => navigate('/auth?mode=login')} className="hover:text-[#F4F7FB]">
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
