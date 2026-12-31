import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Pause,
  Play,
  Printer,
  Send,
  Trash2,
  Volume2,
} from 'lucide-react';
import { ClipSegment, OutputType, ProcessingJob } from '../types';
import {
  AUDIO_TONE_META,
  formatTime,
  OUTPUT_META,
  PDF_DOMAIN_META,
} from '../lib/format';
import {
  buildPlainAudioScript,
  buildSsmlScript,
  exportPdfHtml,
} from '../lib/pipelines';
import { StatusIndicator } from './StatusIndicator';
import { VisualDiagram } from './VisualDiagrams';

interface ResultsViewProps {
  job: ProcessingJob;
  initialTab?: OutputType;
  onBack: () => void;
  onAskQuestion: (jobId: string, question: string) => void;
  onClearChat: (jobId: string) => void;
}

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ResultsView({
  job,
  initialTab,
  onBack,
  onAskQuestion,
  onClearChat,
}: ResultsViewProps) {
  const completedTabs = useMemo(
    () => job.outputs.filter((o) => o.status === 'completed').map((o) => o.outputType),
    [job.outputs]
  );

  const [activeTab, setActiveTab] = useState<OutputType>(
    initialTab && completedTabs.includes(initialTab)
      ? initialTab
      : completedTabs[0] || job.selectedOutputs[0]
  );

  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoTime, setVideoTime] = useState(0);

  const [showPdfSteps, setShowPdfSteps] = useState(false);

  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioRate, setAudioRate] = useState(1);
  const [activeAudioSectionIdx, setActiveAudioSectionIdx] = useState(0);
  const [audioViewMode, setAudioViewMode] = useState<'script' | 'ssml'>('script');
  const [showAudioSteps, setShowAudioSteps] = useState(false);
  const audioSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [question, setQuestion] = useState('');
  const [highlightedStart, setHighlightedStart] = useState<number | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const handleCopyAnswer = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      window.setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  useEffect(() => {
    setVideoPlaying(false);
    setVideoTime(0);
    if (audioSupported) {
      window.speechSynthesis.cancel();
      setAudioPlaying(false);
    }
  }, [activeTab, audioSupported]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const currentClips: ClipSegment[] =
    activeTab === 'extended_video' ? job.extendedClips : job.shortClips;
  const maxClipDuration =
    activeTab === 'extended_video'
      ? job.outputs.find((o) => o.outputType === 'extended_video')?.durationSecs || 272
      : job.outputs.find((o) => o.outputType === 'short_video')?.durationSecs || 54;

  useEffect(() => {
    if (!videoPlaying) return;
    const timer = window.setInterval(() => {
      setVideoTime((t) => {
        if (t + 1 >= maxClipDuration) {
          setVideoPlaying(false);
          return maxClipDuration;
        }
        return t + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [videoPlaying, maxClipDuration]);

  useEffect(() => {
    if (activeTab === 'chatbot') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [job.chatHistory.length, activeTab]);

  const activeClip =
    currentClips.find((c) => videoTime >= c.summaryStart && videoTime < c.summaryEnd) ||
    currentClips[0];

  const handleToggleSpeech = (sectionIdx = activeAudioSectionIdx) => {
    if (!audioSupported || !job.audioArtifact) return;
    if (audioPlaying && sectionIdx === activeAudioSectionIdx) {
      window.speechSynthesis.cancel();
      setAudioPlaying(false);
      return;
    }
    window.speechSynthesis.cancel();
    const section = job.audioArtifact.sections[sectionIdx];
    if (!section) return;
    setActiveAudioSectionIdx(sectionIdx);
    const utter = new SpeechSynthesisUtterance(section.text);
    utter.rate = audioRate;
    utter.onend = () => {
      if (sectionIdx + 1 < job.audioArtifact!.sections.length) {
        handleToggleSpeech(sectionIdx + 1);
      } else {
        setAudioPlaying(false);
      }
    };
    utter.onerror = () => setAudioPlaying(false);
    setAudioPlaying(true);
    window.speechSynthesis.speak(utter);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    onAskQuestion(job.id, question.trim());
    setQuestion('');
  };

  const pdfTask = job.outputs.find((o) => o.outputType === 'pdf');
  const audioTask = job.outputs.find((o) => o.outputType === 'audio');
  const ssmlContent = useMemo(
    () => (job.audioArtifact ? buildSsmlScript(job.audioArtifact) : ''),
    [job.audioArtifact]
  );

  const suggestedPrompts = job.topics
    .slice(0, 3)
    .map((t) => `What did the video say about ${t.label.toLowerCase()}?`);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="no-print">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#555D66] hover:text-[#14171A] mb-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to progress</span>
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#14171A]">
            {job.title}
          </h1>
          <StatusIndicator status={job.status} />
        </div>
      </div>

      {/* Friendly Tab Bar */}
      <div className="no-print border-b border-[#E5E5E2] flex items-center gap-2 overflow-x-auto">
        {job.outputs.map((out) => {
          const isReady = out.status === 'completed';
          const isActive = activeTab === out.outputType;
          return (
            <button
              key={out.id}
              onClick={() => isReady && setActiveTab(out.outputType)}
              disabled={!isReady}
              className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                !isReady
                  ? 'border-transparent text-[#A3A39E] cursor-not-allowed'
                  : isActive
                  ? 'border-[#C93326] text-[#C93326] cursor-pointer'
                  : 'border-transparent text-[#555D66] hover:text-[#14171A] cursor-pointer'
              }`}
            >
              {OUTPUT_META[out.outputType].shortLabel}
            </button>
          );
        })}
      </div>

      {/* SHORT / EXTENDED VIDEO */}
      {(activeTab === 'short_video' || activeTab === 'extended_video') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-2xl border border-[#E5E5E2] bg-white overflow-hidden">
            <div className="aspect-video bg-[#14171A] text-white p-8 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-white/70 tabular-nums">
                <span>{OUTPUT_META[activeTab].label}</span>
                <span className="font-mono">
                  From {activeClip ? `${formatTime(activeClip.startTime)}–${formatTime(activeClip.endTime)}` : '0:00'}
                </span>
              </div>

              <div className="max-w-xl mx-auto text-center">
                <p className="text-xs font-semibold text-[#FCA5A5] mb-2">
                  {activeClip?.title}
                </p>
                <p className="font-display text-lg sm:text-2xl font-medium leading-snug text-white">
                  “{activeClip?.transcriptExcerpt}”
                </p>
              </div>

              <div className="flex items-center gap-4">
                <button
                  onClick={() => {
                    if (videoTime >= maxClipDuration) setVideoTime(0);
                    setVideoPlaying((p) => !p);
                  }}
                  aria-label={videoPlaying ? 'Pause' : 'Play'}
                  className="w-10 h-10 rounded-full bg-[#C93326] text-white flex items-center justify-center shrink-0 hover:bg-[#AD281C] active:scale-95 transition-all cursor-pointer"
                >
                  {videoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <div className="flex-1 flex flex-col gap-1">
                  <input
                    type="range"
                    min={0}
                    max={maxClipDuration}
                    value={videoTime}
                    onChange={(e) => setVideoTime(Number(e.target.value))}
                    className="w-full accent-[#C93326] cursor-pointer"
                  />
                  <div className="flex justify-between text-xs font-mono tabular-nums text-white/70">
                    <span>{formatTime(videoTime)}</span>
                    <span>{formatTime(maxClipDuration)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="text-sm text-[#555D66]">
                  Smoothly combines {currentClips.length} complete moments from the original video.
                </div>
                <div className="text-xs text-[#6B7280]">
                  Preview mode downloads the cut list JSON; full MP4 downloads activate once connected to the backend worker.
                </div>
              </div>
              <button
                onClick={() =>
                  downloadTextFile(
                    `${job.id}_${activeTab}_moments.json`,
                    JSON.stringify(currentClips, null, 2),
                    'application/json'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#14171A] border border-[#E5E5E2] hover:bg-[#F6F6F5] rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Highlights</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-[#E5E5E2] bg-white p-5">
            <h3 className="font-display text-base font-bold text-[#14171A] mb-3">
              Moments Included
            </h3>
            <div className="divide-y divide-[#F0F0ED]">
              {currentClips.map((clip, i) => {
                const isCurrent = activeClip?.id === clip.id;
                return (
                  <button
                    key={clip.id}
                    onClick={() => {
                      setVideoTime(clip.summaryStart);
                      setVideoPlaying(true);
                    }}
                    className={`w-full text-left py-3 px-2.5 rounded-lg transition-colors cursor-pointer ${
                      isCurrent ? 'bg-[#FFF5F3]' : 'hover:bg-[#FAFAF8]'
                    }`}
                  >
                    <div className="text-xs font-mono tabular-nums text-[#555D66]">
                      {i + 1}. {formatTime(clip.summaryStart)}–{formatTime(clip.summaryEnd)}
                    </div>
                    <div className={`text-sm font-semibold mt-0.5 ${isCurrent ? 'text-[#C93326]' : 'text-[#14171A]'}`}>
                      {clip.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PDF STUDY GUIDE */}
      {activeTab === 'pdf' && job.pdfArtifact && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E5E2] bg-white px-5 py-3.5">
            <div className="text-sm text-[#555D66] tabular-nums">
              <span className="font-semibold text-[#14171A]">
                {PDF_DOMAIN_META[job.pdfArtifact.domain].label}
              </span>{' '}
              · {job.pdfArtifact.pageCount} pages
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowPdfSteps((s) => !s)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#555D66] border border-[#E5E5E2] hover:bg-[#F6F6F5] rounded-lg cursor-pointer"
              >
                <span>How it was made</span>
                {showPdfSteps ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() =>
                  downloadTextFile(
                    `${job.id}_guide.html`,
                    exportPdfHtml(job, job.pdfArtifact!),
                    'text/html;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#14171A] border border-[#E5E5E2] hover:bg-[#F6F6F5] rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Save as PDF</span>
              </button>
            </div>
          </div>

          {showPdfSteps && pdfTask?.subSteps && (
            <div className="no-print rounded-2xl border border-[#E5E5E2] bg-white p-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 animate-fade-in">
              {pdfTask.subSteps.map((st) => (
                <div key={st.key} className="rounded-lg bg-[#FAFAF8] border border-[#EFEFEB] p-3">
                  <div className="text-[11px] font-medium text-[#555D66]">Step {st.stepNumber}</div>
                  <div className="text-xs font-semibold text-[#14171A] mt-0.5">{st.label}</div>
                </div>
              ))}
            </div>
          )}

          <article className="print-document max-w-[820px] mx-auto rounded-2xl border border-[#E5E5E2] bg-white p-8 sm:p-12 shadow-xs">
            <header className="pb-6 mb-8 border-b border-[#E5E5E2]">
              <div className="text-xs font-semibold text-[#C93326] mb-2">
                {PDF_DOMAIN_META[job.pdfArtifact.domain].label}
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#14171A]">
                {job.pdfArtifact.title}
              </h2>
              <p className="text-sm text-[#555D66] mt-2 leading-relaxed">
                {job.pdfArtifact.subtitle}
              </p>
            </header>

            <div className="space-y-8">
              {job.pdfArtifact.sections.map((sec, idx) => (
                <section key={sec.id} className="space-y-3">
                  <div className="text-xs text-[#555D66] font-mono tabular-nums">
                    Part {idx + 1} · {sec.sourceTimestamps.map((t) => `${formatTime(t.startTime)}–${formatTime(t.endTime)}`).join(', ')}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#14171A]">
                    {sec.title}
                  </h3>
                  <p className="text-[15px] text-[#374151] leading-[1.75]">{sec.body}</p>

                  {sec.formula && (
                    <div className="rounded-lg border border-[#E5E5E2] bg-[#F6F6F5] px-5 py-3.5 font-mono text-sm text-[#14171A]">
                      {sec.formula}
                    </div>
                  )}

                  {sec.codeBlock && (
                    <pre className="rounded-lg bg-[#14171A] text-[#F9FAFB] p-4 font-mono text-xs overflow-x-auto leading-relaxed">
                      <code>{sec.codeBlock}</code>
                    </pre>
                  )}

                  {sec.visualVariant && (
                    <VisualDiagram variant={sec.visualVariant} caption={sec.screenshotLabel} />
                  )}
                </section>
              ))}
            </div>

            <footer className="mt-10 pt-6 border-t border-[#E5E5E2]">
              <h4 className="font-display text-base font-bold text-[#14171A] mb-3">
                Key Takeaways
              </h4>
              <ul className="space-y-2 text-sm text-[#374151] list-disc pl-5">
                {job.pdfArtifact.keyTakeaways.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </footer>
          </article>
        </div>
      )}

      {/* AUDIO SUMMARY */}
      {activeTab === 'audio' && job.audioArtifact && (
        <div className="space-y-5 max-w-3xl mx-auto">
          <div className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#C93326]">
                  {AUDIO_TONE_META[job.audioArtifact.tone].label} style
                </div>
                <h2 className="font-display text-xl font-bold text-[#14171A] mt-0.5">
                  {job.audioArtifact.sections[activeAudioSectionIdx]?.title || 'Audio Summary'}
                </h2>
              </div>

              <div className="flex items-center gap-2.5">
                <select
                  value={audioRate}
                  onChange={(e) => setAudioRate(Number(e.target.value))}
                  aria-label="Speed"
                  className="h-10 px-3 rounded-lg border border-[#D4D4D0] bg-white text-xs font-mono text-[#14171A]"
                >
                  <option value={0.85}>0.85x</option>
                  <option value={1}>1x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                </select>
                <button
                  onClick={() => handleToggleSpeech(activeAudioSectionIdx)}
                  disabled={!audioSupported}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] active:scale-[0.98] rounded-xl transition-all whitespace-nowrap cursor-pointer disabled:bg-[#A3A39E]"
                >
                  {audioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{audioPlaying ? 'Pause' : 'Play Audio'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-end gap-1 h-12 px-1" aria-hidden="true">
              {Array.from({ length: 44 }).map((_, i) => {
                const height = 24 + ((i * 31) % 70);
                const active = i <= (activeAudioSectionIdx + 1) * 11;
                return (
                  <div
                    key={i}
                    className={`flex-1 rounded-xs transition-colors ${
                      audioPlaying && active
                        ? 'bg-[#C93326] wave-bar-active'
                        : active
                        ? 'bg-[#F5A59C]'
                        : 'bg-[#E5E5E2]'
                    }`}
                    style={{
                      height: `${height}%`,
                      animationDelay: `${(i % 7) * 80}ms`,
                    }}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F0F0ED] text-xs">
              <div className="inline-flex items-center gap-1.5 text-[#555D66] font-mono tabular-nums">
                <Volume2 className="w-3.5 h-3.5" />
                <span>{formatTime(job.audioArtifact.totalDurationSecs)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setShowAudioSteps((s) => !s)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-[#555D66] border border-[#E5E5E2] hover:bg-[#F6F6F5] rounded-lg cursor-pointer"
                >
                  <span>How it was made</span>
                  {showAudioSteps ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() =>
                    downloadTextFile(
                      `${job.id}_audio_script.txt`,
                      buildPlainAudioScript(job.title, job.audioArtifact!)
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-[#14171A] border border-[#E5E5E2] hover:bg-[#F6F6F5] rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Script</span>
                </button>
              </div>
            </div>
          </div>

          {showAudioSteps && audioTask?.subSteps && (
            <div className="rounded-2xl border border-[#E5E5E2] bg-white p-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 animate-fade-in">
              {audioTask.subSteps.map((st) => (
                <div key={st.key} className="rounded-lg bg-[#FAFAF8] border border-[#EFEFEB] p-3">
                  <div className="text-[11px] font-medium text-[#555D66]">Step {st.stepNumber}</div>
                  <div className="text-xs font-semibold text-[#14171A] mt-0.5">{st.label}</div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#14171A]">
                Follow along
              </h3>
              <div className="inline-flex p-1 bg-[#F2F2EF] rounded-lg">
                <button
                  onClick={() => setAudioViewMode('script')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    audioViewMode === 'script' ? 'bg-white text-[#14171A] shadow-xs' : 'text-[#555D66]'
                  }`}
                >
                  Text
                </button>
                <button
                  onClick={() => setAudioViewMode('ssml')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    audioViewMode === 'ssml' ? 'bg-white text-[#14171A] shadow-xs' : 'text-[#555D66]'
                  }`}
                >
                  Pacing
                </button>
              </div>
            </div>

            {audioViewMode === 'script' ? (
              <div className="divide-y divide-[#F0F0ED]">
                {job.audioArtifact.sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className={`py-4 px-3 rounded-lg transition-colors ${
                      activeAudioSectionIdx === idx ? 'bg-[#FFF5F3]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <div className="text-xs font-semibold text-[#555D66] tabular-nums">
                        {formatTime(sec.startTime)} · {sec.title}
                      </div>
                      <button
                        onClick={() => handleToggleSpeech(idx)}
                        className="text-xs font-semibold text-[#C93326] hover:underline cursor-pointer"
                      >
                        {audioPlaying && activeAudioSectionIdx === idx ? 'Stop' : 'Play'}
                      </button>
                    </div>
                    <p className="text-sm text-[#374151] leading-relaxed">{sec.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#555D66]">
                  <span>Pacing & pause markup (SSML) used when generating the MP3 audio.</span>
                  <button
                    onClick={() =>
                      downloadTextFile(
                        `${job.id}_audio_pacing.xml`,
                        ssmlContent,
                        'application/xml;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-[#14171A] border border-[#E5E5E2] hover:bg-[#F6F6F5] rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Pacing (.xml)</span>
                  </button>
                </div>
                <pre className="rounded-xl bg-[#14171A] text-[#E5E7EB] p-4 font-mono text-xs overflow-x-auto leading-relaxed whitespace-pre-wrap">
                  {ssmlContent}
                </pre>
              </div>
            )}
          </div>
          <p className="text-xs text-[#6B7280] text-center">
            Preview playback uses your browser voice. Full studio MP3 downloads activate when the backend worker is connected.
          </p>
        </div>
      )}

      {/* ASK QUESTIONS */}
      {activeTab === 'chatbot' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-[#E5E5E2] bg-white flex flex-col h-[540px]">
            <div className="px-5 py-4 border-b border-[#F0F0ED] flex items-center justify-between gap-3">
              <span className="font-display text-base font-bold text-[#14171A]">
                Ask anything about this video
              </span>
              {job.chatHistory.length > 0 && (
                <button
                  onClick={() => {
                    onClearChat(job.id);
                    setHighlightedStart(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#555D66] hover:text-[#B91C1C] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {job.chatHistory.length === 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-[#555D66]">
                    Try one of these questions or type your own below:
                  </p>
                  {suggestedPrompts.map((p) => (
                    <button
                      key={p}
                      onClick={() => onAskQuestion(job.id, p)}
                      className="w-full text-left px-4 py-3 rounded-xl border border-[#E5E5E2] bg-[#FAFAF8] hover:bg-[#FFF5F3] hover:border-[#C93326]/40 text-sm text-[#14171A] transition-colors cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}

              {job.chatHistory.map((msg) => (
                <div
                  key={msg.id}
                  className={msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-[#14171A] text-white'
                        : 'bg-[#F6F6F5] text-[#14171A]'
                    }`}
                  >
                    <div>{msg.content}</div>
                    {msg.role === 'assistant' && (
                      <div className="mt-3 pt-2 border-t border-[#E5E5E2] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-3">
                          {msg.sourceTimestamps?.map((st, idx) => (
                            <button
                              key={idx}
                              onClick={() => setHighlightedStart(st.startTime)}
                              className="font-mono text-xs font-semibold text-[#C93326] hover:underline tabular-nums cursor-pointer"
                            >
                              See {formatTime(st.startTime)}
                            </button>
                          ))}
                        </div>
                        <button
                          onClick={() => handleCopyAnswer(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#555D66] hover:text-[#14171A] cursor-pointer"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-[#15803D]" />
                              <span className="text-[#15803D]">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={handleChatSubmit}
              className="p-4 border-t border-[#F0F0ED] flex items-center gap-2.5"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Type your question..."
                className="flex-1 h-11 px-4 rounded-xl border border-[#D4D4D0] text-sm text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#C93326]/20 focus:border-[#C93326]"
              />
              <button
                type="submit"
                disabled={!question.trim()}
                className="h-11 px-5 inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] disabled:bg-[#A3A39E] rounded-xl cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Ask</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-[#E5E5E2] bg-white h-[540px] flex flex-col">
            <div className="px-5 py-4 border-b border-[#F0F0ED] font-display text-base font-bold text-[#14171A]">
              Video Transcript
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#F0F0ED] p-4">
              {job.transcriptSegments.map((seg) => {
                const isHighlighted = highlightedStart === seg.startTime;
                return (
                  <div
                    key={seg.id}
                    className={`py-3 px-3 rounded-lg transition-colors ${
                      isHighlighted ? 'bg-[#FFF5F3]' : ''
                    }`}
                  >
                    <div className="text-xs font-mono tabular-nums text-[#555D66] mb-1">
                      {formatTime(seg.startTime)} · {seg.speakerLabel}
                    </div>
                    <p className="text-xs text-[#374151] leading-relaxed">{seg.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
