import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crown,
  X,
  Sliders,
  Sparkles,
  BarChart3,
  Users,
  Palette,
  CreditCard,
  ShieldCheck,
  LogOut,
  LogIn,
  Gem,
  Award,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useVip } from '../../context/VipContext';
import { VIP_TIERS } from '../../constants/vip';
import { VipPlansTab } from './VipPlansTab';
import { VipAudioStudioTab } from './VipAudioStudioTab';
import { VipAiStudioTab } from './VipAiStudioTab';
import { VipAnalyticsTab } from './VipAnalyticsTab';
import { VipRoomsTab } from './VipRoomsTab';
import { VipPersonalizeTab } from './VipPersonalizeTab';
import type { PaidVipTier, VipTabId } from '../../types/vip';
import type { ListeningStats, SpatialMode, Track } from '../../types';

interface VipDashboardProps {
  open: boolean;
  onClose: () => void;
  currentTrack: Track | null;
  isPlaying: boolean;
  stats: ListeningStats;
  spatialMode: SpatialMode;
  onSpatialChange: (m: SpatialMode) => void;
  slowedReverb: boolean;
  onSlowedReverbChange: (v: boolean) => void;
  karaokeMode: boolean;
  onKaraokeChange: (v: boolean) => void;
  crossfadeSec: number;
  onCrossfadeChange: (sec: number) => void;
  gapless: boolean;
  onGaplessChange: (v: boolean) => void;
  activeThemeId: string;
  onSelectTheme: (themeId: string) => void;
  playerBgPreset: string;
  onSelectPlayerBg: (presetId: string) => void;
  customAppIcon: string;
  onSelectAppIcon: (iconId: string) => void;
  customAlbumArt: string;
  onCustomAlbumArtChange: (url: string) => void;
  sleepMinutes: number;
  onSetSleepTimer: (mins: number) => void;
  onPlayQuery: (query: string) => void;
  onApplyDjFx: (fx: string, crossfadeSec: number) => void;
}

const TABS: Array<{ id: VipTabId; label: string; icon: typeof Crown }> = [
  { id: 'overview', label: 'Dashboard', icon: Crown },
  { id: 'audio', label: 'Audio Studio', icon: Sliders },
  { id: 'ai', label: 'AI Studio', icon: Sparkles },
  { id: 'analytics', label: 'Reports & Playlists', icon: BarChart3 },
  { id: 'rooms', label: 'Listening Rooms', icon: Users },
  { id: 'personalize', label: 'Personalize', icon: Palette },
  { id: 'plans', label: 'VIP Plans', icon: CreditCard },
];

export function VipDashboard(props: VipDashboardProps) {
  const { open, onClose } = props;
  const {
    user,
    verifiedTier,
    entitlement,
    error,
    clearError,
    loginWithGoogle,
    logout,
  } = useVip();

  const [tab, setTab] = useState<VipTabId>('overview');
  const [highlightTier, setHighlightTier] = useState<PaidVipTier | null>(null);

  const goUpgrade = (tier: PaidVipTier) => {
    setHighlightTier(tier);
    setTab('plans');
  };

  const daysLeft =
    entitlement && entitlement.expiresAt > Date.now()
      ? Math.max(1, Math.ceil((entitlement.expiresAt - Date.now()) / (24 * 60 * 60 * 1000)))
      : 0;

  const badgeGradient =
    verifiedTier === 'diamond'
      ? VIP_TIERS.diamond.gradient
      : verifiedTier === 'gold'
        ? VIP_TIERS.gold.gradient
        : verifiedTier === 'silver'
          ? VIP_TIERS.silver.gradient
          : 'linear-gradient(135deg, #2b2236, #4b3d5c)';

  const TierBadgeIcon =
    verifiedTier === 'diamond' ? Gem : verifiedTier === 'silver' ? Award : Crown;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[100] flex flex-col overflow-hidden text-[#fefce8]"
          style={{
            background:
              'radial-gradient(ellipse 85% 55% at 12% 0%, rgba(126,34,206,0.34), transparent 60%), radial-gradient(ellipse 70% 45% at 90% 10%, rgba(212,175,55,0.25), transparent 62%), #07050a',
          }}
        >
          {/* Top Luxury Header */}
          <header className="vs-safe-top shrink-0 border-b border-[#f5d77a]/20 bg-[#0b0711]/85 backdrop-blur-xl px-4 sm:px-6 py-3">
            <div className="mx-auto max-w-7xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="h-10 w-10 shrink-0 rounded-2xl flex items-center justify-center text-[#090704] shadow-[0_0_20px_rgba(212,175,55,0.35)]"
                  style={{ background: badgeGradient }}
                >
                  <TierBadgeIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="text-sm sm:text-base font-black tracking-tight truncate">
                      Vs Music <span className="text-[#f5d77a]">VIP</span>
                    </h1>
                    <span className="rounded-full border border-[#f5d77a]/40 bg-[#d4af37]/15 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#f5d77a]">
                      {verifiedTier === 'free' ? 'Free' : verifiedTier}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#b8a5c9] truncate">
                    Luxury Audio · AI Studio · Server-Verified Membership
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {user?.emailVerified && user?.email?.toLowerCase() === 'vikashghanghal0@gmail.com' && (
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new Event('vs-open-release-publisher'))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Push Update</span>
                  </button>
                )}
                {user ? (
                  <button
                    type="button"
                    onClick={logout}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-[#e5dcc5] hover:bg-white/10 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{user.displayName?.split(' ')[0] || 'Sign out'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={loginWithGoogle}
                    className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold text-[#090704] cursor-pointer"
                    style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
                  >
                    <LogIn className="h-3.5 w-3.5" /> Sign In
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 w-9 rounded-full border border-white/15 bg-white/5 flex items-center justify-center text-[#fefce8] hover:bg-white/15 cursor-pointer"
                  aria-label="Close VIP Dashboard"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Navigation Tabs */}
          <nav className="shrink-0 border-b border-white/10 bg-[#0b0711]/60 px-4 sm:px-6 py-2.5 overflow-x-auto no-scrollbar">
            <div className="mx-auto max-w-7xl flex gap-2">
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold cursor-pointer transition-all ${
                      active
                        ? 'text-[#090704] shadow-[0_0_20px_rgba(212,175,55,0.3)]'
                        : 'text-[#cbbd9b] border border-white/10 bg-black/30 hover:bg-white/5'
                    }`}
                    style={
                      active ? { background: 'linear-gradient(135deg, #d4af37, #f5d77a)' } : undefined
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Main Scrollable Content */}
          <main className="flex-1 overflow-y-auto vs-scroll px-4 sm:px-6 py-6 vs-safe-bottom">
            <div className="mx-auto max-w-7xl space-y-6 pb-16">
              {error && (
                <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-200">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                  <button type="button" onClick={clearError} className="text-[11px] underline cursor-pointer">
                    Dismiss
                  </button>
                </div>
              )}

              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
              >
                {tab === 'overview' && (
                  <div className="space-y-6">
                    {/* Hero Membership Card */}
                    <div
                      className="relative overflow-hidden rounded-[2rem] border border-[#f5d77a]/35 p-6 sm:p-8 shadow-2xl"
                      style={{
                        background:
                          'linear-gradient(135deg, rgba(18,9,29,0.96) 0%, rgba(36,15,58,0.85) 52%, rgba(48,34,7,0.9) 100%)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-6">
                        <div className="space-y-2.5 max-w-xl">
                          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f5d77a]/40 bg-black/40 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#f5d77a]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {verifiedTier === 'free'
                              ? 'Server-Protected VIP Lounge'
                              : `Verified ${verifiedTier.toUpperCase()} Membership`}
                          </div>
                          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#fefce8]">
                            {verifiedTier === 'free'
                              ? 'Unlock Ultra-Premium Sound & AI Studio'
                              : `Welcome back, ${user?.displayName?.split(' ')[0] || 'VIP Member'}`}
                          </h2>
                          <p className="text-xs sm:text-sm text-[#d6c9e6] leading-relaxed">
                            {verifiedTier === 'free'
                              ? 'Step into the private Black & Gold Vs Music lounge with 20-Band Studio EQ, AI DJ Mode, Hum-to-Song search, live Listening Rooms, and exclusive themes.'
                              : `Your ${verifiedTier.toUpperCase()} entitlement is cryptographically verified (${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining · Auto-renew ${entitlement?.autoRenew ? 'ON' : 'OFF'}).`}
                          </p>
                          <div className="flex flex-wrap gap-2.5 pt-1">
                            {verifiedTier === 'free' ? (
                              <button
                                type="button"
                                onClick={() => setTab('plans')}
                                className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold text-[#090704] cursor-pointer shadow-[0_0_28px_rgba(212,175,55,0.35)]"
                                style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
                              >
                                <Crown className="h-4 w-4" /> Explore VIP Plans
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setTab('ai')}
                                className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold text-[#090704] cursor-pointer"
                                style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
                              >
                                <Sparkles className="h-4 w-4" /> Open AI Studio
                              </button>
                            )}
                            {!user && (
                              <button
                                type="button"
                                onClick={loginWithGoogle}
                                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/40 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                              >
                                <LogIn className="h-3.5 w-3.5" /> Sign in with Google
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="rounded-3xl border border-[#f5d77a]/30 bg-black/45 p-5 min-w-[210px] space-y-2.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#a89a7a]">Tier Level</span>
                            <span className="font-extrabold uppercase text-[#f5d77a]">{verifiedTier}</span>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#a89a7a]">Status</span>
                            <span className="font-bold capitalize text-emerald-300">
                              {entitlement?.status || 'inactive'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#a89a7a]">Expiry</span>
                            <span className="font-semibold text-[#fefce8]">
                              {entitlement && entitlement.expiresAt > Date.now()
                                ? new Date(entitlement.expiresAt).toLocaleDateString('en-IN')
                                : '—'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#a89a7a]">Token Guard</span>
                            <span className="font-semibold text-[#c4b5fd]">HMAC Verified</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Feature Cards Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {[
                        {
                          title: 'Audio Studio',
                          desc: '10/20-Band Pro EQ, FLAC/Hi-Res mode, Bass Boost, 8D/4D, Crossfade & Karaoke.',
                          tab: 'audio' as VipTabId,
                          icon: Sliders,
                          tier: 'Silver+',
                        },
                        {
                          title: 'AI Music Studio',
                          desc: 'AI Assistant, Playlist Generator, Mood Picks, Hum-to-Song & AI DJ Mode.',
                          tab: 'ai' as VipTabId,
                          icon: Sparkles,
                          tier: 'Silver / Gold / Diamond',
                        },
                        {
                          title: 'Reports & Playlists',
                          desc: 'Monthly/Yearly visual analytics, favorite artists & unlimited private playlists.',
                          tab: 'analytics' as VipTabId,
                          icon: BarChart3,
                          tier: 'Gold+',
                        },
                        {
                          title: 'VIP Listening Rooms',
                          desc: 'Real-time friend sync rooms with live chat powered by Cloud Firestore.',
                          tab: 'rooms' as VipTabId,
                          icon: Users,
                          tier: 'Diamond',
                        },
                        {
                          title: 'Personalization & Support',
                          desc: 'Black & Gold themes, custom app icons, player backgrounds & priority help.',
                          tab: 'personalize' as VipTabId,
                          icon: Palette,
                          tier: 'Gold / Diamond',
                        },
                        {
                          title: 'Membership & Billing',
                          desc: 'Silver, Gold & Diamond plans, sandbox activation, restore & payment history.',
                          tab: 'plans' as VipTabId,
                          icon: CreditCard,
                          tier: 'Manage',
                        },
                      ].map((card) => {
                        const Icon = card.icon;
                        return (
                          <button
                            key={card.title}
                            type="button"
                            onClick={() => setTab(card.tab)}
                            className="group rounded-3xl border border-white/10 bg-[#100a18]/85 p-5 text-left hover:border-[#f5d77a]/45 transition-all cursor-pointer"
                          >
                            <div className="flex items-center justify-between">
                              <div className="h-10 w-10 rounded-2xl bg-[#d4af37]/15 border border-[#f5d77a]/30 flex items-center justify-center text-[#f5d77a]">
                                <Icon className="h-5 w-5" />
                              </div>
                              <span className="rounded-full bg-white/5 border border-white/10 px-2.5 py-0.5 text-[10px] font-bold text-[#cbbd9b]">
                                {card.tier}
                              </span>
                            </div>
                            <h3 className="mt-4 text-sm font-extrabold text-[#fefce8] group-hover:text-[#f5d77a] transition-colors">
                              {card.title}
                            </h3>
                            <p className="mt-1 text-xs text-[#a99ab8] leading-relaxed">{card.desc}</p>
                          </button>
                        );
                      })}
                    </div>

                    {/* Tier Quick Compare */}
                    <div className="rounded-3xl border border-white/10 bg-[#0d0812]/90 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <h3 className="text-sm font-extrabold text-[#fefce8]">VIP Membership Levels</h3>
                        <button
                          type="button"
                          onClick={() => setTab('plans')}
                          className="text-xs font-bold text-[#f5d77a] underline cursor-pointer"
                        >
                          Compare Full Details
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {(['silver', 'gold', 'diamond'] as PaidVipTier[]).map((id) => {
                          const t = VIP_TIERS[id];
                          return (
                            <div
                              key={id}
                              className="rounded-2xl border border-white/10 bg-black/40 p-4 space-y-2"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold text-[#fefce8]">{t.name}</span>
                                <span className="text-xs font-black text-[#f5d77a]">
                                  ₹{t.pricingINR.monthly}/mo
                                </span>
                              </div>
                              {t.highlights.map((h) => (
                                <p key={h} className="flex items-center gap-1.5 text-[11px] text-[#cbbd9b]">
                                  <CheckCircle2 className="h-3 w-3 text-[#f5d77a] shrink-0" />
                                  {h}
                                </p>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'audio' && (
                  <VipAudioStudioTab
                    spatialMode={props.spatialMode}
                    onSpatialChange={props.onSpatialChange}
                    slowedReverb={props.slowedReverb}
                    onSlowedReverbChange={props.onSlowedReverbChange}
                    karaokeMode={props.karaokeMode}
                    onKaraokeChange={props.onKaraokeChange}
                    crossfadeSec={props.crossfadeSec}
                    onCrossfadeChange={props.onCrossfadeChange}
                    gapless={props.gapless}
                    onGaplessChange={props.onGaplessChange}
                    onUpgradeClick={goUpgrade}
                  />
                )}

                {tab === 'ai' && (
                  <VipAiStudioTab
                    currentTrack={props.currentTrack}
                    stats={props.stats}
                    onPlayQuery={(q) => {
                      props.onPlayQuery(q);
                      onClose();
                    }}
                    onApplyDjFx={props.onApplyDjFx}
                    onUpgradeClick={goUpgrade}
                  />
                )}

                {tab === 'analytics' && (
                  <VipAnalyticsTab
                    stats={props.stats}
                    currentTrack={props.currentTrack}
                    onPlayQuery={(q) => {
                      props.onPlayQuery(q);
                      onClose();
                    }}
                    onUpgradeClick={goUpgrade}
                  />
                )}

                {tab === 'rooms' && (
                  <VipRoomsTab
                    currentTrack={props.currentTrack}
                    isPlaying={props.isPlaying}
                    onPlayQuery={(q) => {
                      props.onPlayQuery(q);
                      onClose();
                    }}
                    onUpgradeClick={goUpgrade}
                  />
                )}

                {tab === 'personalize' && (
                  <VipPersonalizeTab
                    activeThemeId={props.activeThemeId}
                    onSelectTheme={props.onSelectTheme}
                    playerBgPreset={props.playerBgPreset}
                    onSelectPlayerBg={props.onSelectPlayerBg}
                    customAppIcon={props.customAppIcon}
                    onSelectAppIcon={props.onSelectAppIcon}
                    customAlbumArt={props.customAlbumArt}
                    onCustomAlbumArtChange={props.onCustomAlbumArtChange}
                    sleepMinutes={props.sleepMinutes}
                    onSetSleepTimer={props.onSetSleepTimer}
                    onUpgradeClick={goUpgrade}
                  />
                )}

                {tab === 'plans' && <VipPlansTab highlightTier={highlightTier} />}
              </motion.div>
            </div>
          </main>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
