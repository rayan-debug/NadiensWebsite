export type Status = 'draft' | 'published' | 'archived';

export interface Media {
  id: number;
  kind: 'image' | 'pdf' | 'presentation' | 'document' | 'video';
  original_name: string;
  stored_name: string;
  mime: string;
  ext: string;
  size: number;
  width: number | null;
  height: number | null;
  variants: string;
  title: string;
  alt: string;
  version: number;
  visibility: 'public' | 'private';
  created_at: string;
  updated_at: string;
}

export interface ProfileItem {
  id: number;
  section: string;
  title: string;
  organization: string;
  location: string;
  period: string;
  description: string;
  url: string;
  sort_order: number;
  highlight: number;
  visible: number;
}

export interface Lecture {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  description_html: string;
  event_name: string;
  event_date: string;
  event_date_label: string;
  location: string;
  topic: string;
  tags: string;
  audience: string;
  duration: string;
  slide_count: number | null;
  cover_media_id: number | null;
  pdf_media_id: number | null;
  pptx_media_id: number | null;
  video_media_id: number | null;
  video_url: string;
  deck_url: string;
  resources: string;
  featured: number;
  status: Status;
  seo_title: string;
  seo_description: string;
  conversion_status: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Article {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  body_html: string;
  cover_media_id: number | null;
  cover_caption: string;
  author: string;
  category: string;
  tags: string;
  featured: number;
  status: Status;
  is_sample: number;
  seo_title: string;
  seo_description: string;
  reading_minutes: number;
  autosave: string | null;
  autosaved_at: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Question {
  id: number;
  slug: string;
  question: string;
  answer_html: string;
  category: string;
  tags: string;
  related_article_ids: string;
  related_lecture_ids: string;
  featured: number;
  status: Status;
  is_sample: number;
  sort_order: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Research {
  id: number;
  kind: string;
  title: string;
  venue: string;
  authors: string;
  date_label: string;
  sort_date: string;
  doi: string;
  url: string;
  abstract: string;
  pdf_media_id: number | null;
  status: Status;
  created_at: string;
  updated_at: string;
}

export interface Inquiry {
  id: number;
  name: string;
  email: string;
  organization: string;
  topic: string;
  event_date: string;
  message: string;
  status: 'new' | 'read' | 'archived';
  created_at: string;
}

export interface SocialLink {
  label: string;
  handle: string;
  url: string;
}

export interface SiteSettings {
  fullName: string;
  honorific: string;
  postNominals: string;
  title: string;
  specialty: string;
  tagline: string;
  intro: string;
  bioHtml: string;
  philosophy: string[];
  philosophyQuote: string;
  philosophySource: string;
  location: string;
  clinic: string;
  clinicUrl: string;
  email: string;
  speakingEmail: string;
  phone: string;
  socials: SocialLink[];
  portraitMediaId: number | null;
  heroMediaId: number | null;
  aboutMediaId: number | null;
  speakingMediaId: number | null;
  galleryMediaIds: number[];
  ogMediaId: number | null;
  seoTitle: string;
  seoDescription: string;
  medicalDisclaimer: string;
  sampleBanner: boolean;
}

export const PROFILE_SECTIONS: { key: string; label: string; hint: string }[] = [
  { key: 'experience', label: 'Clinical experience', hint: 'Positions held, newest first.' },
  { key: 'education', label: 'Education', hint: 'Degrees, residency and diplomas.' },
  { key: 'certification', label: 'Certifications', hint: 'Certified procedures and provider programmes.' },
  { key: 'license', label: 'Professional licensure', hint: 'Health authority registrations.' },
  { key: 'speaking', label: 'Congress speaking', hint: 'Invited lectures and faculty roles.' },
  { key: 'training', label: 'Physician training & collaborations', hint: 'Workshops, academies and industry training.' },
  { key: 'focus', label: 'Clinical teaching focus', hint: 'Areas you teach and practise.' },
  { key: 'membership', label: 'Memberships & associations', hint: 'Societies and professional bodies.' },
  { key: 'award', label: 'Awards & achievements', hint: 'Honours, prizes and recognitions.' },
  { key: 'language', label: 'Languages', hint: 'Language and level.' },
];

export const RESEARCH_KINDS: { key: string; label: string }[] = [
  { key: 'publication', label: 'Scientific publication' },
  { key: 'journal_article', label: 'Journal article' },
  { key: 'research_project', label: 'Research project' },
  { key: 'conference', label: 'Conference participation' },
  { key: 'course', label: 'Professional course' },
  { key: 'cme', label: 'Continuing medical education' },
  { key: 'achievement', label: 'Academic achievement' },
];
