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
import { Send, LogOut, Plus, Copy, Check } from 'lucide-react';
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
  const { user, hasTier, isApkMode } = useVip();
  const canRooms = hasTier('diamond');
  const [roomName, setRoomName] = useState('Vs Music Night Lounge');
  const [joinCode, setJoinCode] = useState('');
  const [activeRoom, setActiveRoom] = useState<ListeningRoomDoc | null>(null);
  const [messages, setMessages] = useState<RoomMessageDoc[]>([]);
  const [chatText, setChatText] = useState('');
  const [status, setStatus] = useState('');
  const [copied, setCopied] = useState(false);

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
        featureName="Live Listening Rooms"
        description="Host a private room code, sync songs live with friends, and chat together in real time."
        onUpgradeClick={onUpgradeClick}
      />
    );
  }

  const handleCreateRoom = async () => {
    if (isApkMode) {
      setStatus('Listening Rooms web app link par chalte hain — APK me offline mode active hai.');
      return;
    }
    if (!user) {
      setStatus('Room banane ke liye pehle Google se Sign In karein.');
      return;
    }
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
    if (isApkMode) {
      setStatus('Listening Rooms web app link par chalte hain — APK me offline mode active hai.');
      return;
    }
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
      {isApkMode && (
        <div className="rounded-2xl border border-[#e5c158]/25 bg-[#151218] px-4 py-3 text-xs text-[#e6d5a3]">
          Listening Rooms web app link (<span className="font-mono">ais-pre...</span>) par chalte hain — APK me offline VIP mode active hai.
        </div>
      )}

      {!activeRoom ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#f5f3ee]">Host a Room</h3>
              <p className="text-xs text-[#8f8980] mt-0.5">Share the 6-character code with friends.</p>
            </div>
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Room name"
              className="w-full min-h-[46px] rounded-xl border border-white/[0.12] bg-black/40 px-4 text-sm text-white outline-none focus:border-[#e5c158]"
            />
            <button
              type="button"
              onClick={handleCreateRoom}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#e5c158] text-sm font-semibold text-[#0b0a09] hover:bg-[#f0d06e] cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Create Room
            </button>
          </section>

          <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#f5f3ee]">Join a Room</h3>
              <p className="text-xs text-[#8f8980] mt-0.5">Enter a friend&apos;s live session code.</p>
            </div>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="6-char room code"
              className="w-full min-h-[46px] rounded-xl border border-white/[0.12] bg-black/40 px-4 text-sm font-mono uppercase tracking-widest text-white outline-none focus:border-[#e5c158]"
            />
            <button
              type="button"
              onClick={handleJoinRoom}
              className="w-full min-h-[46px] rounded-xl border border-white/[0.14] text-sm font-medium text-[#f5f3ee] hover:bg-white/[0.06] cursor-pointer"
            >
              Join Room
            </button>
          </section>
          {status && <p className="md:col-span-2 text-xs text-rose-300">{status}</p>}
        </div>
      ) : (
        <section className="rounded-3xl border border-white/[0.1] bg-[#121016] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-[#f5f3ee]">{activeRoom.name}</h3>
              <p className="text-xs text-[#8f8980]">Live · Host: {activeRoom.hostName}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#e5c158]/35 bg-black/40 px-3.5 text-xs font-mono font-semibold text-[#e5c158] cursor-pointer"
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
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] px-3.5 text-xs font-medium text-[#f5f3ee] hover:bg-white/[0.06] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Leave
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-black/35 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#e5c158]">
                Synced · {activeRoom.isPlaying ? 'Playing' : 'Paused'}
              </p>
              <p className="text-sm font-semibold text-[#f5f3ee] mt-0.5 truncate">
                {activeRoom.currentTrackTitle || 'Host has not picked a song yet'}
              </p>
              <p className="text-xs text-[#9b968e] truncate">{activeRoom.currentTrackArtist}</p>
            </div>
            {activeRoom.currentTrackTitle && activeRoom.hostUid !== user?.uid && (
              <button
                type="button"
                onClick={() =>
                  onPlayQuery(`${activeRoom.currentTrackTitle} ${activeRoom.currentTrackArtist || ''}`)
                }
                className="min-h-[40px] rounded-xl bg-[#e5c158] px-4 text-xs font-semibold text-[#0b0a09] cursor-pointer"
              >
                Sync &amp; Listen
              </button>
            )}
          </div>

          <div className="h-56 overflow-y-auto vs-scroll space-y-2 rounded-2xl border border-white/[0.06] bg-black/30 p-4">
            {messages.length === 0 ? (
              <p className="text-xs text-[#8f8980] text-center py-8">Say hello to start chatting.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="text-xs">
                  <span className="font-semibold text-[#e5c158]">{m.senderName}: </span>
                  <span className="text-[#f5f3ee]">{m.text}</span>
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
              placeholder="Send a message…"
              className="flex-1 min-h-[46px] rounded-xl border border-white/[0.12] bg-black/40 px-4 text-sm text-white outline-none focus:border-[#e5c158]"
            />
            <button
              type="button"
              onClick={handleSendMsg}
              className="h-[46px] w-[46px] shrink-0 rounded-xl bg-[#e5c158] flex items-center justify-center text-[#0b0a09] cursor-pointer"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
