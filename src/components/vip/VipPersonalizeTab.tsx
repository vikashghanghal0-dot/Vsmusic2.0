import { useState } from 'react';
import {
  Palette,
  Image as ImageIcon,
  Smartphone,
  Moon,
  Headphones,
  Check,
  Lock,
  Send,
  Tag,
} from 'lucide-react';
import {
  EXCLUSIVE_VIP_THEMES,
  VIP_APP_ICONS,
  VIP_PLAYER_BACKGROUNDS,
} from '../../constants/vip';
import { useVip } from '../../context/VipContext';
import type { PaidVipTier } from '../../types/vip';

interface VipPersonalizeTabProps {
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
  onUpgradeClick: (tier: PaidVipTier) => void;
}

export function VipPersonalizeTab({
  activeThemeId,
  onSelectTheme,
  playerBgPreset,
  onSelectPlayerBg,
  customAppIcon,
  onSelectAppIcon,
  customAlbumArt,
  onCustomAlbumArtChange,
  sleepMinutes,
  onSetSleepTimer,
  onUpgradeClick,
}: VipPersonalizeTabProps) {
  const { hasTier, profile, savePreferences, supportTickets, submitSupportTicket } = useVip();
  const [catInput, setCatInput] = useState('');
  const [categories, setCategories] = useState<string[]>(
    profile?.customCategories?.length ? profile.customCategories : ['Trending', 'Late Night', 'Gym Bass'],
  );
  const [subject, setSubject] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');
  const [ticketStatus, setTicketStatus] = useState('');

  const addCategory = async () => {
    const clean = catInput.trim().slice(0, 24);
    if (!clean || categories.includes(clean) || categories.length >= 10) return;
    const next = [...categories, clean];
    setCategories(next);
    setCatInput('');
    await savePreferences({ customCategories: next });
  };

  const removeCategory = async (cat: string) => {
    const next = categories.filter((c) => c !== cat);
    setCategories(next);
    await savePreferences({ customCategories: next });
  };

  const handleSubmitTicket = async () => {
    if (subject.trim().length < 3 || ticketMsg.trim().length < 5) {
      setTicketStatus('Please add a clear subject and message.');
      return;
    }
    const ok = await submitSupportTicket(subject, ticketMsg);
    if (ok) {
      setSubject('');
      setTicketMsg('');
      setTicketStatus('Priority ticket submitted! Track its status below.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Exclusive VIP Themes */}
      <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-[#f5d77a]" />
          <h3 className="text-sm font-extrabold text-[#fefce8]">Exclusive VIP Themes</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {EXCLUSIVE_VIP_THEMES.map((t) => {
            const unlocked = hasTier(t.requiredTier);
            const active = activeThemeId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (!unlocked) return onUpgradeClick(t.requiredTier);
                  onSelectTheme(t.id);
                  savePreferences({ customThemeId: t.id });
                }}
                className={`rounded-2xl border p-4 text-left cursor-pointer transition-all ${
                  active ? 'border-[#f5d77a] shadow-[0_0_20px_rgba(212,175,55,0.2)]' : 'border-white/10 hover:border-white/25'
                }`}
                style={{ background: `linear-gradient(135deg, ${t.bg} 0%, ${t.bgElevated} 60%, ${t.glow1} 100%)` }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex gap-1.5">
                    <span className="h-3.5 w-3.5 rounded-full" style={{ background: t.accent }} />
                    <span className="h-3.5 w-3.5 rounded-full" style={{ background: t.accent2 }} />
                  </div>
                  {active ? (
                    <Check className="h-4 w-4 text-[#f5d77a]" />
                  ) : !unlocked ? (
                    <Lock className="h-3.5 w-3.5 text-[#f5d77a]" />
                  ) : null}
                </div>
                <p className="mt-3 text-xs font-bold text-white">{t.name}</p>
                <p className="text-[10px] uppercase tracking-wider text-[#f5d77a]/80 mt-0.5">
                  {unlocked ? (active ? 'Active' : 'Apply') : `${t.requiredTier} VIP`}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom App Icons & Player Backgrounds */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#c4b5fd]" />
            <h3 className="text-sm font-extrabold text-[#fefce8]">Custom App Icons</h3>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {VIP_APP_ICONS.map((icon) => {
              const unlocked = hasTier(icon.requiredTier);
              const active = customAppIcon === icon.id;
              return (
                <button
                  key={icon.id}
                  type="button"
                  onClick={() => {
                    if (!unlocked && icon.requiredTier !== 'free') {
                      return onUpgradeClick(icon.requiredTier as PaidVipTier);
                    }
                    onSelectAppIcon(icon.id);
                    savePreferences({ customAppIcon: icon.id });
                  }}
                  className={`rounded-2xl border p-3 flex items-center gap-3 cursor-pointer ${
                    active ? 'border-[#f5d77a] bg-[#d4af37]/15' : 'border-white/10 bg-black/35'
                  }`}
                >
                  <div
                    className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center font-black text-sm shadow-lg"
                    style={{ background: icon.bg, color: icon.fg }}
                  >
                    {icon.badge}
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-xs font-bold text-[#fefce8] truncate">{icon.name}</p>
                    <p className="text-[10px] text-[#a89a7a] uppercase">
                      {unlocked ? (active ? 'Selected' : 'Ready') : `${icon.requiredTier} 🔒`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[#f5d77a]" />
            <h3 className="text-sm font-extrabold text-[#fefce8]">Player Backgrounds</h3>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {VIP_PLAYER_BACKGROUNDS.map((bg) => {
              const unlocked = hasTier(bg.requiredTier);
              const active = playerBgPreset === bg.id;
              return (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => {
                    if (!unlocked && bg.requiredTier !== 'free') {
                      return onUpgradeClick(bg.requiredTier as PaidVipTier);
                    }
                    onSelectPlayerBg(bg.id);
                    savePreferences({ playerBgPreset: bg.id });
                  }}
                  className={`h-20 rounded-2xl border p-3 flex flex-col justify-end text-left cursor-pointer ${
                    active ? 'border-[#f5d77a]' : 'border-white/10'
                  }`}
                  style={{ background: bg.css }}
                >
                  <p className="text-[11px] font-bold text-white drop-shadow">{bg.name}</p>
                  {!unlocked && <p className="text-[9px] text-[#f5d77a]">{bg.requiredTier.toUpperCase()} 🔒</p>}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Custom Album Art Override + Smart Sleep Timer + Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-3">
          <h4 className="text-xs font-extrabold text-[#fefce8]">Custom Album Art URL</h4>
          <input
            type="url"
            value={customAlbumArt}
            onChange={(e) => onCustomAlbumArtChange(e.target.value)}
            placeholder="https://... (optional override)"
            className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-[#f5d77a]"
          />
          {customAlbumArt && (
            <button
              type="button"
              onClick={() => onCustomAlbumArtChange('')}
              className="text-[11px] text-[#f5d77a] underline cursor-pointer"
            >
              Restore default cover art
            </button>
          )}
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-3">
          <div className="flex items-center gap-1.5">
            <Moon className="h-4 w-4 text-[#c4b5fd]" />
            <h4 className="text-xs font-extrabold text-[#fefce8]">Smart Sleep Timer</h4>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[0, 15, 30, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onSetSleepTimer(m)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                  sleepMinutes === m ? 'bg-[#d4af37] text-[#090704]' : 'bg-white/10 text-[#e5dcc5]'
                }`}
              >
                {m === 0 ? 'Off' : `${m}m`}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0e0914]/90 p-5 space-y-3">
          <div className="flex items-center gap-1.5">
            <Tag className="h-4 w-4 text-[#f5d77a]" />
            <h4 className="text-xs font-extrabold text-[#fefce8]">Custom Music Categories</h4>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={catInput}
              onChange={(e) => setCatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCategory()}
              placeholder="Add category"
              className="flex-1 rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={addCategory}
              className="rounded-xl bg-[#d4af37] px-3 py-1.5 text-xs font-bold text-[#090704] cursor-pointer"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => removeCategory(c)}
                className="rounded-full border border-white/15 bg-black/35 px-2.5 py-0.5 text-[10px] text-[#e5dcc5] cursor-pointer hover:border-rose-400"
              >
                {c} ×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Priority Customer Support */}
      <div className="rounded-3xl border border-[#f5d77a]/25 bg-[#0e0914]/90 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Headphones className="h-4 w-4 text-[#f5d77a]" />
          <div>
            <h3 className="text-sm font-extrabold text-[#fefce8]">Priority VIP Customer Support</h3>
            <p className="text-[11px] text-[#a89a7a]">
              {hasTier('diamond')
                ? 'Diamond VIP Priority Desk active'
                : 'Send feedback or request help directly inside Vs Music'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#f5d77a]"
          />
          <input
            type="text"
            value={ticketMsg}
            onChange={(e) => setTicketMsg(e.target.value)}
            placeholder="Describe your request or issue…"
            className="rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#f5d77a]"
          />
        </div>
        <button
          type="button"
          onClick={handleSubmitTicket}
          className="inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-extrabold text-[#090704] cursor-pointer"
          style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
        >
          <Send className="h-3.5 w-3.5" /> Submit Ticket
        </button>
        {ticketStatus && <p className="text-xs text-emerald-300">{ticketStatus}</p>}

        {supportTickets.length > 0 && (
          <div className="space-y-2 pt-2">
            {supportTickets.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-white/10 bg-black/35 px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#fefce8] truncate">{t.subject}</p>
                  <p className="text-[11px] text-[#9c8ea8] truncate">{t.message}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[#d4af37]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#f5d77a]">
                  {t.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
