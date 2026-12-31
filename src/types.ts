export type OutputType =
  | 'short_video'
  | 'extended_video'
  | 'pdf'
  | 'audio'
  | 'chatbot';

export type OutputStatus =
  | 'waiting'
  | 'processing'
  | 'completed'
  | 'partially_completed'
  | 'failed';

export type JobStatus =
  | 'pending'
  | 'validating'
  | 'queued'
  | 'processing'
  | 'completed'
  | 'partially_completed'
  | 'failed'
  | 'cancelled';

export type PdfDomain =
  | 'academic_lecture'
  | 'technical_tutorial'
  | 'business_presentation'
  | 'scientific_explanation'
  | 'general';

export type AudioTone = 'teacher' | 'explainer' | 'summarizer';

export interface BrainStepState {
  key: string;
  stepNumber: number;
  label: string;
  description: string;
  status: 'waiting' | 'processing' | 'completed' | 'failed';
  durationMs?: number;
  outputSummary?: string;
}

export interface ClipSegment {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
  summaryStart: number;
  summaryEnd: number;
  transcriptExcerpt: string;
  boundaryReason: string;
  importanceScore: number;
}

export interface TranscriptSegment {
  id: string;
  index: number;
  text: string;
  startTime: number;
  endTime: number;
  speakerLabel: string;
  confidence: number;
  isExample?: boolean;
  isRedundant?: boolean;
}

export interface VideoChapter {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
  summary: string;
}

export interface PdfSection {
  id: string;
  title: string;
  type: 'abstract' | 'concept' | 'explanation' | 'step' | 'example' | 'callout' | 'summary' | 'evidence' | 'action';
  body: string;
  codeBlock?: string;
  formula?: string;
  calloutTitle?: string;
  sourceTimestamps: Array<{ startTime: number; endTime: number }>;
  screenshotLabel?: string;
  screenshotTimestamp?: number;
  visualVariant?: 'loss_curve' | 'queue_diagram' | 'cohort_chart' | 'formula_board' | 'architecture';
}

export interface PdfArtifact {
  domain: PdfDomain;
  detectedAutomatically: boolean;
  title: string;
  subtitle: string;
  pageCount: number;
  fileSizeBytes: number;
  keyTakeaways: string[];
  sections: PdfSection[];
  selectedSegmentCount: number;
  totalSegmentCount: number;
  redundancyFilteredCount: number;
  screenshotCount: number;
}

export interface AudioSection {
  id: string;
  role: 'opening' | 'body' | 'closing';
  title: string;
  startTime: number;
  durationSecs: number;
  text: string;
  sourceTimestamps: Array<{ startTime: number; endTime: number }>;
  hasExample: boolean;
}

export interface AudioArtifact {
  tone: AudioTone;
  speakingRate: 'medium' | 'medium-fast' | 'fast';
  totalDurationSecs: number;
  fileSizeBytes: number;
  codec: string;
  loudnessLufs: string;
  sections: AudioSection[];
  keyTermsForEmphasis: string[];
}

export interface OutputTask {
  id: string;
  outputType: OutputType;
  status: OutputStatus;
  progressPct: number;
  retryCount: number;
  maxRetries: number;
  fileSizeBytes?: number;
  durationSecs?: number;
  errorMessage?: string;
  signedUrlExpiresAt?: string;
  updatedAt: string;
  subSteps?: BrainStepState[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  grounded: boolean;
  sourceTimestamps?: Array<{ startTime: number; endTime: number; excerpt: string }>;
}

export interface ProcessingJob {
  id: string;
  title: string;
  sourceType: 'upload' | 'url';
  originalUrl?: string;
  filename: string;
  fileSizeBytes: number;
  durationSecs: number;
  mimeType: string;
  status: JobStatus;
  stage: string;
  stageIndex: number; // 1..7
  progressPct: number;
  createdAt: string;
  updatedAt: string;
  errorMessage?: string;
  preferences: {
    pdfDomain: PdfDomain | 'auto';
    audioTone: AudioTone;
  };
  selectedOutputs: OutputType[];
  outputs: OutputTask[];
  chapters: VideoChapter[];
  topics: Array<{ label: string; importanceScore: number }>;
  transcriptSegments: TranscriptSegment[];
  shortClips: ClipSegment[];
  extendedClips: ClipSegment[];
  pdfArtifact?: PdfArtifact;
  audioArtifact?: AudioArtifact;
  chatHistory: ChatMessage[];
}

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  plan: 'free' | 'pro';
  monthlyMinutesUsed: number;
  monthlyMinutesLimit: number;
  storageBytesUsed: number;
  storageBytesLimit: number;
  maxConcurrentJobs: number;
  retentionDays: number;
  defaultAudioTone: AudioTone;
  defaultPdfDomain: PdfDomain | 'auto';
}

export type AppView =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'submit'
  | 'jobs'
  | 'job_detail'
  | 'job_results'
  | 'account'
  | 'help'
  | 'privacy'
  | 'terms';
