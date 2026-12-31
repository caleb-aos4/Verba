import { useEffect, useState } from 'react';
import {
  HelpCircle,
  History,
  LayoutDashboard,
  Menu,
  Plus,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import {
  AppView,
  AudioTone,
  OutputStatus,
  OutputType,
  PdfDomain,
  ProcessingJob,
  UserProfile,
} from './types';
import {
  createNewJobRecord,
  DEFAULT_USER,
  SEED_JOBS,
} from './data/seedData';
import {
  answerGroundedQuestion,
  createAudioBrainSteps,
  createPdfBrainSteps,
  SHARED_PIPELINE_STAGES,
} from './lib/pipelines';
import { LandingView } from './components/LandingView';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { SubmitView } from './components/SubmitView';
import { HistoryView } from './components/HistoryView';
import { JobDetailView } from './components/JobDetailView';
import { ResultsView } from './components/ResultsView';
import { AccountView } from './components/AccountView';
import { InfoPageType, InfoView } from './components/InfoView';

const STORAGE_KEY_JOBS = 'verba_jobs_v1';
const STORAGE_KEY_USER = 'verba_user_v1';
const STORAGE_KEY_AUTH = 'verba_auth_v1';

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [jobs, setJobs] = useState<ProcessingJob[]>(() =>
    loadStored<ProcessingJob[]>(STORAGE_KEY_JOBS, SEED_JOBS)
  );
  const [user, setUser] = useState<UserProfile>(() =>
    loadStored<UserProfile>(STORAGE_KEY_USER, DEFAULT_USER)
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    loadStored<boolean>(STORAGE_KEY_AUTH, false)
  );

  const [view, setView] = useState<AppView>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [selectedJobId, setSelectedJobId] = useState<string>(SEED_JOBS[0].id);
  const [submitPreselect, setSubmitPreselect] = useState<OutputType | undefined>(
    undefined
  );
  const [resultsInitialTab, setResultsInitialTab] = useState<OutputType | undefined>(
    undefined
  );
  const [infoReturnToLanding, setInfoReturnToLanding] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_JOBS, JSON.stringify(jobs));
    } catch {
      // Ignore storage quota errors
    }
  }, [jobs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    } catch {
      // Ignore storage quota errors
    }
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(isAuthenticated));
    } catch {
      // Ignore storage quota errors
    }
  }, [isAuthenticated]);

  // Simulate async background Celery pipeline ticks for active jobs
  useEffect(() => {
    const hasActive = jobs.some(
      (j) =>
        j.status === 'pending' ||
        j.status === 'validating' ||
        j.status === 'queued' ||
        j.status === 'processing'
    );
    if (!hasActive) return;

    const timer = window.setInterval(() => {
      setJobs((prevJobs) =>
        prevJobs.map((job) => {
          if (
            job.status !== 'pending' &&
            job.status !== 'validating' &&
            job.status !== 'queued' &&
            job.status !== 'processing'
          ) {
            return job;
          }

          const nowIso = new Date().toISOString();

          // Stages 1..5 run sequentially before fan-out
          if (job.stageIndex < 5) {
            const nextStageIdx = job.stageIndex + 1;
            const stageObj = SHARED_PIPELINE_STAGES[nextStageIdx - 1];
            return {
              ...job,
              status: 'processing',
              stageIndex: nextStageIdx,
              stage: stageObj.key,
              progressPct: Math.min(50, nextStageIdx * 10),
              updatedAt: nowIso,
            };
          }

          // Stage 6: fan-out selected outputs concurrently
          const resolvedDomain: PdfDomain =
            job.pdfArtifact?.domain ||
            (job.preferences.pdfDomain === 'auto'
              ? 'general'
              : job.preferences.pdfDomain);

          const updatedOutputs: ProcessingJob['outputs'] = job.outputs.map((out) => {
            if (out.status === 'completed' || out.status === 'failed') return out;
            const nextPct = Math.min(100, out.progressPct + (out.outputType === 'chatbot' ? 40 : 25));
            const done = nextPct >= 100;
            const nextStatus: OutputStatus = done ? 'completed' : 'processing';

            let subSteps = out.subSteps;
            if (out.outputType === 'pdf') {
              const completedSteps = Math.min(8, Math.floor((nextPct / 100) * 8));
              subSteps = createPdfBrainSteps(
                done ? 'completed' : 'processing',
                resolvedDomain,
                completedSteps
              );
            } else if (out.outputType === 'audio') {
              const completedSteps = Math.min(8, Math.floor((nextPct / 100) * 8));
              subSteps = createAudioBrainSteps(
                done ? 'completed' : 'processing',
                job.preferences.audioTone,
                completedSteps
              );
            }

            return {
              ...out,
              status: nextStatus,
              progressPct: nextPct,
              fileSizeBytes: done
                ? out.outputType === 'pdf'
                  ? 1_420_000
                  : out.outputType === 'audio'
                  ? 3_240_000
                  : out.outputType === 'short_video'
                  ? 12_800_000
                  : out.outputType === 'extended_video'
                  ? 52_400_000
                  : undefined
                : out.fileSizeBytes,
              durationSecs: done
                ? out.outputType === 'short_video'
                  ? 46
                  : out.outputType === 'extended_video'
                  ? 200
                  : out.outputType === 'audio'
                  ? 135
                  : undefined
                : out.durationSecs,
              signedUrlExpiresAt: done
                ? new Date(Date.now() + 15 * 60_000).toISOString()
                : undefined,
              updatedAt: nowIso,
              subSteps,
            };
          });

          const allDone = updatedOutputs.every(
            (o) => o.status === 'completed' || o.status === 'failed'
          );
          const avgOutPct =
            updatedOutputs.reduce((acc, o) => acc + o.progressPct, 0) /
            Math.max(1, updatedOutputs.length);

          if (!allDone) {
            return {
              ...job,
              status: 'processing',
              stageIndex: 6,
              stage: 'output_generation',
              progressPct: Math.min(99, Math.round(50 + avgOutPct * 0.5)),
              outputs: updatedOutputs,
              updatedAt: nowIso,
            };
          }

          const successCount = updatedOutputs.filter((o) => o.status === 'completed').length;
          const failCount = updatedOutputs.filter((o) => o.status === 'failed').length;
          const finalStatus: ProcessingJob['status'] =
            successCount === updatedOutputs.length
              ? 'completed'
              : successCount > 0 && failCount > 0
              ? 'partially_completed'
              : 'failed';

          return {
            ...job,
            status: finalStatus,
            stageIndex: 7,
            stage: 'finalization',
            progressPct: 100,
            outputs: updatedOutputs,
            updatedAt: nowIso,
            errorMessage:
              finalStatus === 'partially_completed'
                ? `${failCount} output task failed. Successful outputs remain available.`
                : undefined,
          };
        })
      );
    }, 1100);

    return () => window.clearInterval(timer);
  }, [jobs]);

  const activeJob = jobs.find((j) => j.id === selectedJobId) || jobs[0];

  const handleOpenStudio = () => {
    setIsAuthenticated(true);
    setView('dashboard');
  };

  const handleAuthenticated = (displayName: string, email: string) => {
    setUser((prev) => ({ ...prev, displayName, email }));
    setIsAuthenticated(true);
    setView('dashboard');
  };

  const handleSubmitJob = (payload: {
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
  }) => {
    const newJob = createNewJobRecord(payload);
    setJobs((prev) => [newJob, ...prev]);
    setUser((prev) => ({
      ...prev,
      monthlyMinutesUsed: prev.monthlyMinutesUsed + Math.max(1, Math.round(payload.durationSecs / 60)),
      storageBytesUsed: prev.storageBytesUsed + payload.fileSizeBytes,
    }));
    setSelectedJobId(newJob.id);
    setView('job_detail');
  };

  const handleRetryOutput = (jobId: string, outputId: string) => {
    const nowIso = new Date().toISOString();
    setJobs((prev) =>
      prev.map((job) => {
        if (job.id !== jobId) return job;
        const resolvedDomain: PdfDomain =
          job.pdfArtifact?.domain || 'technical_tutorial';
        return {
          ...job,
          status: 'processing',
          stageIndex: 6,
          stage: 'output_retry',
          progressPct: 82,
          errorMessage: undefined,
          updatedAt: nowIso,
          outputs: job.outputs.map((out) => {
            if (out.id !== outputId) return out;
            return {
              ...out,
              status: 'processing',
              progressPct: 25,
              retryCount: out.retryCount + 1,
              errorMessage: undefined,
              updatedAt: nowIso,
              subSteps:
                out.outputType === 'pdf'
                  ? createPdfBrainSteps('processing', resolvedDomain, 2)
                  : out.outputType === 'audio'
                  ? createAudioBrainSteps('processing', job.preferences.audioTone, 2)
                  : undefined,
            };
          }),
        };
      })
    );
  };

  const handleDeleteJob = (jobId: string): { ok: boolean; error?: string } => {
    const target = jobs.find((j) => j.id === jobId);
    if (!target) return { ok: false, error: 'Job not found.' };
    if (
      target.status === 'pending' ||
      target.status === 'validating' ||
      target.status === 'queued' ||
      target.status === 'processing'
    ) {
      return {
        ok: false,
        error: 'Cannot delete a video while a processing job is currently active.',
      };
    }
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
    return { ok: true };
  };

  const handleCancelJob = (jobId: string) => {
    const nowIso = new Date().toISOString();
    setJobs((prev) =>
      prev.map((job) => {
        if (job.id !== jobId) return job;
        return {
          ...job,
          status: 'cancelled',
          stage: 'cancelled',
          updatedAt: nowIso,
          outputs: job.outputs.map((out) =>
            out.status === 'waiting' || out.status === 'processing'
              ? { ...out, status: 'failed', errorMessage: 'Stopped by user.', updatedAt: nowIso }
              : out
          ),
        };
      })
    );
  };

  const handleClearChat = (jobId: string) => {
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, chatHistory: [] } : j))
    );
  };

  const handleAskQuestion = (jobId: string, question: string) => {
    const target = jobs.find((j) => j.id === jobId);
    if (!target) return;
    const userMsg = {
      id: `msg_${Date.now()}_u`,
      role: 'user' as const,
      content: question,
      timestamp: new Date().toISOString(),
      grounded: true,
    };
    const replyMsg = answerGroundedQuestion(target, question);
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? { ...j, chatHistory: [...j.chatHistory, userMsg, replyMsg] }
          : j
      )
    );
  };

  if (view === 'landing') {
    return (
      <LandingView
        isAuthenticated={isAuthenticated}
        onOpenStudio={handleOpenStudio}
        onStartWithTool={(tool) => {
          setIsAuthenticated(true);
          setSubmitPreselect(tool);
          setView('submit');
        }}
        onOpenAuth={(mode) => {
          setAuthMode(mode);
          setView('auth');
        }}
        onOpenInfo={(page) => {
          setInfoReturnToLanding(true);
          setView(page);
        }}
      />
    );
  }

  if (view === 'auth') {
    return (
      <AuthView
        initialMode={authMode}
        onBack={() => setView('landing')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (
    (view === 'help' || view === 'privacy' || view === 'terms') &&
    infoReturnToLanding
  ) {
    return (
      <InfoView
        page={view as InfoPageType}
        standalone
        onChangePage={(page) => setView(page)}
        onBack={() => setView('landing')}
      />
    );
  }

  const navItems: Array<{
    id: AppView;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'submit', label: 'Summarize Video', icon: Upload },
    { id: 'jobs', label: 'My Videos', icon: History },
    { id: 'account', label: 'Settings', icon: Settings },
    { id: 'help', label: 'Help & Guide', icon: HelpCircle },
  ];

  const breadcrumbLabel =
    view === 'dashboard'
      ? 'Home'
      : view === 'submit'
      ? 'Summarize Video'
      : view === 'jobs'
      ? 'My Videos'
      : view === 'job_detail'
      ? activeJob?.title || 'Progress'
      : view === 'job_results'
      ? activeJob?.title || 'Results'
      : view === 'help'
      ? 'Help & Guide'
      : view === 'privacy'
      ? 'Privacy'
      : view === 'terms'
      ? 'Terms'
      : 'Settings';

  return (
    <div className="min-h-screen bg-[#F6F6F5] text-[#14171A] flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex w-[240px] shrink-0 flex-col border-r border-[#E5E5E2] bg-white">
        <div className="h-16 px-6 flex items-center border-b border-[#F0F0ED]">
          <button
            onClick={() => setView('landing')}
            className="font-display text-xl font-bold tracking-tight text-[#14171A] cursor-pointer"
          >
            Verba
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              view === item.id ||
              (item.id === 'jobs' && (view === 'job_detail' || view === 'job_results'));
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'submit') setSubmitPreselect(undefined);
                  if (item.id === 'help') setInfoReturnToLanding(false);
                  setView(item.id);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#FFF5F3] text-[#C93326]'
                    : 'text-[#555D66] hover:bg-[#F6F6F5] hover:text-[#14171A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#F0F0ED]">
          <div className="text-xs font-semibold text-[#14171A] truncate">
            {user.displayName}
          </div>
          <div className="text-[11px] text-[#555D66] truncate mt-0.5">
            {user.email}
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#14171A]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-[#E5E5E2]">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#F0F0ED]">
              <span className="font-display text-xl font-bold text-[#14171A]">Verba</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-[#555D66]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.id === 'submit') setSubmitPreselect(undefined);
                      if (item.id === 'help') setInfoReturnToLanding(false);
                      setView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                      active ? 'bg-[#FFF5F3] text-[#C93326]' : 'text-[#555D66]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 h-16 px-5 lg:px-8 border-b border-[#E5E5E2] bg-white/95 backdrop-blur flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 -ml-1.5 text-[#555D66] hover:text-[#14171A]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-[#555D66] truncate">
              {breadcrumbLabel}
            </span>
          </div>

          {view !== 'submit' && (
            <button
              onClick={() => {
                setSubmitPreselect(undefined);
                setView('submit');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] active:scale-[0.98] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Video</span>
            </button>
          )}
        </header>

        <main className="flex-1 p-5 lg:p-8 max-w-[1180px] w-full mx-auto">
          {view === 'dashboard' && (
            <DashboardView
              user={user}
              jobs={jobs}
              onNewJob={(preselect) => {
                setSubmitPreselect(preselect);
                setView('submit');
              }}
              onOpenJob={(id) => {
                setSelectedJobId(id);
                setView('job_detail');
              }}
              onOpenResults={(id) => {
                setSelectedJobId(id);
                setResultsInitialTab(undefined);
                setView('job_results');
              }}
              onViewAllHistory={() => setView('jobs')}
            />
          )}

          {view === 'submit' && (
            <SubmitView
              key={submitPreselect || 'default'}
              initialOutput={submitPreselect}
              defaultAudioTone={user.defaultAudioTone}
              defaultPdfDomain={user.defaultPdfDomain}
              onSubmitJob={handleSubmitJob}
            />
          )}

          {view === 'jobs' && (
            <HistoryView
              jobs={jobs}
              onOpenJob={(id) => {
                setSelectedJobId(id);
                setView('job_detail');
              }}
              onOpenResults={(id) => {
                setSelectedJobId(id);
                setResultsInitialTab(undefined);
                setView('job_results');
              }}
              onDeleteJob={handleDeleteJob}
            />
          )}

          {view === 'job_detail' && activeJob && (
            <JobDetailView
              job={activeJob}
              onBack={() => setView('jobs')}
              onOpenResults={(id, tab) => {
                setSelectedJobId(id);
                setResultsInitialTab(tab);
                setView('job_results');
              }}
              onRetryOutput={handleRetryOutput}
              onCancelJob={handleCancelJob}
            />
          )}

          {view === 'job_results' && activeJob && (
            <ResultsView
              job={activeJob}
              initialTab={resultsInitialTab}
              onBack={() => setView('job_detail')}
              onAskQuestion={handleAskQuestion}
              onClearChat={handleClearChat}
            />
          )}

          {view === 'account' && (
            <AccountView
              user={user}
              onUpdatePreferences={(prefs) =>
                setUser((prev) => ({ ...prev, ...prefs }))
              }
              onResetWorkspace={() => {
                setJobs(SEED_JOBS);
                setUser(DEFAULT_USER);
                setSelectedJobId(SEED_JOBS[0].id);
                setView('dashboard');
              }}
              onSignOut={() => {
                setIsAuthenticated(false);
                setView('landing');
              }}
            />
          )}

          {(view === 'help' || view === 'privacy' || view === 'terms') && (
            <InfoView
              page={view as InfoPageType}
              onChangePage={(page) => setView(page)}
              onBack={() => setView('dashboard')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
