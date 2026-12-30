import { useState } from 'react';
import { Check, RefreshCw, Loader2, AlertCircle } from 'lucide-react';
import { TIER_RANK, VIP_TIERS } from '../../constants/vip';
import { useVip } from '../../context/VipContext';
import type { PaidCycle, PaidVipTier } from '../../types/vip';

interface VipPlansTabProps {
  highlightTier?: PaidVipTier | null;
}

const CYCLES: Array<{ id: PaidCycle; label: string; note: string }> = [
  { id: 'monthly', label: 'Monthly', note: '30 days' },
  { id: 'quarterly', label: 'Quarterly', note: '90 days · Save 17%' },
  { id: 'yearly', label: 'Yearly', note: '365 days · Save 37%' },
];

export function VipPlansTab({ highlightTier }: VipPlansTabProps) {
  const {
    user,
    isApkMode,
    verifiedTier,
    entitlement,
    payments,
    loading,
    loginWithGoogle,
    activatePlan,
    toggleAutoRenew,
    restorePurchases,
  } = useVip();

  const canActivateDirectly = Boolean(user) || isApkMode;

  const [cycle, setCycle] = useState<PaidCycle>('monthly');
  const [confirmTier, setConfirmTier] = useState<PaidVipTier | null>(null);
  const [autoRenewChoice, setAutoRenewChoice] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [restoring, setRestoring] = useState(false);

  const handleActivate = async (tier: PaidVipTier) => {
    setStatusMsg(null);
    if (!canActivateDirectly) {
      await loginWithGoogle();
      return;
    }
    const res = await activatePlan(tier, cycle, autoRenewChoice);
    if (res.ok) {
      setStatusMsg({
        kind: 'ok',
        text: isApkMode
          ? `${VIP_TIERS[tier].name} (${cycle}) activated on this phone. Audio Studio, Crossfade, Gapless, Themes & Playlists are unlocked.`
          : `${VIP_TIERS[tier].name} (${cycle}) activated and verified.`,
      });
      setConfirmTier(null);
    } else {
      setStatusMsg({
        kind: 'err',
        text: res.error || 'Could not activate plan. Please try again.',
      });
      setConfirmTier(null);
    }
  };

  const handleRestore = async () => {
    setRestoring(true);
    setStatusMsg(null);
    const res = await restorePurchases();
    setStatusMsg({ kind: res.ok ? 'ok' : 'err', text: res.message });
    setRestoring(false);
  };

  const expiryText =
    entitlement && entitlement.expiresAt > Date.now()
      ? new Date(entitlement.expiresAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : 'Not active';

  return (
    <div className="space-y-8">
      {/* Header + Billing Mode */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-xl">
          <h2 className="text-2xl font-bold tracking-tight text-[#f5f3ee]">Membership Plans</h2>
          <p className="text-sm text-[#a09a90]">
            {isApkMode
              ? 'APK Offline Mode active — test any VIP tier on this phone with zero payment charged.'
              : 'Sandbox checkout active — plans issue verified tokens so you can test every feature with ₹0 charged.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleRestore}
          disabled={restoring || !canActivateDirectly}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/[0.12] px-4 text-xs font-medium text-[#f5f3ee] hover:bg-white/[0.06] cursor-pointer disabled:opacity-45 whitespace-nowrap"
        >
          {restoring ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Restore Purchase
        </button>
      </div>

      {statusMsg && (
        <div
          className={`rounded-2xl border px-4 py-3 flex items-center gap-2.5 text-xs ${
            statusMsg.kind === 'ok'
              ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-400/30 bg-rose-500/10 text-rose-200'
          }`}
        >
          {statusMsg.kind === 'ok' ? (
            <Check className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Active Subscription Strip */}
      {verifiedTier !== 'free' && entitlement && (
        <div className="rounded-2xl border border-[#e5c158]/30 bg-[#141118] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs text-[#e5c158] font-medium">
              Active · {entitlement.status}
            </p>
            <h3 className="text-base font-bold text-[#f5f3ee]">
              {VIP_TIERS[verifiedTier as PaidVipTier].name} — {entitlement.cycle}
            </h3>
            <p className="text-xs text-[#9b968e]">Valid through {expiryText}</p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={entitlement.autoRenew}
            onClick={() => toggleAutoRenew(!entitlement.autoRenew)}
            className="inline-flex min-h-[44px] items-center gap-3 text-xs font-medium text-[#f5f3ee] cursor-pointer"
          >
            <span>Auto-renewal</span>
            <span
              className={`relative h-6 w-11 rounded-full transition-colors ${
                entitlement.autoRenew ? 'bg-[#e5c158]' : 'bg-white/[0.16]'
              }`}
            >
              <span
                className={`absolute top-1 left-1 h-4 w-4 rounded-full bg-[#0b0a09] transition-transform ${
                  entitlement.autoRenew ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </div>
      )}

      {/* Billing Cycle Segmented Control */}
      <div className="inline-flex w-full sm:w-auto rounded-2xl border border-white/[0.08] bg-[#121016] p-1 gap-1">
        {CYCLES.map((c) => {
          const active = cycle === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCycle(c.id)}
              className={`flex-1 sm:flex-initial min-h-[44px] rounded-xl px-4 py-2 text-center transition-colors cursor-pointer whitespace-nowrap ${
                active ? 'bg-[#e5c158] text-[#0b0a09]' : 'text-[#9b968e] hover:text-[#f5f3ee]'
              }`}
            >
              <div className="text-xs font-semibold">{c.label}</div>
              <div className={`text-[10px] ${active ? 'text-[#2b2209]' : 'text-[#777168]'}`}>{c.note}</div>
            </button>
          );
        })}
      </div>

      {/* 3 Clean Editorial Tier Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {(['silver', 'gold', 'diamond'] as PaidVipTier[]).map((tierId) => {
          const cfg = VIP_TIERS[tierId];
          const price = cfg.pricingINR[cycle];
          const isCurrent = verifiedTier === tierId;
          const isUpgrade = TIER_RANK[tierId] > TIER_RANK[verifiedTier];
          const isFeatured = highlightTier ? highlightTier === tierId : tierId === 'gold';

          return (
            <div
              key={tierId}
              className={`rounded-3xl border p-6 flex flex-col ${
                isFeatured
                  ? 'border-[#e5c158]/45 bg-[#151218]'
                  : 'border-white/[0.08] bg-[#121016]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-lg font-bold text-[#f5f3ee]">{cfg.name}</h3>
                {tierId === 'gold' && (
                  <span className="text-xs font-medium text-[#e5c158]">Popular</span>
                )}
              </div>
              <p className="mt-1 text-xs text-[#9b968e]">{cfg.savingsNote[cycle]}</p>

              <div className="mt-5 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold tracking-tight text-[#f5f3ee] tabular-nums">
                  ₹{price}
                </span>
                <span className="text-xs text-[#8f8980]">
                  / {cycle === 'monthly' ? 'month' : cycle === 'quarterly' ? '3 months' : 'year'}
                </span>
              </div>
              <p className="mt-2 text-xs text-[#a09a90] leading-relaxed">{cfg.tagline}</p>

              <div className="my-5 border-t border-white/[0.08]" />

              <ul className="space-y-2.5 flex-1">
                {cfg.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2.5 text-xs text-[#d4cfc7]">
                    <Check className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#e5c158]" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled={loading || (isCurrent && entitlement?.cycle === cycle)}
                onClick={() => (canActivateDirectly ? setConfirmTier(tierId) : loginWithGoogle())}
                className={`mt-7 w-full min-h-[46px] rounded-xl text-sm font-semibold transition-all cursor-pointer active:scale-[0.98] disabled:opacity-45 ${
                  isCurrent && entitlement?.cycle === cycle
                    ? 'bg-white/[0.08] text-[#c9c3ba]'
                    : isFeatured
                      ? 'bg-[#e5c158] text-[#0b0a09] hover:bg-[#f0d06e]'
                      : 'border border-white/[0.14] text-[#f5f3ee] hover:bg-white/[0.06]'
                }`}
              >
                {!canActivateDirectly
                  ? 'Sign In to Select'
                  : isCurrent && entitlement?.cycle === cycle
                    ? 'Current Plan'
                    : isCurrent
                      ? `Switch to ${cycle}`
                      : isUpgrade
                        ? `Activate ${cfg.name}`
                        : `Switch to ${cfg.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Confirmation Sheet */}
      {confirmTier && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-white/[0.12] bg-[#141218] p-6 space-y-5">
            <div>
              <h4 className="text-lg font-bold text-[#f5f3ee]">
                Activate {VIP_TIERS[confirmTier].name}
              </h4>
              <p className="mt-1 text-xs text-[#9b968e] capitalize">
                {cycle} billing · {isApkMode ? 'APK local test mode' : 'Sandbox checkout'}
              </p>
            </div>

            <div className="divide-y divide-white/[0.08] border-y border-white/[0.08] text-xs">
              <div className="py-3 flex justify-between">
                <span className="text-[#9b968e]">Plan price</span>
                <span className="font-semibold text-[#f5f3ee] tabular-nums">
                  ₹{VIP_TIERS[confirmTier].pricingINR[cycle]}
                </span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="text-[#9b968e]">Charged today</span>
                <span className="font-semibold text-emerald-300 tabular-nums">₹0 · Test mode</span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="text-[#9b968e]">Verification</span>
                <span className="font-medium text-[#e5c158]">
                  {isApkMode ? 'On-device' : 'Server HMAC'}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={autoRenewChoice}
              onClick={() => setAutoRenewChoice((v) => !v)}
              className="w-full flex min-h-[44px] items-center justify-between text-xs text-[#d4cfc7] cursor-pointer"
            >
              <span>Enable auto-renewal preference</span>
              <span
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  autoRenewChoice ? 'bg-[#e5c158]' : 'bg-white/[0.16]'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-4 w-4 rounded-full bg-[#0b0a09] transition-transform ${
                    autoRenewChoice ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmTier(null)}
                className="flex-1 min-h-[46px] rounded-xl border border-white/[0.14] text-sm font-medium text-[#f5f3ee] hover:bg-white/[0.06] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleActivate(confirmTier)}
                className="flex-1 min-h-[46px] rounded-xl bg-[#e5c158] text-sm font-semibold text-[#0b0a09] hover:bg-[#f0d06e] cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Ledger */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#f5f3ee]">Billing History</h3>
        {!canActivateDirectly ? (
          <p className="text-xs text-[#8f8980]">Sign in to view your membership receipts.</p>
        ) : payments.length === 0 ? (
          <p className="text-xs text-[#8f8980]">No activations yet. Select a plan above to start testing.</p>
        ) : (
          <div className="divide-y divide-white/[0.06] max-h-64 overflow-y-auto vs-scroll">
            {payments.map((p) => (
              <div
                key={p.id}
                className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#f5f3ee] capitalize">
                    VIP {p.planTier} · {p.cycle}
                  </p>
                  <p className="text-[11px] font-mono text-[#7f7970] truncate">{p.txRef}</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-semibold text-[#e5c158]">₹{p.amountINR}</p>
                  <p className="text-[11px] text-emerald-300 capitalize">{p.status}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
