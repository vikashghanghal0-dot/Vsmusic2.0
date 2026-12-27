import type { ThemeConfig } from '../types';
import type { PaidCycle, PaidVipTier, VipTier } from '../types/vip';

export const TIER_RANK: Record<VipTier, number> = {
  free: 0,
  silver: 1,
  gold: 2,
  diamond: 3,
};

export interface VipTierConfig {
  id: PaidVipTier;
  name: string;
  tagline: string;
  badgeColor: string;
  glowColor: string;
  gradient: string;
  pricingINR: Record<PaidCycle, number>;
  savingsNote: Record<PaidCycle, string>;
  highlights: string[];
  perks: string[];
}

export const VIP_TIERS: Record<PaidVipTier, VipTierConfig> = {
  silver: {
    id: 'silver',
    name: 'VIP Silver',
    tagline: 'Pure lossless clarity & smart AI mood curation',
    badgeColor: '#cbd5e1',
    glowColor: 'rgba(203, 213, 225, 0.35)',
    gradient: 'linear-gradient(135deg, #94a3b8 0%, #e2e8f0 50%, #64748b 100%)',
    pricingINR: { monthly: 99, quarterly: 249, yearly: 799 },
    savingsNote: { monthly: 'Flexible billing', quarterly: 'Save 16%', yearly: 'Save 33%' },
    highlights: [
      '10-Band Studio Equalizer',
      'Ad-Free Experience & Unlimited Downloads',
      'AI Mood & Daily Suggestions',
      'Hum-to-Song & Voice Search',
    ],
    perks: [
      'Ad-free uninterrupted listening',
      'Unlimited offline song saves',
      '10-Band Pro Equalizer + custom presets',
      'Bass Boost & 3D/4D/8D Surround Audio',
      'Synced Lyrics & Karaoke Mode',
      'AI Mood-Based Music Recommendations',
      'Personalized Daily Music Suggestions',
      'Voice Music Search & Hum-to-Song Search',
      'Personal Listening Statistics',
    ],
  },
  gold: {
    id: 'gold',
    name: 'VIP Gold',
    tagline: '20-Band studio audio, AI Assistant & private playlists',
    badgeColor: '#f5d77a',
    glowColor: 'rgba(212, 175, 55, 0.45)',
    gradient: 'linear-gradient(135deg, #b8860b 0%, #f5d77a 48%, #d4af37 100%)',
    pricingINR: { monthly: 199, quarterly: 499, yearly: 1499 },
    savingsNote: { monthly: 'Most popular', quarterly: 'Save 16%', yearly: 'Save 37%' },
    highlights: [
      'Everything in Silver + 20-Band EQ',
      'AI Music Assistant & AI Playlist Generator',
      'Exclusive Black & Gold VIP Themes',
      'Monthly & Yearly Reports + Private Playlists',
    ],
    perks: [
      'Everything in VIP Silver',
      '20-Band Audiophile Graphic Equalizer',
      'Crossfade & Gapless Playback Controls',
      'FLAC / Hi-Res Lossless Source Support (24-bit/192kHz when source supports)',
      'AI Music Assistant (Hinglish & English chat)',
      'AI Playlist Generator with instant cloud save',
      'Exclusive VIP Themes & Custom App Icons',
      'Unlimited Private & Custom Playlists',
      'Monthly & Yearly Listening Analytics Reports',
      'Custom Player Backgrounds & Album Art Override',
    ],
  },
  diamond: {
    id: 'diamond',
    name: 'VIP Diamond',
    tagline: 'AI Radio DJ, Live Listening Rooms & Priority Concierge',
    badgeColor: '#c4b5fd',
    glowColor: 'rgba(167, 139, 250, 0.5)',
    gradient: 'linear-gradient(135deg, #7c3aed 0%, #f5d77a 52%, #a855f7 100%)',
    pricingINR: { monthly: 399, quarterly: 999, yearly: 2999 },
    savingsNote: { monthly: 'Ultimate access', quarterly: 'Save 17%', yearly: 'Save 37%' },
    highlights: [
      'Everything in Gold + AI DJ Mode',
      'Live VIP Listening Rooms with Friends',
      'Multi-Device Cloud Synchronization',
      '24/7 Priority VIP Customer Support',
    ],
    perks: [
      'Everything in VIP Gold & Silver',
      'AI DJ Mode (Live Hinglish radio scripts + smart FX)',
      'VIP Listening Room with Friends (real-time sync + chat)',
      'Full Multi-Device Cloud Synchronization',
      'Royal Amethyst & Obsidian Gold Exclusive Themes',
      'Smart Music Discovery & Favorite Artist Radar',
      'Custom Home Screen Categories & Playback Controls',
      'Priority VIP Customer Support Desk',
    ],
  },
};

export const EXCLUSIVE_VIP_THEMES: Array<ThemeConfig & { requiredTier: PaidVipTier }> = [
  {
    id: 'vip-black-gold',
    name: 'Royal Obsidian Gold',
    requiredTier: 'gold',
    isLight: false,
    bg: '#07050a',
    bgElevated: '#130d18',
    surface: 'rgba(212, 175, 55, 0.08)',
    surfaceHover: 'rgba(212, 175, 55, 0.14)',
    surfaceSolid: '#140f17',
    border: 'rgba(245, 215, 122, 0.22)',
    borderStrong: 'rgba(245, 215, 122, 0.42)',
    text: '#fefce8',
    textSecondary: '#e5d8b8',
    muted: '#a89a7a',
    accent: '#d4af37',
    accentInk: '#090704',
    accent2: '#f5d77a',
    accentSoft: 'rgba(212, 175, 55, 0.22)',
    glow1: 'rgba(212, 175, 55, 0.34)',
    glow2: 'rgba(126, 34, 206, 0.28)',
    glow3: 'rgba(245, 215, 122, 0.18)',
    chrome: 'rgba(10, 7, 14, 0.82)',
  },
  {
    id: 'vip-amethyst',
    name: 'Imperial Amethyst',
    requiredTier: 'diamond',
    isLight: false,
    bg: '#090512',
    bgElevated: '#170c2b',
    surface: 'rgba(168, 85, 247, 0.1)',
    surfaceHover: 'rgba(168, 85, 247, 0.18)',
    surfaceSolid: '#160b27',
    border: 'rgba(196, 181, 253, 0.22)',
    borderStrong: 'rgba(245, 215, 122, 0.38)',
    text: '#faf5ff',
    textSecondary: '#ddd6fe',
    muted: '#a78bfa',
    accent: '#c084fc',
    accentInk: '#120521',
    accent2: '#f5d77a',
    accentSoft: 'rgba(192, 132, 252, 0.22)',
    glow1: 'rgba(147, 51, 234, 0.4)',
    glow2: 'rgba(212, 175, 55, 0.26)',
    glow3: 'rgba(56, 189, 248, 0.16)',
    chrome: 'rgba(14, 7, 26, 0.82)',
  },
  {
    id: 'vip-champagne-emerald',
    name: 'Obsidian Emerald VIP',
    requiredTier: 'gold',
    isLight: false,
    bg: '#040a08',
    bgElevated: '#0b1813',
    surface: 'rgba(212, 175, 55, 0.065)',
    surfaceHover: 'rgba(16, 185, 129, 0.14)',
    surfaceSolid: '#0b1511',
    border: 'rgba(212, 175, 55, 0.2)',
    borderStrong: 'rgba(52, 211, 153, 0.38)',
    text: '#f0fdf4',
    textSecondary: '#d1fae5',
    muted: '#86a897',
    accent: '#eab308',
    accentInk: '#090704',
    accent2: '#10b981',
    accentSoft: 'rgba(234, 179, 8, 0.2)',
    glow1: 'rgba(16, 185, 129, 0.28)',
    glow2: 'rgba(212, 175, 55, 0.28)',
    glow3: 'rgba(14, 165, 233, 0.14)',
    chrome: 'rgba(6, 14, 11, 0.82)',
  },
];

export const VIP_PLAYER_BACKGROUNDS = [
  { id: 'default', name: 'Studio Classic', css: 'radial-gradient(circle at 20% 20%, rgba(255,46,110,0.3), #0f070c 70%)', requiredTier: 'free' as VipTier },
  { id: 'gold-silk', name: 'Gold Silk', css: 'radial-gradient(circle at 80% 15%, rgba(212,175,55,0.42), rgba(28,13,46,0.92) 55%, #07050a 100%)', requiredTier: 'gold' as VipTier },
  { id: 'amethyst-nebula', name: 'Amethyst Nebula', css: 'radial-gradient(circle at 18% 82%, rgba(168,85,247,0.45), rgba(15,6,28,0.96) 58%, #050308 100%)', requiredTier: 'diamond' as VipTier },
  { id: 'midnight-aurora', name: 'Midnight Aurora', css: 'linear-gradient(135deg, #060918 0%, #1d1035 45%, #3b2a08 100%)', requiredTier: 'silver' as VipTier },
];

export const VIP_APP_ICONS = [
  { id: 'classic', name: 'Vs Classic', badge: 'VS', bg: 'linear-gradient(135deg, #ff2e6e, #fbbf24)', fg: '#fff', requiredTier: 'free' as VipTier },
  { id: 'gold-crown', name: '24K Crown', badge: '♛', bg: 'linear-gradient(135deg, #0b080e, #2b1d07)', fg: '#f5d77a', requiredTier: 'gold' as VipTier },
  { id: 'diamond-aura', name: 'Diamond Aura', badge: '◆', bg: 'linear-gradient(135deg, #1b0b32, #4c1d95)', fg: '#fde68a', requiredTier: 'diamond' as VipTier },
  { id: 'silver-studio', name: 'Brushed Silver', badge: 'HD', bg: 'linear-gradient(135deg, #1e293b, #64748b)', fg: '#f8fafc', requiredTier: 'silver' as VipTier },
];

export const EQ_10_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;
export const EQ_10_LABELS = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'] as const;

export const EQ_20_FREQUENCIES = [
  25, 31, 40, 50, 63, 80, 100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 8000, 10000, 12500, 16000,
] as const;
export const EQ_20_LABELS = [
  '25', '31', '40', '50', '63', '80', '100', '160', '250', '400', '630', '1K', '1.6K', '2.5K', '4K', '6.3K', '8K', '10K', '12.5K', '16K',
] as const;

export const VIP_EQ_PRESETS: Array<{ id: string; name: string; gains20: number[] }> = [
  { id: 'flat', name: 'Studio Flat', gains20: Array(20).fill(0) },
  {
    id: 'hi-res-gold',
    name: 'Hi-Res Gold',
    gains20: [3, 3.5, 4, 3, 2, 1.5, 1, 0, -0.5, 0, 0.5, 1, 1.5, 2.5, 3, 3.5, 4, 4, 3.5, 3],
  },
  {
    id: 'sub-bass',
    name: 'Sub-Bass King',
    gains20: [8, 8, 7.5, 7, 6, 5, 3.5, 2, 0.5, 0, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 2, 1.5, 1],
  },
  {
    id: 'bollywood-vocal',
    name: 'Vocal Velvet',
    gains20: [-2, -1.5, -1, 0, 0.5, 1, 1.5, 2, 2.5, 3.5, 4, 4.5, 4.5, 4, 3.5, 2.5, 2, 1.5, 1, 0.5],
  },
  {
    id: 'club-diamond',
    name: 'Club 8D Punch',
    gains20: [6.5, 6, 5.5, 4.5, 3, 1.5, 0, -1, -1.5, -1, 0, 1, 2.5, 3.5, 4.5, 5, 5.5, 5, 4.5, 4],
  },
  {
    id: 'night-lofi',
    name: 'Midnight Lo-Fi',
    gains20: [4, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5, 0, -0.5, -1, -1.5, -2.5, -3.5, -4, -4.5, -5, -5.5, -6],
  },
];

export const FEATURE_GATES: Record<string, PaidVipTier> = {
  eq10: 'silver',
  moodAi: 'silver',
  dailyAi: 'silver',
  humSearch: 'silver',
  voiceSearch: 'silver',
  karaoke: 'silver',
  eq20: 'gold',
  crossfade: 'gold',
  flacMode: 'gold',
  aiAssistant: 'gold',
  aiPlaylist: 'gold',
  vipThemes: 'gold',
  customIcons: 'gold',
  reports: 'gold',
  privatePlaylists: 'gold',
  aiDj: 'diamond',
  listeningRooms: 'diamond',
  prioritySupport: 'diamond',
  multiDeviceSync: 'diamond',
};

export function hasRequiredTier(current: VipTier, required: VipTier): boolean {
  return TIER_RANK[current] >= TIER_RANK[required];
}
