import { useMemo, useState } from 'react';
import { ArrowRight, Search, Trash2 } from 'lucide-react';
import { JobStatus, ProcessingJob } from '../types';
import { formatRelativeDate, formatTime } from '../lib/format';
import { StatusIndicator } from './StatusIndicator';

interface HistoryViewProps {
  jobs: ProcessingJob[];
  onOpenJob: (jobId: string) => void;
  onOpenResults: (jobId: string) => void;
  onDeleteJob: (jobId: string) => { ok: boolean; error?: string };
}

type StatusFilter = 'all' | 'completed' | 'partially_completed' | 'processing' | 'failed';

export function HistoryView({
  jobs,
  onOpenJob,
  onOpenResults,
  onDeleteJob,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs
      .filter((job) => {
        if (filter === 'processing') {
          return (
            job.status === 'pending' ||
            job.status === 'validating' ||
            job.status === 'queued' ||
            job.status === 'processing'
          );
        }
        if (filter !== 'all' && job.status !== (filter as JobStatus)) return false;
        if (!q) return true;
        return job.title.toLowerCase().includes(q) || job.filename.toLowerCase().includes(q);
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [jobs, filter, search]);

  const tabs: Array<{ id: StatusFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'completed', label: 'Ready' },
    { id: 'partially_completed', label: 'Mostly ready' },
    { id: 'processing', label: 'Working' },
    { id: 'failed', label: 'Needs retry' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#14171A]">
          My Videos
        </h1>
        <p className="text-base text-[#555D66] mt-1">
          Every video you’ve summarized stays saved here.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#EFEFEB] rounded-lg overflow-x-auto max-w-full">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-[#14171A] shadow-xs'
                  : 'text-[#555D66] hover:text-[#14171A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-[#555D66] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a video..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#D4D4D0] bg-white text-sm text-[#14171A] focus:outline-none focus:border-[#C93326]"
          />
        </div>
      </div>

      {deleteError && (
        <p className="text-sm text-[#B91C1C]" role="alert">
          {deleteError}
        </p>
      )}

      <div className="rounded-2xl border border-[#E5E5E2] bg-white divide-y divide-[#F0F0ED]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#555D66]">
            No videos match that search.
          </div>
        ) : (
          filtered.map((job) => {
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
                    {formatTime(job.durationSecs)} · {readyCount} of {job.outputs.length} ready · {formatRelativeDate(job.createdAt)}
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
                  <button
                    onClick={() => {
                      const res = onDeleteJob(job.id);
                      setDeleteError(res.ok ? '' : res.error || 'Could not delete video.');
                    }}
                    aria-label={`Delete ${job.title}`}
                    className="p-2 text-[#9CA3AF] hover:text-[#B91C1C] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
