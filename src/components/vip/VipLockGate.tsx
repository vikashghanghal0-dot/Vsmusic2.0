import { Crown, Lock, Sparkles } from 'lucide-react';
import { VIP_TIERS } from '../../constants/vip';
import type { PaidVipTier } from '../../types/vip';

interface VipLockGateProps {
  requiredTier: PaidVipTier;
  featureName: string;
  description: string;
  onUpgradeClick: (tier: PaidVipTier) => void;
  compact?: boolean;
}

export function VipLockGate({
  requiredTier,
  featureName,
  description,
  onUpgradeClick,
  compact = false,
}: VipLockGateProps) {
  const tierInfo = VIP_TIERS[requiredTier];

  if (compact) {
    return (
      <div className="rounded-2xl border border-[#f5d77a]/25 bg-[#120b18]/90 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 shrink-0 rounded-xl bg-[#d4af37]/15 border border-[#f5d77a]/30 flex items-center justify-center text-[#f5d77a]">
            <Lock className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#fefce8] truncate">{featureName}</p>
            <p className="text-[11px] text-[#b8a5c9] truncate">
              Requires {tierInfo.name} · Server-verified
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onUpgradeClick(requiredTier)}
          className="shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-bold text-[#090704] cursor-pointer transition-transform active:scale-95"
          style={{ background: tierInfo.gradient }}
        >
          Unlock
        </button>
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-[#f5d77a]/25 p-7 sm:p-9 text-center"
      style={{
        background:
          'radial-gradient(ellipse 80% 70% at 50% 0%, rgba(126,34,206,0.28), rgba(13,9,18,0.96) 70%)',
      }}
    >
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#f5d77a]/40 bg-[#d4af37]/15 text-[#f5d77a] shadow-[0_0_28px_rgba(212,175,55,0.25)]">
        <Lock className="h-6 w-6" />
      </div>
      <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f5d77a]/30 bg-black/40 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f5d77a]">
        <Crown className="h-3 w-3" />
        {tierInfo.name} Exclusive
      </div>
      <h3 className="mt-3 text-xl font-extrabold tracking-tight text-[#fefce8]">{featureName}</h3>
      <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#cabfd6]">{description}</p>
      <button
        type="button"
        onClick={() => onUpgradeClick(requiredTier)}
        className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold text-[#090704] cursor-pointer shadow-[0_0_24px_rgba(212,175,55,0.35)] transition-transform hover:scale-[1.03] active:scale-95"
        style={{ background: tierInfo.gradient }}
      >
        <Sparkles className="h-3.5 w-3.5" />
        Upgrade to {tierInfo.name} — ₹{tierInfo.pricingINR.monthly}/mo
      </button>
    </div>
  );
}
