import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type VipTier = 'free' | 'silver' | 'gold' | 'diamond';
type PaidTier = 'silver' | 'gold' | 'diamond';
type PlanCycle = 'monthly' | 'quarterly' | 'yearly';

interface EntitlementPayload {
  uid: string;
  tier: VipTier;
  cycle: PlanCycle | 'none';
  status: 'active' | 'cancelled' | 'expired' | 'inactive';
  expiresAt: number;
  autoRenew: boolean;
  txRef: string;
  iat: number;
}

interface AuthedRequest extends Request {
  user?: DecodedIdToken;
  entitlement?: EntitlementPayload;
}

const TIER_RANK: Record<VipTier, number> = {
  free: 0,
  silver: 1,
  gold: 2,
  diamond: 3,
};

const PLAN_PRICING_INR: Record<PaidTier, Record<PlanCycle, number>> = {
  silver: { monthly: 99, quarterly: 249, yearly: 799 },
  gold: { monthly: 199, quarterly: 499, yearly: 1499 },
  diamond: { monthly: 399, quarterly: 999, yearly: 2999 },
};

const CYCLE_DURATION_MS: Record<PlanCycle, number> = {
  monthly: 30 * 24 * 60 * 60 * 1000,
  quarterly: 90 * 24 * 60 * 60 * 1000,
  yearly: 365 * 24 * 60 * 60 * 1000,
};

// Load Firebase projectId (Starter Tier: verifyIdToken() works without IAM/service account)
const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as { projectId?: string };
    if (parsed.projectId) firebaseProjectId = parsed.projectId;
  } catch {
    // ignore malformed config read
  }
}

if (firebaseProjectId && getApps().length === 0) {
  initializeApp({ projectId: firebaseProjectId });
}

// HMAC-SHA256 signing secret (persisted locally with 0600 perms if env var is unset so restarts keep tokens valid)
function resolveSigningSecret(): string {
  if (process.env.VIP_SIGNING_SECRET) return process.env.VIP_SIGNING_SECRET;
  const secretFile = path.join(__dirname, '.vip_secret.local');
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf-8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SIGNING_SECRET = resolveSigningSecret();

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signEntitlement(payload: EntitlementPayload): string {
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyEntitlementToken(token: unknown, expectedUid: string): EntitlementPayload | null {
  if (typeof token !== 'string' || !token.includes('.') || token.length > 1400) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto.createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as EntitlementPayload;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.uid !== expectedUid) return null;
    if (!(parsed.tier in TIER_RANK)) return null;
    if (typeof parsed.expiresAt !== 'number') return null;

    if (parsed.tier !== 'free' && parsed.expiresAt <= Date.now()) {
      return {
        ...parsed,
        tier: 'free',
        status: 'expired',
        autoRenew: false,
      };
    }
    return parsed;
  } catch {
    return null;
  }
}

// Server-side Gemini client (API key stays strictly on server)
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(new Error('GEMINI_API_KEY is not configured on the server.'), { statusCode: 503 });
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : 'AI service error';
  const statusCode =
    typeof (err as { statusCode?: number }).statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : typeof (err as { status?: number }).status === 'number'
        ? (err as { status: number }).status
        : 502;
  if (msg.includes('API_KEY_INVALID') || statusCode === 403 || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Gemini API key issue detected. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || statusCode === 429) {
    return {
      status: 429,
      message: 'AI rate limit reached right now. Please wait a few seconds and try again.',
    };
  }
  return { status: statusCode >= 400 && statusCode < 600 ? statusCode : 502, message: msg };
}

// Simple per-user/IP sliding window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const key = `${req.user?.uid || req.ip || 'anon'}:${req.path}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (existing.count >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please slow down briefly.' });
    }
    existing.count += 1;
    next();
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Please sign in with Google to use VIP features.' });
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return res.status(401).json({ error: 'Missing authentication token.' });
  }
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
  }
}

function requireVip(minTier: PaidTier) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const uid = req.user?.uid;
    if (!uid) return res.status(401).json({ error: 'Authentication required.' });

    const headerToken = req.headers['x-vip-token'];
    const bodyToken = typeof req.body?.vipToken === 'string' ? req.body.vipToken : undefined;
    const rawToken = typeof headerToken === 'string' ? headerToken : bodyToken;

    const entitlement = verifyEntitlementToken(rawToken, uid);
    if (!entitlement || entitlement.tier === 'free' || (entitlement.status !== 'active' && entitlement.status !== 'cancelled')) {
      return res.status(403).json({
        error: `This feature requires VIP ${minTier.toUpperCase()} or higher.`,
        code: 'VIP_REQUIRED',
        requiredTier: minTier,
        currentTier: 'free',
      });
    }

    if (TIER_RANK[entitlement.tier] < TIER_RANK[minTier]) {
      return res.status(403).json({
        error: `Upgrade to VIP ${minTier.toUpperCase()} to unlock this feature.`,
        code: 'TIER_TOO_LOW',
        requiredTier: minTier,
        currentTier: entitlement.tier,
      });
    }

    req.entitlement = entitlement;
    next();
  };
}

function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function parseJsonSafe<T>(text: string | undefined, fallback: T): T {
  if (!text) return fallback;
  const cleaned = text.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '6mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    sandboxCheckout: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
  });
});

// ---------- Live Razorpay Order & Verified Capture Routes ----------
app.post('/api/payments/razorpay/order', requireAuth, rateLimit(15, 60_000), async (req: AuthedRequest, res: Response) => {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  if (!keyId || !keySecret) {
    return res.status(503).json({
      configured: false,
      error: 'Live Razorpay keys are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server secrets.',
    });
  }

  const tierRaw = clampStr(req.body?.tier, 16).toLowerCase() as PaidTier;
  const cycleRaw = clampStr(req.body?.cycle, 16).toLowerCase() as PlanCycle;
  if (!['silver', 'gold', 'diamond'].includes(tierRaw)) {
    return res.status(400).json({ error: 'Invalid VIP tier selected.' });
  }
  if (!['monthly', 'quarterly', 'yearly'].includes(cycleRaw)) {
    return res.status(400).json({ error: 'Invalid billing cycle selected.' });
  }

  const amountINR = PLAN_PRICING_INR[tierRaw][cycleRaw];
  const amountPaise = Math.round(amountINR * 100);
  const receipt = `vsm_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;

  try {
    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: {
          uid: req.user!.uid,
          tier: tierRaw,
          cycle: cycleRaw,
        },
      }),
    });
    const order = (await rzRes.json()) as { id?: string; amount?: number; currency?: string; error?: { description?: string } };
    if (!rzRes.ok || !order.id) {
      return res.status(502).json({ error: order.error?.description || 'Failed to create payment order.' });
    }
    return res.json({
      configured: true,
      keyId,
      orderId: order.id,
      amountPaise: order.amount ?? amountPaise,
      amountINR,
      currency: order.currency || 'INR',
    });
  } catch {
    return res.status(502).json({ error: 'Could not reach payment gateway right now.' });
  }
});

app.post('/api/payments/razorpay/verify', requireAuth, rateLimit(15, 60_000), (req: AuthedRequest, res: Response) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  if (!keySecret) {
    return res.status(503).json({ error: 'Payment verification secret is not configured.' });
  }
  const uid = req.user!.uid;
  const orderId = clampStr(req.body?.razorpay_order_id, 80);
  const paymentId = clampStr(req.body?.razorpay_payment_id, 80);
  const signature = clampStr(req.body?.razorpay_signature, 200);
  const tierRaw = clampStr(req.body?.tier, 16).toLowerCase() as PaidTier;
  const cycleRaw = clampStr(req.body?.cycle, 16).toLowerCase() as PlanCycle;
  const autoRenew = req.body?.autoRenew !== false;

  if (!orderId || !paymentId || !signature) {
    return res.status(400).json({ error: 'Missing payment verification fields.' });
  }
  if (!['silver', 'gold', 'diamond'].includes(tierRaw) || !['monthly', 'quarterly', 'yearly'].includes(cycleRaw)) {
    return res.status(400).json({ error: 'Invalid plan parameters.' });
  }

  const expectedSig = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return res.status(400).json({ error: 'Payment signature verification failed.' });
  }

  const now = Date.now();
  const amountINR = PLAN_PRICING_INR[tierRaw][cycleRaw];
  const expiresAt = now + CYCLE_DURATION_MS[cycleRaw];
  const entitlement: EntitlementPayload = {
    uid,
    tier: tierRaw,
    cycle: cycleRaw,
    status: 'active',
    expiresAt,
    autoRenew,
    txRef: paymentId,
    iat: now,
  };
  const signedToken = signEntitlement(entitlement);

  return res.json({
    verified: true,
    sandbox: false,
    entitlement,
    signedToken,
    paymentRecord: {
      ownerId: uid,
      planTier: tierRaw,
      cycle: cycleRaw,
      amountINR,
      currency: 'INR',
      status: 'completed',
      txRef: paymentId,
      expiresAt,
      note: 'Razorpay verified UPI/Card payment',
    },
  });
});

// ---------- VIP Entitlement & Sandbox Subscription Routes ----------
app.post('/api/vip/activate', requireAuth, rateLimit(12, 60_000), (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const tierRaw = clampStr(req.body?.tier, 16).toLowerCase() as PaidTier;
  const cycleRaw = clampStr(req.body?.cycle, 16).toLowerCase() as PlanCycle;
  const autoRenew = req.body?.autoRenew !== false;

  if (!['silver', 'gold', 'diamond'].includes(tierRaw)) {
    return res.status(400).json({ error: 'Invalid VIP tier selected.' });
  }
  if (!['monthly', 'quarterly', 'yearly'].includes(cycleRaw)) {
    return res.status(400).json({ error: 'Invalid billing cycle selected.' });
  }

  const prev = verifyEntitlementToken(req.body?.currentToken, uid);
  let paymentStatus: 'completed' | 'upgraded' | 'downgraded' = 'completed';
  if (prev && prev.tier !== 'free' && prev.status === 'active') {
    if (TIER_RANK[tierRaw] > TIER_RANK[prev.tier]) paymentStatus = 'upgraded';
    else if (TIER_RANK[tierRaw] < TIER_RANK[prev.tier]) paymentStatus = 'downgraded';
  }

  const now = Date.now();
  const amountINR = PLAN_PRICING_INR[tierRaw][cycleRaw];
  const expiresAt = now + CYCLE_DURATION_MS[cycleRaw];
  const txRef = `VSM-SBX-${now.toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const entitlement: EntitlementPayload = {
    uid,
    tier: tierRaw,
    cycle: cycleRaw,
    status: 'active',
    expiresAt,
    autoRenew,
    txRef,
    iat: now,
  };

  const signedToken = signEntitlement(entitlement);

  res.json({
    sandbox: true,
    entitlement,
    signedToken,
    paymentRecord: {
      ownerId: uid,
      planTier: tierRaw,
      cycle: cycleRaw,
      amountINR,
      currency: 'INR',
      status: paymentStatus,
      txRef,
      expiresAt,
      note: 'Sandbox test activation (no real money charged)',
    },
  });
});

app.post('/api/vip/auto-renew', requireAuth, rateLimit(20, 60_000), (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const rawToken = typeof req.headers['x-vip-token'] === 'string' ? req.headers['x-vip-token'] : req.body?.signedToken;
  const entitlement = verifyEntitlementToken(rawToken, uid);
  if (!entitlement || entitlement.tier === 'free') {
    return res.status(403).json({ error: 'No active VIP subscription found.' });
  }
  const autoRenew = Boolean(req.body?.autoRenew);
  const updated: EntitlementPayload = {
    ...entitlement,
    autoRenew,
    status: autoRenew ? 'active' : 'cancelled',
  };
  const signedToken = signEntitlement(updated);
  res.json({ entitlement: updated, signedToken });
});

app.post('/api/vip/verify', requireAuth, rateLimit(40, 60_000), (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const rawToken = typeof req.headers['x-vip-token'] === 'string' ? req.headers['x-vip-token'] : req.body?.signedToken;
  const entitlement = verifyEntitlementToken(rawToken, uid);

  if (!entitlement) {
    return res.json({
      valid: false,
      entitlement: {
        uid,
        tier: 'free' as VipTier,
        cycle: 'none' as const,
        status: 'inactive' as const,
        expiresAt: 0,
        autoRenew: false,
        txRef: '',
        iat: Date.now(),
      },
    });
  }

  return res.json({
    valid: entitlement.tier !== 'free' && entitlement.expiresAt > Date.now(),
    entitlement,
  });
});

app.post('/api/vip/restore', requireAuth, rateLimit(15, 60_000), (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const rawToken = typeof req.headers['x-vip-token'] === 'string' ? req.headers['x-vip-token'] : req.body?.signedToken;
  const entitlement = verifyEntitlementToken(rawToken, uid);
  if (!entitlement || entitlement.tier === 'free' || entitlement.expiresAt <= Date.now()) {
    return res.json({ restored: false, message: 'No active verified VIP entitlement found to restore.' });
  }
  const refreshedToken = signEntitlement({ ...entitlement, iat: Date.now() });
  return res.json({ restored: true, entitlement, signedToken: refreshedToken });
});

// ---------- Server-Side Gemini AI Studio Routes (Tier-Gated!) ----------
app.post('/api/ai/mood', requireAuth, requireVip('silver'), rateLimit(20, 60_000), async (req: AuthedRequest, res: Response) => {
  const mood = clampStr(req.body?.mood, 80);
  const language = clampStr(req.body?.language, 40) || 'Mixed Hindi/Punjabi/English';
  if (!mood) return res.status(400).json({ error: 'Please pick or describe a mood.' });

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are the Vs Music VIP Mood Curator. Recommend 8 real, widely popular songs matching the requested mood and language preference. Return strictly JSON.',
      input: `Mood: ${mood}. Language preference: ${language}. Give 8 great real songs with accurate singer names, a crisp 1-line vibe reason, and a clean searchQuery.`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            moodTitle: { type: 'string' },
            vibeSummary: { type: 'string' },
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  artist: { type: 'string' },
                  reason: { type: 'string' },
                  searchQuery: { type: 'string' },
                },
                required: ['title', 'artist', 'reason', 'searchQuery'],
              },
            },
          },
          required: ['moodTitle', 'vibeSummary', 'recommendations'],
        },
      },
    });

    const data = parseJsonSafe(interaction.output_text, {
      moodTitle: `${mood} Vibes`,
      vibeSummary: '',
      recommendations: [],
    });
    res.json(data);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/daily', requireAuth, requireVip('silver'), rateLimit(15, 60_000), async (req: AuthedRequest, res: Response) => {
  const favArtists = Array.isArray(req.body?.favArtists)
    ? req.body.favArtists.slice(0, 10).map((s: unknown) => clampStr(s, 60)).filter(Boolean)
    : [];
  const recentTitles = Array.isArray(req.body?.recentTitles)
    ? req.body.recentTitles.slice(0, 10).map((s: unknown) => clampStr(s, 80)).filter(Boolean)
    : [];
  const timeOfDay = clampStr(req.body?.timeOfDay, 30) || 'today';

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are the Vs Music Daily Discovery engine. Return strictly JSON with fresh daily song suggestions and a smart discovery theme tailored to Indian + global listeners.',
      input: `Time of day: ${timeOfDay}. Favourite artists: ${favArtists.join(', ') || 'Arijit Singh, Diljit Dosanjh, Masoom Sharma'}. Recent plays: ${recentTitles.join(', ') || 'trending hits'}. Suggest 6 fresh songs plus 3 smart discovery genres.`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            discoveryTags: { type: 'array', items: { type: 'string' } },
            tracks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  artist: { type: 'string' },
                  reason: { type: 'string' },
                  searchQuery: { type: 'string' },
                },
                required: ['title', 'artist', 'reason', 'searchQuery'],
              },
            },
          },
          required: ['headline', 'discoveryTags', 'tracks'],
        },
      },
    });
    res.json(parseJsonSafe(interaction.output_text, { headline: 'Daily VIP Picks', discoveryTags: [], tracks: [] }));
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/hum', requireAuth, requireVip('silver'), rateLimit(12, 60_000), async (req: AuthedRequest, res: Response) => {
  const hint = clampStr(req.body?.hint, 300);
  const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
  const mimeType = clampStr(req.body?.mimeType, 48) || 'audio/webm';

  if (!hint && !audioBase64) {
    return res.status(400).json({ error: 'Record a short hum clip or enter lyrics/tune hints.' });
  }
  if (audioBase64.length > 4_500_000) {
    return res.status(400).json({ error: 'Audio clip too large. Please keep hum recordings under 12 seconds.' });
  }

  try {
    const ai = getGeminiClient();
    const contentBlocks: Array<
      | { type: 'audio'; mime_type: string; data: string }
      | { type: 'text'; text: string }
    > = [];
    if (audioBase64) {
      contentBlocks.push({
        type: 'audio',
        mime_type: mimeType.startsWith('audio/') ? mimeType : 'audio/webm',
        data: audioBase64,
      });
    }
    contentBlocks.push({
      type: 'text',
      text: `Identify the most likely Bollywood, Punjabi, Haryanvi, Bhojpuri, or English songs from this hummed audio or clue. Clue: "${hint || 'Listen closely to the melody/rhythm'}". Be honest about confidence levels and return strictly JSON with top 4 matches.`,
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: 'You are a musical song-recognition assistant. Return strictly JSON.',
      input: contentBlocks,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            analysis: { type: 'string' },
            matches: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  artist: { type: 'string' },
                  confidence: { type: 'string' },
                  searchQuery: { type: 'string' },
                },
                required: ['title', 'artist', 'confidence', 'searchQuery'],
              },
            },
          },
          required: ['analysis', 'matches'],
        },
      },
    });
    res.json(parseJsonSafe(interaction.output_text, { analysis: 'No exact match found.', matches: [] }));
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/assistant', requireAuth, requireVip('gold'), rateLimit(20, 60_000), async (req: AuthedRequest, res: Response) => {
  const message = clampStr(req.body?.message, 800);
  const currentTrack = clampStr(req.body?.currentTrack, 160);
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
  if (!message) return res.status(400).json({ error: 'Please type a message for the AI Music Assistant.' });

  const historyText = history
    .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${clampStr(h.text, 400)}`)
    .join('\n');

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are the Vs Music VIP AI Assistant. Reply warmly in concise Hinglish or English matching the user language. Give real song recommendations, EQ advice, mood ideas, or artist trivia. Never invent fake links or claim actions outside music discovery.',
      input: `${currentTrack ? `Currently playing: ${currentTrack}\n` : ''}${historyText ? `Recent chat:\n${historyText}\n` : ''}User: ${message}`,
      generation_config: { thinking_level: 'low' },
      store: false,
    });
    res.json({ reply: interaction.output_text || 'Sorry, I could not generate a response right now.' });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/playlist', requireAuth, requireVip('gold'), rateLimit(15, 60_000), async (req: AuthedRequest, res: Response) => {
  const prompt = clampStr(req.body?.prompt, 320);
  const count = Math.max(4, Math.min(12, Number(req.body?.count) || 8));
  if (!prompt) return res.status(400).json({ error: 'Describe the playlist you want AI to build.' });

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a world-class DJ and playlist architect for Vs Music. Create cohesive playlists with real songs matching Indian & global tastes. Return strictly JSON.',
      input: `Create a ${count}-song playlist for: "${prompt}". Include catchy playlist name, short description, moodTag, and exact real song titles + artists + searchQuery.`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            description: { type: 'string' },
            moodTag: { type: 'string' },
            tracks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  artist: { type: 'string' },
                  reason: { type: 'string' },
                  searchQuery: { type: 'string' },
                },
                required: ['title', 'artist', 'reason', 'searchQuery'],
              },
            },
          },
          required: ['name', 'description', 'moodTag', 'tracks'],
        },
      },
    });
    res.json(parseJsonSafe(interaction.output_text, { name: 'AI VIP Mix', description: '', moodTag: 'Custom', tracks: [] }));
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai/dj', requireAuth, requireVip('diamond'), rateLimit(15, 60_000), async (req: AuthedRequest, res: Response) => {
  const vibe = clampStr(req.body?.vibe, 160) || 'Late Night Highway Drive';
  const currentTrack = clampStr(req.body?.currentTrack, 160);
  const energy = clampStr(req.body?.energy, 32) || 'High';

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are the Vs Music Diamond AI Radio DJ. Write a punchy, charismatic 2-3 sentence Hinglish DJ shoutout script introducing a seamless music set, suggest an audio FX mode (one of: pure, bass, 8d, 4d, slowed), and provide 5 seamless real tracks with BPM/transition notes. Return strictly JSON.',
      input: `Set Vibe: ${vibe}. Energy: ${energy}. ${currentTrack ? `Current track: ${currentTrack}.` : ''} Build the next AI DJ set.`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            djName: { type: 'string' },
            introScript: { type: 'string' },
            recommendedFx: { type: 'string' },
            crossfadeSec: { type: 'number' },
            queue: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  artist: { type: 'string' },
                  transitionNote: { type: 'string' },
                  searchQuery: { type: 'string' },
                },
                required: ['title', 'artist', 'transitionNote', 'searchQuery'],
              },
            },
          },
          required: ['djName', 'introScript', 'recommendedFx', 'crossfadeSec', 'queue'],
        },
      },
    });
    res.json(
      parseJsonSafe(interaction.output_text, {
        djName: 'DJ Nova VIP',
        introScript: '',
        recommendedFx: '8d',
        crossfadeSec: 6,
        queue: [],
      }),
    );
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Express JSON error guard
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(err);
  const message = err instanceof Error ? err.message : 'Internal server error';
  res.status(500).json({ error: message });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    // Vite 8 injects /@vite/client with a hardcoded port 24678 WebSocket even when
    // server.hmr=false and server.ws=false in middlewareMode. Behind the Cloud Run
    // reverse proxy (where HMR is disabled), serve a clean no-op client shim that
    // preserves CSS injection and module hot-context APIs without opening a socket.
    const NOOP_VITE_CLIENT = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const qIdx = url.indexOf('?');
  const hIdx = url.indexOf('#');
  const end = hIdx >= 0 ? hIdx : url.length;
  const base = qIdx >= 0 && qIdx < end ? url.slice(0, qIdx) : url.slice(0, end);
  const query = qIdx >= 0 && qIdx < end ? url.slice(qIdx + 1, end) : '';
  const hash = hIdx >= 0 ? url.slice(hIdx) : '';
  return base + '?' + queryToInject + (query ? '&' + query : '') + hash;
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    invalidate: noop,
    decline: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export class ErrorOverlay extends HTMLElement {}
`.trimStart();

    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(NOOP_VITE_CLIENT);
    });

    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[Vs Music Server] Running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('[Vs Music Server] Failed to start:', err);
  process.exit(1);
});
