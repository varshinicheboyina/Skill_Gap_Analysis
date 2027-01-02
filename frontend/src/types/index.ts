export interface User {
  id: number;
  email: string;
  full_name: string;
  headline: string;
  target_role: string | null;
  experience_level: string;
  location: string;
  bio: string;
  github_url: string;
  linkedin_url: string;
  portfolio_url: string;
  weekly_goal_hours: number;
  notifications_enabled: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in_minutes?: number;
  user: User;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  kind: 'info' | 'success' | 'warning';
  is_read: boolean;
  created_at: string;
}

export interface UserSkill {
  id: number;
  name: string;
  normalized_name: string;
  category: string;
  proficiency: number;
  source: 'resume' | 'manual';
  notes: string;
  updated_at: string;
}

export interface ResumeSuggestion {
  priority: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
}

export interface ResumeRecord {
  id: number;
  filename: string;
  file_size_bytes: number;
  page_count: number;
  word_count: number;
  text_preview: string;
  extracted_skills: Array<{
    name: string;
    category: string;
    proficiency: number;
    evidence?: string;
  }>;
  suggestions: ResumeSuggestion[];
  extraction_engine: string;
  added_skills_count: number;
  created_at: string;
}

export interface RequiredSkill {
  name: string;
  category: string;
  required_level: number;
  weight: number;
  priority: 'high' | 'medium' | 'low';
}

export interface JobRole {
  id: number;
  slug: string;
  title: string;
  company: string;
  category: string;
  level: string;
  location: string;
  salary_range: string;
  description: string;
  responsibilities: string[];
  required_skills: RequiredSkill[];
  data_source: 'curated_example' | 'live_api';
  source_note: string;
  is_saved: boolean;
  quick_match_score: number | null;
}

export interface SkillGapItem {
  skill_name: string;
  category: string;
  required_level: number;
  user_level: number;
  gap: number;
  weight: number;
  priority: 'high' | 'medium' | 'low';
  status: 'matched' | 'weak' | 'missing';
  credit_pct: number;
  explanation: string;
  recommendation: string;
}

export interface SkillGapAnalysis {
  id: number;
  job_id: number;
  job_title: string;
  company: string;
  category: string;
  data_source: string;
  match_score: number;
  matched_count: number;
  weak_count: number;
  missing_count: number;
  breakdown: SkillGapItem[];
  summary: string;
  scoring_methodology: string;
  created_at: string;
}

export interface LearningResourceItem {
  id: number | null;
  resource_key: string;
  skill_name: string;
  resource_type: 'youtube' | 'book' | 'course';
  title: string;
  provider: string;
  url: string;
  difficulty: string;
  duration: string;
  price_status: string;
  description: string;
  thumbnail_url: string | null;
  source_mode: string;
  is_saved: boolean;
  is_completed: boolean;
  logged_hours: number;
}

export interface RecommendationsResponse {
  gap_skills: string[];
  active_skills: string[];
  integrations: {
    youtube_mode: string;
    books_mode: string;
    courses_mode: string;
  };
  items: LearningResourceItem[];
}

export interface RoadmapTask {
  id: number;
  week_number: number;
  title: string;
  skill_focus: string;
  description: string;
  estimated_hours: number;
  priority: 'high' | 'medium' | 'low';
  resources: Array<{ type: string; title: string; url: string }>;
  is_completed: boolean;
  completed_at: string | null;
}

export interface Roadmap {
  id: number;
  job_id: number | null;
  title: string;
  duration_days: number;
  weekly_hours: number;
  target_role_title: string;
  generation_engine: string;
  completion_pct: number;
  total_hours: number;
  completed_hours: number;
  tasks: RoadmapTask[];
  created_at: string;
}

export interface OverviewData {
  is_demo: boolean;
  career_readiness_score: number | null;
  target_role: string | null;
  target_company: string | null;
  skills_identified: number;
  matched_skills: number;
  weak_skills: number;
  missing_skills: number;
  learning_progress_pct: number;
  completed_tasks: number;
  total_tasks: number;
  completed_resources: number;
  saved_resources: number;
  saved_jobs: number;
  total_learning_hours: number;
  weekly_goal_hours: number;
  category_distribution: Array<{ category: string; count: number }>;
  latest_analysis: {
    id: number;
    job_id: number;
    job_title: string;
    company: string;
    match_score: number;
    summary: string;
    breakdown: SkillGapItem[];
    created_at: string;
  } | null;
  recommended_actions: Array<{
    title: string;
    detail: string;
    route: string;
    priority: string;
  }>;
}

export interface ProgressAnalyticsData {
  has_real_history: boolean;
  previous_match_score: number | null;
  current_match_score: number | null;
  score_delta: number | null;
  skills_acquired_count: number;
  skills_still_missing: string[];
  learning_hours: number;
  completed_courses: number;
  roadmap_completion_pct: number;
  completed_tasks: number;
  total_tasks: number;
  timeline: Array<{
    id: number;
    label: string;
    date: string;
    timestamp: string;
    match_score: number;
    skills_count: number;
    matched_count: number;
    missing_count: number;
    completed_tasks: number;
    completed_resources: number;
    learning_hours: number;
  }>;
  company_demand: Array<{
    skill: string;
    job_count: number;
    demand_pct: number;
    primary_category: string;
  }>;
  latest_breakdown: SkillGapItem[];
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  engine: string;
  created_at: string;
}

export interface IntegrationStatus {
  groq_ai: { configured: boolean; mode: string; model: string | null; note: string };
  youtube_api: { configured: boolean; mode: string; note: string };
  books_api: { configured: boolean; mode: string; note: string };
  jobs_feed: { configured: boolean; mode: string; note: string };
}

export interface PortfolioSummary {
  user: User;
  skills_by_category: Record<string, Array<{ name: string; proficiency: number; source: string }>>;
  total_skills: number;
  latest_match_score: number | null;
  saved_jobs: Array<{ id: number; title: string; company: string; category: string; data_source: string }>;
  completed_resources: Array<{ title: string; provider: string; resource_type: string; skill_name: string; url: string }>;
  roadmap_stats: { completed_tasks: number; total_tasks: number };
}
