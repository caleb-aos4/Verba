import { useState } from 'react';
import { AudioTone, PdfDomain, UserProfile } from '../types';
import { AUDIO_TONE_META, formatBytes, PDF_DOMAIN_META } from '../lib/format';

interface AccountViewProps {
  user: UserProfile;
  onUpdatePreferences: (prefs: {
    displayName: string;
    defaultAudioTone: AudioTone;
    defaultPdfDomain: PdfDomain | 'auto';
    retentionDays: number;
  }) => void;
  onResetWorkspace: () => void;
  onSignOut: () => void;
}

export function AccountView({
  user,
  onUpdatePreferences,
  onResetWorkspace,
  onSignOut,
}: AccountViewProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [defaultAudioTone, setDefaultAudioTone] = useState<AudioTone>(user.defaultAudioTone);
  const [defaultPdfDomain, setDefaultPdfDomain] = useState<PdfDomain | 'auto'>(
    user.defaultPdfDomain
  );
  const [retentionDays, setRetentionDays] = useState(user.retentionDays);
  const [saved, setSaved] = useState(false);

  const minutesPct = Math.min(
    100,
    Math.round((user.monthlyMinutesUsed / Math.max(1, user.monthlyMinutesLimit)) * 100)
  );
  const storagePct = Math.min(
    100,
    Math.round((user.storageBytesUsed / Math.max(1, user.storageBytesLimit)) * 100)
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePreferences({
      displayName: displayName.trim() || user.displayName,
      defaultAudioTone,
      defaultPdfDomain,
      retentionDays,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#14171A]">
            Settings
          </h1>
          <p className="text-base text-[#555D66] mt-1">
            Check your usage, plan details, and default summary style.
          </p>
        </div>
        <button
          onClick={onSignOut}
          className="px-4 py-2 text-xs font-semibold text-[#555D66] hover:text-[#14171A] border border-[#E5E5E2] bg-white rounded-lg whitespace-nowrap cursor-pointer"
        >
          Sign Out
        </button>
      </div>

      {/* Plain-English Monthly Usage */}
      <section className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#14171A]">
            Your Monthly Usage
          </h2>
          <span className="text-xs font-semibold text-[#C93326] capitalize">
            {user.plan} plan
          </span>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#374151]">Video time used this month</span>
              <span className="font-mono text-[#14171A] tabular-nums">
                {user.monthlyMinutesUsed} of {user.monthlyMinutesLimit} min
              </span>
            </div>
            <div className="h-2 bg-[#EFEFEB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#C93326] transition-all duration-300"
                style={{ width: `${minutesPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#374151]">Saved storage</span>
              <span className="font-mono text-[#14171A] tabular-nums">
                {formatBytes(user.storageBytesUsed)} of {formatBytes(user.storageBytesLimit)}
              </span>
            </div>
            <div className="h-2 bg-[#EFEFEB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#14171A] transition-all duration-300"
                style={{ width: `${storagePct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-5"
      >
        <h2 className="font-display text-lg font-bold text-[#14171A]">
          Profile & Defaults
        </h2>

        <div>
          <label className="block text-xs font-semibold text-[#555D66] mb-1.5">
            Your name
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl border border-[#D4D4D0] text-sm text-[#14171A] focus:outline-none focus:border-[#C93326]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#555D66] mb-1.5">
            Email
          </label>
          <input
            type="email"
            value={user.email}
            disabled
            className="w-full h-11 px-3.5 rounded-xl border border-[#EFEFEB] bg-[#F6F6F5] text-sm text-[#555D66]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#555D66] mb-1.5">
              Default PDF style
            </label>
            <select
              value={defaultPdfDomain}
              onChange={(e) => setDefaultPdfDomain(e.target.value as PdfDomain | 'auto')}
              className="w-full h-11 px-3 rounded-xl border border-[#D4D4D0] bg-white text-sm text-[#14171A] focus:outline-none focus:border-[#C93326]"
            >
              <option value="auto">Automatic</option>
              {(Object.keys(PDF_DOMAIN_META) as PdfDomain[]).map((d) => (
                <option key={d} value={d}>
                  {PDF_DOMAIN_META[d].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#555D66] mb-1.5">
              Default audio style
            </label>
            <select
              value={defaultAudioTone}
              onChange={(e) => setDefaultAudioTone(e.target.value as AudioTone)}
              className="w-full h-11 px-3 rounded-xl border border-[#D4D4D0] bg-white text-sm text-[#14171A] focus:outline-none focus:border-[#C93326]"
            >
              {(Object.keys(AUDIO_TONE_META) as AudioTone[]).map((t) => (
                <option key={t} value={t}>
                  {AUDIO_TONE_META[t].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#555D66] mb-1.5">
            Keep saved videos for
          </label>
          <select
            value={retentionDays}
            onChange={(e) => setRetentionDays(Number(e.target.value))}
            className="w-full h-11 px-3 rounded-xl border border-[#D4D4D0] bg-white text-sm text-[#14171A] focus:outline-none focus:border-[#C93326]"
          >
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
            <option value={365}>1 year</option>
          </select>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-[#F0F0ED]">
          <span className="text-sm font-medium text-[#15803D]">
            {saved ? 'Saved!' : ''}
          </span>
          <button
            type="submit"
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#C93326] hover:bg-[#AD281C] rounded-xl cursor-pointer"
          >
            Save Settings
          </button>
        </div>
      </form>

      {/* Simple Free vs Pro Comparison */}
      <section className="rounded-2xl border border-[#E5E5E2] bg-white p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#14171A]">
          Plans at a glance
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs text-[#555D66]">
                <th className="py-2.5 pr-4 font-semibold">Included</th>
                <th className="py-2.5 px-4 font-semibold">Free</th>
                <th className="py-2.5 pl-4 font-semibold text-[#C93326]">Pro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0ED] text-[#374151]">
              <tr>
                <td className="py-3 pr-4">Time per month</td>
                <td className="py-3 px-4 tabular-nums">120 min</td>
                <td className="py-3 pl-4 font-semibold text-[#14171A] tabular-nums">1,000 min</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Videos at once</td>
                <td className="py-3 px-4 tabular-nums">2</td>
                <td className="py-3 pl-4 font-semibold text-[#14171A] tabular-nums">6</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Storage space</td>
                <td className="py-3 px-4 tabular-nums">5 GB</td>
                <td className="py-3 pl-4 font-semibold text-[#14171A] tabular-nums">50 GB</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Saved for</td>
                <td className="py-3 px-4">30 days</td>
                <td className="py-3 pl-4 font-semibold text-[#14171A]">Up to 1 year</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="text-center text-xs text-[#555D66]">
        <button
          onClick={onResetWorkspace}
          className="hover:text-[#14171A] underline cursor-pointer"
        >
          Restore sample videos
        </button>
      </div>
    </div>
  );
}
