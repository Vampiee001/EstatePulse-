import React from 'react';

const btn = 'block rounded-3xl p-5 text-left ring-1 ring-white/10 transition active:scale-[0.99]';
function Big({ href, icon, title, sub, cls }: any) {
  return (
    <a href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})} className={`${btn} ${cls}`}>
      <div className="text-3xl">{icon}</div>
      <div className="mt-2 text-xl font-black">{title}</div>
      <div className="text-sm opacity-80">{sub}</div>
    </a>
  );
}

export function AppsHomePage() {
  return (
    <main className="min-h-screen bg-[#0B1220] text-white">
      <div className="mx-auto max-w-xl px-4 py-8 pb-24">
        <h1 className="text-center text-3xl font-black">VAMPIEE AI</h1>
        <p className="mt-1 text-center text-sm text-slate-300">Mark Stephen · Master Dubai Realtor</p>

        <h2 className="mt-8 text-sm font-bold uppercase tracking-widest text-amber-300">Daily use</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Big href="/login" icon="🏠" title="EstatePulse" sub="Leads + CRM" cls="bg-emerald-600" />
          <Big href="/offplan" icon="🏙️" title="Off-plan" sub="Share with clients" cls="bg-sky-600" />
          <Big href="https://wa.me/971585538382" icon="💬" title="WhatsApp" sub="Chat clients" cls="bg-green-600" />
          <Big href="/partners" icon="🤝" title="Partners" sub="Refer & earn" cls="bg-violet-600" />
        </div>

        <h2 className="mt-8 text-sm font-bold uppercase tracking-widest text-amber-300">Money apps</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Big href="https://memory-to-melody-studio.lovable.app/" icon="🎵" title="Memory to Melody" sub="Gift songs · live" cls="bg-pink-600" />
          <Big href="/guides" icon="📘" title="Guides" sub="Rent · Buy · Sell" cls="bg-amber-600" />
          <Big href="/agent/mark" icon="⭐" title="My Bio" sub="Share profile" cls="bg-slate-700" />
          <Big href="/news" icon="📰" title="News" sub="Property news" cls="bg-slate-700" />
        </div>

        <details className="mt-8 rounded-3xl bg-white/10 p-5">
          <summary className="cursor-pointer font-bold">Other apps & status</summary>
          <ul className="mt-3 space-y-2 text-sm text-slate-200">
            <li>✅ <b>Master Dubai Luxury</b> — Muse Space (AED 10M+)</li>
            <li>✅ <b>Vampiee Hosting</b> — Muse Space dashboard</li>
            <li>⏳ <b>Vampiee Property Bot</b> — Telegram, connecting</li>
            <li>⏳ <b>Vampiee Hub</b> (= Brain Hub, one app) — local, setup pending</li>
            <li>⏳ <b>Vampiee Notes</b> — private, not live yet</li>
            <li>⏳ <b>Vampiee MarketMind</b> — renamed, not live yet</li>
            <li>🔀 Merged, remove shortcuts: Vampiee Estate, Brain Hub, Off-plan Concierge, Lux Estate, Aura, Vanguard — all inside EstatePulse / Luxury now. No data deleted.</li>
          </ul>
        </details>

        <p className="mt-6 text-center text-xs leading-5 text-slate-400">
          Add to phone: Chrome ⋮ → Add to Home screen → name <b>Vampiee AI</b><br />
          EstatePulse icon must open this free site /login — delete old Render shortcut.
        </p>
      </div>
    </main>
  );
}
