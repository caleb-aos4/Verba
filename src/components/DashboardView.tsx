import {
  ArrowRight,
  AudioLines,
  Clapperboard,
  FileText,
  Film,
  MessageSquareText,
  Plus,
} from 'lucide-react';
import { OutputType, ProcessingJob, UserProfile } from '../types';
import { formatRelativeDate, formatTime } from '../lib/format';
import { StatusIndicator } from './StatusIndicator';

interface DashboardViewProps {
  user: UserProfile;
  jobs: ProcessingJob[];
  onNewJob: (preselect?: OutputType) => void;
  onOpenJob: (jobId: string) => void;
  onOpenResults: (jobId: string) => void;
  onViewAllHistory: () => void;
}

export function DashboardView({
  user,
  jobs,
  onNewJob,
  onOpenJob,
  onOpenResults,
  onViewAllHistory,
}: DashboardViewProps) {
  const activeJobs = jobs.filter(
    (j) =>
      j.status === 'pending' ||
      j.status === 'validating' ||
      j.status === 'queued' ||
      j.status === 'processing'
  );

  const quickTools: Array<{ type: OutputType; label: string; icon: typeof Film }> = [
    { type: 'short_video', label: '1-Minute Video', icon: Film },
    { type: 'extended_video', label: '5-Minute Video', icon: Clapperboard },
    { type: 'pdf', label: 'PDF Guide', icon: FileText },
    { type: 'audio', label: 'Audio Recap', icon: AudioLines },
    { type: 'chatbot', label: 'Ask Questions', icon: MessageSquareText },
  ];

  const firstName = user.displayName.split(' ')[0] || 'there';

  return (
    <div className="space-y-9 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#14171A]">
            Hi, {firstName}
          </h1>
          <p className="text-base text-[#555D66] mt-1">
            Pick what you want to make, or open one of your saved videos below.
          </p>
        </div>
        <button
          onClick={() => onNewJob()}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add a Video</span>
        </button>
      </div>

      {/* Simple Quick-Pick Tools */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {quickTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.type}
              onClick={() => onNewJob(tool.type)}
              className="group rounded-xl border border-[#E5E5E2] bg-white p-4 text-left hover:border-[#C93326]/40 hover:-translate-y-0.5 active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="w-9 h-9 rounded-lg bg-[#FFF5F3] text-[#C93326] flex items-center justify-center mb-3 transition-transform group-hover:scale-105">
                <Icon className="w-4 h-4" />
              </div>
              <div className="font-display text-sm font-semibold text-[#14171A]">
                {tool.label}
              </div>
            </button>
          );
        })}
      </section>

      {/* Currently Working */}
      {activeJobs.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-[#14171A]">
            In Progress
          </h2>
          <div className="rounded-2xl border border-[#E5E5E2] bg-white divide-y divide-[#F0F0ED]">
            {activeJobs.map((job) => (
              <div
                key={job.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-base font-semibold text-[#14171A] truncate">
                      {job.title}
                    </span>
                    <StatusIndicator status={job.status} />
                  </div>
                  <div className="mt-3 h-2 w-full max-w-md bg-[#EFEFEB] rounded-full overflow-hidden relative">
                    <div
                      className="h-full bg-[#C93326] transition-all duration-300 relative overflow-hidden"
                      style={{ width: `${job.progressPct}%` }}
                    >
                      <div className="absolute inset-0 w-1/2 bg-white/30 animate-shimmer" />
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => onOpenJob(job.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#C93326] bg-[#FFF5F3] hover:bg-[#FEE8E5] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Check progress</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent Videos — clean, spacious, easy to read */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#14171A]">
            Recent Videos
          </h2>
          <button
            onClick={onViewAllHistory}
            className="text-sm font-medium text-[#C93326] hover:text-[#AD281C] cursor-pointer"
          >
            See all
          </button>
        </div>

        <div className="rounded-2xl border border-[#E5E5E2] bg-white divide-y divide-[#F0F0ED]">
          {jobs.length === 0 ? (
            <div className="p-12 text-center">
              <p className="font-display text-lg font-semibold text-[#14171A]">
                No videos yet
              </p>
              <p className="text-sm text-[#555D66] mt-1 mb-5">
                Upload a video or paste a link to get your first summary.
              </p>
              <button
                onClick={() => onNewJob()}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] rounded-lg cursor-pointer"
              >
                Add First Video
              </button>
            </div>
          ) : (
            jobs.slice(0, 5).map((job) => {
              const readyCount = job.outputs.filter((o) => o.status === 'completed').length;
              return (
                <div
                  key={job.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAFAF8] transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-display text-base font-semibold text-[#14171A] truncate">
                        {job.title}
                      </span>
                      <StatusIndicator status={job.status} />
                    </div>
                    <div className="text-xs text-[#555D66] mt-1 tabular-nums">
                      {formatTime(job.durationSecs)} long · {readyCount} of {job.outputs.length} ready · {formatRelativeDate(job.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      onClick={() => onOpenJob(job.id)}
                      className="px-3.5 py-2 text-xs font-medium text-[#555D66] hover:text-[#14171A] border border-[#E5E5E2] bg-white rounded-lg cursor-pointer"
                    >
                      Progress
                    </button>
                    {readyCount > 0 && (
                      <button
                        onClick={() => onOpenResults(job.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14171A] hover:bg-[#2A2F35] rounded-lg cursor-pointer"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
