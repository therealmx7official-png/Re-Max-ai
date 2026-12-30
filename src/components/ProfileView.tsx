import {
  AlertCircle,
  CheckCircle2,
  Crown,
  Github,
  LogOut,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AuthUser, PlanConfig } from '../types';
import { TierBadge } from './TierBadge';

interface ProfileViewProps {
  user: AuthUser | null;
  activePlan: PlanConfig | null;
  githubOAuthConfigured: boolean;
  onRefreshAuth: () => Promise<void>;
  onOpenAdmin: () => void;
  onOpenSubscriptions: () => void;
}

export function ProfileView({
  user,
  activePlan,
  githubOAuthConfigured,
  onRefreshAuth,
  onOpenAdmin,
  onOpenSubscriptions,
}: ProfileViewProps) {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');
  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // Strict same-origin validation
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError('');
        void onRefreshAuth();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(String(event.data?.error || 'GitHub sign-in failed.'));
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      stopPolling();
    };
  }, [onRefreshAuth]);

  const handleGitHubSignIn = async () => {
    setError('');
    setConnecting(true);
    try {
      const res = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
      if (!res.ok || !data.url) {
        setConnecting(false);
        setError(data.message || 'GitHub sign-in is not configured on the server yet.');
        return;
      }
      const popup = window.open(data.url, 'remax_github_oauth', 'width=600,height=720');
      if (!popup) {
        setConnecting(false);
        setError('Please allow popups for this site to sign in with GitHub.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        await onRefreshAuth();
      }, 500);
    } catch {
      setConnecting(false);
      setError('Could not start GitHub authentication.');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    await onRefreshAuth();
  };

  const callbackUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback';

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="border-b border-[#27332B] pb-5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F7F4] sm:text-3xl">
            Profile & Identity
          </h1>
          <p className="mt-1 text-sm text-[#A1ACA4]">
            Manage your account badge, monthly allowances, and verified OWNER access.
          </p>
        </div>

        {!user ? (
          <div className="space-y-5 rounded-2xl border border-[#27332B] bg-[#101512] p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#27332B] bg-[#171F1A] text-[#B7FF45]">
                <Github className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#F5F7F4]">
                  Sign in with GitHub
                </h2>
                <p className="text-sm text-[#A1ACA4]">
                  Verify your identity securely on the backend. The official OWNER account (
                  <code className="font-mono text-[#B7FF45]">therealmx7official-png</code>) is
                  verified strictly by its immutable numeric GitHub ID — never by a client-submitted
                  username.
                </p>
              </div>
            </div>

            {!githubOAuthConfigured && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#FFC45B]/35 bg-[#FFC45B]/10 p-3.5 text-xs text-[#FFE5B0]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FFC45B]" />
                <div className="space-y-1">
                  <p className="font-semibold">GitHub OAuth setup required</p>
                  <p>
                    Add <code className="font-mono">GITHUB_CLIENT_ID</code> and{' '}
                    <code className="font-mono">GITHUB_CLIENT_SECRET</code> in{' '}
                    <strong>Settings &gt; Secrets</strong>, and register this callback URL in your
                    GitHub OAuth App:
                  </p>
                  <code className="block break-all rounded-lg bg-[#090B0A] px-2.5 py-1.5 font-mono text-[#B7FF45]">
                    {callbackUrl}
                  </code>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-[#FF626C]/40 bg-[#FF626C]/10 p-3 text-xs text-[#FFACB2]">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGitHubSignIn}
              disabled={connecting}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#B7FF45] px-5 text-sm font-semibold text-[#090B0A] transition-colors hover:bg-[#C8FF6B] disabled:opacity-50 cursor-pointer"
            >
              <Github className="h-4 w-4" />
              <span>{connecting ? 'Waiting for GitHub…' : 'Continue with GitHub'}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Verified Identity Card */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#27332B] bg-[#101512] p-6">
              <div className="flex items-center gap-4">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.displayName}
                    className="h-14 w-14 rounded-2xl border border-[#27332B] object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#27332B] bg-[#171F1A] text-lg font-bold text-[#B7FF45]">
                    {user.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-[#F5F7F4]">
                      {user.displayName}
                    </h2>
                    <TierBadge badge={user.effectiveBadge} />
                  </div>
                  <p className="text-xs text-[#A1ACA4]">
                    @{user.githubLogin} · Verified ID{' '}
                    <span className="font-mono text-[#63E6A2]">{user.githubId}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#27332B] bg-[#171F1A] px-3.5 text-xs font-medium text-[#A1ACA4] hover:border-[#FF626C]/45 hover:text-[#FF626C] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>

            {user.isOwner && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#B7FF45]/45 bg-[#171F1A] p-5">
                <div className="flex items-start gap-3">
                  <Crown className="mt-0.5 h-5 w-5 shrink-0 text-[#B7FF45]" />
                  <div>
                    <p className="text-sm font-semibold text-[#F5F7F4]">
                      Verified Official REMAXai OWNER
                    </p>
                    <p className="mt-0.5 text-xs text-[#A1ACA4]">
                      All tiers, models, Image Studio qualities, Deep Research, and Voice are
                      unlocked with zero subscription charges or credit deductions. Actual API and
                      hosting infrastructure costs still apply to your connected accounts.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#B7FF45] px-4 text-xs font-semibold text-[#090B0A] hover:bg-[#C8FF6B] cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Open Admin Dashboard
                </button>
              </div>
            )}

            {/* Usage & Plan Summary */}
            {activePlan && (
              <div className="space-y-4 rounded-2xl border border-[#27332B] bg-[#101512] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#F5F7F4]">
                      Active Plan: {activePlan.name}
                    </h3>
                    <p className="text-xs text-[#A1ACA4]">
                      Status:{' '}
                      <span className="capitalize text-[#63E6A2]">{user.subscriptionStatus}</span>
                      {user.subscriptionExpiresAt
                        ? ` · Expires ${new Date(user.subscriptionExpiresAt).toLocaleDateString()}`
                        : user.isOwner
                          ? ' · Lifetime verified OWNER'
                          : ' · Free tier'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenSubscriptions}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#27332B] bg-[#171F1A] px-3 text-xs font-medium text-[#B7FF45] hover:border-[#B7FF45]/45 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Compare Plans
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <UsageMeter
                    label="Chats"
                    used={user.usage.chatsThisMonth}
                    limit={user.isOwner ? null : activePlan.monthlyChatLimit}
                  />
                  <UsageMeter
                    label="Deep Research"
                    used={user.usage.researchThisMonth}
                    limit={user.isOwner ? null : activePlan.monthlyResearchLimit}
                  />
                  <UsageMeter
                    label="Image Studio"
                    used={user.usage.imagesThisMonth}
                    limit={user.isOwner ? null : activePlan.monthlyImageLimit}
                  />
                </div>
                <p className="flex items-center gap-1.5 text-[11px] text-[#A1ACA4]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#63E6A2]" />
                  <span>
                    Badges and entitlements are verified exclusively on the backend and cannot be
                    forged client-side.
                  </span>
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function UsageMeter({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const pct = limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="rounded-xl border border-[#27332B] bg-[#090B0A] p-3.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#A1ACA4]">{label}</span>
        <span className="font-mono font-semibold text-[#F5F7F4] tabular-nums">
          {limit === null ? `${used} · ∞` : `${used} / ${limit}`}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#171F1A]">
        <div
          className="h-full rounded-full bg-[#B7FF45] transition-all"
          style={{ width: limit === null ? '100%' : `${pct}%` }}
        />
      </div>
    </div>
  );
}
