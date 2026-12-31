import { ArrowLeft, AudioLines, FileText, Lock, ShieldCheck } from 'lucide-react';

export type InfoPageType = 'help' | 'privacy' | 'terms';

interface InfoViewProps {
  page: InfoPageType;
  standalone?: boolean;
  onChangePage: (page: InfoPageType) => void;
  onBack: () => void;
}

export function InfoView({
  page,
  standalone = false,
  onChangePage,
  onBack,
}: InfoViewProps) {
  const tabs: Array<{ id: InfoPageType; label: string }> = [
    { id: 'help', label: 'Help & Guide' },
    { id: 'privacy', label: 'Privacy' },
    { id: 'terms', label: 'Terms' },
  ];

  const content = (
    <div className="space-y-8 max-w-3xl mx-auto animate-fade-in">
      <div className="space-y-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#555D66] hover:text-[#14171A] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{standalone ? 'Back to home' : 'Back to Home'}</span>
        </button>

        <div className="inline-flex p-1 bg-[#EFEFEB] rounded-lg">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onChangePage(tab.id)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap cursor-pointer ${
                page === tab.id
                  ? 'bg-white text-[#14171A] shadow-xs'
                  : 'text-[#555D66] hover:text-[#14171A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {page === 'help' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#14171A]">
              How Verba works
            </h1>
            <p className="text-base text-[#555D66] mt-1.5 leading-relaxed">
              Every summary comes straight from what the speaker actually said and showed—nothing made up.
            </p>
          </div>

          <section className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#14171A]">
              Supported videos and limits
            </h2>
            <ul className="space-y-2 text-sm text-[#374151] list-disc pl-5 leading-relaxed">
              <li>Upload MP4, MOV, WebM, or MKV video files up to 2 GB.</li>
              <li>Paste links from YouTube, Vimeo, or Loom (only public, downloadable sources).</li>
              <li>Pick only the items you want—you never wait for summaries you didn’t check.</li>
              <li>Leave the page anytime. Finished items save inside My Videos automatically.</li>
            </ul>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFF5F3] text-[#C93326] flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#14171A]">
                8 steps behind each PDF guide
              </h2>
              <ol className="space-y-1.5 text-sm text-[#374151] list-decimal pl-5 leading-relaxed">
                <li>Pick the right layout for the topic</li>
                <li>Keep key moments and skip repeats</li>
                <li>Group ideas into clear chapters</li>
                <li>Write smooth, faithful study notes</li>
                <li>Grab the clearest slide or diagram frames</li>
                <li>Arrange pages, formulas, and captions</li>
                <li>Build the printable A4 PDF document</li>
                <li>Double-check every page opens properly</li>
              </ol>
            </section>

            <section className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFF5F3] text-[#C93326] flex items-center justify-center">
                <AudioLines className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#14171A]">
                8 steps behind each audio recap
              </h2>
              <ol className="space-y-1.5 text-sm text-[#374151] list-decimal pl-5 leading-relaxed">
                <li>Set the style (Teacher, Clear Recap, or Quick Brief)</li>
                <li>Keep clear examples for easy first listening</li>
                <li>Shape an opening, main section, and wrap-up</li>
                <li>Write friendly spoken sentences (no stiff lists)</li>
                <li>Add natural pauses and emphasis</li>
                <li>Record the narration in a clear voice</li>
                <li>Balance volume and trim quiet gaps</li>
                <li>Check playback length and sound quality</li>
              </ol>
            </section>
          </div>
        </div>
      )}

      {page === 'privacy' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#14171A]">
              Privacy
            </h1>
            <p className="text-base text-[#555D66] mt-1.5 leading-relaxed">
              Your videos and summaries are private to your account.
            </p>
          </div>

          <section className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-5 text-sm text-[#374151] leading-relaxed">
            <div className="flex items-start gap-3.5">
              <Lock className="w-5 h-5 text-[#C93326] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-base font-bold text-[#14171A] mb-1">
                  Private by default
                </h2>
                <p>
                  No other user can see your uploaded videos, transcripts, PDF guides, audio recaps, or questions. Download links are private to your account and expire automatically after 15 minutes for extra safety.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 pt-4 border-t border-[#F0F0ED]">
              <ShieldCheck className="w-5 h-5 text-[#C93326] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-base font-bold text-[#14171A] mb-1">
                  Temporary files and deletion
                </h2>
                <p>
                  Working files used during processing are deleted right after each step finishes. You can delete any saved video and its summaries anytime from My Videos once processing has stopped.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#F0F0ED]">
              <h2 className="font-display text-base font-bold text-[#14171A] mb-1">
                Preview mode note
              </h2>
              <p>
                In this browser preview, your sample videos and settings stay stored locally in your own browser until the cloud backend is connected.
              </p>
            </div>
          </section>
        </div>
      )}

      {page === 'terms' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#14171A]">
              Terms of Use
            </h1>
            <p className="text-base text-[#555D66] mt-1.5 leading-relaxed">
              Simple ground rules for using Verba responsibly.
            </p>
          </div>

          <section className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-4 text-sm text-[#374151] leading-relaxed">
            <div>
              <h2 className="font-display text-base font-bold text-[#14171A] mb-1">
                Videos you share
              </h2>
              <p>
                Only upload or link videos that you own or have permission to summarize. We never pull videos from websites that prohibit downloading.
              </p>
            </div>
            <div className="pt-4 border-t border-[#F0F0ED]">
              <h2 className="font-display text-base font-bold text-[#14171A] mb-1">
                Accuracy of summaries
              </h2>
              <p>
                Verba stays grounded in the video transcript and shows timestamps so you can always double-check what was said. If something isn’t in the video, the Q&A tool tells you directly.
              </p>
            </div>
            <div className="pt-4 border-t border-[#F0F0ED]">
              <h2 className="font-display text-base font-bold text-[#14171A] mb-1">
                Storage window
              </h2>
              <p>
                Saved items stay available based on your account setting (30, 90, or 365 days) or until you choose to remove them.
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-screen bg-[#F6F6F5] text-[#14171A] flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E5E5E2]">
          <div className="max-w-[1160px] mx-auto px-6 h-16 flex items-center justify-between">
            <button
              onClick={onBack}
              className="font-display text-xl font-bold tracking-tight text-[#14171A] cursor-pointer"
            >
              Verba
            </button>
          </div>
        </header>
        <main className="flex-1 px-6 py-12">{content}</main>
      </div>
    );
  }

  return content;
}
