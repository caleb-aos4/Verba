import { AudioTone, JobStatus, OutputStatus, OutputType, PdfDomain } from '../types';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

export interface ApiErrorPayload {
  code: string;
  message: string;
}

export class VerbaApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'VerbaApiError';
    this.status = status;
    this.code = code;
  }
}

export interface UploadUrlRequest {
  filename: string;
  file_size_bytes: number;
  mime_type: string;
}

export interface UploadUrlResponse {
  video_id: string;
  upload_url: string;
  expires_at: string;
}

export interface ConfirmUploadResponse {
  video_id: string;
  status: 'ready';
  file_size_bytes: number;
}

export interface CreateJobRequest {
  video_id?: string;
  original_url?: string;
  title?: string;
  outputs: Record<OutputType, boolean>;
  preferences: {
    audio_tone: AudioTone;
    pdf_domain: PdfDomain | 'auto';
  };
}

export interface CreateJobResponse {
  job_id: string;
  status: JobStatus;
}

export interface RemoteOutputSummary {
  output_id: string;
  output_type: OutputType;
  status: OutputStatus;
  signed_url?: string | null;
  signed_url_expires_at?: string | null;
  file_size_bytes?: number | null;
  duration_secs?: number | null;
  error_message?: string | null;
  retry_count: number;
}

export interface RemoteJobResponse {
  job_id: string;
  title: string;
  status: JobStatus;
  stage: string | null;
  progress_pct: number;
  outputs: RemoteOutputSummary[];
  created_at: string;
  updated_at: string;
  error: string | null;
}

export interface PaginatedJobsResponse {
  items: RemoteJobResponse[];
  page: number;
  limit: number;
  total: number;
}

export interface ChatResponse {
  answer: string;
  grounded: boolean;
  source_timestamps: Array<{ start_time: number; end_time: number; excerpt?: string }>;
}

export interface AccountUsageResponse {
  plan: 'free' | 'pro';
  monthly_minutes_used: number;
  monthly_minutes_limit: number;
  storage_bytes_used: number;
  storage_bytes_limit: number;
  max_concurrent_jobs: number;
}

export function isBackendConfigured(): boolean {
  return Boolean(import.meta.env.VITE_API_BASE_URL);
}

async function request<T>(
  path: string,
  options: RequestInit & { accessToken?: string } = {}
): Promise<T> {
  const { accessToken, headers, ...rest } = options;
  const mergedHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string> | undefined),
  };

  if (accessToken) {
    mergedHeaders.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: mergedHeaders,
  });

  if (!res.ok) {
    let payload: ApiErrorPayload = {
      code: 'REQUEST_FAILED',
      message: `Request failed with status ${res.status}`,
    };
    try {
      payload = (await res.json()) as ApiErrorPayload;
    } catch {
      // Keep default structured error payload
    }
    throw new VerbaApiError(res.status, payload.code, payload.message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export const verbaApiClient = {
  health: () => request<{ status: string }>('/health'),

  requestUploadUrl: (body: UploadUrlRequest, accessToken: string) =>
    request<UploadUrlResponse>('/api/v1/videos/upload-url', {
      method: 'POST',
      body: JSON.stringify(body),
      accessToken,
    }),

  uploadFileToSignedUrl: async (uploadUrl: string, file: File): Promise<void> => {
    const res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: file,
    });
    if (!res.ok) {
      throw new VerbaApiError(
        res.status,
        'STORAGE_UPLOAD_FAILED',
        'Direct file upload to storage failed.'
      );
    }
  },

  confirmUpload: (videoId: string, accessToken: string) =>
    request<ConfirmUploadResponse>(`/api/v1/videos/${videoId}/confirm`, {
      method: 'POST',
      accessToken,
    }),

  deleteVideo: (videoId: string, accessToken: string) =>
    request<{ status: string }>(`/api/v1/videos/${videoId}`, {
      method: 'DELETE',
      accessToken,
    }),

  createJob: (body: CreateJobRequest, accessToken: string) =>
    request<CreateJobResponse>('/api/v1/jobs', {
      method: 'POST',
      body: JSON.stringify(body),
      accessToken,
    }),

  listJobs: (
    params: {
      page?: number;
      limit?: number;
      status?: JobStatus | 'all';
      sort?: 'created_at_desc' | 'created_at_asc' | 'duration_desc';
    },
    accessToken: string
  ) => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status && params.status !== 'all') query.set('status', params.status);
    if (params.sort) query.set('sort', params.sort);
    return request<PaginatedJobsResponse>(`/api/v1/jobs?${query.toString()}`, {
      accessToken,
    });
  },

  getJob: (jobId: string, accessToken: string) =>
    request<RemoteJobResponse>(`/api/v1/jobs/${jobId}`, { accessToken }),

  cancelJob: (jobId: string, accessToken: string) =>
    request<{ status: 'cancelled' }>(`/api/v1/jobs/${jobId}/cancel`, {
      method: 'POST',
      accessToken,
    }),

  getJobOutputs: (jobId: string, accessToken: string) =>
    request<RemoteOutputSummary[]>(`/api/v1/jobs/${jobId}/outputs`, {
      accessToken,
    }),

  retryOutput: (jobId: string, outputId: string, accessToken: string) =>
    request<RemoteOutputSummary>(
      `/api/v1/jobs/${jobId}/outputs/${outputId}/retry`,
      {
        method: 'POST',
        accessToken,
      }
    ),

  askQuestion: (jobId: string, question: string, accessToken: string) =>
    request<ChatResponse>(`/api/v1/jobs/${jobId}/chat`, {
      method: 'POST',
      body: JSON.stringify({ question }),
      accessToken,
    }),

  getAccountUsage: (accessToken: string) =>
    request<AccountUsageResponse>('/api/v1/account/usage', { accessToken }),

  updatePreferences: (
    body: {
      display_name: string;
      default_pdf_domain: PdfDomain | 'auto';
      default_audio_tone: AudioTone;
      retention_days: number;
    },
    accessToken: string
  ) =>
    request('/api/v1/account/preferences', {
      method: 'PATCH',
      body: JSON.stringify(body),
      accessToken,
    }),
};
