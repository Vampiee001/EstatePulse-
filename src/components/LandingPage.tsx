import React, { useState } from 'react';
import {
  Building2,
  Sparkles,
  MessageSquare,
  TrendingUp,
  BellRing,
  Calculator,
  Check,
  ShieldCheck,
  Loader2,
  Users,
  Package,
} from 'lucide-react';
import { login, signup, startCheckout, type AccountUser } from '../lib/auth';
import { PasswordInput } from './PasswordInput';

interface LandingPageProps {
  onAuthenticated: (user: AccountUser) => void;
  billingNotice?: string | null;
}

const FEATURES = [
  {
    icon: Sparkles,
    title: 'AI listing descriptions in seconds',
    text: 'Bayut, WhatsApp and ad copy from one brief.',
  },
  {
    icon: MessageSquare,
    title: 'Lead replies that close',
    text: 'Paste an enquiry. Get budget, readiness and a ready reply.',
  },
  {
    icon: TrendingUp,
    title: 'WhatsApp group extractor',
    text: 'Broker chats → clean AVAILABLE / WTB listings.',
  },
  {
    icon: BellRing,
    title: 'Off-plan milestone & tenancy notices',
    text: 'Escrow and RERA notices, drafted for you. (Pro)',
  },
  {
    icon: Calculator,
    title: 'ROI & closing-cost calculator',
    text: 'Yield and all closing costs, instantly.',
  },
  {
    icon: Users,
    title: 'Lead pipeline, not lost chats',
    text: 'Every buyer tracked New → Closed.',
  },
  {
    icon: Building2,
    title: 'Your inventory, matched to every lead (Pro)',
    text: 'Import your sheet. Leads matched to your units.',
  },
  {
    icon: Package,
    title: 'Listing pack for every channel',
    text: 'Marketplace, Bayut, WhatsApp, Instagram — one brief.',
  },
  {
    icon: ShieldCheck,
    title: 'Built for Dubai rules',
    text: 'DLD, RERA, Oqood, Golden Visa — UAE rules built in.',
  },
];

// Real photos via Unsplash CDN (license-safe, stable photo IDs).
// Each keeps its local SVG artwork underneath as a load-failure fallback.
const HERO_PHOTO =
  'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1600&q=80';

const SHOWCASE = [
  {
    img: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1600&q=80',
    fallback: '/images/feature-listing.svg',
    alt: 'Luxury villa with pool',
    tag: 'Listings', title: 'Listing packs that look premium', text: 'All channels, one brief.',
  },
  {
    img: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1600&q=80',
    fallback: '/images/feature-leads.svg',
    alt: 'House keys ready for a buyer',
    tag: 'Leads & CRM', title: 'Reply first, qualify fast', text: 'Qualify fast. Pipeline New → Closed.',
  },
  {
    img: 'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1600&q=80',
    fallback: '/images/feature-offplan.svg',
    alt: 'Off-plan construction site',
    tag: 'Off-plan', title: 'Off-plan books, handled compliantly', text: 'Notices + developer-ready submissions.',
  },
  {
    img: 'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=1600&q=80',
    fallback: '/images/feature-golden-visa.svg',
    alt: 'Burj Al Arab and the Dubai coast from above',
    tag: 'Golden Visa', title: 'AED 2M+ Golden Visa angles', text: 'Pitch property + 10-year residency.',
  },
];

const hideOnError = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.display = 'none';
};

const STATS = [
  { value: '37', label: 'Projects with inventory' },
  { value: 'AED 510K+', label: 'Indicative entry prices' },
  { value: 'AED 2M+', label: 'Golden Visa options' },
  { value: '1-to-1', label: 'Personal broker guidance' },
];

const PLANS = [
  {
    id: 'starter' as const,
    name: 'Starter',
    price: 99,
    blurb: 'For agents who list and chase leads every day.',
    features: [
      'AI listing descriptions & ad copy',
      'Buyer qualification + lead reply drafts',
      'WhatsApp group listing extractor',
      'ROI & closing-cost calculator',
      'Lead pipeline CRM (New → Closed)',
      'Listing pack: Marketplace, Bayut, WhatsApp, Instagram',
      'Broker property database & rent alerts',
    ],
    highlighted: false,
  },
  {
    id: 'pro' as const,
    name: 'Pro',
    price: 199,
    blurb: 'For agents running off-plan books and tenancies.',
    features: [
      'Everything in Starter',
      'Off-plan milestone payment notices',
      'RERA 90-day tenancy notices',
      'Inventory import (Google Sheets / CSV) + lead matching',
      'AI broker copilot chat',
      'Priority support',
    ],
    highlighted: true,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onAuthenticated, billingNotice }) => {
  const [mode, setMode] = useState<'signup' | 'login'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pendingPlan, setPendingPlan] = useState<'starter' | 'pro' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const passwordTooShort = password.length > 0 && password.length < 8;
  const passwordsMismatch =
    mode === 'signup' && confirmPassword.length > 0 && confirmPassword !== password;
  const passwordsMatch =
    mode === 'signup' && confirmPassword.length > 0 && confirmPassword === password && password.length >= 8;
  const canSubmit =
    !busy &&
    email.trim().length > 0 &&
    password.length >= 8 &&
    (mode === 'login' || confirmPassword === password);

  const switchMode = (m: 'signup' | 'login') => {
    setMode(m);
    setError(null);
    setNotice(null);
    setConfirmPassword('');
  };

  const choosePlan = (plan: 'starter' | 'pro') => {
    setPendingPlan(plan);
    switchMode('signup');
    document.getElementById('auth-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (mode === 'signup' && confirmPassword !== password) {
      setError('Passwords do not match. Please re-enter the same password in both fields.');
      return;
    }
    setBusy(true);
    try {
      const user =
        mode === 'signup' ? await signup(email, password, name || undefined) : await login(email, password);
      if (pendingPlan) {
        try {
          await startCheckout(pendingPlan);
          return; // redirecting to Stripe
        } catch (checkoutErr: any) {
          // Billing may not be configured yet — still let them into the app.
          setError(checkoutErr.message);
        }
      }
      onAuthenticated(user);
    } catch (err: any) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ep-light min-h-screen bg-[#04101f] text-slate-100 font-sans">
      <header className="border-b border-amber-500/20 sticky top-0 z-40 bg-[#04101f]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/30"><Building2 className="w-5 h-5 text-slate-950" /></span>
            <span className="font-display font-bold text-white text-base sm:text-lg tracking-tight whitespace-nowrap">
              EstatePulse <span className="text-amber-400">UAE</span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm sm:gap-3">
            <a href="/offplan" className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap font-semibold text-emerald-300 hover:text-emerald-200">Off-Plan</a>
            <a href="/book/mark" className="hidden min-h-11 items-center text-slate-300 hover:text-white min-[430px]:inline-flex">Book a meeting</a>
            <button
              onClick={() => {
                switchMode('login');
                document.getElementById('auth-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="min-h-11 shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl border border-slate-700 text-slate-200 hover:border-amber-500"
            >
              Broker Login
            </button>
          </div>
        </div>
      </header>

      <div className="ep-hero relative overflow-hidden bg-[#04101f]">
        {/* Fallback artwork, revealed if the photo fails to load */}
        <img decoding="async" src="/images/hero-dubai.svg" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover" />
        <img
          src={HERO_PHOTO}
          alt="Dubai skyline and Burj Khalifa at sunset"
          loading="eager"
          fetchPriority="high"
          onError={hideOnError}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#04101f]/70 via-[#04101f]/55 to-[#04101f]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#04101f]/85 via-[#04101f]/35 to-transparent" />
      <main className="relative max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {billingNotice && (
          <div className="mt-6 rounded-xl border border-amber-500/50 bg-amber-950/40 text-amber-200 text-sm px-4 py-3">
            {billingNotice}
          </div>
        )}

        {/* Hero + auth */}
        <section className="py-9 sm:py-24 grid lg:grid-cols-2 gap-8 sm:gap-10 items-start">
          <div className="space-y-5">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-400 border border-amber-500/40 bg-amber-500/10 rounded px-2 py-1">
              UAE off-plan · Mark Stephen, Master Dubai Realtor
            </span>
            <h1 className="font-display text-[38px] sm:text-6xl font-black tracking-tight text-white leading-[1.08] drop-shadow-lg">
              Find your UAE off-plan home. <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-amber-600">Book with confidence.</span>
            </h1>
            <p className="text-slate-200 text-base sm:text-lg leading-relaxed max-w-xl">
              Compare projects still having inventory across Dubai, Abu Dhabi, Sharjah and Ras Al Khaimah — payment plans, handover and Golden Visa options explained personally.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <a href="/offplan" className="inline-flex min-h-12 items-center justify-center rounded-full bg-emerald-600 px-6 font-bold text-white hover:bg-emerald-500">View projects with inventory</a>
              <a href="https://wa.me/971585538382?text=Hi%20Mark%2C%20I%20want%20UAE%20off-plan%20options" target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/40 bg-white/10 px-6 font-bold text-white hover:bg-white/20">WhatsApp Mark</a>
            </div>
            <ul className="space-y-2 text-sm text-slate-300">
              {[
                'Live availability confirmed before booking',
                'No obligation — shortlist first, decide later',
                'Meeting, site visit or Zoom at your pace',
              ].map((line) => (
                <li key={line} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" /> {line}
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
              {STATS.map((st) => (
                <div key={st.label} className="rounded-2xl border border-white/15 bg-white/5 backdrop-blur px-3 py-3">
                  <p className="font-display text-lg font-black text-amber-300">{st.value}</p>
                  <p className="text-[11px] text-slate-300 leading-snug">{st.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div id="auth-box" className="scroll-mt-20 bg-[#07182e]/90 backdrop-blur-xl border border-amber-500/25 rounded-3xl p-4 sm:p-6 shadow-2xl shadow-black/60">
            <h2 className="font-display text-xl font-black text-white">Broker Login</h2>
            <p className="mt-1 mb-4 text-sm text-slate-300">For Mark and brokers only. Clients: browse <a href="/offplan" className="font-bold text-emerald-300 underline">UAE off-plan projects</a> — no account needed.</p>
            <div className="flex rounded-lg bg-slate-950 border border-slate-800 p-1 mb-5 text-sm">
              {(['signup', 'login'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => switchMode(m)}
                  className={`flex-1 py-2 rounded-md font-semibold ${
                    mode === m ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m === 'signup' ? 'Create account' : 'Log in'}
                </button>
              ))}
            </div>
            {pendingPlan && mode === 'signup' && (
              <p className="text-xs text-amber-300 mb-3">
                You picked the {pendingPlan === 'pro' ? 'Pro — AED 199/mo' : 'Starter — AED 99/mo'} plan.
                Create your account and we&apos;ll take you to secure checkout.
              </p>
            )}
            <form onSubmit={submit} className="space-y-3">
              {mode === 'signup' && (
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name (e.g. Mark Stephen)"
                  autoComplete="name"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-base sm:text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(null); }}
                placeholder="Work email"
                autoComplete="email"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-base sm:text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none"
              />
              <PasswordInput
                required
                minLength={8}
                value={password}
                onChange={(v) => { setPassword(v); setError(null); }}
                placeholder="Password (8+ characters)"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-base sm:text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none"
              />
              {passwordTooShort && (
                <p className="text-xs text-rose-400">Password must be at least 8 characters.</p>
              )}
              {mode === 'signup' && (
                <>
                  <PasswordInput
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(v) => { setConfirmPassword(v); setError(null); }}
                    placeholder="Confirm password (type it again)"
                    autoComplete="new-password"
                    ariaLabel="Confirm password"
                    className={`w-full bg-slate-950 border rounded-lg px-3 py-2.5 text-base sm:text-sm text-white placeholder:text-slate-500 outline-none ${
                      passwordsMismatch
                        ? 'border-rose-500 focus:border-rose-400'
                        : passwordsMatch
                          ? 'border-emerald-500 focus:border-emerald-400'
                          : 'border-slate-800 focus:border-amber-500'
                    }`}
                  />
                  {passwordsMismatch && (
                    <p className="text-xs text-rose-400" role="alert">Passwords do not match.</p>
                  )}
                  {passwordsMatch && (
                    <p className="text-xs text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Passwords match.
                    </p>
                  )}
                </>
              )}
              {mode === 'login' && (
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setNotice('Password reset by email is not live yet. If you are still logged in on another device, change it in Account settings → Security. Otherwise contact support.');
                    }}
                    className="text-xs font-semibold text-amber-300 hover:text-amber-200"
                  >
                    Forgot password?
                  </button>
                </div>
              )}
              {notice && <p className="text-xs text-amber-200">{notice}</p>}
              {error && <p className="text-sm text-rose-400" role="alert">{error}</p>}
              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold rounded-lg py-2.5 text-sm flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === 'signup'
                  ? pendingPlan
                    ? 'Create account & subscribe'
                    : 'Create free account'
                  : 'Log in'}
              </button>
            </form>
            <p className="text-[11px] text-slate-500 mt-3">
              Payments are processed securely by Stripe. We never see or store your card details.
            </p>
          </div>
        </section>

      </main>
      </div>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Showcase photo cards */}
        <section className="py-10 sm:py-14">
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-amber-400 text-center">Built for the UAE market</p>
          <h2 className="font-display text-3xl sm:text-4xl font-black text-white text-center mt-2">Built to close</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
            {SHOWCASE.map((c) => (
              <article key={c.title} className="group rounded-3xl overflow-hidden border border-slate-800 bg-slate-900 shadow-xl shadow-black/40 hover:border-amber-500/50 transition">
                <div className="relative h-44 overflow-hidden bg-slate-800">
                  <img decoding="async" src={c.fallback} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                  <img
                    src={c.img}
                    alt={c.alt}
                    loading="lazy"
                    onError={hideOnError}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10 pointer-events-none" />
                  <span className="absolute top-3 left-3 text-[10px] font-bold uppercase tracking-wider bg-black/60 backdrop-blur text-amber-300 border border-amber-500/40 rounded-full px-2.5 py-1">{c.tag}</span>
                </div>
                <div className="p-5">
                  <h3 className="font-display font-bold text-white">{c.title}</h3>
                  <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">{c.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Features */}
        <section className="py-10">
          <h2 className="font-display text-3xl font-black text-white mb-6">Daily broker work, drafted by AI</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-gradient-to-b from-slate-900 to-[#07182e] border border-slate-800 hover:border-amber-500/40 transition rounded-3xl p-6 space-y-2.5 shadow-lg shadow-black/30">
                <span className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center"><f.icon className="w-5 h-5 text-amber-400" /></span>
                <h3 className="font-bold text-white">{f.title}</h3>
                <p className="text-sm text-slate-400">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-20 py-10 sm:py-14">
          <h2 className="font-display text-3xl sm:text-4xl font-black text-white text-center">Broker plans — coming soon</h2>
          <p className="text-slate-400 text-center mt-2 text-sm">
            EstatePulse is currently Mark&apos;s own broker system. Other-broker subscriptions are not open yet.
          </p>
          <div className="grid md:grid-cols-2 gap-5 max-w-3xl mx-auto mt-8">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`relative rounded-3xl p-7 border ${
                  plan.highlighted
                    ? 'bg-gradient-to-b from-[#0d2547] to-slate-900 border-amber-400 shadow-2xl shadow-amber-500/20 md:-translate-y-2'
                    : 'bg-slate-900 border-slate-800 shadow-xl shadow-black/40'
                }`}
              >
                {plan.highlighted && (
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-500 text-slate-950 rounded px-2 py-0.5">
                    Most popular
                  </span>
                )}
                <h3 className="text-lg font-bold text-white mt-2">{plan.name}</h3>
                <p className="text-sm text-slate-400">{plan.blurb}</p>
                <p className="mt-4">
                  <span className="font-display text-4xl sm:text-5xl font-black text-white">AED {plan.price}</span>
                  <span className="text-slate-400 text-sm"> /month</span>
                </p>
                <ul className="space-y-2 mt-5 text-sm text-slate-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" /> {feat}
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => choosePlan(plan.id)}
                  className={`w-full mt-6 font-bold rounded-lg py-2.5 text-sm ${
                    plan.highlighted
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-white'
                  }`}
                >
                  Join the waitlist
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-900 py-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between gap-3">
          <span>EstatePulse UAE — Mark Stephen, Master Dubai Realtor (broker). <a href="/agent/mark" className="underline hover:text-amber-400">About Mark</a> · <a href="/book/mark" className="underline hover:text-amber-400">Book a meeting</a></span>
          <span>
            Prices indicative; verify live availability before booking. Photos:{' '}
            <a href="https://unsplash.com" target="_blank" rel="noreferrer" className="underline hover:text-amber-400">Unsplash</a>
          </span>
        </div>
      </footer>
    </div>
  );
};
