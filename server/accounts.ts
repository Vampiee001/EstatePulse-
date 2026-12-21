/**
 * EstatePulse accounts: email/password auth + Stripe subscription billing.
 *
 * Auth is deliberately dependency-light and self-contained (no Firebase in
 * this repo): passwords are hashed with scrypt, sessions are HMAC-signed
 * bearer tokens. Users are persisted to a JSON file under DATA_DIR
 * (default ./data, gitignored). That is fine for a single-instance v1 on
 * Render/Railway with a persistent disk; swap `loadUsers`/`saveUsers` for
 * Postgres/Supabase before scaling to multiple instances.
 *
 * Billing reads everything from the environment and degrades gracefully:
 * when Stripe is not configured the billing endpoints return 503 with a
 * clear message, and the AI tools stay open to logged-in users (demo mode).
 * Once STRIPE_SECRET_KEY + price IDs are set, AI endpoints require an
 * active/trialing subscription, and Pro endpoints require the Pro plan.
 */
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import Stripe from 'stripe';

export type Plan = 'starter' | 'pro';

interface UserRecord {
  id: string;
  email: string;
  name?: string;
  passwordHash: string; // salt:hash (hex), scrypt
  createdAt: string;
  stripeCustomerId?: string;
  subscriptionId?: string;
  plan?: Plan;
  subscriptionStatus?: string; // active | trialing | past_due | canceled | ...
  currentPeriodEnd?: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: UserRecord;
    }
  }
}

// ---------------------------------------------------------------------------
// User store (JSON file)
// ---------------------------------------------------------------------------

const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

function loadUsers(): UserRecord[] {
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUsers(users: UserRecord[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${USERS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(users, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, USERS_FILE);
}

const findByEmail = (email: string) =>
  loadUsers().find((u) => u.email === email.toLowerCase());
const findById = (id: string) => loadUsers().find((u) => u.id === id);

function updateUser(id: string, patch: Partial<UserRecord>): UserRecord | undefined {
  const users = loadUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return undefined;
  users[idx] = { ...users[idx], ...patch };
  saveUsers(users);
  return users[idx];
}

function updateUserByCustomer(customerId: string, patch: Partial<UserRecord>): void {
  const users = loadUsers();
  const idx = users.findIndex((u) => u.stripeCustomerId === customerId);
  if (idx === -1) return;
  users[idx] = { ...users[idx], ...patch };
  saveUsers(users);
}

// ---------------------------------------------------------------------------
// Passwords + tokens
// ---------------------------------------------------------------------------

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

let ephemeralSecret: string | null = null;
function authSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (!ephemeralSecret) {
    ephemeralSecret = crypto.randomBytes(32).toString('hex');
    console.warn(
      '[auth] AUTH_SECRET is not set — using an ephemeral secret. ' +
        'Sessions will reset on restart. Set AUTH_SECRET in production.',
    );
  }
  return ephemeralSecret;
}

const b64url = (buf: Buffer | string) =>
  Buffer.from(buf).toString('base64url');

function signToken(user: UserRecord): string {
  const payload = b64url(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30, // 30 days
    }),
  );
  const sig = crypto.createHmac('sha256', authSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): { sub: string; email: string } | null {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', authSecret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.sub || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

function publicUser(user: UserRecord) {
  return {
    id: user.id,
    email: user.email,
    name: user.name ?? null,
    plan: user.plan ?? null,
    subscriptionStatus: user.subscriptionStatus ?? null,
    currentPeriodEnd: user.currentPeriodEnd ?? null,
    billingConfigured: billingConfigured(),
  };
}

// ---------------------------------------------------------------------------
// Stripe
// ---------------------------------------------------------------------------

const priceIdFor = (plan: Plan) =>
  plan === 'pro' ? process.env.STRIPE_PRICE_ID_PRO : process.env.STRIPE_PRICE_ID_STARTER;

export function billingConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_PRICE_ID_STARTER &&
      process.env.STRIPE_PRICE_ID_PRO,
  );
}

function stripeClient(): Stripe | null {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

const appUrl = () => (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');

function billingNotConfigured(res: Response) {
  return res.status(503).json({
    error:
      'Billing is not configured yet. Set STRIPE_SECRET_KEY, STRIPE_PRICE_ID_STARTER ' +
      'and STRIPE_PRICE_ID_PRO in the server environment (see README).',
  });
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const claims = token ? verifyToken(token) : null;
  const user = claims ? findById(claims.sub) : undefined;
  if (!user) return res.status(401).json({ error: 'Please log in to use EstatePulse tools.' });
  req.user = user;
  next();
}

/**
 * Gate AI tool endpoints. When Stripe is not configured yet, any logged-in
 * user may use the tools (demo mode, so Mark can show the product before
 * payments are live). Once billing is configured, an active/trialing
 * subscription is required; `proOnly` endpoints additionally require Pro.
 */
export function requireSubscription(proOnly = false) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!billingConfigured()) return next();
    const user = req.user;
    const active = user && ['active', 'trialing'].includes(user.subscriptionStatus || '');
    if (!active) {
      return res.status(402).json({
        error: 'An active EstatePulse subscription is required. Choose a plan to continue.',
        code: 'subscription_required',
      });
    }
    if (proOnly && user.plan !== 'pro') {
      return res.status(402).json({
        error: 'This tool is included in the Pro plan (AED 199/mo). Upgrade to continue.',
        code: 'pro_required',
      });
    }
    next();
  };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

export function registerAccountRoutes(app: express.Express) {
  // Stripe webhook needs the raw body for signature verification, so it is
  // registered with express.raw BEFORE the JSON parser in server.ts.
  app.post('/api/billing/webhook', express.raw({ type: 'application/json' }), (req, res) => {
    const stripe = stripeClient();
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!stripe || !secret) {
      return res.status(503).json({
        error: 'Stripe webhook is not configured (STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET).',
      });
    }
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(
        req.body as Buffer,
        req.headers['stripe-signature'] as string,
        secret,
      );
    } catch (err: any) {
      console.warn('[billing] webhook signature verification failed:', err.message);
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    try {
      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session;
          const userId = session.metadata?.userId;
          const plan = session.metadata?.plan as Plan | undefined;
          if (userId) {
            updateUser(userId, {
              stripeCustomerId:
                typeof session.customer === 'string' ? session.customer : undefined,
              subscriptionId:
                typeof session.subscription === 'string' ? session.subscription : undefined,
              plan: plan === 'pro' ? 'pro' : 'starter',
              subscriptionStatus: 'active',
            });
          }
          break;
        }
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted': {
          const sub = event.data.object as Stripe.Subscription;
          const priceId = sub.items.data[0]?.price?.id;
          const plan: Plan | undefined =
            priceId && priceId === process.env.STRIPE_PRICE_ID_PRO
              ? 'pro'
              : priceId && priceId === process.env.STRIPE_PRICE_ID_STARTER
                ? 'starter'
                : (sub.metadata?.plan as Plan | undefined);
          const patch: Partial<UserRecord> = {
            subscriptionId: sub.id,
            subscriptionStatus: sub.status,
            currentPeriodEnd: new Date(
              ((sub as any).current_period_end ?? 0) * 1000,
            ).toISOString(),
          };
          if (plan) patch.plan = plan;
          const userId = sub.metadata?.userId;
          if (userId && findById(userId)) updateUser(userId, patch);
          else if (typeof sub.customer === 'string') updateUserByCustomer(sub.customer, patch);
          break;
        }
        case 'invoice.payment_failed': {
          const invoice = event.data.object as Stripe.Invoice;
          if (typeof invoice.customer === 'string') {
            updateUserByCustomer(invoice.customer, { subscriptionStatus: 'past_due' });
          }
          break;
        }
        default:
          break;
      }
    } catch (err) {
      console.error('[billing] webhook handler error:', err);
      return res.status(500).json({ error: 'Webhook handler error.' });
    }
    res.json({ received: true });
  });
}

export function registerAuthedRoutes(app: express.Express) {
  const router = express.Router();

  router.post('/auth/signup', (req, res) => {
    const { email, password, name } = req.body ?? {};
    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }
    if (findByEmail(email)) {
      return res.status(409).json({ error: 'An account with this email already exists. Log in instead.' });
    }
    const user: UserRecord = {
      id: crypto.randomUUID(),
      email: email.toLowerCase(),
      name: typeof name === 'string' ? name.trim() : undefined,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    const users = loadUsers();
    users.push(user);
    saveUsers(users);
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  });

  router.post('/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    const user = typeof email === 'string' ? findByEmail(email) : undefined;
    if (!user || typeof password !== 'string' || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    res.json({ token: signToken(user), user: publicUser(user) });
  });

  router.get('/auth/me', requireAuth, (req, res) => {
    res.json({ user: publicUser(req.user!) });
  });

  router.patch('/auth/profile', requireAuth, (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : undefined;
    const user = updateUser(req.user!.id, name !== undefined ? { name: name || undefined } : {});
    res.json({ user: publicUser(user ?? req.user!) });
  });

  router.post('/auth/change-password', requireAuth, (req, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || !verifyPassword(currentPassword, req.user!.passwordHash))
      return res.status(401).json({ error: 'Current password is incorrect.' });
    if (typeof newPassword !== 'string' || newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword))
      return res.status(400).json({ error: 'New password must be 8+ characters with letters and a number.' });
    updateUser(req.user!.id, { passwordHash: hashPassword(newPassword) });
    res.json({ ok: true, note: 'Password changed. Other sessions stay signed in until their token expires.' });
  });

  // Create a Stripe Checkout session for a subscription.
  router.post('/billing/checkout', requireAuth, async (req, res) => {
    const stripe = stripeClient();
    const plan: Plan = req.body?.plan === 'pro' ? 'pro' : 'starter';
    const priceId = priceIdFor(plan);
    if (!stripe || !priceId) return billingNotConfigured(res);
    try {
      let user = req.user!;
      if (!user.stripeCustomerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          name: user.name,
          metadata: { userId: user.id },
        });
        user = updateUser(user.id, { stripeCustomerId: customer.id }) ?? user;
      }
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer: user.stripeCustomerId,
        line_items: [{ price: priceId, quantity: 1 }],
        success_url: `${appUrl()}/?billing=success`,
        cancel_url: `${appUrl()}/?billing=cancelled`,
        metadata: { userId: user.id, plan },
        subscription_data: { metadata: { userId: user.id, plan } },
        allow_promotion_codes: true,
      });
      res.json({ url: session.url });
    } catch (err: any) {
      console.error('[billing] checkout error:', err.message);
      res.status(502).json({ error: 'Could not start checkout. Please try again.' });
    }
  });

  // Stripe customer portal (manage card, invoices, cancel).
  router.post('/billing/portal', requireAuth, async (req, res) => {
    const stripe = stripeClient();
    if (!stripe) return billingNotConfigured(res);
    if (!req.user!.stripeCustomerId) {
      return res.status(400).json({ error: 'No billing account yet — subscribe to a plan first.' });
    }
    try {
      const session = await stripe.billingPortal.sessions.create({
        customer: req.user!.stripeCustomerId,
        return_url: `${appUrl()}/`,
      });
      res.json({ url: session.url });
    } catch (err: any) {
      console.error('[billing] portal error:', err.message);
      res.status(502).json({ error: 'Could not open the billing portal. Please try again.' });
    }
  });

  router.get('/billing/status', requireAuth, (req, res) => {
    res.json({
      configured: billingConfigured(),
      plan: req.user!.plan ?? null,
      subscriptionStatus: req.user!.subscriptionStatus ?? null,
      currentPeriodEnd: req.user!.currentPeriodEnd ?? null,
    });
  });

  app.use('/api', router);
}
