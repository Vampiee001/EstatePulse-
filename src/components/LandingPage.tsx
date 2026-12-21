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

interface LandingPageProps {
  onAuthenticated: (user: AccountUser) => void;
  billingNotice?: string | null;
}

const FEATURES = [
  {
    icon: Sparkles,
    title: 'AI listing descriptions in seconds',
    text: 'Portal copy for Bayut & Property Finder, WhatsApp broadcasts and Meta ad copy from one property brief — priced in AED, with payment-plan and Golden Visa angles built in.',
  },
  {
    icon: MessageSquare,
    title: 'Lead replies that close',
    text: 'Paste a buyer enquiry from Marketplace, Instagram or WhatsApp. EstatePulse extracts budget, area and readiness, then drafts a reply you can send as-is.',
  },
  {
    icon: TrendingUp,
    title: 'WhatsApp group extractor',
    text: 'Turn messy broker-group chats into structured AVAILABLE / WTB listings — area, beds, price, direct-to-owner flags — ready to match against your buyers.',
  },
  {
    icon: BellRing,
    title: 'Off-plan milestone & tenancy notices',
    text: 'DLD escrow payment reminders and RERA 90-day tenancy notices drafted compliantly, with escrow details and Dubai REST verification steps. (Pro)',
  },
  {
    icon: Calculator,
    title: 'ROI & closing-cost calculator',
    text: 'Net yield, DLD 4%, agency and trustee fees, holiday-home comparison — the numbers Dubai investors ask for, answered on the spot.',
  },
  {
    icon: Users,
    title: 'Lead pipeline, not lost chats',
    text: 'Every qualified buyer saved with budget, area and beds, tracked New → Contacted → Viewing → Offer → Closed. No more leads buried in Marketplace threads.',
  },
  {
    icon: Building2,
    title: 'Your inventory, matched to every lead (Pro)',
    text: 'Import your Google Sheet or CSV once. EstatePulse matches each lead\'s budget, area and beds to your units and ranks the best fits — vacant first.',
  },
  {
    icon: Package,
    title: 'Listing pack for every channel',
    text: 'One brief becomes Marketplace title + description, Bayut copy, a WhatsApp broadcast and an Instagram caption — each with a copy button.',
  },
  {
    icon: ShieldCheck,
    title: 'Built for Dubai rules',
    text: 'Oqood vs title deed, escrow Law No. 8 of 2007, RERA rental index, AED 2M Golden Visa threshold — the copilot speaks your market, not generic real estate.',
  },
];

const SHOWCASE = [
  { img: '/images/feature-listing.svg', tag: 'Listings', title: 'Listing packs that look premium', text: 'Marketplace, Bayut, WhatsApp and Instagram copy from one brief — in AED, with payment-plan angles.' },
  { img: '/images/feature-leads.svg', tag: 'Leads & CRM', title: 'Reply first, qualify fast', text: 'Budget, area, beds and readiness extracted from every enquiry, saved to your pipeline New → Closed.' },
  { img: '/images/feature-offplan.svg', tag: 'Off-plan', title: 'Off-plan books, handled compliantly', text: 'Milestone notices, escrow details and developer-ready lead summaries with your broker name attached.' },
  { img: '/images/feature-golden-visa.svg', tag: 'Golden Visa', title: 'AED 2M+ Golden Visa angles', text: 'Spot visa-eligible buyers and pitch the 10-year residency route alongside the property.' },
];

const STATS = [
  { value: 'AED 99', label: 'Starter / month' },
  { value: '9 tools', label: 'In one broker copilot' },
  { value: 'DLD · RERA', label: 'UAE rules baked in' },
  { value: '24/7', label: 'On your phone, installable' },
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
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pendingPlan, setPendingPlan] = useState<'starter' | 'pro' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choosePlan = (plan: 'starter' | 'pro') => {
    setPendingPlan(plan);
    setMode('signup');
    document.getElementById('auth-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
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
    <div className="min-h-screen bg-[#04101f] text-slate-100 font-sans">
      <header className="border-b border-amber-500/20 sticky top-0 z-40 bg-[#04101f]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/30"><Building2 className="w-5 h-5 text-slate-950" /></span>
            <span className="font-display font-bold text-white text-lg tracking-tight">
              EstatePulse <span className="text-amber-400">UAE</span>
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <a href="#pricing" className="text-slate-300 hover:text-white">Pricing</a>
            <button
              onClick={() => {
                setMode('login');
                document.getElementById('auth-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 hover:border-amber-500"
            >
              Log in
            </button>
          </div>
        </div>
      </header>

      <div className="relative overflow-hidden">
        <img src="/images/hero-dubai.svg" alt="Dubai skyline at dusk" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#04101f]/70 via-[#04101f]/55 to-[#04101f]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#04101f]/85 via-transparent to-transparent" />
      <main className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {billingNotice && (
          <div className="mt-6 rounded-xl border border-amber-500/50 bg-amber-950/40 text-amber-200 text-sm px-4 py-3">
            {billingNotice}
          </div>
        )}

        {/* Hero + auth */}
        <section className="py-16 sm:py-24 grid lg:grid-cols-2 gap-10 items-start">
          <div className="space-y-5">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-400 border border-amber-500/40 bg-amber-500/10 rounded px-2 py-1">
              For Dubai & Sharjah property agents
            </span>
            <h1 className="font-display text-5xl sm:text-6xl font-black tracking-tight text-white leading-[1.05] drop-shadow-lg">
              List faster. Reply first. <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-amber-600">Close more deals.</span>
            </h1>
            <p className="text-slate-200 text-lg leading-relaxed max-w-xl">
              EstatePulse is the AI copilot built for Dubai agents: listing descriptions,
              lead-reply drafts, WhatsApp group extraction and compliant investor notices —
              in AED, with DLD, RERA and Golden Visa rules baked in.
            </p>
            <ul className="space-y-2 text-sm text-slate-300">
              {[
                'One closed deal pays for years of EstatePulse',
                'Cancel anytime from your billing portal',
                'Works on your phone — installable as an app',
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

          <div id="auth-box" className="bg-[#07182e]/90 backdrop-blur-xl border border-amber-500/25 rounded-3xl p-6 shadow-2xl shadow-black/60">
            <div className="flex rounded-lg bg-slate-950 border border-slate-800 p-1 mb-5 text-sm">
              {(['signup', 'login'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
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
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Work email"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none"
              />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (8+ characters)"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none"
              />
              {error && <p className="text-sm text-rose-400">{error}</p>}
              <button
                type="submit"
                disabled={busy}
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Showcase photo cards */}
        <section className="py-14">
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-amber-400 text-center">Built for the UAE market</p>
          <h2 className="font-display text-3xl sm:text-4xl font-black text-white text-center mt-2">Premium tools for premium listings</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
            {SHOWCASE.map((c) => (
              <article key={c.title} className="group rounded-3xl overflow-hidden border border-slate-800 bg-slate-900 shadow-xl shadow-black/40 hover:border-amber-500/50 transition">
                <div className="relative h-44 overflow-hidden">
                  <img src={c.img} alt={c.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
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
          <h2 className="font-display text-3xl font-black text-white mb-6">Everything a broker does daily, drafted by AI</h2>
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
        <section id="pricing" className="py-14">
          <h2 className="font-display text-3xl sm:text-4xl font-black text-white text-center">Simple pricing, in dirhams</h2>
          <p className="text-slate-400 text-center mt-2 text-sm">
            Less than one boosted Marketplace listing. Cancel anytime.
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
                  <span className="font-display text-5xl font-black text-white">AED {plan.price}</span>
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
                  Subscribe to {plan.name}
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-900 py-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between gap-3">
          <span>EstatePulse UAE — built by Mark Stephen, Master Dubai Realtor (broker), for licensed UAE real estate professionals.</span>
          <span>AI drafts are starting points; verify permits, prices and legal notices before sending.</span>
        </div>
      </footer>
    </div>
  );
};
