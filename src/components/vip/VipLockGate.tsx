import { Lock, ArrowUpRight } from 'lucide-react';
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
      <div className="rounded-2xl border border-white/[0.08] bg-[#131118] px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#e5c158]">
            <Lock className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#f5f3ee] truncate">{featureName}</p>
            <p className="text-xs text-[#9b968e] truncate">
              {tierInfo.name} · ₹{tierInfo.pricingINR.monthly}/mo
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onUpgradeClick(requiredTier)}
          className="shrink-0 min-h-[40px] rounded-xl bg-[#e5c158] px-4 py-2 text-xs font-semibold text-[#0b0a09] hover:bg-[#f0d06e] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
        >
          Unlock
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-white/[0.08] bg-[#121016] px-6 py-10 sm:py-12 text-center">
      <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e5c158]/10 text-[#e5c158]">
        <Lock className="h-5 w-5" />
      </div>
      <p className="text-xs font-medium text-[#e5c158] tracking-wide">
        {tierInfo.name} feature
      </p>
      <h3 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-[#f5f3ee] [text-wrap:balance]">
        {featureName}
      </h3>
      <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#a09a90]">
        {description}
      </p>
      <button
        type="button"
        onClick={() => onUpgradeClick(requiredTier)}
        className="mt-7 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#e5c158] px-6 py-2.5 text-sm font-semibold text-[#0b0a09] hover:bg-[#f0d06e] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
      >
        Upgrade to {tierInfo.name} · ₹{tierInfo.pricingINR.monthly}/mo
        <ArrowUpRight className="h-4 w-4" />
      </button>
    </div>
  );
}
