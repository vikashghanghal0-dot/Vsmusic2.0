export type VipTier = 'free' | 'silver' | 'gold' | 'diamond';
export type PaidVipTier = 'silver' | 'gold' | 'diamond';
export type PlanCycle = 'none' | 'monthly' | 'quarterly' | 'yearly';
export type PaidCycle = 'monthly' | 'quarterly' | 'yearly';
export type SubscriptionStatus = 'inactive' | 'active' | 'cancelled' | 'expired';

export interface VipEntitlement {
  uid: string;
  tier: VipTier;
  cycle: PlanCycle;
  status: SubscriptionStatus;
  expiresAt: number;
  autoRenew: boolean;
  txRef: string;
  iat: number;
}

export interface VipUserProfile {
  uid: string;
  displayName?: string;
  email?: string;
  tier: VipTier;
  planCycle: PlanCycle;
  status: SubscriptionStatus;
  expiresAt: number;
  autoRenew: boolean;
  signedToken?: string;
  customThemeId?: string;
  customAppIcon?: string;
  playerBgPreset?: string;
  crossfadeSec?: number;
  gapless?: boolean;
  karaokeEnabled?: boolean;
  customCategories?: string[];
  favArtists?: string[];
  eqPresetName?: string;
  eqBandsCount?: 5 | 10 | 20;
  eqGains20?: number[];
  totalListeningMinutes?: number;
  totalTracksPlayed?: number;
}

export interface PaymentRecordDoc {
  id: string;
  ownerId: string;
  planTier: PaidVipTier;
  cycle: PaidCycle;
  amountINR: number;
  currency: 'INR';
  status: 'completed' | 'upgraded' | 'downgraded' | 'restored';
  txRef: string;
  expiresAt: number;
  note?: string;
  createdAt?: { seconds: number };
}

export interface VipPlaylistTrack {
  id: string;
  title: string;
  artist: string;
  artwork?: string;
  streamUrl?: string;
  duration?: number;
}

export interface VipPlaylistDoc {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  isPrivate: boolean;
  isAiGenerated: boolean;
  moodTag?: string;
  tracks: VipPlaylistTrack[];
  createdAt?: { seconds: number };
}

export interface SupportTicketDoc {
  id: string;
  ownerId: string;
  subject: string;
  message: string;
  tier: VipTier;
  status: 'open' | 'priority' | 'resolved';
  createdAt?: { seconds: number };
}

export interface ListeningRoomDoc {
  id: string;
  code: string;
  name: string;
  hostUid: string;
  hostName: string;
  currentTrackTitle?: string;
  currentTrackArtist?: string;
  currentTrackArtwork?: string;
  currentTrackUrl?: string;
  isPlaying: boolean;
  positionSec: number;
  status: 'live' | 'closed';
}

export interface RoomMessageDoc {
  id: string;
  roomId: string;
  senderUid: string;
  senderName: string;
  text: string;
  createdAt?: { seconds: number };
}

export interface AiTrackSuggestion {
  title: string;
  artist: string;
  reason?: string;
  confidence?: string;
  transitionNote?: string;
  searchQuery: string;
}

export type VipTabId =
  | 'overview'
  | 'audio'
  | 'ai'
  | 'analytics'
  | 'rooms'
  | 'personalize'
  | 'earn'
  | 'plans';
