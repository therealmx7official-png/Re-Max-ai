import {
  Activity,
  AlertCircle,
  Crown,
  DollarSign,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { AdminOverview, PlanConfig, PlanId } from '../types';
import { TierBadge } from './TierBadge';

const PLAN_OPTIONS: PlanId[] = [
  'FREE',
  'TURBOPRO',
  'TURBOPRO_S06',
  'TURBOPRO_S07',
  'TURBOMAX',
  'TURBO_ULTRA',
];

export function AdminDashboardView() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [editingPlanId, setEditingPlanId] = useState<PlanId | null>(null);
  const [draftPrice, setDraftPrice] = useState('');
  const [draftImages, setDraftImages] = useState('');

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/overview', { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || 'Access denied. Verified OWNER sign-in is required.');
        setOverview(null);
      } else {
        setOverview(data as AdminOverview);
      }
    } catch {
      setError('Failed to reach admin backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const handleGrantPlan = async (targetUserId: string, planId: PlanId, status: 'active' | 'revoked') => {
    setActionMsg('');
    const res = await fetch('/api/admin/subscriptions/grant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ targetUserId, planId, status, durationDays: 30 }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionMsg(data?.message || 'Could not update subscription.');
      return;
    }
    setActionMsg(`Updated subscription to ${planId} (${status}).`);
    await fetchOverview();
  };

  const handleSavePlan = async (plan: PlanConfig) => {
    setActionMsg('');
    const res = await fetch(`/api/admin/plans/${plan.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        priceBdt: Number(draftPrice),
        monthlyImageLimit: Number(draftImages),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionMsg(data?.message || 'Could not save plan settings.');
      return;
    }
    setEditingPlanId(null);
    setActionMsg(`Saved ${plan.name} configuration.`);
    await fetchOverview();
  };

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center p-10 text-sm text-[#A1ACA4]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#B7FF45]" />
        Verifying OWNER access…
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="max-w-md rounded-2xl border border-[#FF626C]/40 bg-[#FF626C]/10 p-6 text-center">
          <AlertCircle className="mx-auto h-7 w-7 text-[#FF626C]" />
          <h1 className="mt-3 font-display text-lg font-bold text-[#F5F7F4]">Admin Access Locked</h1>
          <p className="mt-1 text-xs text-[#FFACB2]">{error}</p>
        </div>
      </div>
    );
  }

  const t = overview.totals;

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#27332B] pb-5">
          <div>
            <div className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-[#B7FF45]" />
              <h1 className="font-display text-2xl font-bold text-[#F5F7F4]">
                OWNER Admin Dashboard
              </h1>
              <TierBadge badge="OWNER" compact />
            </div>
            <p className="mt-1 text-xs text-[#A1ACA4]">
              Backend-verified platform metrics, subscriptions, spending, health, and audit trail.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchOverview()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#27332B] bg-[#101512] px-3 text-xs font-medium text-[#F5F7F4] hover:border-[#B7FF45]/45 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        {actionMsg && (
          <div className="rounded-xl border border-[#63E6A2]/40 bg-[#63E6A2]/10 px-4 py-2.5 text-xs text-[#C6F9DE]">
            {actionMsg}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricCard icon={<Users className="h-4 w-4 text-[#B7FF45]" />} label="Total Users" value={t.totalUsers} sub={`${t.activeUsers7d} active (7d) · ${t.newUsers7d} new`} />
          <MetricCard icon={<Crown className="h-4 w-4 text-[#FFC45B]" />} label="Premium Subs" value={t.premiumSubscribers} sub={`৳${t.verifiedRevenueBdt.toLocaleString()} verified rev`} />
          <MetricCard icon={<ImageIcon className="h-4 w-4 text-[#63E6A2]" />} label="Images Generated" value={t.imagesGeneratedTotal} sub={`${t.imagesGenerated30d} in last 30d`} />
          <MetricCard icon={<DollarSign className="h-4 w-4 text-[#B7FF45]" />} label="Est. API Spend (30d)" value={`$${t.estimatedSpendUsd30d.toFixed(3)}`} sub={`${t.aiRequests30d} requests · ${t.errors30d} errors`} />
        </div>

        {/* Backend Health & Distribution */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#27332B] bg-[#101512] p-5 space-y-3">
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-[#F5F7F4]">
              <Activity className="h-4 w-4 text-[#63E6A2]" />
              Backend Health
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <HealthRow label="Primary AI Key" ok={overview.health.openaiConfigured} />
              <HealthRow label="Backup AI Key" ok={overview.health.geminiConfigured} />
              <HealthRow label="GitHub OAuth" ok={overview.health.githubOAuthConfigured} />
              <HealthRow label="Database" ok text={overview.health.databaseEngine} />
            </div>
            <p className="text-[11px] text-[#A1ACA4] tabular-nums">
              Node {overview.health.nodeVersion} · Uptime {Math.floor(overview.health.uptimeSec / 60)}m
            </p>
          </section>

          <section className="rounded-2xl border border-[#27332B] bg-[#101512] p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#F5F7F4]">
              Model Usage (30d)
            </h2>
            {overview.modelUsage.length === 0 ? (
              <p className="text-xs text-[#A1ACA4]">No AI usage events recorded yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {overview.modelUsage.map((m) => (
                  <div key={m.model} className="flex items-center justify-between border-b border-[#27332B]/60 pb-1.5">
                    <span className="font-mono text-[#F5F7F4]">{m.model}</span>
                    <span className="text-[#A1ACA4] tabular-nums">
                      {m.count} calls · ${m.estimatedCostUsd.toFixed(4)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* User & Subscription Management */}
        <section className="overflow-hidden rounded-2xl border border-[#27332B] bg-[#101512]">
          <div className="border-b border-[#27332B] px-5 py-4">
            <h2 className="font-display text-base font-semibold text-[#F5F7F4]">
              User & Subscription Management
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-[#27332B] text-[#A1ACA4]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Badge / Plan</th>
                  <th className="px-4 py-3">Usage (Month)</th>
                  <th className="px-4 py-3">Est. Cost</th>
                  <th className="px-4 py-3">Manage Entitlement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27332B]/60">
                {overview.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#F5F7F4]">{u.displayName}</p>
                      <p className="font-mono text-[11px] text-[#A1ACA4]">
                        @{u.githubLogin} · #{u.githubId}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <TierBadge badge={u.isOwner ? 'OWNER' : u.planId} compact />
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#A1ACA4]">
                      {u.usageThisMonth} reqs · {u.imagesThisMonth} imgs
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#F5F7F4]">
                      ${u.estimatedCostUsd.toFixed(4)}
                    </td>
                    <td className="px-4 py-3">
                      {u.isOwner ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#B7FF45]">
                          <ShieldCheck className="h-3.5 w-3.5" /> Protected OWNER
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            defaultValue={u.planId}
                            aria-label={`Change plan for ${u.githubLogin}`}
                            onChange={(e) =>
                              void handleGrantPlan(u.id, e.target.value as PlanId, 'active')
                            }
                            className="h-7 rounded-lg border border-[#27332B] bg-[#090B0A] px-2 text-[11px] text-[#F5F7F4]"
                          >
                            {PLAN_OPTIONS.map((pid) => (
                              <option key={pid} value={pid}>
                                {pid}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleGrantPlan(u.id, 'FREE', 'revoked')}
                            className="h-7 rounded-lg border border-[#FF626C]/40 px-2 text-[11px] text-[#FF626C] hover:bg-[#FF626C]/10 cursor-pointer"
                          >
                            Revoke
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Plan Configuration */}
        <section className="overflow-hidden rounded-2xl border border-[#27332B] bg-[#101512]">
          <div className="border-b border-[#27332B] px-5 py-4">
            <h2 className="font-display text-base font-semibold text-[#F5F7F4]">
              Plan Pricing & Allowance Configuration
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[#27332B] text-[#A1ACA4]">
                <tr>
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3">Price (BDT)</th>
                  <th className="px-4 py-3">Images/mo</th>
                  <th className="px-4 py-3">Research/mo</th>
                  <th className="px-4 py-3">Quality</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27332B]/60">
                {overview.plans.map((p) => {
                  const isEditing = editingPlanId === p.id;
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <TierBadge badge={p.id} compact />
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            value={draftPrice}
                            onChange={(e) => setDraftPrice(e.target.value)}
                            className="h-7 w-24 rounded-lg border border-[#B7FF45]/60 bg-[#090B0A] px-2 text-xs text-[#F5F7F4]"
                          />
                        ) : (
                          `৳${p.priceBdt}`
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            value={draftImages}
                            onChange={(e) => setDraftImages(e.target.value)}
                            className="h-7 w-24 rounded-lg border border-[#B7FF45]/60 bg-[#090B0A] px-2 text-xs text-[#F5F7F4]"
                          />
                        ) : (
                          p.monthlyImageLimit
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[#A1ACA4]">{p.monthlyResearchLimit}</td>
                      <td className="px-4 py-3 capitalize text-[#63E6A2]">{p.imageQuality}</td>
                      <td className="px-4 py-3">
                        {isEditing ? (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => void handleSavePlan(p)}
                              className="text-[#B7FF45] hover:underline cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPlanId(null)}
                              className="text-[#A1ACA4] hover:underline cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPlanId(p.id);
                              setDraftPrice(String(p.priceBdt));
                              setDraftImages(String(p.monthlyImageLimit));
                            }}
                            className="text-[#63E6A2] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Audit Logs & Recent Errors */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#27332B] bg-[#101512] p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#F5F7F4]">
              Administrative Audit Logs
            </h2>
            <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
              {overview.auditLogs.map((log) => (
                <div key={log.id} className="rounded-lg border border-[#27332B]/70 bg-[#090B0A] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[#B7FF45]">{log.action}</span>
                    <span className="text-[10px] text-[#738077]">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-[#A1ACA4]">
                    @{log.actorLogin}: {log.details}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#27332B] bg-[#101512] p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#F5F7F4]">
              Recent Errors & Monitoring
            </h2>
            <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
              {overview.recentErrors.length === 0 ? (
                <p className="text-[#A1ACA4]">No backend errors recorded.</p>
              ) : (
                overview.recentErrors.map((err) => (
                  <div key={err.id} className="rounded-lg border border-[#FF626C]/30 bg-[#FF626C]/5 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[#FF626C]">{err.errorCode}</span>
                      <span className="text-[10px] text-[#A1ACA4]">{err.feature}</span>
                    </div>
                    <p className="mt-1 text-[#A1ACA4]">
                      Model: {err.model} · {err.latencyMs}ms ·{' '}
                      {new Date(err.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sub: string;
}) {
  return (
    <div className="rounded-2xl border border-[#27332B] bg-[#101512] p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[#A1ACA4]">{label}</span>
        {icon}
      </div>
      <p className="mt-2 font-display text-2xl font-bold text-[#F5F7F4] tabular-nums">{value}</p>
      <p className="mt-0.5 text-[11px] text-[#738077]">{sub}</p>
    </div>
  );
}

function HealthRow({ label, ok, text }: { label: string; ok: boolean; text?: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-[#27332B]/70 bg-[#090B0A] px-3 py-2">
      <span className="text-[#A1ACA4]">{label}</span>
      <span className={`font-semibold ${ok ? 'text-[#63E6A2]' : 'text-[#FFC45B]'}`}>
        {text || (ok ? 'Configured' : 'Needs Key')}
      </span>
    </div>
  );
}
