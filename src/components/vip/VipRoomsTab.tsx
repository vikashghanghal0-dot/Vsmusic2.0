import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Users, Radio, Send, LogOut, Plus, Copy, Check } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useVip } from '../../context/VipContext';
import { VipLockGate } from './VipLockGate';
import type { ListeningRoomDoc, PaidVipTier, RoomMessageDoc } from '../../types/vip';
import type { Track } from '../../types';

interface VipRoomsTabProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  onPlayQuery: (query: string) => void;
  onUpgradeClick: (tier: PaidVipTier) => void;
}

export function VipRoomsTab({ currentTrack, isPlaying, onPlayQuery, onUpgradeClick }: VipRoomsTabProps) {
  const { user, hasTier } = useVip();
  const canRooms = hasTier('diamond');
  const [roomName, setRoomName] = useState('Vs Music Night Lounge');
  const [joinCode, setJoinCode] = useState('');
  const [activeRoom, setActiveRoom] = useState<ListeningRoomDoc | null>(null);
  const [messages, setMessages] = useState<RoomMessageDoc[]>([]);
  const [chatText, setChatText] = useState('');
  const [status, setStatus] = useState('');
  const [copied, setCopied] = useState(false);

  // Subscribe to room updates & chat messages when inside a room
  useEffect(() => {
    if (!activeRoom) return;
    const roomUnsub = onSnapshot(doc(db, 'listeningRooms', activeRoom.id), (snap) => {
      if (snap.exists()) {
        setActiveRoom({ id: snap.id, ...(snap.data() as Omit<ListeningRoomDoc, 'id'>) });
      }
    });
    const msgQ = query(
      collection(db, 'listeningRooms', activeRoom.id, 'messages'),
      where('roomId', '==', activeRoom.id),
      limit(40),
    );
    const msgUnsub = onSnapshot(msgQ, (snap) => {
      const sorted = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<RoomMessageDoc, 'id'>) }))
        .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
      setMessages(sorted);
    });
    return () => {
      roomUnsub();
      msgUnsub();
    };
  }, [activeRoom?.id]);

  // Host syncs current track state cleanly
  useEffect(() => {
    if (!activeRoom || !user || activeRoom.hostUid !== user.uid || !currentTrack) return;
    updateDoc(doc(db, 'listeningRooms', activeRoom.id), {
      currentTrackTitle: currentTrack.title.slice(0, 160),
      currentTrackArtist: currentTrack.artist.slice(0, 160),
      currentTrackArtwork: (currentTrack.artwork || '').slice(0, 500),
      currentTrackUrl: (currentTrack.streamUrl || '').slice(0, 800),
      isPlaying,
      positionSec: 0,
      status: 'live',
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }, [activeRoom?.id, activeRoom?.hostUid, user, currentTrack?.id, isPlaying]);

  if (!canRooms) {
    return (
      <VipLockGate
        requiredTier="diamond"
        featureName="Live VIP Listening Room with Friends"
        description="Create a private code room, sync tracks live with friends, and chat in real time over Firestore."
        onUpgradeClick={onUpgradeClick}
      />
    );
  }

  const handleCreateRoom = async () => {
    if (!user) return;
    setStatus('');
    const code = Math.random().toString(36).slice(2, 8).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
    const roomId = `room-${code.toLowerCase()}-${Date.now().toString(36)}`;
    const payload = {
      code,
      name: (roomName.trim() || 'VIP Lounge').slice(0, 64),
      hostUid: user.uid,
      hostName: (user.displayName || 'VIP Host').slice(0, 64),
      currentTrackTitle: currentTrack?.title?.slice(0, 160) || '',
      currentTrackArtist: currentTrack?.artist?.slice(0, 160) || '',
      currentTrackArtwork: currentTrack?.artwork?.slice(0, 500) || '',
      currentTrackUrl: currentTrack?.streamUrl?.slice(0, 800) || '',
      isPlaying,
      positionSec: 0,
      status: 'live' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'listeningRooms', roomId), payload);
      setActiveRoom({
        id: roomId,
        code,
        name: payload.name,
        hostUid: payload.hostUid,
        hostName: payload.hostName,
        currentTrackTitle: payload.currentTrackTitle,
        currentTrackArtist: payload.currentTrackArtist,
        currentTrackArtwork: payload.currentTrackArtwork,
        currentTrackUrl: payload.currentTrackUrl,
        isPlaying: payload.isPlaying,
        positionSec: 0,
        status: 'live',
      });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not create room.');
    }
  };

  const handleJoinRoom = async () => {
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    setStatus('');
    try {
      const q = query(
        collection(db, 'listeningRooms'),
        where('code', '==', clean),
        where('status', '==', 'live'),
        limit(1),
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        setStatus('No live room found with that code.');
        return;
      }
      const d = snap.docs[0];
      setActiveRoom({ id: d.id, ...(d.data() as Omit<ListeningRoomDoc, 'id'>) });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not join room.');
    }
  };

  const handleSendMsg = async () => {
    if (!activeRoom || !user || !chatText.trim()) return;
    const text = chatText.trim().slice(0, 400);
    setChatText('');
    await addDoc(collection(db, 'listeningRooms', activeRoom.id, 'messages'), {
      roomId: activeRoom.id,
      senderUid: user.uid,
      senderName: (user.displayName || 'VIP Guest').slice(0, 64),
      text,
      createdAt: serverTimestamp(),
    }).catch(() => {});
  };

  const handleCopyCode = () => {
    if (!activeRoom) return;
    navigator.clipboard?.writeText(activeRoom.code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-5">
      {!activeRoom ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-purple-400/30 bg-[#120b1f]/90 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-[#f5d77a]" />
              <h3 className="text-sm font-extrabold text-[#fefce8]">Host a Listening Room</h3>
            </div>
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Room name"
              className="w-full rounded-2xl border border-white/15 bg-black/45 px-4 py-2.5 text-xs text-white outline-none focus:border-[#f5d77a]"
            />
            <button
              type="button"
              onClick={handleCreateRoom}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full py-2.5 text-xs font-extrabold text-[#090704] cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #c084fc, #f5d77a)' }}
            >
              <Plus className="h-4 w-4" /> Create Live Room
            </button>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#c4b5fd]" />
              <h3 className="text-sm font-extrabold text-[#fefce8]">Join Friend&apos;s Room</h3>
            </div>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Enter 6-char room code"
              className="w-full rounded-2xl border border-white/15 bg-black/45 px-4 py-2.5 text-xs font-mono uppercase tracking-widest text-white outline-none focus:border-[#f5d77a]"
            />
            <button
              type="button"
              onClick={handleJoinRoom}
              className="w-full rounded-full border border-[#f5d77a]/40 bg-[#d4af37]/15 py-2.5 text-xs font-bold text-[#f5d77a] cursor-pointer hover:bg-[#d4af37]/25"
            >
              Join Live Room
            </button>
          </div>
          {status && <p className="md:col-span-2 text-xs text-rose-300">{status}</p>}
        </div>
      ) : (
        <div className="rounded-3xl border border-[#f5d77a]/30 bg-[#100a18]/95 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <h3 className="text-base font-extrabold text-[#fefce8]">{activeRoom.name}</h3>
              </div>
              <p className="text-xs text-[#b8a8c7]">Host: {activeRoom.hostName}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#f5d77a]/40 bg-black/40 px-3.5 py-1.5 text-xs font-mono font-bold text-[#f5d77a] cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {activeRoom.code}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveRoom(null);
                  setMessages([]);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Leave
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/40 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#f5d77a]">
                Now Synced {activeRoom.isPlaying ? '· Playing' : '· Paused'}
              </p>
              <p className="text-sm font-bold text-[#fefce8] mt-0.5">
                {activeRoom.currentTrackTitle || 'Host has not picked a song yet'}
              </p>
              <p className="text-xs text-[#cbbd9b]">{activeRoom.currentTrackArtist}</p>
            </div>
            {activeRoom.currentTrackTitle && activeRoom.hostUid !== user?.uid && (
              <button
                type="button"
                onClick={() =>
                  onPlayQuery(`${activeRoom.currentTrackTitle} ${activeRoom.currentTrackArtist || ''}`)
                }
                className="rounded-full px-4 py-1.5 text-xs font-extrabold text-[#090704] cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
              >
                Sync &amp; Listen
              </button>
            )}
          </div>

          <div className="h-56 overflow-y-auto vs-scroll space-y-2 rounded-2xl border border-white/10 bg-black/35 p-3">
            {messages.length === 0 ? (
              <p className="text-xs text-[#8e829c] text-center py-8">Say hello to start the party chat!</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="text-xs">
                  <span className="font-bold text-[#f5d77a]">{m.senderName}: </span>
                  <span className="text-[#fefce8]">{m.text}</span>
                </div>
              ))
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMsg()}
              placeholder="Send a live message to the room…"
              className="flex-1 rounded-full border border-white/15 bg-black/50 px-4 py-2.5 text-xs text-white outline-none focus:border-[#f5d77a]"
            />
            <button
              type="button"
              onClick={handleSendMsg}
              className="h-10 w-10 rounded-full flex items-center justify-center text-[#090704] cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
