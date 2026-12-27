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
  hasTier: (minTier: VipTier) => boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  activatePlan: (tier: PaidVipTier, cycle: PaidCycle, autoRenew?: boolean) => Promise<boolean>;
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

export function VipProvider({ children }: { children: ReactNode }) {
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

  const clearError = useCallback(() => setError(null), []);

  // Verified tier comes EXCLUSIVELY from server-signed entitlement verification!
  const verifiedTier: VipTier = useMemo(() => {
    if (!entitlement || entitlement.tier === 'free') return 'free';
    if (entitlement.expiresAt <= Date.now()) return 'free';
    if (entitlement.status !== 'active' && entitlement.status !== 'cancelled') return 'free';
    return entitlement.tier;
  }, [entitlement]);

  const hasTier = useCallback(
    (minTier: VipTier) => hasRequiredTier(verifiedTier, minTier),
    [verifiedTier],
  );

  // One-time Firestore reachability check
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
  }, []);

  const verifyTokenOnServer = useCallback(async (uid: string, token: string): Promise<VipEntitlement> => {
    if (!token) return FREE_ENTITLEMENT(uid);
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
      const data = (await res.json()) as { valid: boolean; entitlement: VipEntitlement };
      if (!data.valid) return FREE_ENTITLEMENT(uid);
      return data.entitlement;
    } catch {
      return FREE_ENTITLEMENT(uid);
    }
  }, []);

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
  }, [loadUserCloudState]);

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
    async (tier: PaidVipTier, cycle: PaidCycle, autoRenew = true): Promise<boolean> => {
      if (!user) {
        setError('Please sign in with Google first to activate VIP.');
        return false;
      }
      setLoading(true);
      setError(null);
      try {
        const idToken = await getFreshIdToken();
        if (!idToken) throw new Error('Could not verify your login session.');

        const res = await fetch('/api/vip/activate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ tier, cycle, autoRenew, currentToken: signedToken }),
        });

        const data = (await res.json()) as {
          error?: string;
          entitlement?: VipEntitlement;
          signedToken?: string;
          paymentRecord?: Omit<PaymentRecordDoc, 'id' | 'createdAt'>;
        };

        if (!res.ok || !data.entitlement || !data.signedToken || !data.paymentRecord) {
          throw new Error(data.error || 'Plan activation failed on server.');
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
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Subscription activation failed.');
        return false;
      } finally {
        setLoading(false);
      }
    },
    [user, signedToken],
  );

  const toggleAutoRenew = useCallback(
    async (next: boolean): Promise<boolean> => {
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
        const data = (await res.json()) as {
          error?: string;
          entitlement?: VipEntitlement;
          signedToken?: string;
        };
        if (!res.ok || !data.entitlement || !data.signedToken) {
          throw new Error(data.error || 'Could not update auto-renewal.');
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
    [user, signedToken],
  );

  const restorePurchases = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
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
      const data = (await res.json()) as {
        restored: boolean;
        message?: string;
        entitlement?: VipEntitlement;
        signedToken?: string;
      };
      if (!data.restored || !data.entitlement || !data.signedToken) {
        return { ok: false, message: data.message || 'No valid purchase could be restored.' };
      }
      setEntitlement(data.entitlement);
      setSignedToken(data.signedToken);
      return { ok: true, message: `Restored ${data.entitlement.tier.toUpperCase()} VIP membership!` };
    } catch {
      return { ok: false, message: 'Unable to contact verification server right now.' };
    }
  }, [user, signedToken]);

  const savePreferences = useCallback(
    async (patch: Partial<VipUserProfile>) => {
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
    [user],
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
    [user],
  );

  const deleteVipPlaylist = useCallback(
    async (playlistId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'playlists', playlistId));
        setVipPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not delete playlist.');
      }
    },
    [user],
  );

  const submitSupportTicket = useCallback(
    async (subject: string, message: string): Promise<boolean> => {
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
    [user, verifiedTier],
  );

  const callAiApi = useCallback(
    async <T,>(endpoint: string, body: Record<string, unknown>): Promise<T> => {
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

      const data = (await res.json()) as { error?: string } & T;
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data;
    },
    [user, signedToken],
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
    hasTier,
    loginWithGoogle,
    logout,
    activatePlan,
    toggleAutoRenew,
    restorePurchases,
    savePreferences,
    createVipPlaylist,
    deleteVipPlaylist,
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
