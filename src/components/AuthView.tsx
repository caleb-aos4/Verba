import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';

interface AuthViewProps {
  initialMode: 'login' | 'register';
  onBack: () => void;
  onAuthenticated: (displayName: string, email: string) => void;
}

export function AuthView({
  initialMode,
  onBack,
  onAuthenticated,
}: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('maya.okafor@northfield.edu');
  const [password, setPassword] = useState('••••••••••••');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.trim().length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'register' && !displayName.trim()) {
      setError('Please enter your name.');
      return;
    }
    setError('');
    const resolvedName =
      displayName.trim() ||
      email
        .split('@')[0]
        .replace(/[._-]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    onAuthenticated(resolvedName, email.trim());
  };

  return (
    <div className="min-h-screen bg-[#F6F6F5] flex flex-col">
      <div className="max-w-[1160px] w-full mx-auto px-6 h-16 flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#555D66] hover:text-[#14171A] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <span className="font-display text-xl font-bold tracking-tight text-[#14171A]">
          Verba
        </span>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12 animate-fade-up">
        <div className="w-full max-w-[420px] rounded-2xl border border-[#E5E5E2] bg-white p-8">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#14171A]">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="text-sm text-[#555D66] mt-1.5 mb-6">
            {mode === 'login'
              ? 'Sign in to see your saved videos and summaries.'
              : 'Save your summaries and come back anytime.'}
          </p>

          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F2EF] rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#14171A] shadow-xs'
                  : 'text-[#555D66] hover:text-[#14171A]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#14171A] shadow-xs'
                  : 'text-[#555D66] hover:text-[#14171A]'
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1.5">
                  Your name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Maya Okafor"
                  className="w-full h-11 px-3.5 rounded-lg border border-[#D4D4D0] bg-white text-sm text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#C93326]/20 focus:border-[#C93326]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 px-3.5 rounded-lg border border-[#D4D4D0] bg-white text-sm text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#C93326]/20 focus:border-[#C93326]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#D4D4D0] bg-white text-sm text-[#14171A] focus:outline-none focus:ring-2 focus:ring-[#C93326]/20 focus:border-[#C93326]"
              />
            </div>

            {error && (
              <p className="text-xs text-[#B91C1C]" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-11 text-sm font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] active:scale-[0.985] rounded-lg transition-all cursor-pointer"
            >
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-[#6B7280]">
            <div className="h-px flex-1 bg-[#E5E5E2]" />
            <span>or</span>
            <div className="h-px flex-1 bg-[#E5E5E2]" />
          </div>

          <button
            type="button"
            onClick={() => onAuthenticated('Maya Okafor', 'maya.okafor@northfield.edu')}
            className="w-full h-11 text-sm font-medium text-[#14171A] bg-white border border-[#D4D4D0] hover:bg-[#F6F6F5] rounded-lg transition-colors cursor-pointer"
          >
            Continue with Google
          </button>
        </div>
      </div>
    </div>
  );
}
