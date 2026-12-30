import { useEffect, useState } from 'react';
import {
  Play,
  Gift,
  ExternalLink,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Headphones,
  Megaphone,
  ShieldCheck,
} from 'lucide-react';
import { CREATOR_INFO } from '../../constants';
import { useVip } from '../../context/VipContext';
import { getAdMobConfigStatus, showRewardedVideoAd } from '../../services/admobService';

export interface FeaturedArtistPromo {
  id: string;
  artist: string;
  trackTitle: string;
  tagline: string;
  query: string;
}

export interface AffiliateGearItem {
  id: string;
  name: string;
  subtitle: string;
  priceLabel: string;
  url: string;
}

export const FEATURED_PROMO_KEY = 'vs_featured_artist_promos_v1';
export const AFFILIATE_GEAR_KEY = 'vs_affiliate_gear_v1';

export const DEFAULT_FEATURED_PROMOS: FeaturedArtistPromo[] = [
  {
    id: 'promo-1',
    artist: 'Indie Spotlight',
    trackTitle: 'Promote Your Latest Song',
    tagline: 'Feature your new Haryanvi, Punjabi or Hindi release right on the home screen.',
    query: 'haryanvi new dj song',
  },
];

export const DEFAULT_AFFILIATE_GEAR: AffiliateGearItem[] = [
  {
    id: 'gear-1',
    name: 'Deep Bass Wireless Earbuds',
    subtitle: 'Tuned for 8D Orbit & Sub-Bass Boost',
    priceLabel: '₹1,299 – ₹2,499',
    url: 'https://www.amazon.in/s?k=bass+bluetooth+earbuds',
  },
  {
    id: 'gear-2',
    name: 'Over-Ear Studio Headphones',
    subtitle: 'Best stereo separation for 4D Hall mode',
    priceLabel: '₹1,999 – ₹4,999',
    url: 'https://www.amazon.in/s?k=over+ear+studio+headphones',
  },
];

function safeHttpsUrl(url: string): string {
  const trimmed = url.trim();
  return /^https:\/\/.+/i.test(trimmed) ? trimmed : '';
}

export function readFeaturedPromos(): FeaturedArtistPromo[] {
  try {
    const raw = localStorage.getItem(FEATURED_PROMO_KEY);
    if (!raw) return DEFAULT_FEATURED_PROMOS;
    const parsed = JSON.parse(raw) as FeaturedArtistPromo[];
    return Array.isArray(parsed) ? parsed : DEFAULT_FEATURED_PROMOS;
  } catch {
    return DEFAULT_FEATURED_PROMOS;
  }
}

export function readAffiliateGear(): AffiliateGearItem[] {
  try {
    const raw = localStorage.getItem(AFFILIATE_GEAR_KEY);
    if (!raw) return DEFAULT_AFFILIATE_GEAR;
    const parsed = JSON.parse(raw) as AffiliateGearItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_AFFILIATE_GEAR;
  } catch {
    return DEFAULT_AFFILIATE_GEAR;
  }
}

interface VipEarnHubTabProps {
  onPlayQuery: (query: string) => void;
}

export function VipEarnHubTab({ onPlayQuery }: VipEarnHubTabProps) {
  const { user, isApkMode, rewardPassUntil, grantRewardPass24h, verifiedTier } = useVip();
  const isAdmin =
    isApkMode ||
    (Boolean(user?.emailVerified) && user?.email?.toLowerCase() === 'vikashghanghal0@gmail.com');

  // Rewarded ad state
  const [adActive, setAdActive] = useState(false);
  const [adSecondsLeft, setAdSecondsLeft] = useState(5);
  const [adLoadingNative, setAdLoadingNative] = useState(false);
  const [passNotice, setPassNotice] = useState('');
  const [passErr, setPassErr] = useState('');

  // Server & AdMob readiness check
  const [razorpayLive, setRazorpayLive] = useState(false);
  const adMobStatus = getAdMobConfigStatus();
  const admobConfigured = adMobStatus.rewardedLive;

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { razorpayConfigured?: boolean } | null) => {
        if (d?.razorpayConfigured) setRazorpayLive(true);
      })
      .catch(() => {});
  }, []);

  // Featured Indie Artist promos
  const [promos, setPromos] = useState<FeaturedArtistPromo[]>(() => readFeaturedPromos());
  const [pArtist, setPArtist] = useState('');
  const [pTitle, setPTitle] = useState('');
  const [pTagline, setPTagline] = useState('');

  // Affiliate gear list
  const [gear, setGear] = useState<AffiliateGearItem[]>(() => readAffiliateGear());
  const [gName, setGName] = useState('');
  const [gSub, setGSub] = useState('');
  const [gPrice, setGPrice] = useState('');
  const [gUrl, setGUrl] = useState('');
  const [gearErr, setGearErr] = useState('');

  const passActive = rewardPassUntil > Date.now();
  const passHoursLeft = passActive
    ? Math.max(1, Math.ceil((rewardPassUntil - Date.now()) / (60 * 60 * 1000)))
    : 0;

  useEffect(() => {
    if (!adActive) return;
    if (adSecondsLeft <= 0) {
      setAdActive(false);
      grantRewardPass24h();
      setPassNotice('24-hour Silver VIP Audio Pass unlocked!');
      return;
    }
    const id = window.setTimeout(() => setAdSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [adActive, adSecondsLeft, grantRewardPass24h]);

  const startRewardedPass = async () => {
    setPassNotice('');
    setPassErr('');
    if (adMobStatus.nativeAvailable) {
      setAdLoadingNative(true);
      const res = await showRewardedVideoAd();
      setAdLoadingNative(false);
      if (res.ok && res.rewarded) {
        grantRewardPass24h();
        setPassNotice('Ad complete! 24-hour Silver VIP Audio Pass unlocked (ad-free).');
      } else if (res.ok && !res.rewarded) {
        setPassErr('Ad poora dekhe bina 24h VIP unlock nahi hoga. Dobara try karein.');
      } else {
        setPassErr(res.error || 'Ad abhi load nahi hua. Thodi der baad try karein.');
      }
      return;
    }
    setAdSecondsLeft(5);
    setAdActive(true);
  };

  const savePromos = (next: FeaturedArtistPromo[]) => {
    setPromos(next);
    try {
      localStorage.setItem(FEATURED_PROMO_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event('vs-promo-updated'));
    } catch {
      // ignore
    }
  };

  const handleAddPromo = () => {
    if (!pArtist.trim() || !pTitle.trim()) return;
    const item: FeaturedArtistPromo = {
      id: `promo-${Date.now()}`,
      artist: pArtist.trim().slice(0, 50),
      trackTitle: pTitle.trim().slice(0, 70),
      tagline: pTagline.trim().slice(0, 120) || 'Featured release on Vs Music',
      query: `${pTitle.trim()} ${pArtist.trim()}`,
    };
    savePromos([item, ...promos].slice(0, 6));
    setPArtist('');
    setPTitle('');
    setPTagline('');
  };

  const saveGear = (next: AffiliateGearItem[]) => {
    setGear(next);
    try {
      localStorage.setItem(AFFILIATE_GEAR_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleAddGear = () => {
    setGearErr('');
    const validUrl = safeHttpsUrl(gUrl);
    if (!gName.trim() || !validUrl) {
      setGearErr('Product name and a valid https:// affiliate link are required.');
      return;
    }
    saveGear([
      {
        id: `gear-${Date.now()}`,
        name: gName.trim().slice(0, 60),
        subtitle: gSub.trim().slice(0, 80) || 'Recommended for Vs Music 8D',
        priceLabel: gPrice.trim().slice(0, 32) || 'Check price',
        url: validUrl,
      },
      ...gear,
    ].slice(0, 8));
    setGName('');
    setGSub('');
    setGPrice('');
    setGUrl('');
  };

  return (
    <div className="space-y-6">
      {/* 1. Rewarded 24h VIP Pass */}
      <section className="rounded-3xl border border-[#e5c158]/30 bg-[#141118] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-xs font-medium text-[#e5c158]">
              Rewarded Ad Slot ·{' '}
              {adMobStatus.nativeAvailable
                ? adMobStatus.rewardedLive
                  ? 'Live Google AdMob Active'
                  : 'Google AdMob Test Mode (APK)'
                : admobConfigured
                  ? 'AdMob ID Saved (Plays in APK)'
                  : 'Sponsor Preview Mode (Web)'}
            </p>
            <h2 className="text-xl font-bold text-[#f5f3ee]">24-Hour Free Silver VIP Pass</h2>
            <p className="text-xs text-[#a09a90] leading-relaxed">
              Free listeners can watch a short sponsor video to unlock 10-Band EQ, Karaoke Spotlight, Smart Mood AI, and ad-free listening for 24 hours.
            </p>
          </div>
          {passActive ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-200">
              <Clock className="h-4 w-4" />
              Active · {passHoursLeft}h left
            </div>
          ) : (
            <button
              type="button"
              disabled={adActive || adLoadingNative}
              onClick={startRewardedPass}
              className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-[#e5c158] px-5 text-sm font-semibold text-[#0b0a09] hover:bg-[#f0d06e] cursor-pointer disabled:opacity-70 whitespace-nowrap"
            >
              <Gift className="h-4 w-4" />
              {adLoadingNative
                ? 'Loading Video Ad…'
                : adActive
                  ? `Unlocking in ${adSecondsLeft}s…`
                  : 'Watch & Unlock 24h'}
            </button>
          )}
        </div>

        {adActive && (
          <div className="rounded-2xl border border-white/[0.1] bg-black/45 p-5 text-center space-y-2">
            <p className="text-xs text-[#e5c158] font-medium">Sponsor preview (real video ads play automatically in Android APK)</p>
            <p className="text-3xl font-bold text-[#f5f3ee] tabular-nums">{adSecondsLeft}</p>
            <p className="text-xs text-[#9b968e]">Keep this window open to claim your 24-hour VIP Audio Pass.</p>
          </div>
        )}

        {passNotice && (
          <p className="text-xs text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" />
            {passNotice}
          </p>
        )}
        {passErr && (
          <p className="text-xs text-rose-300">{passErr}</p>
        )}
      </section>

      {/* 2. Indie Artist Paid Promotion Spotlight */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#f5f3ee] flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#e5c158]" />
              Featured Indie Artist Slots
            </h3>
            <p className="text-xs text-[#8f8980] mt-0.5">
              Promote local Haryanvi, Punjabi or Hindi singers directly on the Vs Music home feed.
            </p>
          </div>
          <a
            href={CREATOR_INFO.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#e5c158]/40 px-4 text-xs font-medium text-[#e5c158] hover:bg-[#e5c158]/10 whitespace-nowrap"
          >
            Book Promotion <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {promos.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-white/[0.08] bg-black/35 p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-[11px] text-[#e5c158]">{p.artist}</p>
                <p className="text-sm font-semibold text-[#f5f3ee] truncate">{p.trackTitle}</p>
                <p className="text-xs text-[#8f8980] line-clamp-1 mt-0.5">{p.tagline}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onPlayQuery(p.query)}
                  className="h-10 w-10 rounded-xl bg-[#e5c158] flex items-center justify-center text-[#0b0a09] cursor-pointer"
                  aria-label={`Play ${p.trackTitle}`}
                >
                  <Play className="h-4 w-4 fill-current" />
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => savePromos(promos.filter((x) => x.id !== p.id))}
                    className="h-10 w-10 rounded-xl border border-white/[0.08] flex items-center justify-center text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                    aria-label="Remove featured slot"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {isAdmin && (
          <div className="pt-4 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              value={pArtist}
              onChange={(e) => setPArtist(e.target.value)}
              placeholder="Artist name"
              className="min-h-[42px] rounded-xl border border-white/[0.12] bg-black/40 px-3.5 text-xs text-white outline-none focus:border-[#e5c158]"
            />
            <input
              type="text"
              value={pTitle}
              onChange={(e) => setPTitle(e.target.value)}
              placeholder="Song title"
              className="min-h-[42px] rounded-xl border border-white/[0.12] bg-black/40 px-3.5 text-xs text-white outline-none focus:border-[#e5c158]"
            />
            <input
              type="text"
              value={pTagline}
              onChange={(e) => setPTagline(e.target.value)}
              placeholder="Short promo line"
              className="min-h-[42px] rounded-xl border border-white/[0.12] bg-black/40 px-3.5 text-xs text-white outline-none focus:border-[#e5c158]"
            />
            <button
              type="button"
              onClick={handleAddPromo}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#e5c158] text-xs font-semibold text-[#0b0a09] cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Feature Song
            </button>
          </div>
        )}
      </section>

      {/* 3. Audio Gear Affiliate Picks */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-5">
        <div>
          <h3 className="text-base font-bold text-[#f5f3ee] flex items-center gap-2">
            <Headphones className="h-4 w-4 text-[#e5c158]" />
            Best Audio Gear for 8D &amp; Bass
          </h3>
          <p className="text-xs text-[#8f8980] mt-0.5">
            Swap in your own Amazon / Flipkart affiliate links below to earn commission.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {gear.map((item) => {
            const href = safeHttpsUrl(item.url);
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-white/[0.08] bg-black/35 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#f5f3ee] truncate">{item.name}</p>
                  <p className="text-xs text-[#8f8980] truncate">{item.subtitle}</p>
                  <p className="text-xs font-medium text-[#e5c158] mt-1 tabular-nums">{item.priceLabel}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] hover:bg-[#e5c158] hover:text-[#0b0a09] px-3.5 text-xs font-medium text-[#f5f3ee] transition-colors whitespace-nowrap"
                    >
                      View <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => saveGear(gear.filter((x) => x.id !== item.id))}
                      className="h-10 w-10 rounded-xl border border-white/[0.08] flex items-center justify-center text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                      aria-label="Delete gear link"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {isAdmin && (
          <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={gName}
                onChange={(e) => setGName(e.target.value)}
                placeholder="Product name"
                className="min-h-[42px] rounded-xl border border-white/[0.12] bg-black/40 px-3.5 text-xs text-white outline-none focus:border-[#e5c158]"
              />
              <input
                type="text"
                value={gSub}
                onChange={(e) => setGSub(e.target.value)}
                placeholder="Short note"
                className="min-h-[42px] rounded-xl border border-white/[0.12] bg-black/40 px-3.5 text-xs text-white outline-none focus:border-[#e5c158]"
              />
              <input
                type="text"
                value={gPrice}
                onChange={(e) => setGPrice(e.target.value)}
                placeholder="Price range (₹)"
                className="min-h-[42px] rounded-xl border border-white/[0.12] bg-black/40 px-3.5 text-xs text-white outline-none focus:border-[#e5c158]"
              />
              <input
                type="url"
                value={gUrl}
                onChange={(e) => setGUrl(e.target.value)}
                placeholder="https:// affiliate link"
                className="min-h-[42px] rounded-xl border border-white/[0.12] bg-black/40 px-3.5 text-xs text-white outline-none focus:border-[#e5c158]"
              />
            </div>
            {gearErr && <p className="text-xs text-rose-300">{gearErr}</p>}
            <button
              type="button"
              onClick={handleAddGear}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#e5c158] px-5 text-xs font-semibold text-[#0b0a09] cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Add Affiliate Gear
            </button>
          </div>
        )}
      </section>

      {/* 4. Revenue Setup Status */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-3">
        <h3 className="text-sm font-semibold text-[#f5f3ee] flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#e5c158]" />
          Earning Setup Status
        </h3>
        <div className="divide-y divide-white/[0.06] text-xs">
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-[#a09a90]">VIP Tier Status</span>
            <span className="font-medium text-[#f5f3ee] capitalize">{verifiedTier}</span>
          </div>
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-[#a09a90]">Razorpay UPI / Cards Gateway</span>
            <span className={razorpayLive ? 'text-emerald-300 font-medium' : 'text-[#e5c158]'}>
              {razorpayLive ? 'Live Keys Active' : 'Add RAZORPAY_KEY_ID & SECRET in Secrets'}
            </span>
          </div>
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-[#a09a90]">Google AdMob Banner Ad</span>
            <span className={adMobStatus.bannerLive ? 'text-emerald-300 font-medium' : 'text-[#e5c158]'}>
              {adMobStatus.bannerLive ? 'Live ID Active' : 'Test ID Active (Add VITE_ADMOB_BANNER_ID)'}
            </span>
          </div>
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-[#a09a90]">Google AdMob Rewarded Video</span>
            <span className={adMobStatus.rewardedLive ? 'text-emerald-300 font-medium' : 'text-[#e5c158]'}>
              {adMobStatus.rewardedLive ? 'Live ID Active' : 'Test ID Active (Add VITE_ADMOB_REWARDED_ID)'}
            </span>
          </div>
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-[#a09a90]">Google AdMob Interstitial (Every 6 Skips)</span>
            <span className={adMobStatus.interstitialLive ? 'text-emerald-300 font-medium' : 'text-[#e5c158]'}>
              {adMobStatus.interstitialLive ? 'Live ID Active' : 'Test ID Active (Add VITE_ADMOB_INTERSTITIAL_ID)'}
            </span>
          </div>
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-[#a09a90]">Indie Artist &amp; Affiliate Slots</span>
            <span className="text-emerald-300 font-medium">Live &amp; Editable</span>
          </div>
        </div>
      </section>
    </div>
  );
}
