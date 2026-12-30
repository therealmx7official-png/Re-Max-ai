import { Check, Info, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type { AuthUser, PlanConfig, PlanId } from '../types';
import { TierBadge } from './TierBadge';

interface SubscriptionViewProps {
  plans: PlanConfig[];
  user: AuthUser | null;
  onBackToChat: () => void;
  onOpenProfile: () => void;
}

export function SubscriptionView({
  plans,
  user,
  onBackToChat,
  onOpenProfile,
}: SubscriptionViewProps) {
  const [requestMsg, setRequestMsg] = useState('');
  const [requestError, setRequestError] = useState('');
  const [submittingId, setSubmittingId] = useState<PlanId | null>(null);

  const handleRequestPlan = async (planId: PlanId) => {
    setRequestMsg('');
    setRequestError('');
    if (!user) {
      onOpenProfile();
      return;
    }
    if (user.isOwner) {
      setRequestMsg('Your verified OWNER account already has every tier unlocked at no subscription charge.');
      return;
    }
    setSubmittingId(planId);
    try {
      const res = await fetch('/api/subscriptions/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ planId }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setRequestError(data.message || 'Could not save plan request.');
      } else {
        setRequestMsg(
          data.message ||
            'Plan request recorded as pending. Paid plans activate only after verified payment.'
        );
      }
    } catch {
      setRequestError('Network error while submitting plan request.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="space-y-2 border-b border-[#27332B] pb-6">
          <p className="text-xs font-semibold tracking-wide text-[#B7FF45] uppercase">
            REMAXai Membership Tiers · BDT Pricing
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F5F7F4] sm:text-4xl">
            Real backend upgrades, not renamed models
          </h1>
          <p className="max-w-2xl text-sm text-[#A1ACA4]">
            Each tier maps directly to server-enforced model routing, Image Studio quality, monthly
            Deep Research capacity, live voice allowances, and upload limits.
          </p>
        </div>

        <div
          role="note"
          className="flex items-start gap-3 rounded-2xl border border-[#FFC45B]/35 bg-[#FFC45B]/10 p-4 text-xs text-[#FFE5B0]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#FFC45B]" />
          <p className="leading-relaxed">
            <strong>Automated payment gateways are not active yet.</strong> Submitting a plan records
            a pending request only — no cards are charged and no paid tier activates through
            unverified payments.
          </p>
        </div>

        {requestMsg && (
          <div className="rounded-xl border border-[#63E6A2]/40 bg-[#63E6A2]/10 p-3.5 text-xs text-[#C6F9DE]">
            {requestMsg}
          </div>
        )}
        {requestError && (
          <div className="rounded-xl border border-[#FF626C]/40 bg-[#FF626C]/10 p-3.5 text-xs text-[#FFACB2]">
            {requestError}
          </div>
        )}

        {/* 6 Subscription Plan Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = user ? user.planId === plan.id && !user.isOwner : plan.id === 'FREE';
            const isHighlighted = plan.id === 'TURBOPRO' || plan.id === 'TURBO_ULTRA';
            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                  isHighlighted
                    ? 'border-[#B7FF45]/45 bg-[#171F1A]'
                    : 'border-[#27332B] bg-[#101512]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <TierBadge badge={plan.id} />
                    {isCurrent && (
                      <span className="text-[11px] font-semibold text-[#63E6A2]">Active</span>
                    )}
                    {user?.isOwner && (
                      <span className="text-[11px] font-semibold text-[#B7FF45]">Unlocked</span>
                    )}
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold text-[#F5F7F4]">{plan.name}</h2>
                    <p className="mt-0.5 text-xs text-[#A1ACA4]">{plan.tagline}</p>
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-3xl font-bold text-[#F5F7F4] tabular-nums">
                      ৳{plan.priceBdt.toLocaleString()}
                    </span>
                    <span className="text-xs text-[#A1ACA4]">/month</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#27332B] bg-[#090B0A] p-3 text-[11px]">
                    <div>
                      <span className="block text-[#738077]">Images</span>
                      <span className="font-semibold text-[#F5F7F4] tabular-nums">
                        {plan.monthlyImageLimit}/mo · {plan.imageQuality}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#738077]">Research</span>
                      <span className="font-semibold text-[#F5F7F4] tabular-nums">
                        {plan.monthlyResearchLimit}/mo
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#738077]">Voice</span>
                      <span className="font-semibold text-[#F5F7F4] tabular-nums">
                        {plan.monthlyVoiceMinutes} min/mo
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#738077]">Max Upload</span>
                      <span className="font-semibold text-[#F5F7F4] tabular-nums">
                        {plan.maxUploadMb} MB
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-2 border-t border-[#27332B] pt-4 text-xs text-[#DCE4DE]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B7FF45]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5">
                  {plan.id === 'FREE' ? (
                    <button
                      type="button"
                      onClick={onBackToChat}
                      className="h-10 w-full rounded-xl border border-[#27332B] bg-[#090B0A] text-xs font-semibold text-[#F5F7F4] hover:border-[#63E6A2]/45 cursor-pointer"
                    >
                      Continue on FREE
                    </button>
                  ) : user?.isOwner ? (
                    <div className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#B7FF45]/40 bg-[#B7FF45]/10 text-xs font-semibold text-[#B7FF45]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      OWNER Unlocked
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRequestPlan(plan.id)}
                      disabled={submittingId === plan.id}
                      className={`h-10 w-full rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                        isHighlighted
                          ? 'bg-[#B7FF45] text-[#090B0A] hover:bg-[#C8FF6B]'
                          : 'border border-[#27332B] bg-[#171F1A] text-[#F5F7F4] hover:border-[#B7FF45]/50'
                      }`}
                    >
                      {submittingId === plan.id
                        ? 'Saving request…'
                        : user
                          ? 'Request Plan (Pending Verification)'
                          : 'Sign in to Request'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Comparison Table */}
        <section className="overflow-hidden rounded-2xl border border-[#27332B] bg-[#101512]">
          <div className="border-b border-[#27332B] px-5 py-4">
            <h2 className="font-display text-base font-semibold text-[#F5F7F4]">
              Tier Capability Matrix
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="border-b border-[#27332B] text-[#A1ACA4]">
                <tr>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Model Tier</th>
                  <th className="px-4 py-3">Image Quality</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Ads</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27332B]/60">
                {plans.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <TierBadge badge={p.id} compact />
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#F5F7F4] tabular-nums">
                      ৳{p.priceBdt.toLocaleString()}/mo
                    </td>
                    <td className="px-4 py-3 text-[#A1ACA4]">{p.modelTierLabel}</td>
                    <td className="px-4 py-3 capitalize text-[#63E6A2]">{p.imageQuality}</td>
                    <td className="px-4 py-3 text-[#A1ACA4]">
                      {p.priorityRouting ? 'Priority' : 'Standard'}
                    </td>
                    <td className="px-4 py-3 text-[#A1ACA4]">
                      {p.adSupported ? 'Planned (inactive)' : 'Ad-free'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Revenue Architecture Transparency */}
        <section className="rounded-2xl border border-[#27332B] bg-[#101512] p-5 space-y-2">
          <h2 className="font-display text-sm font-semibold text-[#F5F7F4]">
            Sustainable Platform Architecture
          </h2>
          <p className="text-xs leading-relaxed text-[#A1ACA4]">
            REMAXai is architected for clearly labeled non-intrusive free-tier advertising (inactive
            until ad network integration), BDT monthly subscriptions, optional future image credit
            packs, and team/business plans. Private conversations and uploaded images are never sold.
          </p>
        </section>
      </div>
    </div>
  );
}
