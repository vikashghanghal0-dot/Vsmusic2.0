import { useRef, useState } from 'react';
import {
  Bot,
  Sparkles,
  Mic,
  Radio,
  ListMusic,
  Sun,
  Send,
  Play,
  Loader2,
  AudioWaveform,
  Square,
  Save,
  AlertCircle,
} from 'lucide-react';
import { useVip } from '../../context/VipContext';
import { searchTracks } from '../../services/musicApi';
import { VipLockGate } from './VipLockGate';
import type { AiTrackSuggestion, PaidVipTier } from '../../types/vip';
import type { ApiSource, AudioQuality, ListeningStats, Track } from '../../types';

interface VipAiStudioTabProps {
  currentTrack: Track | null;
  stats: ListeningStats;
  apiSources: ApiSource[];
  audioQuality: AudioQuality;
  onPlayQuery: (query: string) => void;
  onPlayTrack: (track: Track, queueList?: Track[]) => void;
  onApplyDjFx: (fx: string, crossfadeSec: number) => void;
  onUpgradeClick: (tier: PaidVipTier) => void;
}

type AiSubTab = 'mood' | 'daily' | 'hum' | 'assistant' | 'playlist' | 'dj';

const MOODS = [
  'Late Night Drive',
  'Gym Beast Mode',
  'Heartbreak Lo-Fi',
  'Punjabi Wedding Party',
  'Romantic Monsoon',
  'Focus & Chill',
  'Morning Bhakti Peace',
  'Haryanvi Swag Bass',
];

const MOOD_QUERY_MAP: Record<string, string> = {
  'Late Night Drive': 'hindi late night drive songs',
  'Gym Beast Mode': 'punjabi gym workout bass songs',
  'Heartbreak Lo-Fi': 'hindi sad lofi slowed reverb',
  'Punjabi Wedding Party': 'punjabi party wedding dance hits',
  'Romantic Monsoon': 'bollywood romantic rain songs',
  'Focus & Chill': 'instrumental chill lofi beats',
  'Morning Bhakti Peace': 'hindi morning bhakti bhajan peaceful',
  'Haryanvi Swag Bass': 'haryanvi new bass dj songs',
};

export function VipAiStudioTab({
  currentTrack,
  stats,
  apiSources,
  audioQuality,
  onPlayQuery,
  onPlayTrack,
  onApplyDjFx,
  onUpgradeClick,
}: VipAiStudioTabProps) {
  const { hasTier, callAiApi, createVipPlaylist, isApkMode } = useVip();
  const [sub, setSub] = useState<AiSubTab>('mood');
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [sourceNote, setSourceNote] = useState('');

  // Playable real tracks returned by live Saavn smart matching (APK mode or instant Play All)
  const [moodTracks, setMoodTracks] = useState<Track[]>([]);
  const [dailyTracks, setDailyTracks] = useState<Track[]>([]);
  const [playlistTracks, setPlaylistTracks] = useState<Track[]>([]);
  const [djTracks, setDjTracks] = useState<Track[]>([]);
  const [humTracks, setHumTracks] = useState<Track[]>([]);

  // Assistant state
  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: 'Namaste! Koi bhi mood, song vibe, ya EQ setting poochho — main real songs aur tips dunga.',
    },
  ]);

  // Playlist generator state
  const [plPrompt, setPlPrompt] = useState('90s Hindi romantic rain songs');
  const [genPlaylist, setGenPlaylist] = useState<{
    name: string;
    description: string;
    moodTag: string;
    tracks: AiTrackSuggestion[];
  } | null>(null);
  const [plSavedMsg, setPlSavedMsg] = useState('');

  // Mood state
  const [selectedMood, setSelectedMood] = useState('Late Night Drive');
  const [moodResult, setMoodResult] = useState<{
    moodTitle: string;
    vibeSummary: string;
    recommendations: AiTrackSuggestion[];
  } | null>(null);

  // Daily state
  const [dailyResult, setDailyResult] = useState<{
    headline: string;
    discoveryTags: string[];
    tracks: AiTrackSuggestion[];
  } | null>(null);

  // Hum / Voice state
  const [humHint, setHumHint] = useState('');
  const [recording, setRecording] = useState(false);
  const [humClipB64, setHumClipB64] = useState('');
  const [humMime, setHumMime] = useState('audio/webm');
  const [humResult, setHumResult] = useState<{
    analysis: string;
    matches: AiTrackSuggestion[];
  } | null>(null);
  const [voiceStatus, setVoiceStatus] = useState('');
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // DJ Mode state
  const [djVibe, setDjVibe] = useState('Highway Bass Night');
  const [djEnergy, setDjEnergy] = useState('High');
  const [djResult, setDjResult] = useState<{
    djName: string;
    introScript: string;
    recommendedFx: string;
    crossfadeSec: number;
    queue: AiTrackSuggestion[];
  } | null>(null);

  const runTask = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErrMsg('');
    setSourceNote('');
    try {
      await fn();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'Request failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleFetchMood = async (moodName = selectedMood) => {
    setSelectedMood(moodName);
    await runTask(async () => {
      if (isApkMode) {
        const q = MOOD_QUERY_MAP[moodName] || moodName;
        const found = await searchTracks(q, apiSources, audioQuality, 1);
        const top = found.slice(0, 8);
        setMoodTracks(top);
        setMoodResult({
          moodTitle: moodName,
          vibeSummary: `${top.length} live playable tracks matched for ${moodName}.`,
          recommendations: [],
        });
        setSourceNote('Live Smart Match');
        return;
      }
      setMoodTracks([]);
      const res = await callAiApi<{
        moodTitle: string;
        vibeSummary: string;
        recommendations: AiTrackSuggestion[];
      }>('/api/ai/mood', { mood: moodName, language: 'Hindi, Punjabi, Haryanvi, English' });
      setMoodResult(res);
      setSourceNote('Gemini AI');
    });
  };

  const handleFetchDaily = async () => {
    const topArtists = Object.entries(stats.artistPlays)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name]) => name);
    const recentTitles = Object.values(stats.trackPlays)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
      .map((t) => t.title);
    const hour = new Date().getHours();
    const timeOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 21 ? 'evening' : 'late night';

    await runTask(async () => {
      if (isApkMode) {
        const seed = topArtists[0]
          ? `${topArtists[0]} best songs`
          : timeOfDay === 'morning'
            ? 'hindi morning fresh songs'
            : timeOfDay === 'late night'
              ? 'hindi late night chill songs'
              : 'trending hindi punjabi hits';
        const found = await searchTracks(seed, apiSources, audioQuality, 1);
        const top = found.slice(0, 8);
        setDailyTracks(top);
        setDailyResult({
          headline: `Your ${timeOfDay} picks${topArtists[0] ? ` · Inspired by ${topArtists[0]}` : ''}`,
          discoveryTags: topArtists.length ? topArtists.slice(0, 4) : ['Trending Hindi', 'Punjabi Hits', 'Lo-Fi Chill'],
          tracks: [],
        });
        setSourceNote('Live Smart Match');
        return;
      }
      setDailyTracks([]);
      const res = await callAiApi<{
        headline: string;
        discoveryTags: string[];
        tracks: AiTrackSuggestion[];
      }>('/api/ai/daily', { favArtists: topArtists, recentTitles, timeOfDay });
      setDailyResult(res);
      setSourceNote('Gemini AI');
    });
  };

  const handleGeneratePlaylist = async () => {
    setPlSavedMsg('');
    await runTask(async () => {
      if (isApkMode) {
        const found = await searchTracks(plPrompt.trim() || 'hindi hits', apiSources, audioQuality, 1);
        const top = found.slice(0, 10);
        setPlaylistTracks(top);
        setGenPlaylist({
          name: plPrompt.trim().slice(0, 42) || 'Smart Mix',
          description: `${top.length} playable songs ready to queue or save.`,
          moodTag: 'Smart Mix',
          tracks: top.map((t) => ({
            title: t.title,
            artist: t.artist,
            searchQuery: `${t.title} ${t.artist}`,
          })),
        });
        setSourceNote('Live Smart Match');
        return;
      }
      setPlaylistTracks([]);
      const res = await callAiApi<{
        name: string;
        description: string;
        moodTag: string;
        tracks: AiTrackSuggestion[];
      }>('/api/ai/playlist', { prompt: plPrompt, count: 8 });
      setGenPlaylist(res);
      setSourceNote('Gemini AI');
    });
  };

  const handleSaveAiPlaylist = async () => {
    if (!genPlaylist) return;
    const savedTracks = playlistTracks.length
      ? playlistTracks.map((t) => ({
          id: t.id,
          title: t.title,
          artist: t.artist,
          artwork: t.artwork,
          streamUrl: t.streamUrl,
          duration: t.duration,
        }))
      : genPlaylist.tracks.map((t, i) => ({
          id: `ai-${Date.now()}-${i}`,
          title: t.title,
          artist: t.artist,
        }));
    const saved = await createVipPlaylist({
      name: genPlaylist.name,
      description: genPlaylist.description,
      isPrivate: true,
      isAiGenerated: true,
      moodTag: genPlaylist.moodTag,
      tracks: savedTracks,
    });
    if (saved) {
      setPlSavedMsg(
        isApkMode ? `Saved "${saved.name}" on this device.` : `Saved "${saved.name}" to your private library.`,
      );
    }
  };

  const handleSendChat = async () => {
    const msg = chatInput.trim();
    if (!msg) return;
    setChatInput('');
    const nextHistory = [...chatLog, { role: 'user' as const, text: msg }];
    setChatLog(nextHistory);
    await runTask(async () => {
      if (isApkMode) {
        const lower = msg.toLowerCase();
        if (lower.includes('eq') || lower.includes('bass')) {
          setChatLog((prev) => [
            ...prev,
            {
              role: 'assistant',
              text: 'Heavy bass ke liye Audio Studio me "Sub-Bass King" preset lagao aur Sub-Bass Boost +4 dB set karo. Crisp vocals ke liye "Vocal Velvet" try karo!',
            },
          ]);
          return;
        }
        const found = await searchTracks(msg, apiSources, audioQuality, 1);
        const topNames = found.slice(0, 4).map((t) => `• ${t.title} — ${t.artist}`).join('\n');
        setChatLog((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: topNames
              ? `Yeh real playable songs mile "${msg}" ke liye:\n${topNames}\n\nPlay karne ke liye Mood AI / Smart Playlist tab use karo ya search me likho.`
              : `Koi direct match nahi mila "${msg}" ke liye. Song ya artist ka naam try karo.`,
          },
        ]);
        setSourceNote('Live Smart Match');
        return;
      }
      const res = await callAiApi<{ reply: string }>('/api/ai/assistant', {
        message: msg,
        currentTrack: currentTrack ? `${currentTrack.title} by ${currentTrack.artist}` : '',
        history: nextHistory.slice(-8),
      });
      setChatLog((prev) => [...prev, { role: 'assistant', text: res.reply }]);
      setSourceNote('Gemini AI');
    });
  };

  const startHumRecord = async () => {
    setErrMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        setHumMime(blob.type || 'audio/webm');
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          setHumClipB64(b64);
        };
        reader.readAsDataURL(blob);
      };
      mediaRecRef.current = rec;
      rec.start();
      setRecording(true);
      window.setTimeout(() => {
        if (mediaRecRef.current?.state === 'recording') {
          mediaRecRef.current.stop();
          setRecording(false);
        }
      }, 7000);
    } catch {
      setErrMsg('Mic permission denied. Type lyrics or song clues below instead.');
    }
  };

  const stopHumRecord = () => {
    if (mediaRecRef.current?.state === 'recording') {
      mediaRecRef.current.stop();
      setRecording(false);
    }
  };

  const handleHumSearch = async () => {
    await runTask(async () => {
      if (isApkMode) {
        if (!humHint.trim()) {
          throw new Error('APK offline mode me lyrics ya song clue type karke identify karo (mic hum AI web link par chalta hai).');
        }
        const found = await searchTracks(humHint.trim(), apiSources, audioQuality, 1);
        setHumTracks(found.slice(0, 6));
        setHumResult({
          analysis: `Live clue search for "${humHint.trim()}"`,
          matches: [],
        });
        setSourceNote('Live Smart Match');
        return;
      }
      setHumTracks([]);
      const res = await callAiApi<{ analysis: string; matches: AiTrackSuggestion[] }>('/api/ai/hum', {
        audioBase64: humClipB64,
        mimeType: humMime,
        hint: humHint,
      });
      setHumResult(res);
      setSourceNote('Gemini AI');
    });
  };

  const handleVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setVoiceStatus('Voice recognition is not available in this browser.');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    setVoiceStatus('Listening… speak a song name');
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript || '';
      setVoiceStatus(`Heard: "${transcript}"`);
      if (transcript) onPlayQuery(transcript);
    };
    rec.onerror = () => setVoiceStatus('Could not hear clearly. Please try again.');
    rec.start();
  };

  const handleStartDj = async () => {
    await runTask(async () => {
      if (isApkMode) {
        const fx = djEnergy === 'Peak Bass' ? 'bass' : djEnergy === 'Chill' ? 'slowed' : djEnergy === 'Smooth' ? '4d' : '8d';
        const cf = djEnergy === 'Chill' ? 6 : 4;
        const found = await searchTracks(`${djVibe} ${djEnergy} songs`, apiSources, audioQuality, 1);
        const top = found.slice(0, 8);
        setDjTracks(top);
        const introScript = `Welcome to Vs Music Live DJ! Ab chalega ${djVibe} — ${fx.toUpperCase()} sound aur ${cf} second smooth crossfade ke saath!`;
        setDjResult({
          djName: 'Vs Smart DJ',
          introScript,
          recommendedFx: fx,
          crossfadeSec: cf,
          queue: [],
        });
        onApplyDjFx(fx, cf);
        setSourceNote('Live Smart Match');
        return;
      }
      setDjTracks([]);
      const res = await callAiApi<{
        djName: string;
        introScript: string;
        recommendedFx: string;
        crossfadeSec: number;
        queue: AiTrackSuggestion[];
      }>('/api/ai/dj', {
        vibe: djVibe,
        energy: djEnergy,
        currentTrack: currentTrack ? `${currentTrack.title} by ${currentTrack.artist}` : '',
      });
      setDjResult(res);
      onApplyDjFx(res.recommendedFx, res.crossfadeSec);
      setSourceNote('Gemini AI');
      if ('speechSynthesis' in window && res.introScript) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(res.introScript);
          utter.lang = 'hi-IN';
          utter.rate = 1.02;
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore
        }
      }
    });
  };

  const navItems: Array<{ id: AiSubTab; label: string; icon: typeof Bot; tier: PaidVipTier }> = [
    { id: 'mood', label: 'Mood', icon: Sparkles, tier: 'silver' },
    { id: 'daily', label: 'Daily Picks', icon: Sun, tier: 'silver' },
    { id: 'hum', label: 'Voice & Clue', icon: Mic, tier: 'silver' },
    { id: 'assistant', label: 'Assistant', icon: Bot, tier: 'gold' },
    { id: 'playlist', label: 'Playlist Builder', icon: ListMusic, tier: 'gold' },
    { id: 'dj', label: 'AI DJ', icon: Radio, tier: 'diamond' },
  ];

  const renderRealTrackRow = (t: Track, list: Track[]) => (
    <div
      key={t.id}
      className="rounded-2xl border border-white/[0.06] bg-black/35 px-3.5 py-2.5 flex items-center gap-3"
    >
      <img
        src={t.artwork}
        alt={t.title}
        referrerPolicy="no-referrer"
        className="h-11 w-11 rounded-xl object-cover shrink-0 bg-white/[0.06]"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[#f5f3ee] truncate">{t.title}</p>
        <p className="text-xs text-[#9b968e] truncate">{t.artist}</p>
      </div>
      <button
        type="button"
        onClick={() => onPlayTrack(t, list)}
        className="h-10 w-10 shrink-0 rounded-xl bg-[#e5c158] flex items-center justify-center text-[#0b0a09] hover:bg-[#f0d06e] cursor-pointer"
        aria-label={`Play ${t.title}`}
      >
        <Play className="h-4 w-4 fill-current" />
      </button>
    </div>
  );

  const renderAiSuggestionRow = (t: AiTrackSuggestion, key: string) => (
    <div
      key={key}
      className="rounded-2xl border border-white/[0.06] bg-black/35 px-4 py-3 flex items-center justify-between gap-3"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#f5f3ee] truncate">{t.title}</p>
        <p className="text-xs text-[#e5c158] truncate">{t.artist}</p>
        {(t.reason || t.transitionNote || t.confidence) && (
          <p className="text-[11px] text-[#8f8980] mt-0.5 line-clamp-1">
            {t.reason || t.transitionNote || `Match: ${t.confidence}`}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onPlayQuery(t.searchQuery || `${t.title} ${t.artist}`)}
        className="h-10 shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#e5c158] px-3.5 text-xs font-semibold text-[#0b0a09] hover:bg-[#f0d06e] cursor-pointer"
      >
        <Play className="h-3.5 w-3.5 fill-current" /> Play
      </button>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Segmented sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = sub === item.id;
            const unlocked = hasTier(item.tier);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSub(item.id);
                  setErrMsg('');
                }}
                className={`shrink-0 min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#e5c158] text-[#0b0a09]'
                    : 'border border-white/[0.08] bg-[#121016] text-[#c9c3ba] hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
                {!unlocked && <span className="opacity-70 text-[10px]">· {item.tier}</span>}
              </button>
            );
          })}
        </div>
        {sourceNote && (
          <span className="text-xs text-[#8f8980] whitespace-nowrap">{sourceNote}</span>
        )}
      </div>

      {errMsg && (
        <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 flex items-center gap-2 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}

      {/* Mood Recommendations */}
      {sub === 'mood' &&
        (!hasTier('silver') ? (
          <VipLockGate
            requiredTier="silver"
            featureName="Smart Mood Curation"
            description="Pick any mood and queue real playable tracks instantly."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#f5f3ee]">Pick a Mood</h3>
              {moodTracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => onPlayTrack(moodTracks[0], moodTracks)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#e5c158] px-4 text-xs font-semibold text-[#0b0a09] cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Play All
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={busy}
                  onClick={() => handleFetchMood(m)}
                  className={`min-h-[40px] rounded-xl px-4 text-xs font-medium cursor-pointer transition-colors ${
                    selectedMood === m
                      ? 'bg-[#e5c158] text-[#0b0a09]'
                      : 'border border-white/[0.08] bg-black/30 text-[#d4cfc7] hover:bg-white/[0.06]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            {busy && (
              <div className="flex items-center gap-2 text-xs text-[#e5c158]">
                <Loader2 className="h-4 w-4 animate-spin" /> Finding playable songs…
              </div>
            )}
            {moodResult && (
              <div className="space-y-3 pt-1">
                <div>
                  <h4 className="text-sm font-semibold text-[#f5f3ee]">{moodResult.moodTitle}</h4>
                  <p className="text-xs text-[#9b968e]">{moodResult.vibeSummary}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {moodTracks.length > 0
                    ? moodTracks.map((t) => renderRealTrackRow(t, moodTracks))
                    : moodResult.recommendations.map((t, i) => renderAiSuggestionRow(t, `mood-${i}`))}
                </div>
              </div>
            )}
          </section>
        ))}

      {/* Daily Picks */}
      {sub === 'daily' &&
        (!hasTier('silver') ? (
          <VipLockGate
            requiredTier="silver"
            featureName="Daily Smart Picks"
            description="Fresh music curated from your top played artists and current time of day."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#f5f3ee]">Daily Picks</h3>
                <p className="text-xs text-[#8f8980]">Matched to your listening history</p>
              </div>
              <div className="flex gap-2">
                {dailyTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onPlayTrack(dailyTracks[0], dailyTracks)}
                    className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] px-4 text-xs font-medium text-[#f5f3ee] cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Play All
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleFetchDaily}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#e5c158] px-4 text-xs font-semibold text-[#0b0a09] cursor-pointer"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  Refresh Picks
                </button>
              </div>
            </div>
            {dailyResult && (
              <div className="space-y-3">
                <p className="text-sm font-medium text-[#e5c158]">{dailyResult.headline}</p>
                <div className="flex flex-wrap gap-2">
                  {dailyResult.discoveryTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => onPlayQuery(tag)}
                      className="min-h-[34px] rounded-xl border border-white/[0.1] bg-white/[0.03] px-3 text-xs text-[#d4cfc7] hover:bg-white/[0.08] cursor-pointer"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {dailyTracks.length > 0
                    ? dailyTracks.map((t) => renderRealTrackRow(t, dailyTracks))
                    : dailyResult.tracks.map((t, i) => renderAiSuggestionRow(t, `daily-${i}`))}
                </div>
              </div>
            )}
          </section>
        ))}

      {/* Voice & Clue */}
      {sub === 'hum' &&
        (!hasTier('silver') ? (
          <VipLockGate
            requiredTier="silver"
            featureName="Voice Search & Lyrics Finder"
            description="Speak a song title or type any lyrics clue to play it immediately."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Mic className="h-4.5 w-4.5 text-[#e5c158]" />
                <h3 className="text-base font-bold text-[#f5f3ee]">Voice Search</h3>
              </div>
              <p className="text-xs text-[#9b968e]">Tap and say any Hindi, Punjabi, Haryanvi, or English song.</p>
              <button
                type="button"
                onClick={handleVoiceSearch}
                className="w-full min-h-[52px] rounded-2xl bg-[#e5c158] text-sm font-semibold text-[#0b0a09] flex items-center justify-center gap-2 hover:bg-[#f0d06e] cursor-pointer"
              >
                <Mic className="h-4 w-4" /> Speak Song Name
              </button>
              {voiceStatus && <p className="text-xs text-[#e5c158]">{voiceStatus}</p>}
            </section>

            <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-3">
              <div className="flex items-center gap-2">
                <AudioWaveform className="h-4.5 w-4.5 text-[#e5c158]" />
                <h3 className="text-base font-bold text-[#f5f3ee]">Lyrics / Hum Finder</h3>
              </div>
              {!isApkMode && (
                <button
                  type="button"
                  onClick={recording ? stopHumRecord : startHumRecord}
                  className={`w-full min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                    recording ? 'bg-rose-600 text-white' : 'border border-white/[0.12] bg-white/[0.04] text-[#f5f3ee]'
                  }`}
                >
                  {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  {recording ? 'Stop Recording' : humClipB64 ? 'Re-record Hum' : 'Record Hum (7s)'}
                </button>
              )}
              <input
                type="text"
                value={humHint}
                onChange={(e) => setHumHint(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleHumSearch()}
                placeholder="Type lyrics line or clue (e.g. 'tum hi ho piano')"
                className="w-full min-h-[44px] rounded-xl border border-white/[0.12] bg-black/40 px-4 text-xs text-white outline-none focus:border-[#e5c158]"
              />
              <button
                type="button"
                disabled={busy || (!humClipB64 && !humHint.trim())}
                onClick={handleHumSearch}
                className="w-full min-h-[44px] rounded-xl bg-[#e5c158] text-sm font-semibold text-[#0b0a09] cursor-pointer disabled:opacity-45"
              >
                {busy ? 'Searching…' : 'Find Song'}
              </button>
              {humResult && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs text-[#9b968e]">{humResult.analysis}</p>
                  {humTracks.length > 0
                    ? humTracks.map((t) => renderRealTrackRow(t, humTracks))
                    : humResult.matches.map((t, i) => renderAiSuggestionRow(t, `hum-${i}`))}
                </div>
              )}
            </section>
          </div>
        ))}

      {/* AI Assistant */}
      {sub === 'assistant' &&
        (!hasTier('gold') ? (
          <VipLockGate
            requiredTier="gold"
            featureName="Music Assistant"
            description="Ask for song ideas, EQ tips, or instant playable recommendations."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-5 flex flex-col h-[440px]">
            <div className="flex-1 overflow-y-auto vs-scroll space-y-3 pr-1">
              {chatLog.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#e5c158] text-[#0b0a09] font-medium'
                        : 'border border-white/[0.08] bg-black/35 text-[#f5f3ee]'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {busy && (
                <div className="text-xs text-[#e5c158] flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
                </div>
              )}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                placeholder="Ask about songs, artists, EQ settings…"
                className="flex-1 min-h-[46px] rounded-xl border border-white/[0.12] bg-black/40 px-4 text-sm text-white outline-none focus:border-[#e5c158]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleSendChat}
                className="h-[46px] w-[46px] shrink-0 rounded-xl bg-[#e5c158] flex items-center justify-center text-[#0b0a09] hover:bg-[#f0d06e] cursor-pointer"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </section>
        ))}

      {/* Playlist Builder */}
      {sub === 'playlist' &&
        (!hasTier('gold') ? (
          <VipLockGate
            requiredTier="gold"
            featureName="Smart Playlist Builder"
            description="Type any vibe or occasion to build a real playable playlist and save it in one tap."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-5 sm:p-6 space-y-5">
            <h3 className="text-base font-bold text-[#f5f3ee]">Build a Playlist</h3>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={plPrompt}
                onChange={(e) => setPlPrompt(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleGeneratePlaylist()}
                placeholder="Describe your playlist vibe…"
                className="flex-1 min-h-[46px] rounded-xl border border-white/[0.12] bg-black/40 px-4 text-sm text-white outline-none focus:border-[#e5c158]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleGeneratePlaylist}
                className="min-h-[46px] rounded-xl bg-[#e5c158] px-6 text-sm font-semibold text-[#0b0a09] cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Generate
              </button>
            </div>

            {genPlaylist && (
              <div className="space-y-4 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-base font-bold text-[#f5f3ee]">{genPlaylist.name}</h4>
                    <p className="text-xs text-[#9b968e]">{genPlaylist.description}</p>
                  </div>
                  <div className="flex gap-2">
                    {playlistTracks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onPlayTrack(playlistTracks[0], playlistTracks)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#e5c158] px-4 text-xs font-semibold text-[#0b0a09] cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" /> Play All
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveAiPlaylist}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] px-4 text-xs font-medium text-[#f5f3ee] hover:bg-white/[0.06] cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" /> Save Playlist
                    </button>
                  </div>
                </div>
                {plSavedMsg && <p className="text-xs text-emerald-300">{plSavedMsg}</p>}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {playlistTracks.length > 0
                    ? playlistTracks.map((t) => renderRealTrackRow(t, playlistTracks))
                    : genPlaylist.tracks.map((t, i) => renderAiSuggestionRow(t, `pl-${i}`))}
                </div>
              </div>
            )}
          </section>
        ))}

      {/* AI DJ Mode */}
      {sub === 'dj' &&
        (!hasTier('diamond') ? (
          <VipLockGate
            requiredTier="diamond"
            featureName="Smart DJ Session"
            description="Auto-tunes your spatial FX & crossfade and queues a continuous high-energy set."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-[#f5f3ee]">DJ Live Session</h3>
              <p className="text-xs text-[#8f8980] mt-0.5">Auto-applies spatial audio and crossfade for your chosen vibe.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={djVibe}
                onChange={(e) => setDjVibe(e.target.value)}
                placeholder="DJ Set Vibe"
                className="sm:col-span-2 min-h-[46px] rounded-xl border border-white/[0.12] bg-black/40 px-4 text-sm text-white outline-none focus:border-[#e5c158]"
              />
              <select
                value={djEnergy}
                onChange={(e) => setDjEnergy(e.target.value)}
                className="min-h-[46px] rounded-xl border border-white/[0.12] bg-[#121016] px-4 text-sm text-white outline-none"
              >
                <option value="Chill">Chill</option>
                <option value="Smooth">Smooth</option>
                <option value="High">High Energy</option>
                <option value="Peak Bass">Peak Bass</option>
              </select>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleStartDj}
              className="min-h-[46px] rounded-xl bg-[#e5c158] px-6 text-sm font-semibold text-[#0b0a09] cursor-pointer inline-flex items-center gap-2"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />}
              Launch DJ Set
            </button>

            {djResult && (
              <div className="space-y-4 pt-1">
                <div className="rounded-2xl border border-[#e5c158]/25 bg-black/35 p-4 space-y-1.5">
                  <p className="text-xs font-medium text-[#e5c158]">
                    {djResult.djName} · {djResult.recommendedFx.toUpperCase()} · {djResult.crossfadeSec}s crossfade applied
                  </p>
                  <p className="text-sm text-[#f5f3ee] leading-relaxed">&ldquo;{djResult.introScript}&rdquo;</p>
                </div>
                {djTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onPlayTrack(djTracks[0], djTracks)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#e5c158] px-4 text-xs font-semibold text-[#0b0a09] cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Play Full DJ Queue
                  </button>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {djTracks.length > 0
                    ? djTracks.map((t) => renderRealTrackRow(t, djTracks))
                    : djResult.queue.map((t, i) => renderAiSuggestionRow(t, `dj-${i}`))}
                </div>
              </div>
            )}
          </section>
        ))}
    </div>
  );
}
