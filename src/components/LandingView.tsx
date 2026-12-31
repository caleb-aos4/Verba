import {
  ArrowRight,
  AudioLines,
  Clapperboard,
  FileText,
  Film,
  MessageSquareText,
  Upload,
} from 'lucide-react';
import { OutputType } from '../types';

interface LandingViewProps {
  onOpenStudio: () => void;
  onStartWithTool: (tool: OutputType) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  isAuthenticated: boolean;
}

export function LandingView({
  onOpenStudio,
  onStartWithTool,
  onOpenAuth,
  isAuthenticated,
}: LandingViewProps) {
  const tools: Array<{
    type: OutputType;
    title: string;
    description: string;
    icon: typeof Film;
  }> = [
    {
      type: 'short_video',
      title: '1-Minute Video',
      description: 'Get the key moments from a long video in under a minute.',
      icon: Film,
    },
    {
      type: 'extended_video',
      title: '5-Minute Video',
      description: 'A longer recap that keeps every main point in order.',
      icon: Clapperboard,
    },
    {
      type: 'pdf',
      title: 'PDF Study Guide',
      description: 'Read or print clean notes with helpful video screenshots.',
      icon: FileText,
    },
    {
      type: 'audio',
      title: 'Audio Summary',
      description: 'Listen to a clear spoken recap on your commute or walk.',
      icon: AudioLines,
    },
    {
      type: 'chatbot',
      title: 'Ask Questions',
      description: 'Ask anything about the video and jump to that exact spot.',
      icon: MessageSquareText,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F6F6F5] text-[#14171A] flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E5E5E2]">
        <div className="max-w-[1160px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-[#14171A] whitespace-nowrap shrink-0"
          >
            Verba
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#555D66]">
            <a href="#tools" className="hover:text-[#14171A] transition-colors whitespace-nowrap shrink-0">
              Tools
            </a>
            <a href="#how" className="hover:text-[#14171A] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <button
              onClick={onOpenStudio}
              className="hover:text-[#14171A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              My Videos
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={isAuthenticated ? onOpenStudio : () => onOpenAuth('login')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] active:scale-[0.98] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Open My Videos' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero — iLoveIMG simplicity: straight to the point */}
        <section className="max-w-[920px] mx-auto px-6 pt-16 pb-12 lg:pt-24 lg:pb-16 text-center">
          <h1
            className="font-display font-bold tracking-tight text-[#14171A] leading-[1.08] animate-fade-up"
            style={{ fontSize: 'clamp(2.3rem, 4.8vw, 3.8rem)', textWrap: 'balance' }}
          >
            Turn long videos into quick, easy summaries.
          </h1>
          <p className="text-base lg:text-lg text-[#555D66] leading-relaxed max-w-xl mx-auto mt-5 animate-fade-up-delay-1">
            Upload a video or paste a link. Choose a short video, a printable PDF guide, an audio recap, or instant answers.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5 animate-fade-up-delay-2">
            <button
              onClick={() => onStartWithTool('short_video')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 text-base font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] active:scale-[0.98] rounded-xl transition-all shadow-sm cursor-pointer"
            >
              <Upload className="w-5 h-5" />
              <span>Choose a Video</span>
            </button>
            <button
              onClick={onOpenStudio}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 text-base font-medium text-[#14171A] bg-white border border-[#E5E5E2] hover:border-[#C9C9C4] hover:-translate-y-0.5 rounded-xl transition-all cursor-pointer"
            >
              <span>See Example Results</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Simple 5-Tool Card Grid (iLoveIMG style) */}
        <section id="tools" className="max-w-[1160px] mx-auto px-6 pb-20 animate-fade-up-delay-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {tools.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.type}
                  onClick={() => onStartWithTool(tool.type)}
                  className="group text-left rounded-2xl border border-[#E5E5E2] bg-white p-7 hover:border-[#C93326]/40 hover:-translate-y-1 active:scale-[0.99] transition-all duration-200 cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-[#FFF5F3] text-[#C93326] flex items-center justify-center mb-5 transition-transform duration-200 group-hover:scale-105">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#14171A] mb-2">
                      {tool.title}
                    </h2>
                    <p className="text-sm text-[#555D66] leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                  <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#C93326]">
                    <span>Use this tool</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </button>
              );
            })}

            {/* Clean "Get all 5 at once" card */}
            <button
              onClick={onOpenStudio}
              className="group text-left rounded-2xl bg-[#14171A] text-white p-7 hover:bg-[#1E2226] hover:-translate-y-1 active:scale-[0.99] transition-all duration-200 cursor-pointer flex flex-col justify-between"
            >
              <div>
                <h2 className="font-display text-xl font-bold mb-2">
                  Pick more than one
                </h2>
                <p className="text-sm text-white/75 leading-relaxed">
                  Select any combination from one upload. You only wait for the items you actually ask for.
                </p>
              </div>
              <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                <span>Start now</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </div>
            </button>
          </div>
        </section>

        {/* Simple 3 Steps */}
        <section id="how" className="bg-white border-t border-[#E5E5E2] py-20">
          <div className="max-w-[1160px] mx-auto px-6">
            <h2 className="font-display text-2xl lg:text-3xl font-bold text-[#14171A] text-center mb-12">
              Three simple steps
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {[
                {
                  num: '1',
                  title: 'Add your video',
                  text: 'Pick a file from your computer or paste a supported video link.',
                },
                {
                  num: '2',
                  title: 'Choose what you want',
                  text: 'Check short video, 5-minute recap, PDF guide, audio, or Q&A.',
                },
                {
                  num: '3',
                  title: 'Come back anytime',
                  text: 'Your results save automatically so you can watch, listen, or download later.',
                },
              ].map((step) => (
                <div key={step.num} className="text-center md:text-left">
                  <div className="w-9 h-9 rounded-full bg-[#FFF5F3] text-[#C93326] font-display font-bold text-base inline-flex items-center justify-center mb-4">
                    {step.num}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#14171A] mb-1.5">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#555D66] leading-relaxed">
                    {step.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E5E2] bg-[#F6F6F5]">
        <div className="max-w-[1160px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#555D66]">
          <div className="font-display font-bold text-sm text-[#14171A]">Verba</div>
          <div>Simple video summaries, PDF guides, and audio recaps</div>
          <button
            onClick={() => onOpenAuth('register')}
            className="font-medium text-[#14171A] hover:text-[#C93326] transition-colors cursor-pointer"
          >
            Create free account
          </button>
        </div>
      </footer>
    </div>
  );
}
