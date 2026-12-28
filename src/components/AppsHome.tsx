import React from 'react';

type AppItem = { name: string; desc: string; href?: string; status: 'Live' | 'Needs setup' | 'Old / duplicate'; note?: string };

const GROUPS: { title: string; items: AppItem[] }[] = [
  {
    title: 'Use daily — live free',
    items: [
      { name: 'EstatePulse CRM', desc: 'Your leads, pipeline, inventory, channel partners', href: '/login', status: 'Live', note: 'Use this login — free Cloudflare, not Render' },
      { name: 'Off-plan Portal', desc: 'Client website: UAE off-plan projects + enquiry', href: '/offplan', status: 'Live' },
      { name: 'Guides', desc: 'Renting, buying cash / mortgage, selling procedures', href: '/guides', status: 'Live' },
      { name: 'Channel Partners', desc: 'Referral partners join, refer clients, commission', href: '/partners', status: 'Live' },
      { name: 'My Bio + Booking', desc: 'Mark Stephen, Master Dubai Realtor — share with clients', href: '/agent/mark', status: 'Live' },
      { name: 'News + Secondary', desc: 'UAE property news, resale & rent', href: '/news', status: 'Live' },
    ],
  },
  {
    title: 'Live, but old home — move next',
    items: [
      { name: 'Memory to Melody', desc: 'Photo/memory → gift song, Arabic + invite credits', href: 'https://memory-to-melody-studio.lovable.app/', status: 'Live', note: 'Still on Lovable — move to free Cloudflare next' },
      { name: 'Master Dubai Luxury', desc: 'AED 10M+ luxury website + CRM (Muse Space)', status: 'Live', note: 'Open from Muse Spaces — no public link yet' },
      { name: 'Vampiee Hosting', desc: 'Dashboard of all apps, hosting cost + health (Muse Space)', status: 'Live', note: 'Open from Muse Spaces' },
      { name: 'Vampiee Property Bot', desc: 'Telegram: send property text/link → saved to CRM inventory', status: 'Needs setup', note: 'Webhook live; Telegram connection retrying — send /start when told' },
    ],
  },
  {
    title: 'Needs setup — not live yet',
    items: [
      { name: 'Vampiee Hub / Brain Hub', desc: 'Vampiee AI assistant, lessons, brain search', href: 'https://github.com/Vampiee001/Vampiee-Ai-Hub', status: 'Needs setup', note: 'Runs local on laptop/phone; GitHub Pages not enabled yet' },
      { name: 'Vampiee Notes', desc: 'Smart notebook app (Android/Windows/Web)', status: 'Needs setup', note: 'Private app, no live link yet — security review before launch' },
      { name: 'Vampiee MarketMind', desc: 'Trading education dashboard (was ApexTrade AI)', href: 'https://github.com/Vampiee001/Trade-Signal-', status: 'Needs setup', note: 'Renamed, not deployed live yet' },
    ],
  },
  {
    title: 'Merged — one canonical app, remove duplicates from phone',
    items: [
      { name: 'Vampiee Estate → EstatePulse', desc: 'Merged into EstatePulse CRM (Cloudflare)', href: '/login', status: 'Old / duplicate', note: 'Remove Vampiee Estate shortcut — use EstatePulse /login' },
      { name: 'Brain Hub → Vampiee Hub', desc: 'One Vampiee brain: Hub + Brain Hub merged', status: 'Old / duplicate', note: 'Keep ONE shortcut only (Vampiee Hub), remove Brain Hub' },
      { name: 'Lux Estate → Master Dubai Luxury', desc: 'Luxury merged into Master Dubai Luxury Space', status: 'Old / duplicate', note: 'No separate Lux Estate app needed' },
      { name: 'Aura → EstatePulse CRM', desc: 'Analytics merged into EstatePulse pipeline/reports', href: '/login', status: 'Old / duplicate', note: 'No separate Aura app needed' },
      { name: 'Vanguard → EstatePulse Campaigns', desc: 'Email/campaigns merged into EstatePulse Campaigns tab', href: '/login', status: 'Old / duplicate', note: 'No separate Vanguard app needed' },
      { name: 'Off-plan Concierge', desc: 'Merged into EstatePulse portal', href: 'https://github.com/Vampiee001/Off-plan-Concierge-', status: 'Old / duplicate', note: 'Merged into Off-plan Portal — remove any shortcut' },
      { name: 'EstatePulse on Render', desc: 'Old paid site, disk full — backup only until ~30 Dec', status: 'Old / duplicate', note: 'Do not share Render links; use this free site' },
    ],
  },
];

const badge = (s: AppItem['status']) =>
  s === 'Live' ? 'bg-emerald-100 text-emerald-800' : s === 'Needs setup' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800';

export function AppsHomePage() {
  return (
    <main className="min-h-screen bg-[#0B1220] text-white">
      <div className="mx-auto max-w-3xl px-4 py-10 pb-32">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-amber-300">Mark Stephen · Master Dubai Realtor</p>
        <h1 className="mt-2 text-4xl font-black">VAMPIEE AI</h1>
        <p className="mt-2 text-slate-300">All your apps in one place. Green = use now. Amber = needs setup. Red = old duplicate, remove from phone.</p>

        <section className="mt-6 rounded-2xl bg-white/10 p-4 text-sm leading-6">
          <h2 className="font-bold text-amber-200">Put this on your phone (one icon for everything)</h2>
          <ol className="mt-1 list-decimal pl-5 text-slate-200">
            <li>Open this page in Chrome: <b>estatepulse.vampiee001.workers.dev/apps</b></li>
            <li>Tap Chrome menu <b>⋮ → Add to Home screen</b>, name it <b>Vampiee AI</b>.</li>
            <li>For CRM one-tap: open <b>/login</b> and Add to Home screen as <b>EstatePulse</b> — delete the old Render shortcut.</li>
          </ol>
        </section>

        {GROUPS.map((g) => (
          <section key={g.title} className="mt-8">
            <h2 className="text-lg font-extrabold">{g.title}</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {g.items.map((a) => {
                const card = (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold">{a.name}</h3>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${badge(a.status)}`}>{a.status}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-300">{a.desc}</p>
                    {a.note && <p className="mt-1 text-xs text-amber-200">{a.note}</p>}
                  </>
                );
                const cls = 'block rounded-2xl bg-white/10 p-4 ring-1 ring-white/10';
                return a.href ? (
                  <a key={a.name} href={a.href} {...(a.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})} className={`${cls} transition hover:bg-white/20`}>{card}</a>
                ) : (
                  <div key={a.name} className={cls}>{card}</div>
                );
              })}
            </div>
          </section>
        ))}

        <p className="mt-10 text-center text-xs text-slate-400">WhatsApp +971585538382 · @masterdubairealtor</p>
      </div>
    </main>
  );
}
