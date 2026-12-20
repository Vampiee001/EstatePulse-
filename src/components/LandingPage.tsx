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
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="border-b border-slate-800 sticky top-0 z-40 bg-slate-950/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-6 h-6 text-amber-400" />
            <span className="font-bold text-white">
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {billingNotice && (
          <div className="mt-6 rounded-xl border border-amber-500/50 bg-amber-950/40 text-amber-200 text-sm px-4 py-3">
            {billingNotice}
          </div>
        )}

        {/* Hero + auth */}
        <section className="py-14 grid lg:grid-cols-2 gap-10 items-start">
          <div className="space-y-5">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-400 border border-amber-500/40 bg-amber-500/10 rounded px-2 py-1">
              For Dubai & Sharjah property agents
            </span>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white leading-tight">
              List faster. Reply first. <span className="text-amber-400">Close more deals.</span>
            </h1>
            <p className="text-slate-300 text-lg">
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
          </div>

          <div id="auth-box" className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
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

        {/* Features */}
        <section className="py-10">
          <h2 className="text-2xl font-black text-white mb-6">Everything an agent does daily, drafted by AI</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
                <f.icon className="w-6 h-6 text-amber-400" />
                <h3 className="font-bold text-white">{f.title}</h3>
                <p className="text-sm text-slate-400">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="py-14">
          <h2 className="text-2xl font-black text-white text-center">Simple pricing, in dirhams</h2>
          <p className="text-slate-400 text-center mt-2 text-sm">
            Less than one boosted Marketplace listing. Cancel anytime.
          </p>
          <div className="grid md:grid-cols-2 gap-5 max-w-3xl mx-auto mt-8">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-2xl p-6 border ${
                  plan.highlighted
                    ? 'bg-slate-900 border-amber-500 shadow-lg shadow-amber-500/10'
                    : 'bg-slate-900 border-slate-800'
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
                  <span className="text-4xl font-black text-white">AED {plan.price}</span>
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
          <span>EstatePulse UAE — AI copilot for licensed UAE real estate professionals.</span>
          <span>AI drafts are starting points; verify permits, prices and legal notices before sending.</span>
        </div>
      </footer>
    </div>
  );
};
