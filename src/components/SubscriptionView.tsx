import { ArrowLeft, Check, Info, Zap } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type { UserPreferences } from '../types';
import { isValidEmail, sanitizeEmail } from '../utils/chatLogic';

const TURBO_BANNER_SRC = '/src/assets/images/turbo_pro_obsidian_banner_1798459749922.jpg';

interface SubscriptionViewProps {
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onBackToChat: () => void;
}

const COMPARISON_ROWS = [
  {
    feature: 'Daily usage limits',
    free: 'Standard free-tier API quota',
    pro: 'Higher monthly request limits',
  },
  {
    feature: 'Queue & availability',
    free: 'Standard shared access',
    pro: 'Priority access during peak traffic',
  },
  {
    feature: 'Response speed',
    free: 'Standard streaming speed',
    pro: 'Faster low-latency routing',
  },
  {
    feature: 'Web research',
    free: 'Basic live search when available',
    pro: 'Advanced multi-source research workflows',
  },
  {
    feature: 'Chat history',
    free: 'Saved locally in your browser',
    pro: 'Optional cloud sync (planned)',
  },
  {
    feature: 'Billing required now',
    free: 'No payment needed',
    pro: 'Not active yet (preview only)',
  },
];

export function SubscriptionView({
  preferences,
  onUpdatePreferences,
  onBackToChat,
}: SubscriptionViewProps) {
  const [email, setEmail] = useState(preferences.waitlistEmail || '');
  const [formError, setFormError] = useState('');
  const [bannerFailed, setBannerFailed] = useState(false);

  const handleJoinWaitlist = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeEmail(email);
    if (!isValidEmail(cleaned)) {
      setFormError('Enter a valid email address to save your waitlist preview.');
      return;
    }
    setFormError('');
    onUpdatePreferences({ waitlistJoined: true, waitlistEmail: cleaned });
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <div>
          <button
            type="button"
            onClick={onBackToChat}
            className="mb-5 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#9AA7A0] transition-colors hover:bg-white/6 hover:text-[#F1F5F3] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Chat</span>
          </button>

          {/* Architectural hero banner */}
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0F1311]">
            {!bannerFailed ? (
              <img
                src={TURBO_BANNER_SRC}
                alt="Dark obsidian architectural glass sculpture with subtle emerald rim lighting"
                referrerPolicy="no-referrer"
                onError={() => setBannerFailed(true)}
                className="h-44 w-full object-cover object-center opacity-70 sm:h-52"
              />
            ) : (
              <div className="h-44 w-full bg-gradient-to-br from-[#0A0C0B] via-[#101A14] to-[#0A0C0B] sm:h-52" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D100F] via-[#0D100F]/65 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
              <p className="text-xs font-medium text-[#49F287]">Planned Subscription · UI Preview Only</p>
              <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#F5F9F7] sm:text-4xl">
                REMAXai TURBO PRO
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#BAC6BF]">
                Built for power users who need higher usage limits, priority access, faster responses, and advanced research tools.
              </p>
            </div>
          </div>
        </div>

        {/* Payments Not Active Notice */}
        <div
          role="note"
          className="flex items-start gap-3 rounded-2xl border border-[#22E56B]/25 bg-[#22E56B]/[0.06] p-4 text-sm text-[#DCEAE1]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#22E56B]" />
          <p className="leading-relaxed">
            <strong className="font-semibold text-[#F5F9F7]">Payments are not active yet.</strong>{' '}
            This page previews the planned ৳200/month TURBO PRO tier. No cards are collected and nobody is charged. REMAXai remains usable on the Free plan without a subscription.
          </p>
        </div>

        {/* Two-tier pricing cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 items-stretch">
          {/* Free Tier */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#121614] p-6">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-[#F1F5F3]">
                  Free
                </h2>
                <span className="text-xs font-medium text-[#9AA7A0]">Active now</span>
              </div>
              <p className="mt-1 text-sm text-[#8D9B93]">For everyday chat and quick research</p>
              <div className="mt-5 flex items-baseline gap-1">
                <span className="font-display text-4xl font-bold text-[#F5F9F7] tabular-nums">
                  ৳0
                </span>
                <span className="text-sm text-[#8D9B93]">/month</span>
              </div>
              <p className="mt-2 text-xs text-[#7F8D86]">
                Uses free-tier Gemini API quotas. Subject to rate limits and not unlimited.
              </p>

              <ul className="mt-6 space-y-3 border-t border-white/8 pt-5 text-sm text-[#C7D2CC]">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22E56B]" />
                  <span>Multi-turn Gemini chat with streaming replies</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22E56B]" />
                  <span>Web Search toggle when free grounding is available</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22E56B]" />
                  <span>Local chat history, search, rename, delete, and export</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22E56B]" />
                  <span>No subscription or billing account required</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={onBackToChat}
              className="mt-6 h-11 w-full rounded-xl border border-white/12 bg-white/5 text-sm font-medium text-[#F1F5F3] transition-colors hover:bg-white/10 cursor-pointer"
            >
              Continue on Free
            </button>
          </div>

          {/* TURBO PRO Tier */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#22E56B]/45 bg-[#121814] p-6">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="inline-flex items-center gap-2 font-display text-xl font-bold text-[#F5F9F7]">
                  <Zap className="h-4.5 w-4.5 text-[#22E56B]" aria-hidden="true" />
                  <span>TURBO PRO</span>
                </h2>
                <span className="text-xs font-medium text-[#49F287]">Coming soon</span>
              </div>
              <p className="mt-1 text-sm text-[#9AA7A0]">For heavy daily work and deeper research</p>
              <div className="mt-5 flex items-baseline gap-1">
                <span className="font-display text-4xl font-bold text-[#F5F9F7] tabular-nums">
                  ৳200
                </span>
                <span className="text-sm text-[#9AA7A0]">/month planned</span>
              </div>
              <p className="mt-2 text-xs text-[#8D9B93]">
                Preview tier only — billing is disabled until paid API infrastructure is enabled.
              </p>

              <ul className="mt-6 space-y-3 border-t border-white/10 pt-5 text-sm text-[#E2EBE6]">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22E56B]" />
                  <span>Higher usage limits across daily conversations</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22E56B]" />
                  <span>Priority access during high-demand periods</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22E56B]" />
                  <span>Faster responses with dedicated throughput</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22E56B]" />
                  <span>Advanced research features and richer source synthesis</span>
                </li>
              </ul>
            </div>

            <div className="mt-6">
              {preferences.waitlistJoined ? (
                <div className="rounded-xl border border-[#22E56B]/35 bg-[#22E56B]/10 p-3.5 text-xs text-[#E4F8EB]">
                  <p className="font-semibold">Waitlist preview saved locally</p>
                  <p className="mt-1 text-[#B6D7C2]">
                    Saved for <span className="font-mono">{preferences.waitlistEmail}</span>. No payment or remote registration was made.
                  </p>
                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ waitlistJoined: false })}
                    className="mt-2 text-xs font-medium text-[#49F287] hover:underline cursor-pointer"
                  >
                    Remove saved preview
                  </button>
                </div>
              ) : (
                <form onSubmit={handleJoinWaitlist} className="space-y-2.5">
                  <label htmlFor="waitlist-email" className="sr-only">
                    Email address for TURBO PRO waitlist preview
                  </label>
                  <input
                    id="waitlist-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="you@example.com"
                    className="h-11 w-full rounded-xl border border-white/12 bg-[#0D100F] px-3.5 text-sm text-[#F1F5F3] placeholder:text-[#6E7B74] focus:border-[#22E56B]/60 focus:outline-none"
                  />
                  {formError && <p className="text-xs text-red-300">{formError}</p>}
                  <button
                    type="submit"
                    className="h-11 w-full rounded-xl bg-[#22E56B] text-sm font-semibold text-[#06120A] transition-colors hover:bg-[#49F287] cursor-pointer"
                  >
                    Join Waitlist (No Charge)
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Comparison Table */}
        <section className="overflow-hidden rounded-2xl border border-white/8 bg-[#121614]">
          <div className="border-b border-white/8 px-5 py-4">
            <h2 className="font-display text-lg font-semibold text-[#F1F5F3]">
              Plan Comparison
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/8 text-xs text-[#8D9B93]">
                  <th className="px-5 py-3 font-medium">Capability</th>
                  <th className="px-5 py-3 font-medium">Free</th>
                  <th className="px-5 py-3 font-medium text-[#49F287]">TURBO PRO (Planned)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="px-5 py-3.5 font-medium text-[#E9F0EC]">{row.feature}</td>
                    <td className="px-5 py-3.5 text-[#9AA7A0]">{row.free}</td>
                    <td className="px-5 py-3.5 text-[#DCE4E0]">{row.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Transparent paid services breakdown */}
        <section className="rounded-2xl border border-white/8 bg-[#121614] p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#F1F5F3]">
            Which services require payment when scaling?
          </h2>
          <p className="text-xs leading-relaxed text-[#9AA7A0]">
            This build avoids paid billing wherever possible: the frontend, server, and local browser history run with zero required cloud database subscription. Only scaling beyond the free Gemini API quota—or turning on high-volume paid models, hosted cloud databases, or real payment gateways (such as bKash/Nagad/Stripe merchant accounts for the planned ৳200/month tier)—requires paid billing.
          </p>
        </section>

        <footer className="pb-6 text-center text-xs text-[#6E7B74]">
          REMAXai · Made By Mx7 Devlopments inc.
        </footer>
      </div>
    </div>
  );
}
