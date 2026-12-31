import { AudioTone, JobStatus, OutputStatus, OutputType, PdfDomain } from '../types';

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 || unit === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

export function formatRelativeDate(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export const OUTPUT_META: Record<
  OutputType,
  {
    label: string;
    shortLabel: string;
    constraint: string;
    description: string;
    timeoutSec: number;
  }
> = {
  short_video: {
    label: '1-Minute Video',
    shortLabel: '1-Min Video',
    constraint: 'Under 60 seconds',
    description: 'Watch the most important moments in under a minute.',
    timeoutSec: 600,
  },
  extended_video: {
    label: '5-Minute Video',
    shortLabel: '5-Min Video',
    constraint: 'Under 5 minutes',
    description: 'A fuller recap that keeps every main point in order.',
    timeoutSec: 900,
  },
  pdf: {
    label: 'PDF Study Guide',
    shortLabel: 'PDF Guide',
    constraint: 'Printable document',
    description: 'Clean notes with key screenshots you can read or print.',
    timeoutSec: 600,
  },
  audio: {
    label: 'Audio Summary',
    shortLabel: 'Audio',
    constraint: 'Listen anywhere',
    description: 'A spoken walkthrough that sounds like a short podcast.',
    timeoutSec: 600,
  },
  chatbot: {
    label: 'Ask Questions',
    shortLabel: 'Ask Questions',
    constraint: 'Video answers only',
    description: 'Ask about anything in the video and jump straight to that spot.',
    timeoutSec: 300,
  },
};

export const PDF_DOMAIN_META: Record<
  PdfDomain,
  { label: string; structure: string; description: string }
> = {
  academic_lecture: {
    label: 'Lecture Notes',
    structure: 'Overview, key ideas, examples, and summary',
    description: 'Best for classes, courses, and deep explanations.',
  },
  technical_tutorial: {
    label: 'Step-by-Step Guide',
    structure: 'Goal, steps, examples, and quick tips',
    description: 'Best for how-to videos and software walkthroughs.',
  },
  business_presentation: {
    label: 'Executive Brief',
    structure: 'Key points, numbers, and next steps',
    description: 'Best for meetings, updates, and presentations.',
  },
  scientific_explanation: {
    label: 'Research Summary',
    structure: 'Question, method, findings, and limits',
    description: 'Best for science talks and research videos.',
  },
  general: {
    label: 'Simple Outline',
    structure: 'Intro, main sections, and takeaways',
    description: 'Best for interviews, podcasts, and everyday talks.',
  },
};

export const AUDIO_TONE_META: Record<
  AudioTone,
  { label: string; depth: string; rate: string; description: string }
> = {
  teacher: {
    label: 'Teacher',
    depth: 'Full detail',
    rate: 'medium',
    description: 'Explains everything clearly with the speaker’s examples.',
  },
  explainer: {
    label: 'Clear Recap',
    depth: 'Balanced',
    rate: 'medium-fast',
    description: 'Covers the main ideas smoothly without extras.',
  },
  summarizer: {
    label: 'Quick Brief',
    depth: 'Short & fast',
    rate: 'fast',
    description: 'Only the core takeaways in a couple of minutes.',
  },
};

export function getStatusLabel(status: OutputStatus | JobStatus): string {
  switch (status) {
    case 'waiting':
      return 'Waiting';
    case 'pending':
      return 'Waiting';
    case 'validating':
      return 'Checking video';
    case 'queued':
      return 'Up next';
    case 'processing':
      return 'Working on it';
    case 'completed':
      return 'Ready';
    case 'partially_completed':
      return 'Mostly ready';
    case 'failed':
      return 'Needs retry';
    case 'cancelled':
      return 'Stopped';
    default:
      return status;
  }
}

export function getStatusColorClass(status: OutputStatus | JobStatus): string {
  switch (status) {
    case 'completed':
      return 'text-[#15803D]';
    case 'processing':
    case 'validating':
      return 'text-[#C93326]';
    case 'partially_completed':
      return 'text-[#B45309]';
    case 'failed':
    case 'cancelled':
      return 'text-[#B91C1C]';
    case 'waiting':
    case 'pending':
    case 'queued':
    default:
      return 'text-[#555D66]';
  }
}
