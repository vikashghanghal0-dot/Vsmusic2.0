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
  LogOut,
  LogIn,
  ArrowRight,
  AlertCircle,
  Check,
  Radio,
  Gift,
} from 'lucide-react';
import { useVip } from '../../context/VipContext';
import { VIP_TIERS } from '../../constants/vip';
import { VipPlansTab } from './VipPlansTab';
import { VipAudioStudioTab } from './VipAudioStudioTab';
import { VipAiStudioTab } from './VipAiStudioTab';
import { VipAnalyticsTab } from './VipAnalyticsTab';
import { VipRoomsTab } from './VipRoomsTab';
import { VipPersonalizeTab } from './VipPersonalizeTab';
import { VipEarnHubTab } from './VipEarnHubTab';
import type { PaidVipTier, VipTabId } from '../../types/vip';
import type { ApiSource, AudioQuality, ListeningStats, SpatialMode, Track } from '../../types';

interface VipDashboardProps {
  open: boolean;
  onClose: () => void;
  currentTrack: Track | null;
  isPlaying: boolean;
  stats: ListeningStats;
  audioQuality: AudioQuality;
  onAudioQualityChange: (q: AudioQuality) => void;
  apiSources: ApiSource[];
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
  onPlayTrack?: (track: Track, queueList?: Track[]) => void;
  onApplyDjFx: (fx: string, crossfadeSec: number) => void;
}

const TABS: Array<{ id: VipTabId; label: string; icon: typeof Crown }> = [
  { id: 'overview', label: 'Overview', icon: Crown },
  { id: 'audio', label: 'Audio Studio', icon: Sliders },
  { id: 'ai', label: 'Smart AI', icon: Sparkles },
  { id: 'analytics', label: 'Library & Stats', icon: BarChart3 },
  { id: 'rooms', label: 'Rooms', icon: Users },
  { id: 'personalize', label: 'Style', icon: Palette },
  { id: 'earn', label: 'Earn & Rewards', icon: Gift },
  { id: 'plans', label: 'Plans', icon: CreditCard },
];

export function VipDashboard(props: VipDashboardProps) {
  const { open, onClose } = props;
  const {
    user,
    isApkMode,
    verifiedTier,
    entitlement,
    error,
    clearError,
    loginWithGoogle,
    logout,
    vipPlaylists,
  } = useVip();

  const [tab, setTab] = useState<VipTabId>('overview');
  const [highlightTier, setHighlightTier] = useState<PaidVipTier | null>(null);

  const goUpgrade = (tier: PaidVipTier) => {
    setHighlightTier(tier);
    setTab('plans');
  };

  const now = Date.now();
  const hasActivePlan = verifiedTier !== 'free' && entitlement && entitlement.expiresAt > now;
  const daysLeft = hasActivePlan
    ? Math.max(1, Math.ceil((entitlement.expiresAt - now) / (24 * 60 * 60 * 1000)))
    : 0;
  const totalDays =
    hasActivePlan && entitlement.cycle === 'yearly'
      ? 365
      : hasActivePlan && entitlement.cycle === 'quarterly'
        ? 90
        : 30;
  const progressPct = hasActivePlan ? Math.min(100, Math.max(4, Math.round((daysLeft / totalDays) * 100))) : 0;

  const tierLabel =
    verifiedTier === 'free' ? 'Free' : VIP_TIERS[verifiedTier as PaidVipTier].name;

  const memberName = user?.displayName?.split(' ')[0] || (isApkMode ? 'Listener' : 'Member');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-[#09090c] text-[#f5f3ee]"
        >
          {/* Minimal 3-Zone Top Header */}
          <header className="vs-safe-top shrink-0 border-b border-white/[0.08] bg-[#09090c]/95 backdrop-blur-xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-6xl h-16 flex items-center justify-between gap-4">
              {/* Zone 1: Brand Wordmark */}
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-base sm:text-lg font-bold tracking-tight text-[#f5f3ee] whitespace-nowrap shrink-0">
                  Vs Music <span className="text-[#e5c158]">VIP</span>
                </span>
                <span className="hidden sm:inline text-xs text-[#8f8980] whitespace-nowrap shrink-0">
                  {tierLabel}
                </span>
              </div>

              {/* Zone 2: Quick Status Metadata (Desktop) */}
              <div className="hidden md:flex items-center gap-2 text-xs text-[#8f8980] whitespace-nowrap">
                <span>{isApkMode ? 'Device Mode' : user ? user.email : 'Guest'}</span>
                {hasActivePlan && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#e5c158] tabular-nums">{daysLeft}d left</span>
                  </>
                )}
              </div>

              {/* Zone 3: Action + Close */}
              <div className="flex items-center gap-2 shrink-0">
                {user?.emailVerified && user?.email?.toLowerCase() === 'vikashghanghal0@gmail.com' && (
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new Event('vs-open-release-publisher'))}
                    className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-xs font-medium text-[#f5f3ee] hover:bg-white/[0.08] cursor-pointer whitespace-nowrap"
                  >
                    Publish Update
                  </button>
                )}
                {!isApkMode &&
                  (user ? (
                    <button
                      type="button"
                      onClick={logout}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/[0.1] px-3.5 text-xs font-medium text-[#d4cfc7] hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Sign out</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={loginWithGoogle}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#e5c158] px-4 text-xs font-semibold text-[#0b0a09] hover:bg-[#f0d06e] cursor-pointer whitespace-nowrap"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      Sign In
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 w-11 rounded-xl flex items-center justify-center text-[#c9c3ba] hover:text-white hover:bg-white/[0.06] cursor-pointer transition-colors"
                  aria-label="Close VIP Lounge"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Clean Single-Line Underline Tab Bar */}
            <nav className="mx-auto max-w-6xl -mb-px flex items-center gap-1 overflow-x-auto no-scrollbar">
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`relative shrink-0 min-h-[44px] inline-flex items-center gap-2 px-3.5 text-xs sm:text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active ? 'text-[#f5f3ee]' : 'text-[#8f8980] hover:text-[#d4cfc7]'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#e5c158]' : ''}`} />
                    {t.label}
                    {active && (
                      <motion.span
                        layoutId="vipActiveTabLine"
                        className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full bg-[#e5c158]"
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </header>

          {/* Main Scrollable Content */}
          <main className="flex-1 overflow-y-auto vs-scroll px-4 sm:px-6 lg:px-8 py-6 sm:py-8 vs-safe-bottom">
            <div className="mx-auto max-w-6xl space-y-8 pb-20">
              {error && (
                <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-200">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span className="truncate">{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={clearError}
                    className="shrink-0 text-xs font-medium underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                {tab === 'overview' && (
                  <div className="space-y-8">
                    {/* Focal Editorial Hero */}
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-8 rounded-3xl border border-white/[0.08] bg-[#121016] p-6 sm:p-8 flex flex-col justify-between gap-6">
                        <div className="space-y-3 max-w-xl">
                          <p className="text-xs font-medium text-[#e5c158]">
                            {verifiedTier === 'free'
                              ? 'Vs Music Membership'
                              : `${tierLabel} · ${isApkMode ? 'Active on this phone' : 'Server verified'}`}
                          </p>
                          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#f5f3ee] leading-[1.15] [text-wrap:balance]">
                            {verifiedTier === 'free'
                              ? 'Studio-grade sound, built for everyday listening.'
                              : `Welcome back, ${memberName}.`}
                          </h1>
                          <p className="text-sm text-[#a09a90] leading-relaxed">
                            {verifiedTier === 'free'
                              ? 'Unlock 20-Band live EQ with real curve sculpting, bass boost across 8D/4D modes, smart playlists, gapless crossfade, karaoke lyrics, and exclusive dark themes.'
                              : `Everything in ${tierLabel} is ready. Fine-tune your live equalizer, discover new songs, or customize your player look.`}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setTab(verifiedTier === 'free' ? 'plans' : 'audio')}
                            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#e5c158] px-6 py-2.5 text-sm font-semibold text-[#0b0a09] hover:bg-[#f0d06e] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                          >
                            {verifiedTier === 'free' ? 'Choose a Plan' : 'Open Audio Studio'}
                            <ArrowRight className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setTab(verifiedTier === 'free' ? 'audio' : 'ai')}
                            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/[0.12] px-5 py-2.5 text-sm font-medium text-[#f5f3ee] hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
                          >
                            {verifiedTier === 'free' ? 'Preview Studio' : 'Open Smart AI'}
                          </button>
                        </div>
                      </div>

                      {/* Clean Membership Summary Card */}
                      <div className="lg:col-span-4 rounded-3xl border border-white/[0.08] bg-[#121016] p-6 flex flex-col justify-between gap-5">
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-[#8f8980]">Current status</span>
                            <span className={`text-xs font-semibold ${hasActivePlan ? 'text-emerald-300' : 'text-[#c9c3ba]'}`}>
                              {hasActivePlan ? entitlement.status : 'Free plan'}
                            </span>
                          </div>
                          <div>
                            <p className="text-2xl font-bold tracking-tight text-[#f5f3ee] tabular-nums">
                              {tierLabel}
                            </p>
                            <p className="mt-1 text-xs text-[#8f8980]">
                              {hasActivePlan
                                ? `Valid until ${new Date(entitlement.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                                : 'Upgrade anytime · ₹0 test mode available'}
                            </p>
                          </div>
                          {hasActivePlan && (
                            <div className="space-y-1.5">
                              <div className="flex justify-between text-xs text-[#9b968e] tabular-nums">
                                <span>{daysLeft} days remaining</span>
                                <span>Auto-renew {entitlement.autoRenew ? 'on' : 'off'}</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                                <div
                                  className="h-full rounded-full bg-[#e5c158] transition-all duration-300"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="pt-4 border-t border-white/[0.08] grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <p className="text-[#8f8980]">Audio Stream</p>
                            <p className="mt-0.5 font-semibold text-[#f5f3ee] tabular-nums">
                              {props.audioQuality} kbps
                            </p>
                          </div>
                          <div>
                            <p className="text-[#8f8980]">Saved Playlists</p>
                            <p className="mt-0.5 font-semibold text-[#f5f3ee] tabular-nums">
                              {vipPlaylists.length}
                            </p>
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* Real-time Now Playing Context Strip */}
                    {props.currentTrack && (
                      <section className="rounded-2xl border border-white/[0.08] bg-[#121016] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <img
                            src={props.currentTrack.artwork}
                            alt={props.currentTrack.title}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 rounded-xl object-cover shrink-0 bg-white/[0.06]"
                          />
                          <div className="min-w-0">
                            <p className="text-xs text-[#8f8980]">
                              {props.isPlaying ? 'Now playing' : 'Paused'} · {props.spatialMode === 'off' ? 'Pure HD' : `${props.spatialMode.toUpperCase()} Spatial`}
                              {props.crossfadeSec > 0 ? ` · ${props.crossfadeSec}s crossfade` : ''}
                            </p>
                            <p className="text-sm font-semibold text-[#f5f3ee] truncate">
                              {props.currentTrack.title} <span className="font-normal text-[#a09a90]">— {props.currentTrack.artist}</span>
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('audio')}
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-4 text-xs font-medium text-[#f5f3ee] hover:bg-white/[0.12] cursor-pointer whitespace-nowrap"
                        >
                          <Radio className="h-3.5 w-3.5 text-[#e5c158]" />
                          Tune Sound
                        </button>
                      </section>
                    )}

                    {/* Clean Workspace Shortcuts Grid */}
                    <section className="space-y-4">
                      <h2 className="text-sm font-semibold text-[#c9c3ba]">Inside VIP Lounge</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {[
                          {
                            title: 'Audio Studio',
                            meta: 'Silver+ · Live EQ & Hi-Res',
                            desc: '10/20-band equalizer with live response curve, bass boost, 4D/8D, crossfade and karaoke.',
                            tab: 'audio' as VipTabId,
                            icon: Sliders,
                          },
                          {
                            title: 'Smart AI Studio',
                            meta: 'Silver / Gold / Diamond',
                            desc: 'Mood curation, daily picks, voice search, playlist builder and AI Radio DJ sets.',
                            tab: 'ai' as VipTabId,
                            icon: Sparkles,
                          },
                          {
                            title: 'Library & Stats',
                            meta: 'Gold+ · Real telemetry',
                            desc: 'Top played tracks, favorite artist chart and editable private playlists.',
                            tab: 'analytics' as VipTabId,
                            icon: BarChart3,
                          },
                          {
                            title: 'Listening Rooms',
                            meta: 'Diamond · Real-time sync',
                            desc: 'Listen together with friends via room code and live chat on web.',
                            tab: 'rooms' as VipTabId,
                            icon: Users,
                          },
                          {
                            title: 'Style & Support',
                            meta: 'Gold+ · Personalize',
                            desc: 'Obsidian Gold & Amethyst themes, in-app icons, player backgrounds and help desk.',
                            tab: 'personalize' as VipTabId,
                            icon: Palette,
                          },
                          {
                            title: 'Plans & Billing',
                            meta: 'Manage membership',
                            desc: 'Switch Silver, Gold or Diamond, manage auto-renewal and view receipts.',
                            tab: 'plans' as VipTabId,
                            icon: CreditCard,
                          },
                        ].map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.title}
                              type="button"
                              onClick={() => setTab(item.tab)}
                              className="group rounded-2xl border border-white/[0.08] bg-[#121016] p-5 text-left hover:border-[#e5c158]/40 transition-colors cursor-pointer flex flex-col gap-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <Icon className="h-4.5 w-4.5 text-[#e5c158]" />
                                <ArrowRight className="h-4 w-4 text-[#6f6a63] group-hover:text-[#e5c158] transition-colors" />
                              </div>
                              <div>
                                <p className="text-xs text-[#8f8980]">{item.meta}</p>
                                <h3 className="mt-1 text-base font-semibold text-[#f5f3ee]">
                                  {item.title}
                                </h3>
                                <p className="mt-1.5 text-xs text-[#a09a90] leading-relaxed">
                                  {item.desc}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {/* Tier Quick Compare (Clean Hairline Rows) */}
                    <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-semibold text-[#f5f3ee]">Compare plans</h2>
                        <button
                          type="button"
                          onClick={() => setTab('plans')}
                          className="text-xs font-medium text-[#e5c158] hover:underline cursor-pointer"
                        >
                          View all details
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:divide-x divide-white/[0.08]">
                        {(['silver', 'gold', 'diamond'] as PaidVipTier[]).map((id, i) => {
                          const t = VIP_TIERS[id];
                          return (
                            <div key={id} className={`space-y-3 ${i > 0 ? 'md:pl-6' : ''}`}>
                              <div className="flex items-baseline justify-between gap-2">
                                <h3 className="text-sm font-semibold text-[#f5f3ee]">{t.name}</h3>
                                <span className="text-sm font-bold text-[#e5c158] tabular-nums">
                                  ₹{t.pricingINR.monthly}/mo
                                </span>
                              </div>
                              <ul className="space-y-1.5">
                                {t.highlights.map((h) => (
                                  <li key={h} className="flex items-start gap-2 text-xs text-[#a09a90]">
                                    <Check className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#e5c158]" />
                                    <span>{h}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  </div>
                )}

                {tab === 'audio' && (
                  <VipAudioStudioTab
                    isPlaying={props.isPlaying}
                    audioQuality={props.audioQuality}
                    onAudioQualityChange={props.onAudioQualityChange}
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
                    apiSources={props.apiSources}
                    audioQuality={props.audioQuality}
                    onPlayQuery={(q) => {
                      props.onPlayQuery(q);
                      onClose();
                    }}
                    onPlayTrack={(track, list) => {
                      if (props.onPlayTrack) {
                        props.onPlayTrack(track, list);
                        onClose();
                      } else {
                        props.onPlayQuery(`${track.title} ${track.artist}`);
                        onClose();
                      }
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

                {tab === 'earn' && (
                  <VipEarnHubTab
                    onPlayQuery={(q) => {
                      props.onPlayQuery(q);
                      onClose();
                    }}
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
