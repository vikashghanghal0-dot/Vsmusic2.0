import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  getFreshIdToken,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from '../lib/firebase';
import { hasRequiredTier } from '../constants/vip';
import { audioEngine } from '../services/audioEngine';
import type {
  PaidCycle,
  PaidVipTier,
  PaymentRecordDoc,
  SupportTicketDoc,
  VipEntitlement,
  VipPlaylistDoc,
  VipPlaylistTrack,
  VipTier,
  VipUserProfile,
} from '../types/vip';

interface VipContextValue {
  user: User | null;
  authReady: boolean;
  loading: boolean;
  profile: VipUserProfile | null;
  entitlement: VipEntitlement | null;
  verifiedTier: VipTier;
  signedToken: string;
  payments: PaymentRecordDoc[];
  vipPlaylists: VipPlaylistDoc[];
  supportTickets: SupportTicketDoc[];
  error: string | null;
  clearError: () => void;
  isApkMode: boolean;
  rewardPassUntil: number;
  grantRewardPass24h: () => void;
  hasTier: (minTier: VipTier) => boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  activatePlan: (
    tier: PaidVipTier,
    cycle: PaidCycle,
    autoRenew?: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleAutoRenew: (next: boolean) => Promise<boolean>;
  restorePurchases: () => Promise<{ ok: boolean; message: string }>;
  savePreferences: (patch: Partial<VipUserProfile>) => Promise<void>;
  createVipPlaylist: (input: {
    name: string;
    description?: string;
    isPrivate: boolean;
    isAiGenerated?: boolean;
    moodTag?: string;
    tracks: VipPlaylistTrack[];
  }) => Promise<VipPlaylistDoc | null>;
  deleteVipPlaylist: (playlistId: string) => Promise<void>;
  addTrackToVipPlaylist: (playlistId: string, track: VipPlaylistTrack) => Promise<boolean>;
  removeTrackFromVipPlaylist: (playlistId: string, trackId: string) => Promise<boolean>;
  submitSupportTicket: (subject: string, message: string) => Promise<boolean>;
  callAiApi: <T>(endpoint: string, body: Record<string, unknown>) => Promise<T>;
  refreshUserData: () => Promise<void>;
  incrementCloudStats: (minutesDelta: number, trackPlayed?: boolean) => Promise<void>;
}

const VipContext = createContext<VipContextValue | null>(null);

const FREE_ENTITLEMENT = (uid: string): VipEntitlement => ({
  uid,
  tier: 'free',
  cycle: 'none',
  status: 'inactive',
  expiresAt: 0,
  autoRenew: false,
  txRef: '',
  iat: Date.now(),
});

const APK_VIP_STORAGE_KEY = 'vs_apk_vip_state_v1';
const REWARD_PASS_KEY = 'vs_reward_pass_until_v1';

const APK_CYCLE_MS: Record<PaidCycle, number> = {
  monthly: 30 * 24 * 60 * 60 * 1000,
  quarterly: 90 * 24 * 60 * 60 * 1000,
  yearly: 365 * 24 * 60 * 60 * 1000,
};

const APK_PRICE_INR: Record<PaidVipTier, Record<PaidCycle, number>> = {
  silver: { monthly: 99, quarterly: 249, yearly: 799 },
  gold: { monthly: 199, quarterly: 499, yearly: 1499 },
  diamond: { monthly: 399, quarterly: 999, yearly: 2999 },
};

function detectNativeApk(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

async function safeReadJson<T>(res: Response): Promise<T | null> {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface ApkVipStore {
  entitlement: VipEntitlement;
  payments: PaymentRecordDoc[];
  vipPlaylists: VipPlaylistDoc[];
  supportTickets: SupportTicketDoc[];
  profile: Partial<VipUserProfile>;
}

function readApkStore(): ApkVipStore | null {
  try {
    const raw = localStorage.getItem(APK_VIP_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ApkVipStore) : null;
  } catch {
    return null;
  }
}

function writeApkStore(store: ApkVipStore): void {
  try {
    localStorage.setItem(APK_VIP_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export function VipProvider({ children }: { children: ReactNode }) {
  const isApkMode = useMemo(() => detectNativeApk(), []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<VipUserProfile | null>(null);
  const [entitlement, setEntitlement] = useState<VipEntitlement | null>(null);
  const [signedToken, setSignedToken] = useState('');
  const [payments, setPayments] = useState<PaymentRecordDoc[]>([]);
  const [vipPlaylists, setVipPlaylists] = useState<VipPlaylistDoc[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicketDoc[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [rewardPassUntil, setRewardPassUntil] = useState<number>(() => {
    try {
      const val = Number(localStorage.getItem(REWARD_PASS_KEY) || 0);
      return Number.isFinite(val) && val > Date.now() ? val : 0;
    } catch {
      return 0;
    }
  });

  const grantRewardPass24h = useCallback(() => {
    const until = Date.now() + 24 * 60 * 60 * 1000;
    setRewardPassUntil(until);
    try {
      localStorage.setItem(REWARD_PASS_KEY, String(until));
    } catch {
      // ignore
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  // Verified tier comes EXCLUSIVELY from server-signed entitlement verification (or active APK test mode)
  const paidTier: VipTier = useMemo(() => {
    if (!entitlement || entitlement.tier === 'free') return 'free';
    if (entitlement.expiresAt <= Date.now()) return 'free';
    if (entitlement.status !== 'active' && entitlement.status !== 'cancelled') return 'free';
    return entitlement.tier;
  }, [entitlement]);

  const verifiedTier: VipTier = useMemo(() => {
    if (paidTier !== 'free') return paidTier;
    if (rewardPassUntil > Date.now()) return 'silver';
    return 'free';
  }, [paidTier, rewardPassUntil]);

  const hasTier = useCallback(
    (minTier: VipTier) => hasRequiredTier(verifiedTier, minTier),
    [verifiedTier],
  );

  // Auto-apply saved VIP EQ profile once verified tier unlocks Silver+
  useEffect(() => {
    if (!hasRequiredTier(verifiedTier, 'silver')) return;
    if (Array.isArray(profile?.eqGains20) && profile.eqGains20.length === 20) {
      audioEngine.setProEQGains20(profile.eqGains20);
    }
  }, [verifiedTier, profile?.eqGains20]);

  // One-time Firestore reachability check
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
  }, []);

  // Load saved local VIP test state immediately inside Android APK
  useEffect(() => {
    if (!isApkMode) return;
    const saved = readApkStore();
    if (saved) {
      setEntitlement(saved.entitlement);
      setPayments(saved.payments || []);
      setVipPlaylists(saved.vipPlaylists || []);
      setSupportTickets(saved.supportTickets || []);
      if (saved.profile) {
        setProfile(saved.profile as VipUserProfile);
      }
    }
    setAuthReady(true);
  }, [isApkMode]);

  const verifyTokenOnServer = useCallback(async (uid: string, token: string): Promise<VipEntitlement> => {
    if (!token || isApkMode) return FREE_ENTITLEMENT(uid);
    const idToken = await getFreshIdToken();
    if (!idToken) return FREE_ENTITLEMENT(uid);
    try {
      const res = await fetch('/api/vip/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
          'X-VIP-Token': token,
        },
        body: JSON.stringify({ signedToken: token }),
      });
      if (!res.ok) return FREE_ENTITLEMENT(uid);
      const data = await safeReadJson<{ valid: boolean; entitlement: VipEntitlement }>(res);
      if (!data || !data.valid) return FREE_ENTITLEMENT(uid);
      return data.entitlement;
    } catch {
      return FREE_ENTITLEMENT(uid);
    }
  }, [isApkMode]);

  const loadUserCloudState = useCallback(
    async (firebaseUser: User) => {
      setLoading(true);
      setError(null);
      const uid = firebaseUser.uid;
      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        let loadedProfile: VipUserProfile;

        if (!snap.exists()) {
          const initial: VipUserProfile = {
            uid,
            displayName: (firebaseUser.displayName || 'Vs Member').slice(0, 100),
            email: (firebaseUser.email || '').slice(0, 200),
            tier: 'free',
            planCycle: 'none',
            status: 'inactive',
            expiresAt: 0,
            autoRenew: false,
            signedToken: '',
            customThemeId: 'crimson-glass',
            customAppIcon: 'classic',
            playerBgPreset: 'default',
            crossfadeSec: 0,
            gapless: true,
            karaokeEnabled: false,
            customCategories: ['Trending', 'Late Night', 'Gym Bass'],
            favArtists: [],
            eqPresetName: 'Studio Flat',
            eqBandsCount: 5,
            eqGains20: Array(20).fill(0),
            totalListeningMinutes: 0,
            totalTracksPlayed: 0,
          };
          await setDoc(userRef, {
            ...initial,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          loadedProfile = initial;
        } else {
          loadedProfile = snap.data() as VipUserProfile;
        }

        setProfile(loadedProfile);
        const candidateToken = loadedProfile.signedToken || '';
        const verified = await verifyTokenOnServer(uid, candidateToken);
        setEntitlement(verified);
        setSignedToken(verified.tier === 'free' ? '' : candidateToken);

        // Fetch bounded owner-scoped subcollections in parallel (matches hardened firestore.rules without composite index errors)
        const [payRes, plRes, ticketRes] = await Promise.allSettled([
          getDocs(query(collection(db, 'users', uid, 'payments'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'users', uid, 'playlists'), where('ownerId', '==', uid), limit(50))),
          getDocs(query(collection(db, 'users', uid, 'supportTickets'), where('ownerId', '==', uid), limit(25))),
        ]);

        const byNewest = <T extends { createdAt?: { seconds?: number } }>(arr: T[]) =>
          [...arr].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

        if (payRes.status === 'fulfilled') {
          setPayments(
            byNewest(payRes.value.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecordDoc, 'id'>) }))),
          );
        }
        if (plRes.status === 'fulfilled') {
          setVipPlaylists(
            byNewest(plRes.value.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VipPlaylistDoc, 'id'>) }))),
          );
        }
        if (ticketRes.status === 'fulfilled') {
          setSupportTickets(
            byNewest(ticketRes.value.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicketDoc, 'id'>) }))),
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load VIP account data.';
        setError(msg);
        console.warn(`[VipContext] ${OperationType.GET} failed:`, msg);
        setEntitlement(FREE_ENTITLEMENT(uid));
      } finally {
        setLoading(false);
      }
    },
    [verifyTokenOnServer],
  );

  useEffect(() => {
    if (isApkMode) return;
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        await loadUserCloudState(u);
      } else {
        setProfile(null);
        setEntitlement(null);
        setSignedToken('');
        setPayments([]);
        setVipPlaylists([]);
        setSupportTickets([]);
      }
    });
    return () => unsub();
  }, [isApkMode, loadUserCloudState]);

  const loginWithGoogle = useCallback(async () => {
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setError(msg);
    }
  }, []);

  const logout = useCallback(async () => {
    setError(null);
    await signOutUser();
  }, []);

  const activatePlan = useCallback(
    async (
      tier: PaidVipTier,
      cycle: PaidCycle,
      autoRenew = true,
    ): Promise<{ ok: boolean; error?: string }> => {
      // On standalone Android APK (no Node backend & Google Sign-In restricted in WebView),
      // unlock device-side VIP features cleanly in local APK Test Mode.
      if (isApkMode) {
        const now = Date.now();
        const txRef = `VSM-APK-${now.toString(36).toUpperCase()}`;
        const localEnt: VipEntitlement = {
          uid: 'apk-device',
          tier,
          cycle,
          status: 'active',
          expiresAt: now + APK_CYCLE_MS[cycle],
          autoRenew,
          txRef,
          iat: now,
        };
        const payRow: PaymentRecordDoc = {
          id: txRef,
          ownerId: 'apk-device',
          planTier: tier,
          cycle,
          amountINR: APK_PRICE_INR[tier][cycle],
          currency: 'INR',
          status: 'completed',
          txRef,
          expiresAt: localEnt.expiresAt,
          note: 'APK Local Test Mode (no real money charged)',
          createdAt: { seconds: Math.floor(now / 1000) },
        };
        const nextPayments = [payRow, ...payments].slice(0, 30);
        const nextProfile: Partial<VipUserProfile> = {
          ...(profile || {}),
          uid: 'apk-device',
          tier,
          planCycle: cycle,
          status: 'active',
          expiresAt: localEnt.expiresAt,
          autoRenew,
        };
        setEntitlement(localEnt);
        setPayments(nextPayments);
        setProfile(nextProfile as VipUserProfile);
        writeApkStore({
          entitlement: localEnt,
          payments: nextPayments,
          vipPlaylists,
          supportTickets,
          profile: nextProfile,
        });
        return { ok: true };
      }

      if (!user) {
        const msg = 'Please sign in with Google first to activate VIP.';
        setError(msg);
        return { ok: false, error: msg };
      }
      setLoading(true);
      setError(null);
      try {
        const idToken = await getFreshIdToken();
        if (!idToken) throw new Error('Could not verify your login session. Please sign in again.');

        const res = await fetch('/api/vip/activate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ tier, cycle, autoRenew, currentToken: signedToken }),
        });

        const data = await safeReadJson<{
          error?: string;
          entitlement?: VipEntitlement;
          signedToken?: string;
          paymentRecord?: Omit<PaymentRecordDoc, 'id' | 'createdAt'>;
        }>(res);

        if (!res.ok || !data || !data.entitlement || !data.signedToken || !data.paymentRecord) {
          throw new Error(data?.error || 'VIP server unavailable right now. Please try again.');
        }

        // Set server-verified entitlement immediately once server signs the token
        setEntitlement(data.entitlement);
        setSignedToken(data.signedToken);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                tier: data.entitlement!.tier,
                planCycle: data.entitlement!.cycle,
                status: data.entitlement!.status,
                expiresAt: data.entitlement!.expiresAt,
                autoRenew: data.entitlement!.autoRenew,
                signedToken: data.signedToken,
              }
            : prev,
        );

        // Persist synced metadata + immutable payment receipt in Firestore
        const userRef = doc(db, 'users', user.uid);
        await setDoc(
          userRef,
          {
            uid: user.uid,
            tier: data.entitlement.tier,
            planCycle: data.entitlement.cycle,
            status: data.entitlement.status,
            expiresAt: data.entitlement.expiresAt,
            autoRenew: data.entitlement.autoRenew,
            signedToken: data.signedToken,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ).catch(() => {});

        try {
          await addDoc(collection(db, 'users', user.uid, 'payments'), {
            ...data.paymentRecord,
            createdAt: serverTimestamp(),
          });
          const paySnap = await getDocs(
            query(collection(db, 'users', user.uid, 'payments'), where('ownerId', '==', user.uid), limit(30)),
          );
          const rows = paySnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecordDoc, 'id'>) }))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
          setPayments(rows);
        } catch {
          // Receipt refresh is non-fatal when server entitlement already succeeded
          setPayments((prev) => [
            { id: data.paymentRecord!.txRef, ...data.paymentRecord!, createdAt: { seconds: Math.floor(Date.now() / 1000) } },
            ...prev,
          ]);
        }
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Subscription activation failed.';
        setError(msg);
        return { ok: false, error: msg };
      } finally {
        setLoading(false);
      }
    },
    [isApkMode, user, signedToken, payments, profile, vipPlaylists, supportTickets],
  );

  const toggleAutoRenew = useCallback(
    async (next: boolean): Promise<boolean> => {
      if (isApkMode && entitlement) {
        const updated: VipEntitlement = {
          ...entitlement,
          autoRenew: next,
          status: next ? 'active' : 'cancelled',
        };
        setEntitlement(updated);
        writeApkStore({
          entitlement: updated,
          payments,
          vipPlaylists,
          supportTickets,
          profile: profile || {},
        });
        return true;
      }
      if (!user || !signedToken) return false;
      setError(null);
      try {
        const idToken = await getFreshIdToken();
        if (!idToken) throw new Error('Session expired.');
        const res = await fetch('/api/vip/auto-renew', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
            'X-VIP-Token': signedToken,
          },
          body: JSON.stringify({ autoRenew: next }),
        });
        const data = await safeReadJson<{
          error?: string;
          entitlement?: VipEntitlement;
          signedToken?: string;
        }>(res);
        if (!res.ok || !data?.entitlement || !data?.signedToken) {
          throw new Error(data?.error || 'Could not update auto-renewal.');
        }

        await updateDoc(doc(db, 'users', user.uid), {
          tier: data.entitlement.tier,
          planCycle: data.entitlement.cycle,
          status: data.entitlement.status,
          expiresAt: data.entitlement.expiresAt,
          autoRenew: data.entitlement.autoRenew,
          signedToken: data.signedToken,
          updatedAt: serverTimestamp(),
        });

        setEntitlement(data.entitlement);
        setSignedToken(data.signedToken);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Auto-renewal update failed.');
        return false;
      }
    },
    [isApkMode, entitlement, payments, vipPlaylists, supportTickets, profile, user, signedToken],
  );

  const restorePurchases = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (isApkMode) {
      const saved = readApkStore();
      if (!saved || saved.entitlement.tier === 'free' || saved.entitlement.expiresAt <= Date.now()) {
        return { ok: false, message: 'No active APK VIP plan found on this device.' };
      }
      setEntitlement(saved.entitlement);
      setPayments(saved.payments || []);
      return { ok: true, message: `Restored ${saved.entitlement.tier.toUpperCase()} VIP on this device!` };
    }
    if (!user) return { ok: false, message: 'Sign in with Google first to restore purchases.' };
    try {
      const snap = await getDoc(doc(db, 'users', user.uid));
      const token = (snap.data() as VipUserProfile | undefined)?.signedToken || signedToken;
      if (!token) {
        return { ok: false, message: 'No active VIP subscription found on this account.' };
      }
      const idToken = await getFreshIdToken();
      if (!idToken) return { ok: false, message: 'Please sign in again.' };

      const res = await fetch('/api/vip/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
          'X-VIP-Token': token,
        },
        body: JSON.stringify({ signedToken: token }),
      });
      const data = await safeReadJson<{
        restored: boolean;
        message?: string;
        entitlement?: VipEntitlement;
        signedToken?: string;
      }>(res);
      if (!data?.restored || !data?.entitlement || !data?.signedToken) {
        return { ok: false, message: data?.message || 'No valid purchase could be restored.' };
      }
      setEntitlement(data.entitlement);
      setSignedToken(data.signedToken);
      return { ok: true, message: `Restored ${data.entitlement.tier.toUpperCase()} VIP membership!` };
    } catch {
      return { ok: false, message: 'Unable to contact verification server right now.' };
    }
  }, [isApkMode, user, signedToken]);

  const savePreferences = useCallback(
    async (patch: Partial<VipUserProfile>) => {
      if (isApkMode) {
        const nextProfile = { ...(profile || {}), ...patch };
        setProfile(nextProfile as VipUserProfile);
        if (entitlement) {
          writeApkStore({
            entitlement,
            payments,
            vipPlaylists,
            supportTickets,
            profile: nextProfile,
          });
        }
        return;
      }
      if (!user) return;
      const allowedKeys: Array<keyof VipUserProfile> = [
        'displayName',
        'customThemeId',
        'customAppIcon',
        'playerBgPreset',
        'crossfadeSec',
        'gapless',
        'karaokeEnabled',
        'customCategories',
        'favArtists',
        'eqPresetName',
        'eqBandsCount',
        'eqGains20',
        'totalListeningMinutes',
        'totalTracksPlayed',
      ];
      const safePatch: Record<string, unknown> = {};
      for (const k of allowedKeys) {
        if (k in patch && patch[k] !== undefined) {
          safePatch[k] = patch[k];
        }
      }
      if (Object.keys(safePatch).length === 0) return;

      setProfile((prev) => (prev ? { ...prev, ...(safePatch as Partial<VipUserProfile>) } : prev));
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...safePatch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to sync preferences.');
      }
    },
    [isApkMode, user, profile, entitlement, payments, vipPlaylists, supportTickets],
  );

  const createVipPlaylist = useCallback(
    async (input: {
      name: string;
      description?: string;
      isPrivate: boolean;
      isAiGenerated?: boolean;
      moodTag?: string;
      tracks: VipPlaylistTrack[];
    }): Promise<VipPlaylistDoc | null> => {
      if (isApkMode) {
        const created: VipPlaylistDoc = {
          id: `apk-pl-${Date.now()}`,
          ownerId: 'apk-device',
          name: input.name.trim().slice(0, 80) || 'VIP Playlist',
          description: (input.description || '').slice(0, 240),
          isPrivate: Boolean(input.isPrivate),
          isAiGenerated: Boolean(input.isAiGenerated),
          moodTag: (input.moodTag || 'VIP').slice(0, 40),
          tracks: input.tracks.slice(0, 100),
        };
        const nextPls = [created, ...vipPlaylists];
        setVipPlaylists(nextPls);
        if (entitlement) {
          writeApkStore({
            entitlement,
            payments,
            vipPlaylists: nextPls,
            supportTickets,
            profile: profile || {},
          });
        }
        return created;
      }
      if (!user) {
        setError('Sign in with Google to save cloud playlists.');
        return null;
      }
      try {
        const payload = {
          ownerId: user.uid,
          name: input.name.trim().slice(0, 80) || 'VIP Playlist',
          description: (input.description || '').slice(0, 240),
          isPrivate: Boolean(input.isPrivate),
          isAiGenerated: Boolean(input.isAiGenerated),
          moodTag: (input.moodTag || 'VIP').slice(0, 40),
          tracks: input.tracks.slice(0, 100),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        const ref = await addDoc(collection(db, 'users', user.uid, 'playlists'), payload);
        const created: VipPlaylistDoc = {
          id: ref.id,
          ownerId: payload.ownerId,
          name: payload.name,
          description: payload.description,
          isPrivate: payload.isPrivate,
          isAiGenerated: payload.isAiGenerated,
          moodTag: payload.moodTag,
          tracks: payload.tracks,
        };
        setVipPlaylists((prev) => [created, ...prev]);
        return created;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not save playlist.');
        return null;
      }
    },
    [isApkMode, user, vipPlaylists, entitlement, payments, supportTickets, profile],
  );

  const deleteVipPlaylist = useCallback(
    async (playlistId: string) => {
      if (isApkMode) {
        const nextPls = vipPlaylists.filter((p) => p.id !== playlistId);
        setVipPlaylists(nextPls);
        if (entitlement) {
          writeApkStore({
            entitlement,
            payments,
            vipPlaylists: nextPls,
            supportTickets,
            profile: profile || {},
          });
        }
        return;
      }
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'playlists', playlistId));
        setVipPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not delete playlist.');
      }
    },
    [isApkMode, user, vipPlaylists, entitlement, payments, supportTickets, profile],
  );

  const addTrackToVipPlaylist = useCallback(
    async (playlistId: string, track: VipPlaylistTrack): Promise<boolean> => {
      const target = vipPlaylists.find((p) => p.id === playlistId);
      if (!target) return false;
      if (target.tracks.some((t) => t.id === track.id)) return true;
      const nextTracks = [...target.tracks, track].slice(0, 100);
      const nextPls = vipPlaylists.map((p) =>
        p.id === playlistId ? { ...p, tracks: nextTracks } : p,
      );
      if (isApkMode) {
        setVipPlaylists(nextPls);
        if (entitlement) {
          writeApkStore({
            entitlement,
            payments,
            vipPlaylists: nextPls,
            supportTickets,
            profile: profile || {},
          });
        }
        return true;
      }
      if (!user) return false;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'playlists', playlistId), {
          tracks: nextTracks,
          updatedAt: serverTimestamp(),
        });
        setVipPlaylists(nextPls);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not update playlist.');
        return false;
      }
    },
    [isApkMode, user, vipPlaylists, entitlement, payments, supportTickets, profile],
  );

  const removeTrackFromVipPlaylist = useCallback(
    async (playlistId: string, trackId: string): Promise<boolean> => {
      const target = vipPlaylists.find((p) => p.id === playlistId);
      if (!target) return false;
      const nextTracks = target.tracks.filter((t) => t.id !== trackId);
      const nextPls = vipPlaylists.map((p) =>
        p.id === playlistId ? { ...p, tracks: nextTracks } : p,
      );
      if (isApkMode) {
        setVipPlaylists(nextPls);
        if (entitlement) {
          writeApkStore({
            entitlement,
            payments,
            vipPlaylists: nextPls,
            supportTickets,
            profile: profile || {},
          });
        }
        return true;
      }
      if (!user) return false;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'playlists', playlistId), {
          tracks: nextTracks,
          updatedAt: serverTimestamp(),
        });
        setVipPlaylists(nextPls);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not update playlist.');
        return false;
      }
    },
    [isApkMode, user, vipPlaylists, entitlement, payments, supportTickets, profile],
  );

  const submitSupportTicket = useCallback(
    async (subject: string, message: string): Promise<boolean> => {
      if (isApkMode) {
        const localTicket: SupportTicketDoc = {
          id: `apk-tk-${Date.now()}`,
          ownerId: 'apk-device',
          subject: subject.trim().slice(0, 120),
          message: message.trim().slice(0, 1200),
          tier: verifiedTier,
          status: verifiedTier === 'gold' || verifiedTier === 'diamond' ? 'priority' : 'open',
        };
        const nextTickets = [localTicket, ...supportTickets];
        setSupportTickets(nextTickets);
        if (entitlement) {
          writeApkStore({
            entitlement,
            payments,
            vipPlaylists,
            supportTickets: nextTickets,
            profile: profile || {},
          });
        }
        return true;
      }
      if (!user) {
        setError('Sign in with Google to submit a VIP support ticket.');
        return false;
      }
      try {
        const isPriority = verifiedTier === 'gold' || verifiedTier === 'diamond';
        const status = isPriority ? 'priority' : 'open';
        const ref = await addDoc(collection(db, 'users', user.uid, 'supportTickets'), {
          ownerId: user.uid,
          subject: subject.trim().slice(0, 120),
          message: message.trim().slice(0, 1200),
          tier: verifiedTier,
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSupportTickets((prev) => [
          {
            id: ref.id,
            ownerId: user.uid,
            subject: subject.trim(),
            message: message.trim(),
            tier: verifiedTier,
            status,
          },
          ...prev,
        ]);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to submit support ticket.');
        return false;
      }
    },
    [isApkMode, user, verifiedTier, supportTickets, entitlement, payments, vipPlaylists, profile],
  );

  const callAiApi = useCallback(
    async <T,>(endpoint: string, body: Record<string, unknown>): Promise<T> => {
      if (isApkMode) {
        throw new Error(
          'AI Studio (Gemini server) APK ke andar offline available nahi hai. AI features use karne ke liye web app link (ais-pre...) browser me kholein.',
        );
      }
      if (!user) throw new Error('Please sign in with Google to use AI Studio.');
      const idToken = await getFreshIdToken();
      if (!idToken) throw new Error('Session expired. Please sign in again.');

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
          'X-VIP-Token': signedToken,
        },
        body: JSON.stringify({ ...body, vipToken: signedToken }),
      });

      const data = await safeReadJson<{ error?: string } & T>(res);
      if (!res.ok || !data) {
        throw new Error(data?.error || `AI request failed (${res.status}).`);
      }
      return data;
    },
    [isApkMode, user, signedToken],
  );

  const incrementCloudStats = useCallback(
    async (minutesDelta: number, trackPlayed = false) => {
      if (!user || !profile) return;
      const nextMins = Math.round(((profile.totalListeningMinutes || 0) + minutesDelta) * 10) / 10;
      const nextTracks = (profile.totalTracksPlayed || 0) + (trackPlayed ? 1 : 0);
      await savePreferences({
        totalListeningMinutes: nextMins,
        totalTracksPlayed: nextTracks,
      });
    },
    [user, profile, savePreferences],
  );

  const refreshUserData = useCallback(async () => {
    if (user) await loadUserCloudState(user);
  }, [user, loadUserCloudState]);

  const value: VipContextValue = {
    user,
    authReady,
    loading,
    profile,
    entitlement,
    verifiedTier,
    signedToken,
    payments,
    vipPlaylists,
    supportTickets,
    error,
    clearError,
    isApkMode,
    rewardPassUntil,
    grantRewardPass24h,
    hasTier,
    loginWithGoogle,
    logout,
    activatePlan,
    toggleAutoRenew,
    restorePurchases,
    savePreferences,
    createVipPlaylist,
    deleteVipPlaylist,
    addTrackToVipPlaylist,
    removeTrackFromVipPlaylist,
    submitSupportTicket,
    callAiApi,
    refreshUserData,
    incrementCloudStats,
  };

  return <VipContext.Provider value={value}>{children}</VipContext.Provider>;
}

export function useVip(): VipContextValue {
  const ctx = useContext(VipContext);
  if (!ctx) throw new Error('useVip must be used within VipProvider');
  return ctx;
}
