import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Lock,
  RotateCcw,
  StopCircle,
} from 'lucide-react';
import { OutputTask, ProcessingJob } from '../types';
import { formatTime, OUTPUT_META } from '../lib/format';
import { SHARED_PIPELINE_STAGES } from '../lib/pipelines';
import { StatusIndicator } from './StatusIndicator';

interface JobDetailViewProps {
  job: ProcessingJob;
  onBack: () => void;
  onOpenResults: (jobId: string, initialTab?: OutputType) => void;
  onRetryOutput: (jobId: string, outputId: string) => void;
  onCancelJob: (jobId: string) => void;
}

type OutputType = OutputTask['outputType'];

export function JobDetailView({
  job,
  onBack,
  onOpenResults,
  onRetryOutput,
  onCancelJob,
}: JobDetailViewProps) {
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});
  const [showPrepSteps, setShowPrepSteps] = useState(false);
  const readyCount = job.outputs.filter((o) => o.status === 'completed').length;
  const isActive =
    job.status === 'pending' ||
    job.status === 'validating' ||
    job.status === 'queued' ||
    job.status === 'processing';

  const toggleSteps = (key: string) =>
    setExpandedSteps((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-8 max-w-3xl mx-auto animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#555D66] hover:text-[#14171A] mb-3 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to My Videos</span>
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#14171A]">
              {job.title}
            </h1>
            <StatusIndicator status={job.status} size="md" />
          </div>
          <p className="text-sm text-[#555D66] mt-1.5 tabular-nums">
            {formatTime(job.durationSecs)} long · {readyCount} of {job.outputs.length} ready
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isActive && (
            <button
              onClick={() => onCancelJob(job.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#555D66] hover:text-[#B91C1C] border border-[#E5E5E2] bg-white rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <StopCircle className="w-4 h-4" />
              <span>Stop</span>
            </button>
          )}
          {readyCount > 0 && (
            <button
              onClick={() => onOpenResults(job.id)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open Results</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Friendly overall progress bar + optional shared prep steps */}
      <section className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-[#14171A]">
            {isActive
              ? 'We’re working on your video. Feel free to leave and check back anytime.'
              : job.status === 'partially_completed'
              ? 'Most of your items are ready. One needs a quick retry.'
              : job.status === 'completed'
              ? 'Everything you asked for is ready!'
              : job.status === 'cancelled'
              ? 'Stopped. Any finished items below remain safe to open.'
              : 'Something went wrong. Please try again.'}
          </span>
          <span className="font-mono font-semibold text-[#14171A] tabular-nums ml-4 shrink-0">
            {job.progressPct}%
          </span>
        </div>

        <div className="h-2.5 bg-[#EFEFEB] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 relative overflow-hidden ${
              job.status === 'failed' || job.status === 'cancelled'
                ? 'bg-[#B91C1C]'
                : job.status === 'partially_completed'
                ? 'bg-[#B45309]'
                : job.status === 'completed'
                ? 'bg-[#15803D]'
                : 'bg-[#C93326]'
            }`}
            style={{ width: `${job.progressPct}%` }}
          >
            {isActive && <div className="absolute inset-0 w-1/2 bg-white/30 animate-shimmer" />}
          </div>
        </div>

        <div className="pt-2 border-t border-[#F0F0ED] flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setShowPrepSteps((s) => !s)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#555D66] hover:text-[#14171A] cursor-pointer"
          >
            <span>Preparation steps (5)</span>
            {showPrepSteps ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <span className="inline-flex items-center gap-1.5 text-xs text-[#555D66]">
            <Lock className="w-3.5 h-3.5" />
            <span>Links stay private to your account</span>
          </span>
        </div>

        {showPrepSteps && (
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 pt-2 animate-fade-in">
            {SHARED_PIPELINE_STAGES.map((stage) => {
              const stageStatus =
                job.stageIndex > stage.index || job.status === 'completed' || job.status === 'partially_completed'
                  ? 'completed'
                  : job.stageIndex === stage.index && isActive
                  ? 'processing'
                  : 'waiting';
              return (
                <div
                  key={stage.key}
                  className="rounded-lg bg-[#FAFAF8] border border-[#EFEFEB] p-3 space-y-1"
                >
                  <div className="text-[11px] font-medium text-[#555D66] tabular-nums">
                    Step {stage.index}
                  </div>
                  <div className="text-xs font-semibold text-[#14171A]">
                    {stage.label}
                  </div>
                  <StatusIndicator status={stageStatus} />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean checklist of requested items */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-[#14171A]">
          Your Summaries
        </h2>

        <div className="rounded-2xl border border-[#E5E5E2] bg-white divide-y divide-[#F0F0ED]">
          {job.outputs.map((task) => {
            const meta = OUTPUT_META[task.outputType];
            const hasSteps = Boolean(task.subSteps && task.subSteps.length > 0);
            const open = Boolean(expandedSteps[task.outputType]);

            return (
              <div key={task.id} className="p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-display text-base font-semibold text-[#14171A]">
                        {meta.label}
                      </span>
                      <StatusIndicator status={task.status} />
                    </div>
                    <p className="text-xs text-[#555D66] mt-1">
                      {meta.description}
                    </p>
                    {task.status === 'failed' && (
                      <p className="text-xs text-[#B91C1C] mt-2">
                        This one hit a hiccup. Your other items are completely safe.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {hasSteps && (
                      <button
                        onClick={() => toggleSteps(task.outputType)}
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#555D66] hover:text-[#14171A] border border-[#E5E5E2] rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <span>How it’s made</span>
                        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    )}

                    {task.status === 'failed' && task.retryCount < task.maxRetries && (
                      <button
                        onClick={() => onRetryOutput(job.id, task.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Try Again</span>
                      </button>
                    )}

                    {task.status === 'completed' && (
                      <button
                        onClick={() => onOpenResults(job.id, task.outputType)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14171A] hover:bg-[#2A2F35] rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Optional plain-English 8-step breakdown */}
                {hasSteps && open && task.subSteps && (
                  <div className="mt-4 pt-4 border-t border-[#F0F0ED] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 animate-fade-in">
                    {task.subSteps.map((step) => (
                      <div
                        key={step.key}
                        className="rounded-lg bg-[#FAFAF8] border border-[#EFEFEB] p-3"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[11px] font-medium text-[#555D66] tabular-nums">
                            Step {step.stepNumber}
                          </span>
                          <StatusIndicator status={step.status} />
                        </div>
                        <div className="text-xs font-semibold text-[#14171A]">
                          {step.label}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
