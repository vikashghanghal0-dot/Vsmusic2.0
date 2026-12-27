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
import { VipLockGate } from './VipLockGate';
import type { AiTrackSuggestion, PaidVipTier } from '../../types/vip';
import type { ListeningStats, Track } from '../../types';

interface VipAiStudioTabProps {
  currentTrack: Track | null;
  stats: ListeningStats;
  onPlayQuery: (query: string) => void;
  onApplyDjFx: (fx: string, crossfadeSec: number) => void;
  onUpgradeClick: (tier: PaidVipTier) => void;
}

type AiSubTab = 'assistant' | 'playlist' | 'mood' | 'hum' | 'daily' | 'dj';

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

export function VipAiStudioTab({
  currentTrack,
  stats,
  onPlayQuery,
  onApplyDjFx,
  onUpgradeClick,
}: VipAiStudioTabProps) {
  const { hasTier, callAiApi, createVipPlaylist } = useVip();
  const [sub, setSub] = useState<AiSubTab>('mood');
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  // Assistant state
  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: 'Namaste VIP! Main hoon Vs Music AI Assistant. Kisi mood ke songs, EQ advice, ya playlist idea poochho.',
    },
  ]);

  // Playlist generator state
  const [plPrompt, setPlPrompt] = useState('90s Hindi romantic rain songs mixed with modern lo-fi');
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
  const [djVibe, setDjVibe] = useState('Neon Highway Bass Night');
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
    try {
      await fn();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'AI request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendChat = async () => {
    const msg = chatInput.trim();
    if (!msg) return;
    setChatInput('');
    const nextHistory = [...chatLog, { role: 'user' as const, text: msg }];
    setChatLog(nextHistory);
    await runTask(async () => {
      const res = await callAiApi<{ reply: string }>('/api/ai/assistant', {
        message: msg,
        currentTrack: currentTrack ? `${currentTrack.title} by ${currentTrack.artist}` : '',
        history: nextHistory.slice(-8),
      });
      setChatLog((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    });
  };

  const handleGeneratePlaylist = async () => {
    setPlSavedMsg('');
    await runTask(async () => {
      const res = await callAiApi<{
        name: string;
        description: string;
        moodTag: string;
        tracks: AiTrackSuggestion[];
      }>('/api/ai/playlist', { prompt: plPrompt, count: 8 });
      setGenPlaylist(res);
    });
  };

  const handleSaveAiPlaylist = async () => {
    if (!genPlaylist) return;
    const saved = await createVipPlaylist({
      name: genPlaylist.name,
      description: genPlaylist.description,
      isPrivate: true,
      isAiGenerated: true,
      moodTag: genPlaylist.moodTag,
      tracks: genPlaylist.tracks.map((t, i) => ({
        id: `ai-${Date.now()}-${i}`,
        title: t.title,
        artist: t.artist,
      })),
    });
    if (saved) setPlSavedMsg(`Saved "${saved.name}" to your private cloud playlists!`);
  };

  const handleFetchMood = async (moodName = selectedMood) => {
    setSelectedMood(moodName);
    await runTask(async () => {
      const res = await callAiApi<{
        moodTitle: string;
        vibeSummary: string;
        recommendations: AiTrackSuggestion[];
      }>('/api/ai/mood', { mood: moodName, language: 'Hindi, Punjabi, Haryanvi, English' });
      setMoodResult(res);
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
      const res = await callAiApi<{
        headline: string;
        discoveryTags: string[];
        tracks: AiTrackSuggestion[];
      }>('/api/ai/daily', { favArtists: topArtists, recentTitles, timeOfDay });
      setDailyResult(res);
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
      setErrMsg('Microphone permission denied or unavailable. You can still type lyrics/tune clues below!');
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
      const res = await callAiApi<{ analysis: string; matches: AiTrackSuggestion[] }>('/api/ai/hum', {
        audioBase64: humClipB64,
        mimeType: humMime,
        hint: humHint,
      });
      setHumResult(res);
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
      setVoiceStatus('Voice search not supported in this browser.');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    setVoiceStatus('Listening… speak song name');
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript || '';
      setVoiceStatus(`Heard: "${transcript}"`);
      if (transcript) onPlayQuery(transcript);
    };
    rec.onerror = () => setVoiceStatus('Could not hear clearly. Try again.');
    rec.start();
  };

  const handleStartDj = async () => {
    await runTask(async () => {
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
      if ('speechSynthesis' in window && res.introScript) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(res.introScript);
          utter.lang = 'hi-IN';
          utter.rate = 1.02;
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore if TTS unavailable
        }
      }
    });
  };

  const navItems: Array<{ id: AiSubTab; label: string; icon: typeof Bot; tier: PaidVipTier }> = [
    { id: 'mood', label: 'Mood AI', icon: Sparkles, tier: 'silver' },
    { id: 'daily', label: 'Daily Picks', icon: Sun, tier: 'silver' },
    { id: 'hum', label: 'Voice & Hum', icon: Mic, tier: 'silver' },
    { id: 'assistant', label: 'AI Assistant', icon: Bot, tier: 'gold' },
    { id: 'playlist', label: 'AI Playlist', icon: ListMusic, tier: 'gold' },
    { id: 'dj', label: 'AI DJ Mode', icon: Radio, tier: 'diamond' },
  ];

  const renderTrackRow = (t: AiTrackSuggestion, key: string) => (
    <div
      key={key}
      className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3 flex items-center justify-between gap-3"
    >
      <div className="min-w-0">
        <p className="text-xs font-bold text-[#fefce8] truncate">{t.title}</p>
        <p className="text-[11px] text-[#f5d77a] truncate">{t.artist}</p>
        {(t.reason || t.transitionNote || t.confidence) && (
          <p className="text-[10px] text-[#a596b8] mt-0.5 line-clamp-1">
            {t.reason || t.transitionNote || `Match: ${t.confidence}`}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onPlayQuery(t.searchQuery || `${t.title} ${t.artist}`)}
        className="shrink-0 inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[11px] font-bold text-[#090704] cursor-pointer"
        style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
      >
        <Play className="h-3 w-3 fill-current" /> Play
      </button>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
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
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold cursor-pointer transition-all ${
                active
                  ? 'border-[#f5d77a] bg-[#d4af37]/20 text-[#f5d77a]'
                  : 'border-white/10 bg-black/35 text-[#cabfd6] hover:bg-white/5'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
              {!unlocked && <span className="text-[10px]">🔒</span>}
            </button>
          );
        })}
      </div>

      {errMsg && (
        <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 flex items-center gap-2 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}

      {/* Mood Recommendations */}
      {sub === 'mood' &&
        (!hasTier('silver') ? (
          <VipLockGate
            requiredTier="silver"
            featureName="AI Mood-Based Music Recommendations"
            description="Let Vs Music AI read your vibe and instantly curate real songs tailored to drives, workouts, late-night lo-fi, or celebrations."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-[#fefce8]">Pick Your Mood</h3>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={busy}
                  onClick={() => handleFetchMood(m)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    selectedMood === m
                      ? 'border-[#f5d77a] bg-[#d4af37]/20 text-[#f5d77a]'
                      : 'border-white/10 bg-black/35 text-[#cbbd9b] hover:bg-white/5'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            {busy && (
              <div className="flex items-center gap-2 text-xs text-[#f5d77a] py-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Curating songs with AI…
              </div>
            )}
            {moodResult && (
              <div className="space-y-3 pt-2">
                <div>
                  <h4 className="text-sm font-bold text-[#f5d77a]">{moodResult.moodTitle}</h4>
                  <p className="text-xs text-[#cabfd6]">{moodResult.vibeSummary}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {moodResult.recommendations.map((t, i) => renderTrackRow(t, `mood-${i}`))}
                </div>
              </div>
            )}
          </div>
        ))}

      {/* Daily Suggestions */}
      {sub === 'daily' &&
        (!hasTier('silver') ? (
          <VipLockGate
            requiredTier="silver"
            featureName="Personalized Daily Music Suggestions"
            description="Smart discovery tuned to your favorite artists, play history, and time of day."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#fefce8]">Daily Smart Discovery</h3>
                <p className="text-xs text-[#a89a7a]">Fresh tracks matched to your listening taste</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleFetchDaily}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-[#090704] cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Generate Today&apos;s Picks
              </button>
            </div>
            {dailyResult && (
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#f5d77a]">{dailyResult.headline}</p>
                <div className="flex flex-wrap gap-1.5">
                  {dailyResult.discoveryTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => onPlayQuery(tag)}
                      className="rounded-full bg-purple-500/20 border border-purple-400/30 px-3 py-1 text-[11px] font-semibold text-purple-200 cursor-pointer"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {dailyResult.tracks.map((t, i) => renderTrackRow(t, `daily-${i}`))}
                </div>
              </div>
            )}
          </div>
        ))}

      {/* Voice & Hum-to-Song */}
      {sub === 'hum' &&
        (!hasTier('silver') ? (
          <VipLockGate
            requiredTier="silver"
            featureName="Voice Search & Hum-to-Song AI"
            description="Speak a song name or hum a melody into your mic and let Vs Music AI find matching tracks."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-[#f5d77a]" />
                <h3 className="text-sm font-extrabold text-[#fefce8]">Voice Music Search</h3>
              </div>
              <p className="text-xs text-[#a89a7a]">Tap and say any Hindi, Punjabi, Haryanvi, or English song name.</p>
              <button
                type="button"
                onClick={handleVoiceSearch}
                className="w-full rounded-2xl py-4 text-xs font-extrabold text-[#090704] flex items-center justify-center gap-2 cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
              >
                <Mic className="h-4 w-4" /> Tap to Speak Song Name
              </button>
              {voiceStatus && <p className="text-xs text-[#f5d77a]">{voiceStatus}</p>}
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <AudioWaveform className="h-4 w-4 text-[#c4b5fd]" />
                <h3 className="text-sm font-extrabold text-[#fefce8]">Hum-to-Song Search</h3>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={recording ? stopHumRecord : startHumRecord}
                  className={`flex-1 rounded-2xl py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    recording ? 'bg-rose-600 text-white' : 'bg-purple-600/80 text-white'
                  }`}
                >
                  {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  {recording ? 'Stop Recording' : humClipB64 ? 'Re-record Hum' : 'Record Hum (7s)'}
                </button>
              </div>
              <input
                type="text"
                value={humHint}
                onChange={(e) => setHumHint(e.target.value)}
                placeholder="Optional lyrics clue or vibe (e.g. 'tum hi ho piano')"
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#f5d77a]"
              />
              <button
                type="button"
                disabled={busy || (!humClipB64 && !humHint.trim())}
                onClick={handleHumSearch}
                className="w-full rounded-full py-2.5 text-xs font-extrabold text-[#090704] cursor-pointer disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
              >
                {busy ? 'Analyzing melody…' : 'Identify Song'}
              </button>
              {humResult && (
                <div className="space-y-2 pt-2">
                  <p className="text-[11px] text-[#cbbd9b]">{humResult.analysis}</p>
                  {humResult.matches.map((t, i) => renderTrackRow(t, `hum-${i}`))}
                </div>
              )}
            </div>
          </div>
        ))}

      {/* AI Music Assistant */}
      {sub === 'assistant' &&
        (!hasTier('gold') ? (
          <VipLockGate
            requiredTier="gold"
            featureName="AI Music Assistant"
            description="Your personal Hinglish & English music concierge for song recommendations, lyrics trivia, and custom EQ tips."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <div className="rounded-3xl border border-[#f5d77a]/25 bg-[#0e0914]/90 p-5 flex flex-col h-[420px]">
            <div className="flex-1 overflow-y-auto vs-scroll space-y-3 pr-1">
              {chatLog.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'text-[#090704] font-semibold'
                        : 'border border-white/10 bg-black/45 text-[#fefce8]'
                    }`}
                    style={
                      m.role === 'user'
                        ? { background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }
                        : undefined
                    }
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {busy && (
                <div className="text-xs text-[#f5d77a] flex items-center gap-2">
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
                placeholder="Ask AI about songs, artists, EQ settings…"
                className="flex-1 rounded-full border border-white/15 bg-black/50 px-4 py-2.5 text-xs text-white outline-none focus:border-[#f5d77a]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleSendChat}
                className="h-10 w-10 shrink-0 rounded-full flex items-center justify-center text-[#090704] cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}

      {/* AI Playlist Generator */}
      {sub === 'playlist' &&
        (!hasTier('gold') ? (
          <VipLockGate
            requiredTier="gold"
            featureName="AI Playlist Generator"
            description="Describe any mood, road trip, gym vibe, or occasion — AI builds a complete tracklist and saves it straight to your private cloud library."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <div className="rounded-3xl border border-[#f5d77a]/25 bg-[#0e0914]/90 p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-[#fefce8]">AI Playlist Architect</h3>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={plPrompt}
                onChange={(e) => setPlPrompt(e.target.value)}
                placeholder="Describe your dream playlist…"
                className="flex-1 rounded-2xl border border-white/15 bg-black/45 px-4 py-2.5 text-xs text-white outline-none focus:border-[#f5d77a]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleGeneratePlaylist}
                className="rounded-2xl px-5 py-2.5 text-xs font-extrabold text-[#090704] cursor-pointer flex items-center justify-center gap-1.5"
                style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Generate
              </button>
            </div>

            {genPlaylist && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-base font-extrabold text-[#f5d77a]">{genPlaylist.name}</h4>
                    <p className="text-xs text-[#cabfd6]">{genPlaylist.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveAiPlaylist}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#f5d77a]/40 bg-[#d4af37]/15 px-4 py-1.5 text-xs font-bold text-[#f5d77a] cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" /> Save Private Playlist
                  </button>
                </div>
                {plSavedMsg && <p className="text-xs text-emerald-300">{plSavedMsg}</p>}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {genPlaylist.tracks.map((t, i) => renderTrackRow(t, `pl-${i}`))}
                </div>
              </div>
            )}
          </div>
        ))}

      {/* AI DJ Mode */}
      {sub === 'dj' &&
        (!hasTier('diamond') ? (
          <VipLockGate
            requiredTier="diamond"
            featureName="Diamond AI Radio DJ Mode"
            description="Your private AI Radio DJ creates live Hinglish shoutout intros, auto-tunes your spatial FX & crossfade, and lines up a seamless non-stop set."
            onUpgradeClick={onUpgradeClick}
          />
        ) : (
          <div className="rounded-3xl border border-purple-400/35 bg-gradient-to-br from-[#1b0b32] via-[#10081c] to-[#1a1306] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-[#f5d77a]" />
              <h3 className="text-sm font-extrabold text-[#fefce8]">AI DJ Live Session</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={djVibe}
                onChange={(e) => setDjVibe(e.target.value)}
                placeholder="DJ Set Vibe"
                className="sm:col-span-2 rounded-2xl border border-white/15 bg-black/45 px-4 py-2.5 text-xs text-white outline-none focus:border-[#f5d77a]"
              />
              <select
                value={djEnergy}
                onChange={(e) => setDjEnergy(e.target.value)}
                className="rounded-2xl border border-white/15 bg-[#120b18] px-3.5 py-2.5 text-xs text-white outline-none"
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
              className="rounded-full px-6 py-2.5 text-xs font-extrabold text-[#090704] cursor-pointer inline-flex items-center gap-2"
              style={{ background: 'linear-gradient(135deg, #c084fc, #f5d77a)' }}
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5" />}
              Launch AI DJ Set
            </button>

            {djResult && (
              <div className="space-y-3 pt-2">
                <div className="rounded-2xl border border-[#f5d77a]/30 bg-black/40 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#c4b5fd]">
                    {djResult.djName} · FX: {djResult.recommendedFx.toUpperCase()} · Crossfade {djResult.crossfadeSec}s
                  </p>
                  <p className="mt-1.5 text-xs italic text-[#fefce8] leading-relaxed">
                    &ldquo;{djResult.introScript}&rdquo;
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {djResult.queue.map((t, i) => renderTrackRow(t, `dj-${i}`))}
                </div>
              </div>
            )}
          </div>
        ))}
    </div>
  );
}
