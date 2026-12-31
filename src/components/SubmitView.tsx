import React, { useRef, useState } from 'react';
import {
  AudioLines,
  Check,
  CheckCircle2,
  Clapperboard,
  Clock,
  FileText,
  Film,
  Link2,
  MessageSquareText,
  UploadCloud,
  X,
} from 'lucide-react';
import { AudioTone, OutputType, PdfDomain } from '../types';
import {
  AUDIO_TONE_META,
  formatBytes,
  formatTime,
  OUTPUT_META,
  PDF_DOMAIN_META,
} from '../lib/format';

interface SubmitViewProps {
  initialOutput?: OutputType;
  defaultAudioTone: AudioTone;
  defaultPdfDomain: PdfDomain | 'auto';
  onSubmitJob: (payload: {
    title: string;
    sourceType: 'upload' | 'url';
    originalUrl?: string;
    filename: string;
    fileSizeBytes: number;
    durationSecs: number;
    mimeType: string;
    selectedOutputs: OutputType[];
    pdfDomain: PdfDomain | 'auto';
    audioTone: AudioTone;
  }) => void;
}

const TOOL_ICONS: Record<OutputType, typeof Film> = {
  short_video: Film,
  extended_video: Clapperboard,
  pdf: FileText,
  audio: AudioLines,
  chatbot: MessageSquareText,
};

const ALL_OUTPUTS: OutputType[] = [
  'short_video',
  'extended_video',
  'pdf',
  'audio',
  'chatbot',
];

const SUPPORTED_DOMAINS = [
  'youtube.com',
  'youtu.be',
  'vimeo.com',
  'videos.internal.dev',
  'loom.com',
];

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024 * 1024;

export function SubmitView({
  initialOutput,
  defaultAudioTone,
  defaultPdfDomain,
  onSubmitJob,
}: SubmitViewProps) {
  const [sourceType, setSourceType] = useState<'upload' | 'url'>('upload');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: number;
    type: string;
    durationSecs: number;
  } | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [title, setTitle] = useState('');
  const [selectedOutputs, setSelectedOutputs] = useState<OutputType[]>(
    initialOutput
      ? [initialOutput]
      : ['short_video', 'pdf', 'audio']
  );
  const [pdfDomain, setPdfDomain] = useState<PdfDomain | 'auto'>(defaultPdfDomain);
  const [audioTone, setAudioTone] = useState<AudioTone>(defaultAudioTone);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const inspectFile = (file: File) => {
    setError('');
    if (!file.type.startsWith('video/')) {
      setError('Please pick a video file (like MP4 or MOV).');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('This file is over 2 GB. Please choose a smaller video.');
      return;
    }
    const derivedTitle = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    if (!title.trim()) setTitle(derivedTitle);

    const previewEl = document.createElement('video');
    previewEl.preload = 'metadata';
    const objUrl = URL.createObjectURL(file);
    previewEl.onloadedmetadata = () => {
      const dur = Number.isFinite(previewEl.duration) ? Math.round(previewEl.duration) : 900;
      URL.revokeObjectURL(objUrl);
      setSelectedFile({
        name: file.name,
        size: file.size,
        type: file.type,
        durationSecs: Math.max(15, dur),
      });
    };
    previewEl.onerror = () => {
      URL.revokeObjectURL(objUrl);
      setSelectedFile({
        name: file.name,
        size: file.size,
        type: file.type,
        durationSecs: 900,
      });
    };
    previewEl.src = objUrl;
  };

  const toggleOutput = (type: OutputType) => {
    setSelectedOutputs((prev) =>
      prev.includes(type) ? prev.filter((o) => o !== type) : [...prev, type]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (selectedOutputs.length === 0) {
      setError('Please pick at least one thing to make.');
      return;
    }

    if (sourceType === 'upload') {
      if (!selectedFile) {
        setError('Please pick a video file first (or try the sample video below).');
        return;
      }
      onSubmitJob({
        title: title.trim() || selectedFile.name.replace(/\.[^/.]+$/, ''),
        sourceType: 'upload',
        filename: selectedFile.name,
        fileSizeBytes: selectedFile.size,
        durationSecs: selectedFile.durationSecs,
        mimeType: selectedFile.type,
        selectedOutputs,
        pdfDomain,
        audioTone,
      });
      return;
    }

    const trimmed = videoUrl.trim();
    if (!trimmed) {
      setError('Please paste a video link.');
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      setError('Please paste a full link starting with https://');
      return;
    }
    const allowed = SUPPORTED_DOMAINS.some((d) => parsed.hostname.endsWith(d));
    if (!allowed) {
      setError(`Try a link from YouTube, Vimeo, or Loom.`);
      return;
    }
    const fallbackTitle =
      title.trim() ||
      parsed.pathname
        .split('/')
        .filter(Boolean)
        .pop()
        ?.replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase()) ||
      'Saved Video';

    onSubmitJob({
      title: fallbackTitle,
      sourceType: 'url',
      originalUrl: trimmed,
      filename: `${fallbackTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.mp4`,
      fileSizeBytes: 248_000_000,
      durationSecs: 1460,
      mimeType: 'video/mp4',
      selectedOutputs,
      pdfDomain,
      audioTone,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-3xl mx-auto animate-fade-in">
      <div className="text-center sm:text-left">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#14171A]">
          Summarize a Video
        </h1>
        <p className="text-base text-[#555D66] mt-1">
          Add your video, pick what you want, and we’ll take care of the rest.
        </p>
      </div>

      {/* Step 1: Add Video */}
      <section className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#14171A]">
            1. Add your video
          </h2>
          <div className="inline-flex p-1 bg-[#F2F2EF] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setSourceType('upload');
                setError('');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                sourceType === 'upload'
                  ? 'bg-white text-[#14171A] shadow-xs'
                  : 'text-[#555D66] hover:text-[#14171A]'
              }`}
            >
              Upload file
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceType('url');
                setError('');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                sourceType === 'url'
                  ? 'bg-white text-[#14171A] shadow-xs'
                  : 'text-[#555D66] hover:text-[#14171A]'
              }`}
            >
              Paste link
            </button>
          </div>
        </div>

        {sourceType === 'upload' ? (
          <div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) inspectFile(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-xl border-2 border-dashed p-10 text-center transition-all cursor-pointer ${
                isDragging
                  ? 'border-[#C93326] bg-[#FFF5F3] scale-[1.01]'
                  : 'border-[#D4D4D0] bg-[#FAFAF8] hover:border-[#C93326]/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) inspectFile(f);
                }}
              />
              <div className="w-12 h-12 rounded-full bg-[#FFF5F3] text-[#C93326] flex items-center justify-center mx-auto mb-3">
                <UploadCloud className="w-6 h-6" />
              </div>
              {selectedFile ? (
                <div className="space-y-1.5">
                  <p className="text-base font-semibold text-[#14171A]">{selectedFile.name}</p>
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#15803D] font-medium tabular-nums">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>File checked and ready · {formatTime(selectedFile.durationSecs)} · {formatBytes(selectedFile.size)}</span>
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-base font-semibold text-[#14171A]">
                    Drop your video here, or click to pick one
                  </p>
                  <p className="text-sm text-[#555D66] mt-1">
                    Works with MP4, MOV, WebM, and MKV files · Up to 2 GB
                  </p>
                </div>
              )}
            </div>

            {selectedFile ? (
              <div className="mt-3 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#555D66] hover:text-[#B91C1C] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Remove and pick a different file</span>
                </button>
              </div>
            ) : (
              <div className="mt-3 flex items-center justify-center sm:justify-end gap-2 text-xs text-[#555D66]">
                <span>Just testing it out?</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile({
                      name: 'team_strategy_talk.mp4',
                      size: 312_400_000,
                      type: 'video/mp4',
                      durationSecs: 1842,
                    });
                    if (!title.trim()) setTitle('Team Strategy Talk');
                    setError('');
                  }}
                  className="font-semibold text-[#C93326] hover:underline cursor-pointer"
                >
                  Use a sample video
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="relative">
            <Link2 className="w-4 h-4 text-[#555D66] absolute left-3.5 top-3.5" />
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="Paste a YouTube, Vimeo, or Loom link"
              className="w-full h-12 pl-10 pr-4 rounded-xl border border-[#D4D4D0] text-sm text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#C93326]/20 focus:border-[#C93326]"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#555D66] mb-1.5">
            Give it a title (optional)
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Example: Monday Marketing Call"
            className="w-full h-11 px-3.5 rounded-xl border border-[#D4D4D0] text-sm text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#C93326]/20 focus:border-[#C93326]"
          />
        </div>
      </section>

      {/* Step 2: Big friendly toggle cards */}
      <section className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#14171A]">
          2. Choose what you want
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ALL_OUTPUTS.map((type) => {
            const meta = OUTPUT_META[type];
            const Icon = TOOL_ICONS[type];
            const checked = selectedOutputs.includes(type);
            return (
              <button
                key={type}
                type="button"
                onClick={() => toggleOutput(type)}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3.5 active:scale-[0.99] ${
                  checked
                    ? 'border-[#C93326] bg-[#FFF5F3]'
                    : 'border-[#E5E5E2] bg-white hover:border-[#C9C9C4]'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    checked ? 'bg-[#C93326] text-white' : 'bg-[#F2F2EF] text-[#555D66]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#14171A]">
                      {meta.label}
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        checked
                          ? 'bg-[#C93326] border-[#C93326] text-white'
                          : 'border-[#C9C9C4] bg-white'
                      }`}
                    >
                      {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                  </div>
                  <p className="text-xs text-[#555D66] mt-0.5 leading-snug">
                    {meta.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 3: Optional simple style pickers */}
      {(selectedOutputs.includes('pdf') || selectedOutputs.includes('audio')) && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {selectedOutputs.includes('pdf') && (
            <div className="rounded-2xl border border-[#E5E5E2] bg-white p-5 space-y-2.5">
              <label className="block font-display text-sm font-bold text-[#14171A]">
                PDF guide style
              </label>
              <select
                value={pdfDomain}
                onChange={(e) => setPdfDomain(e.target.value as PdfDomain | 'auto')}
                className="w-full h-11 px-3 rounded-lg border border-[#D4D4D0] bg-white text-sm text-[#14171A] focus:outline-none focus:border-[#C93326]"
              >
                <option value="auto">Automatic (recommended)</option>
                {(Object.keys(PDF_DOMAIN_META) as PdfDomain[]).map((d) => (
                  <option key={d} value={d}>
                    {PDF_DOMAIN_META[d].label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedOutputs.includes('audio') && (
            <div className="rounded-2xl border border-[#E5E5E2] bg-white p-5 space-y-2.5">
              <div className="font-display text-sm font-bold text-[#14171A]">
                Audio style
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F2EF] rounded-lg">
                {(['teacher', 'explainer', 'summarizer'] as AudioTone[]).map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => setAudioTone(tone)}
                    className={`py-2 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                      audioTone === tone
                        ? 'bg-white text-[#14171A] shadow-xs'
                        : 'text-[#555D66] hover:text-[#14171A]'
                    }`}
                  >
                    {AUDIO_TONE_META[tone].label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {error && (
        <p className="text-sm font-medium text-[#B91C1C]" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="space-y-0.5">
          <div className="text-sm font-medium text-[#14171A]">
            {selectedOutputs.length} item{selectedOutputs.length === 1 ? '' : 's'} picked
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-[#555D66]">
            <Clock className="w-3.5 h-3.5" />
            <span>
              Estimated wait: ~{Math.max(1, Math.round(selectedOutputs.length * 0.8 + (selectedFile ? selectedFile.durationSecs / 900 : 1)))} min
            </span>
          </div>
        </div>
        <button
          type="submit"
          className="px-8 py-3.5 text-base font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] active:scale-[0.98] rounded-xl transition-all shadow-sm cursor-pointer"
        >
          Create My Summaries
        </button>
      </div>
    </form>
  );
}
