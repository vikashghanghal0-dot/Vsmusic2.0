import { useState } from 'react';
import {
  Check,
  Crown,
  Gem,
  RefreshCw,
  Receipt,
  ShieldCheck,
  Sparkles,
  Award,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { TIER_RANK, VIP_TIERS } from '../../constants/vip';
import { useVip } from '../../context/VipContext';
import type { PaidCycle, PaidVipTier } from '../../types/vip';

interface VipPlansTabProps {
  highlightTier?: PaidVipTier | null;
}

const CYCLES: Array<{ id: PaidCycle; label: string; sub: string }> = [
  { id: 'monthly', label: 'Monthly', sub: '30 days' },
  { id: 'quarterly', label: 'Quarterly', sub: '90 days · Save up to 17%' },
  { id: 'yearly', label: 'Yearly', sub: '365 days · Save up to 37%' },
];

export function VipPlansTab({ highlightTier }: VipPlansTabProps) {
  const {
    user,
    verifiedTier,
    entitlement,
    payments,
    loading,
    error: vipError,
    loginWithGoogle,
    activatePlan,
    toggleAutoRenew,
    restorePurchases,
  } = useVip();

  const [cycle, setCycle] = useState<PaidCycle>('monthly');
  const [confirmTier, setConfirmTier] = useState<PaidVipTier | null>(null);
  const [autoRenewChoice, setAutoRenewChoice] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [restoring, setRestoring] = useState(false);

  const handleActivate = async (tier: PaidVipTier) => {
    setStatusMsg(null);
    if (!user) {
      await loginWithGoogle();
      return;
    }
    const ok = await activatePlan(tier, cycle, autoRenewChoice);
    if (ok) {
      setStatusMsg({
        kind: 'ok',
        text: `${VIP_TIERS[tier].name} (${cycle}) activated via Sandbox Checkout! Server-signed token verified.`,
      });
      setConfirmTier(null);
    } else {
      setStatusMsg({
        kind: 'err',
        text: vipError || 'Could not activate subscription. Please check your login and try again.',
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

  const tierIcon = (tier: PaidVipTier) => {
    if (tier === 'diamond') return <Gem className="h-5 w-5" />;
    if (tier === 'gold') return <Crown className="h-5 w-5" />;
    return <Award className="h-5 w-5" />;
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
    <div className="space-y-6">
      {/* Sandbox Disclosure */}
      <div className="rounded-2xl border border-[#f5d77a]/30 bg-[#1a1208]/80 px-4 py-3 flex flex-wrap items-center gap-3 text-xs text-[#f5d77a]">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <p className="flex-1 min-w-[200px] leading-relaxed">
          <span className="font-bold">Sandbox / Test Checkout Mode:</span> Plans activate real server-signed VIP tokens &amp; Firestore records so you can test every feature —{' '}
          <span className="underline">no real money is charged</span>.
        </p>
        <button
          type="button"
          onClick={handleRestore}
          disabled={restoring || !user}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#f5d77a]/40 bg-black/40 px-3.5 py-1.5 text-[11px] font-semibold text-[#fefce8] hover:bg-[#f5d77a]/15 cursor-pointer disabled:opacity-50"
        >
          {restoring ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
          Restore Purchases
        </button>
      </div>

      {statusMsg && (
        <div
          className={`rounded-2xl border px-4 py-3 flex items-center gap-2.5 text-xs ${
            statusMsg.kind === 'ok'
              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-400/40 bg-rose-500/10 text-rose-200'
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

      {/* Active Subscription Management Bar */}
      {verifiedTier !== 'free' && entitlement && (
        <div className="rounded-3xl border border-[#f5d77a]/30 bg-gradient-to-r from-[#1a1026] via-[#150e1c] to-[#231908] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f5d77a]">
              Active Membership
            </p>
            <div className="flex items-center gap-2.5">
              <h3 className="text-lg font-extrabold text-[#fefce8]">
                {VIP_TIERS[verifiedTier as PaidVipTier].name}
              </h3>
              <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 uppercase">
                {entitlement.status}
              </span>
            </div>
            <p className="text-xs text-[#cbbd9b]">
              Cycle: <span className="capitalize font-semibold text-white">{entitlement.cycle}</span> · Valid till{' '}
              <span className="font-semibold text-[#f5d77a]">{expiryText}</span>
            </p>
          </div>
          <label className="flex items-center gap-3 cursor-pointer rounded-2xl border border-white/10 bg-black/30 px-4 py-2.5">
            <span className="text-xs font-semibold text-[#fefce8]">Auto-Renewal</span>
            <input
              type="checkbox"
              checked={entitlement.autoRenew}
              onChange={(e) => toggleAutoRenew(e.target.checked)}
              className="h-4 w-4 accent-[#d4af37]"
            />
          </label>
        </div>
      )}

      {/* Billing Cycle Selector */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-black/40 p-1.5">
        {CYCLES.map((c) => {
          const active = cycle === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCycle(c.id)}
              className={`flex-1 min-w-[110px] rounded-xl px-4 py-2.5 text-center transition-all cursor-pointer ${
                active
                  ? 'text-[#090704] shadow-[0_0_20px_rgba(212,175,55,0.3)]'
                  : 'text-[#cbbd9b] hover:bg-white/5'
              }`}
              style={active ? { background: 'linear-gradient(135deg, #d4af37, #f5d77a)' } : undefined}
            >
              <div className="text-xs font-extrabold">{c.label}</div>
              <div className={`text-[10px] ${active ? 'text-[#2b1f05]' : 'text-[#8e829c]'}`}>{c.sub}</div>
            </button>
          );
        })}
      </div>

      {/* 3 Tier Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {(['silver', 'gold', 'diamond'] as PaidVipTier[]).map((tierId) => {
          const cfg = VIP_TIERS[tierId];
          const price = cfg.pricingINR[cycle];
          const isCurrent = verifiedTier === tierId;
          const isUpgrade = TIER_RANK[tierId] > TIER_RANK[verifiedTier];
          const isHighlighted = highlightTier === tierId || tierId === 'gold';

          return (
            <div
              key={tierId}
              className={`relative rounded-3xl border p-6 flex flex-col transition-transform duration-200 hover:-translate-y-0.5 ${
                isHighlighted
                  ? 'border-[#f5d77a]/55 shadow-[0_0_36px_rgba(212,175,55,0.18)]'
                  : 'border-white/15'
              }`}
              style={{
                background:
                  tierId === 'diamond'
                    ? 'linear-gradient(160deg, rgba(88,28,135,0.32), rgba(11,7,18,0.96) 65%)'
                    : tierId === 'gold'
                      ? 'linear-gradient(160deg, rgba(161,98,7,0.28), rgba(12,9,14,0.96) 65%)'
                      : 'linear-gradient(160deg, rgba(71,85,105,0.28), rgba(11,9,16,0.96) 65%)',
              }}
            >
              {tierId === 'gold' && (
                <div className="mb-3 inline-flex self-start items-center gap-1 rounded-full bg-[#f5d77a]/15 border border-[#f5d77a]/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f5d77a]">
                  <Sparkles className="h-3 w-3" /> Best Value
                </div>
              )}

              <div className="flex items-center gap-3">
                <div
                  className="h-10 w-10 rounded-2xl flex items-center justify-center text-[#090704]"
                  style={{ background: cfg.gradient }}
                >
                  {tierIcon(tierId)}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#fefce8]">{cfg.name}</h3>
                  <p className="text-[11px] text-[#b9ab92]">{cfg.savingsNote[cycle]}</p>
                </div>
              </div>

              <div className="mt-5 flex items-baseline gap-1.5">
                <span className="text-3xl font-black text-[#fefce8] tabular-nums">₹{price}</span>
                <span className="text-xs text-[#a89a7a]">/{cycle === 'monthly' ? 'mo' : cycle === 'quarterly' ? '3 mo' : 'yr'}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-[#cabfd6] leading-relaxed">{cfg.tagline}</p>

              <ul className="mt-5 space-y-2 flex-1">
                {cfg.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2 text-[11px] text-[#e5dcc5]">
                    <Check className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#f5d77a]" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled={loading || (isCurrent && entitlement?.cycle === cycle)}
                onClick={() => (user ? setConfirmTier(tierId) : loginWithGoogle())}
                className="mt-6 w-full rounded-full py-2.5 text-xs font-extrabold cursor-pointer transition-transform active:scale-95 disabled:opacity-50"
                style={
                  isCurrent && entitlement?.cycle === cycle
                    ? { background: 'rgba(255,255,255,0.1)', color: '#fefce8' }
                    : { background: cfg.gradient, color: '#090704' }
                }
              >
                {!user
                  ? 'Sign In & Select'
                  : isCurrent && entitlement?.cycle === cycle
                    ? 'Current Plan'
                    : isCurrent
                      ? `Switch to ${cycle}`
                      : isUpgrade
                        ? `Upgrade to ${cfg.name}`
                        : `Switch to ${cfg.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Confirm Sandbox Checkout Modal */}
      {confirmTier && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-3xl border border-[#f5d77a]/40 bg-[#120b17] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div
                className="h-10 w-10 rounded-2xl flex items-center justify-center text-[#090704]"
                style={{ background: VIP_TIERS[confirmTier].gradient }}
              >
                {tierIcon(confirmTier)}
              </div>
              <div>
                <h4 className="text-base font-extrabold text-[#fefce8]">
                  Confirm {VIP_TIERS[confirmTier].name}
                </h4>
                <p className="text-xs text-[#cbbd9b] capitalize">{cycle} plan · Sandbox Checkout</p>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/40 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#a89a7a]">Listed Plan Price</span>
                <span className="font-bold text-[#fefce8]">₹{VIP_TIERS[confirmTier].pricingINR[cycle]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#a89a7a]">Actual Charge Today</span>
                <span className="font-bold text-emerald-300">₹0 (Test Mode)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#a89a7a]">Security Verification</span>
                <span className="font-semibold text-[#f5d77a]">Server HMAC Token</span>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#e5dcc5] cursor-pointer">
              <input
                type="checkbox"
                checked={autoRenewChoice}
                onChange={(e) => setAutoRenewChoice(e.target.checked)}
                className="h-4 w-4 accent-[#d4af37]"
              />
              Enable Auto-Renewal setting (manageable anytime)
            </label>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmTier(null)}
                className="flex-1 rounded-full border border-white/15 py-2.5 text-xs font-semibold text-[#e5dcc5] cursor-pointer hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleActivate(confirmTier)}
                className="flex-1 rounded-full py-2.5 text-xs font-extrabold text-[#090704] cursor-pointer flex items-center justify-center gap-1.5"
                style={{ background: VIP_TIERS[confirmTier].gradient }}
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Activate VIP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment History Ledger */}
      <div className="rounded-3xl border border-white/10 bg-[#100b14]/80 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Receipt className="h-4 w-4 text-[#f5d77a]" />
          <h4 className="text-sm font-bold text-[#fefce8]">Payment History</h4>
        </div>
        {!user ? (
          <p className="text-xs text-[#9c8ea8]">Sign in with Google to view your subscription ledger.</p>
        ) : payments.length === 0 ? (
          <p className="text-xs text-[#9c8ea8]">No transactions yet. Activate a plan above to test!</p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto vs-scroll pr-1">
            {payments.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-white/10 bg-black/35 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[#fefce8] capitalize">
                    VIP {p.planTier} · {p.cycle}
                  </p>
                  <p className="text-[10px] font-mono text-[#9c8ea8]">{p.txRef}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#f5d77a]">₹{p.amountINR}</p>
                  <p className="text-[10px] uppercase text-emerald-300">{p.status}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
