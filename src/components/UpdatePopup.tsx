import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  Rocket,
  Sparkles,
  X,
  Send,
  AlertCircle,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  APP_BUILD_NUMBER,
  APP_VERSION,
  DEFAULT_APK_URL,
  GITHUB_LATEST_RELEASE_API,
  type AppReleaseDoc,
} from '../constants/version';
import { useVip } from '../context/VipContext';

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  assets?: Array<{
    name?: string;
    browser_download_url?: string;
  }>;
}

function parseGitHubRelease(data: GitHubReleaseResponse): AppReleaseDoc | null {
  if (!data || typeof data !== 'object') return null;
  const tag = String(data.tag_name || '').trim();
  const body = String(data.body || '');

  // Prefer explicit build:<number> marker embedded by build-apk.yml
  let buildNumber = 0;
  const buildMatch = body.match(/build:(\d+)/i);
  if (buildMatch) {
    buildNumber = Number(buildMatch[1]);
  } else {
    // Fallback: parse v2.5.<num> tag
    const verParts = tag.replace(/^v/i, '').split('.');
    if (verParts.length >= 3 && /^\d+$/.test(verParts[2])) {
      buildNumber = 250 + Number(verParts[2]);
    }
  }
  if (!Number.isFinite(buildNumber) || buildNumber <= APP_BUILD_NUMBER) return null;

  const apkAsset = Array.isArray(data.assets)
    ? data.assets.find(
        (a) =>
          typeof a?.browser_download_url === 'string' &&
          a.browser_download_url.startsWith('https://') &&
          /\.apk$/i.test(a.name || a.browser_download_url)
      )
    : undefined;

  const notes = body
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !/^build:\d+$/i.test(line))
    .slice(0, 6);

  return {
    version: tag.replace(/^v/i, '') || `build-${buildNumber}`,
    buildNumber,
    title: data.name?.trim() || `Vs Music ${tag || 'New Update'} Live!`,
    notes: notes.length > 0 ? notes : ['Bug fixes & new features from GitHub'],
    apkUrl: apkAsset?.browser_download_url || DEFAULT_APK_URL,
    forceUpdate: false,
  };
}

const DISMISSED_KEY = 'vs_dismissed_release_build_v1';
const ADMIN_EMAIL = 'vikashghanghal0@gmail.com';

interface UpdatePopupProps {
  onSwReload?: () => void;
}

export function UpdatePopup({ onSwReload }: UpdatePopupProps) {
  const { user } = useVip();
  const [cloudRelease, setCloudRelease] = useState<AppReleaseDoc | null>(null);
  const [githubRelease, setGithubRelease] = useState<AppReleaseDoc | null>(null);
  const [swReady, setSwReady] = useState(false);
  const [dismissedBuild, setDismissedBuild] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(DISMISSED_KEY) || 0);
    } catch {
      return 0;
    }
  });
  const [swDismissed, setSwDismissed] = useState(false);

  // Admin Release Publisher Modal
  const isAdmin =
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === ADMIN_EMAIL;
  const [publisherOpen, setPublisherOpen] = useState(false);
  const [pubVersion, setPubVersion] = useState('2.6.0');
  const [pubBuild, setPubBuild] = useState(APP_BUILD_NUMBER + 1);
  const [pubTitle, setPubTitle] = useState('New Vs Music Update Live!');
  const [pubNotes, setPubNotes] = useState(
    'VIP Black & Gold Studio added\n20-Band EQ & AI DJ Mode\nAudio quality & seek stability upgraded',
  );
  const [pubApkUrl, setPubApkUrl] = useState(DEFAULT_APK_URL);
  const [pubForce, setPubForce] = useState(false);
  const [pubStatus, setPubStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Automatic zero-login GitHub Releases update checker (runs on open, app resume & every 10 min)
  useEffect(() => {
    let active = true;
    const checkGithubRelease = async () => {
      try {
        const res = await fetch(GITHUB_LATEST_RELEASE_API, {
          cache: 'no-store',
          headers: { Accept: 'application/vnd.github+json' },
        });
        if (!res.ok) return;
        const json = (await res.json()) as GitHubReleaseResponse;
        if (!active) return;
        setGithubRelease(parseGitHubRelease(json));
      } catch {
        // Offline or rate-limited — ignore quietly
      }
    };

    checkGithubRelease();
    const intervalId = window.setInterval(checkGithubRelease, 10 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkGithubRelease();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Real-time Firestore listener for Admin-published updates (optional manual override)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'appConfig', 'release'),
      (snap) => {
        if (!snap.exists()) {
          setCloudRelease(null);
          return;
        }
        const data = snap.data() as Partial<AppReleaseDoc>;
        if (
          typeof data.buildNumber === 'number' &&
          typeof data.version === 'string' &&
          data.buildNumber > APP_BUILD_NUMBER
        ) {
          setCloudRelease({
            version: data.version,
            buildNumber: data.buildNumber,
            title: data.title || 'New Update Available!',
            notes: Array.isArray(data.notes) ? data.notes.slice(0, 10) : [],
            apkUrl: typeof data.apkUrl === 'string' && data.apkUrl.startsWith('https://') ? data.apkUrl : '',
            webReload: Boolean(data.webReload),
            forceUpdate: Boolean(data.forceUpdate),
          });
        } else {
          setCloudRelease(null);
        }
      },
      () => {
        // Silently ignore if release doc has not been created yet
      },
    );
    return () => unsub();
  }, []);

  // Listen for Service Worker PWA update event dispatched from main.tsx
  useEffect(() => {
    const handleSwUpdate = () => setSwReady(true);
    const handleOpenPublisher = () => setPublisherOpen(true);
    window.addEventListener('vs-pwa-update', handleSwUpdate);
    window.addEventListener('vs-open-release-publisher', handleOpenPublisher);
    return () => {
      window.removeEventListener('vs-pwa-update', handleSwUpdate);
      window.removeEventListener('vs-open-release-publisher', handleOpenPublisher);
    };
  }, []);

  // Pick whichever available update (automatic GitHub Release or manual Firestore broadcast) is newer
  const activeRelease: AppReleaseDoc | null =
    githubRelease && cloudRelease
      ? githubRelease.buildNumber >= cloudRelease.buildNumber
        ? githubRelease
        : cloudRelease
      : githubRelease || cloudRelease;

  const showCloudPopup =
    Boolean(activeRelease) &&
    (Boolean(activeRelease?.forceUpdate) || (activeRelease?.buildNumber || 0) > dismissedBuild);

  const showSwPopup = !showCloudPopup && swReady && !swDismissed;

  const dismissCloud = () => {
    if (!activeRelease || activeRelease.forceUpdate) return;
    setDismissedBuild(activeRelease.buildNumber);
    try {
      localStorage.setItem(DISMISSED_KEY, String(activeRelease.buildNumber));
    } catch {
      // ignore storage errors
    }
  };

  const handlePublishRelease = async () => {
    if (!isAdmin || !user) return;
    setPublishing(true);
    setPubStatus(null);
    const cleanUrl = pubApkUrl.trim();
    if (cleanUrl && !cleanUrl.startsWith('https://')) {
      setPubStatus({ kind: 'err', text: 'APK Download URL must start with https://' });
      setPublishing(false);
      return;
    }
    const notesList = pubNotes
      .split('\n')
      .map((s) => s.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 10);

    try {
      await setDoc(doc(db, 'appConfig', 'release'), {
        version: pubVersion.trim().slice(0, 24) || '2.6.0',
        buildNumber: Math.max(1, Number(pubBuild) || APP_BUILD_NUMBER + 1),
        title: pubTitle.trim().slice(0, 100) || 'New Update Available!',
        notes: notesList,
        apkUrl: cleanUrl,
        webReload: true,
        forceUpdate: pubForce,
        publishedBy: user.email || 'Admin',
        updatedAt: serverTimestamp(),
      });
      setPubStatus({
        kind: 'ok',
        text: `Update v${pubVersion.trim()} broadcast live! Every user app will now see the Update Popup.`,
      });
      setPubBuild((b) => b + 1);
    } catch (err) {
      setPubStatus({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to publish update alert.',
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <>
      {/* User-Facing Update Available Popup */}
      <AnimatePresence>
        {(showCloudPopup || showSwPopup) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[140] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.24 }}
              className="relative w-full max-w-md overflow-hidden rounded-[2rem] border border-[#f5d77a]/45 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] text-[#fefce8]"
              style={{
                background:
                  'radial-gradient(ellipse 90% 65% at 50% 0%, rgba(126,34,206,0.38), rgba(13,9,18,0.98) 70%)',
              }}
            >
              {!(showCloudPopup && activeRelease?.forceUpdate) && (
                <button
                  type="button"
                  onClick={() => (showCloudPopup ? dismissCloud() : setSwDismissed(true))}
                  className="absolute right-4 top-4 h-8 w-8 rounded-full border border-white/15 bg-white/5 flex items-center justify-center text-[#cabfd6] hover:bg-white/15 cursor-pointer"
                  aria-label="Close update popup"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-[#090704] shadow-[0_0_28px_rgba(212,175,55,0.42)]"
                style={{ background: 'linear-gradient(135deg, #b8860b 0%, #f5d77a 55%, #d4af37 100%)' }}
              >
                <Rocket className="h-7 w-7" />
              </div>

              <div className="text-center">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#f5d77a]/35 bg-black/40 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#f5d77a]">
                  <Sparkles className="h-3 w-3" />
                  {showCloudPopup ? `v${activeRelease?.version} Available` : 'New Web Update'}
                </span>
                <h2 className="mt-2.5 text-xl font-black tracking-tight">
                  {showCloudPopup ? activeRelease?.title : 'Fresh Update Ready!'}
                </h2>
                <p className="mt-1 text-xs text-[#cbbd9b]">
                  Current version: v{APP_VERSION} · Update karke naye features ka maza lo!
                </p>
              </div>

              {showCloudPopup && activeRelease && activeRelease.notes.length > 0 && (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-4 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#f5d77a]">
                    What&apos;s New
                  </p>
                  <ul className="space-y-1.5">
                    {activeRelease.notes.map((n, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[#ede6d6]">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-300" />
                        <span>{n}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
                {showCloudPopup && activeRelease?.apkUrl ? (
                  <a
                    href={activeRelease.apkUrl}
                    download="Vs-Music.apk"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => !activeRelease.forceUpdate && dismissCloud()}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-full py-2.5 px-5 text-xs font-extrabold text-[#090704] shadow-[0_0_24px_rgba(212,175,55,0.3)]"
                    style={{ background: 'linear-gradient(135deg, #b8860b 0%, #f5d77a 52%, #d4af37 100%)' }}
                  >
                    <Download className="h-4 w-4" />
                    Download &amp; Update APK
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (onSwReload) onSwReload();
                      else window.location.reload();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-full py-2.5 px-5 text-xs font-extrabold text-[#090704] cursor-pointer shadow-[0_0_24px_rgba(212,175,55,0.3)]"
                    style={{ background: 'linear-gradient(135deg, #b8860b 0%, #f5d77a 52%, #d4af37 100%)' }}
                  >
                    <RefreshCw className="h-4 w-4" />
                    Update Now
                  </button>
                )}

                {!(showCloudPopup && activeRelease?.forceUpdate) && (
                  <button
                    type="button"
                    onClick={() => (showCloudPopup ? dismissCloud() : setSwDismissed(true))}
                    className="rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold text-[#e5dcc5] hover:bg-white/10 cursor-pointer"
                  >
                    Later
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Admin-Only Push Update Alert Modal */}
      <AnimatePresence>
        {isAdmin && publisherOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[145] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          >
            <div className="w-full max-w-lg rounded-3xl border border-[#f5d77a]/40 bg-[#120b18] p-6 space-y-4 text-[#fefce8] shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Rocket className="h-5 w-5 text-[#f5d77a]" />
                  <div>
                    <h3 className="text-base font-extrabold">Push Update Popup to All Users</h3>
                    <p className="text-[11px] text-[#b8a5c9]">
                      Admin Console · Live broadcast (current build: #{APP_BUILD_NUMBER})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPublisherOpen(false)}
                  className="h-8 w-8 rounded-full border border-white/15 bg-white/5 flex items-center justify-center cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#a89a7a]">Version</label>
                  <input
                    type="text"
                    value={pubVersion}
                    onChange={(e) => setPubVersion(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-[#f5d77a]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#a89a7a]">Build #</label>
                  <input
                    type="number"
                    value={pubBuild}
                    onChange={(e) => setPubBuild(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-[#f5d77a]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#a89a7a]">Popup Title</label>
                <input
                  type="text"
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-[#f5d77a]"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#a89a7a]">
                  What&apos;s New (1 feature per line)
                </label>
                <textarea
                  rows={3}
                  value={pubNotes}
                  onChange={(e) => setPubNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-[#f5d77a]"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#a89a7a]">
                  APK / Update Link (https://)
                </label>
                <input
                  type="url"
                  value={pubApkUrl}
                  onChange={(e) => setPubApkUrl(e.target.value)}
                  placeholder="https://github.com/vikashghanghal0-dot/Vsmusic2.0/actions"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-[#f5d77a]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#e5dcc5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pubForce}
                  onChange={(e) => setPubForce(e.target.checked)}
                  className="accent-[#d4af37]"
                />
                Force Update (hide &ldquo;Later&rdquo; button)
              </label>

              {pubStatus && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2 text-xs ${
                    pubStatus.kind === 'ok'
                      ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-rose-400/40 bg-rose-500/10 text-rose-200'
                  }`}
                >
                  {pubStatus.kind === 'ok' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{pubStatus.text}</span>
                </div>
              )}

              <button
                type="button"
                disabled={publishing}
                onClick={handlePublishRelease}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full py-2.5 text-xs font-extrabold text-[#090704] cursor-pointer disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
              >
                <Send className="h-3.5 w-3.5" />
                {publishing ? 'Broadcasting…' : 'Broadcast Update Alert Now'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
