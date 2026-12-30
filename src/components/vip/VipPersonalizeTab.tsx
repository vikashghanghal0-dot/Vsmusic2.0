import { useState } from 'react';
import { Check, Lock, Send } from 'lucide-react';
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
  const { hasTier, profile, savePreferences, supportTickets, submitSupportTicket, isApkMode } = useVip();
  const [catInput, setCatInput] = useState('');
  const [categories, setCategories] = useState<string[]>(
    profile?.customCategories?.length ? profile.customCategories : ['Trending', 'Late Night', 'Gym Bass'],
  );
  const [subject, setSubject] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');
  const [ticketStatus, setTicketStatus] = useState('');

  const safeCustomArt = /^https?:\/\//i.test(customAlbumArt.trim()) ? customAlbumArt.trim() : '';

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
      setTicketStatus(isApkMode ? 'Ticket saved on this device.' : 'Ticket submitted. Status shown below.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Exclusive VIP Themes */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#f5f3ee]">Exclusive Themes</h3>
          <p className="text-xs text-[#8f8980] mt-0.5">Instant full-app palette switch.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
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
                  active ? 'border-[#e5c158]' : 'border-white/[0.08] hover:border-white/[0.2]'
                }`}
                style={{ background: `linear-gradient(135deg, ${t.bg} 0%, ${t.bgElevated} 68%, ${t.glow1} 100%)` }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex gap-1.5">
                    <span className="h-3.5 w-3.5 rounded-full" style={{ background: t.accent }} />
                    <span className="h-3.5 w-3.5 rounded-full" style={{ background: t.accent2 }} />
                  </div>
                  {active ? (
                    <Check className="h-4 w-4 text-[#e5c158]" />
                  ) : !unlocked ? (
                    <Lock className="h-3.5 w-3.5 text-[#e5c158]" />
                  ) : null}
                </div>
                <p className="mt-4 text-sm font-semibold text-white">{t.name}</p>
                <p className="text-xs text-white/70 mt-0.5 capitalize">
                  {unlocked ? (active ? 'Active theme' : 'Tap to apply') : `${t.requiredTier} required`}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* In-App Icon & Player Background */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#f5f3ee]">App Brand Badge</h3>
            <p className="text-xs text-[#8f8980] mt-0.5">Updates the Vs Music emblem inside the app.</p>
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
                  className={`rounded-2xl border p-3.5 flex items-center gap-3 cursor-pointer transition-colors ${
                    active ? 'border-[#e5c158] bg-[#e5c158]/10' : 'border-white/[0.08] bg-black/30 hover:bg-white/[0.04]'
                  }`}
                >
                  <div
                    className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center font-bold text-sm"
                    style={{ background: icon.bg, color: icon.fg }}
                  >
                    {icon.badge}
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-xs font-semibold text-[#f5f3ee] truncate">{icon.name}</p>
                    <p className="text-[11px] text-[#8f8980] capitalize">
                      {unlocked ? (active ? 'Selected' : 'Apply') : `${icon.requiredTier} locked`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#f5f3ee]">Full Player Backdrop</h3>
            <p className="text-xs text-[#8f8980] mt-0.5">Live background inside the full-screen player.</p>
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
                  className={`h-22 rounded-2xl border p-3.5 flex flex-col justify-end text-left cursor-pointer transition-all ${
                    active ? 'border-[#e5c158]' : 'border-white/[0.08]'
                  }`}
                  style={{ background: bg.css }}
                >
                  <p className="text-xs font-semibold text-white">{bg.name}</p>
                  <p className="text-[11px] text-white/75 capitalize">
                    {unlocked ? (active ? 'Active' : 'Apply') : `${bg.requiredTier} locked`}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Custom Cover Art + Sleep Timer + Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-5 space-y-3">
          <h4 className="text-sm font-semibold text-[#f5f3ee]">Custom Cover Art</h4>
          <input
            type="url"
            value={customAlbumArt}
            onChange={(e) => onCustomAlbumArtChange(e.target.value)}
            placeholder="https://... image URL"
            className="w-full min-h-[42px] rounded-xl border border-white/[0.12] bg-black/40 px-3.5 text-xs text-white outline-none focus:border-[#e5c158]"
          />
          {safeCustomArt && (
            <div className="flex items-center gap-3 pt-1">
              <img
                src={safeCustomArt}
                alt="Custom cover preview"
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-xl object-cover bg-white/[0.06]"
              />
              <button
                type="button"
                onClick={() => onCustomAlbumArtChange('')}
                className="text-xs font-medium text-[#e5c158] hover:underline cursor-pointer"
              >
                Restore default cover
              </button>
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-5 space-y-3">
          <h4 className="text-sm font-semibold text-[#f5f3ee]">Sleep Timer</h4>
          <div className="flex flex-wrap gap-2">
            {[0, 15, 30, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onSetSleepTimer(m)}
                className={`min-h-[40px] rounded-xl px-3.5 text-xs font-medium cursor-pointer transition-colors tabular-nums ${
                  sleepMinutes === m
                    ? 'bg-[#e5c158] text-[#0b0a09]'
                    : 'border border-white/[0.08] bg-black/30 text-[#d4cfc7] hover:bg-white/[0.06]'
                }`}
              >
                {m === 0 ? 'Off' : `${m}m`}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-5 space-y-3">
          <h4 className="text-sm font-semibold text-[#f5f3ee]">Saved Categories</h4>
          <div className="flex gap-2">
            <input
              type="text"
              value={catInput}
              onChange={(e) => setCatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCategory()}
              placeholder="Add tag"
              className="flex-1 min-h-[40px] rounded-xl border border-white/[0.12] bg-black/40 px-3 text-xs text-white outline-none focus:border-[#e5c158]"
            />
            <button
              type="button"
              onClick={addCategory}
              className="min-h-[40px] rounded-xl bg-[#e5c158] px-4 text-xs font-semibold text-[#0b0a09] cursor-pointer"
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
                className="min-h-[32px] rounded-lg border border-white/[0.1] bg-black/30 px-2.5 text-xs text-[#d4cfc7] cursor-pointer hover:border-rose-400/50"
              >
                {c} ×
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Priority Support */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#121016] p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#f5f3ee]">Priority Support</h3>
          <p className="text-xs text-[#8f8980] mt-0.5">
            {hasTier('diamond') ? 'Diamond priority queue active.' : 'Send feedback or report an issue.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="min-h-[44px] rounded-xl border border-white/[0.12] bg-black/40 px-4 text-xs text-white outline-none focus:border-[#e5c158]"
          />
          <input
            type="text"
            value={ticketMsg}
            onChange={(e) => setTicketMsg(e.target.value)}
            placeholder="Describe your request…"
            className="min-h-[44px] rounded-xl border border-white/[0.12] bg-black/40 px-4 text-xs text-white outline-none focus:border-[#e5c158]"
          />
        </div>
        <button
          type="button"
          onClick={handleSubmitTicket}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#e5c158] px-5 text-xs font-semibold text-[#0b0a09] hover:bg-[#f0d06e] cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" /> Submit Request
        </button>
        {ticketStatus && <p className="text-xs text-emerald-300">{ticketStatus}</p>}

        {supportTickets.length > 0 && (
          <div className="divide-y divide-white/[0.06] pt-2">
            {supportTickets.map((t) => (
              <div key={t.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-[#f5f3ee] truncate">{t.subject}</p>
                  <p className="text-[#8f8980] truncate">{t.message}</p>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-[#e5c158] capitalize">
                  {t.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
