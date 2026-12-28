import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Copy, Download, MessageCircle, Share2 } from 'lucide-react';
import { PROJECTS, IMTIAZ_FOCUS_IDS, cleanCredit } from './OffplanPortal';
import { BrochureButton } from './VampieeAssistant';

const aed = (n?: number) => n ? `AED ${Math.round(n).toLocaleString()}` : 'Price on enquiry';
const wa = (num: string, text: string) => { const d = (num || '').replace(/[^0-9]/g, ''); return d ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`; };
async function api(path: string, init?: RequestInit) {
  const r = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || `Failed (${r.status})`); return d;
}
const DEFAULT_AGENT: any = { name: 'Mark Stephen', title: 'Master Dubai Realtor · Broker', areas: 'Dubai · Abu Dhabi · Sharjah · Ras Al Khaimah', instagram: '@masterdubairealtor', bio: 'UAE off-plan broker helping buyers compare projects, payment plans and Golden Visa options — with qualified submissions direct to developers.' };
// Dubai skyline / Burj Khalifa at sunset (Unsplash, verified live) — photo header instead of plain green.
export const DUBAI_HERO = 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1600&q=80';
const HeroBackdrop = () => <>
  <img decoding="async" src={DUBAI_HERO} alt="" aria-hidden="true" fetchPriority="high"
    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
    className="absolute inset-0 h-full w-full object-cover object-[center_38%] print:hidden" />
  <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-[#06231A]/60 to-black/25 print:hidden" />
</>;

function AgentFooter({ agent }: { agent: any }) {
  const a = { ...DEFAULT_AGENT, ...agent };
  return <footer className="relative mt-8 h-auto overflow-hidden rounded-3xl bg-[#0B3B2E] p-5 text-white print:bg-white print:text-slate-900 print:border">
    <HeroBackdrop />
    <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        {a.photo ? <img decoding="async" src={a.photo} alt={`${a.name}, Master Dubai Realtor`} className="h-16 w-16 shrink-0 aspect-square rounded-full border-2 border-white/70 object-cover shadow-lg" />
          : <span className="flex h-16 w-16 shrink-0 aspect-square items-center justify-center rounded-full bg-emerald-600 text-xl font-extrabold text-white">MS</span>}
        <div className="min-w-0 flex-1 basis-0 [overflow-wrap:break-word] [text-shadow:0_1px_8px_rgba(0,0,0,.55)] print:[text-shadow:none]">
          <p className="font-extrabold">{a.name}</p><p className="text-sm opacity-90">{a.title}{a.company ? ` · ${a.company}` : ''}</p>
          <p className="text-xs opacity-80">{a.areas}{a.brokerCode ? ` · Broker code ${a.brokerCode}` : ''}</p>
          <p className="text-xs opacity-80">{[a.phone, a.email, a.instagram].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <div className="grid w-full shrink-0 grid-cols-2 gap-2 print:hidden sm:w-auto sm:flex">
        <a className="rounded-full bg-emerald-600 px-4 py-2.5 text-center text-sm font-bold text-white" href={wa(a.whatsappNumber || a.phone, `Hi Mark, I saw your page and want UAE off-plan options.`)} target="_blank" rel="noreferrer">WhatsApp</a>
        <a className="rounded-full bg-white/20 px-4 py-2.5 text-center text-sm font-bold backdrop-blur" href="/agent/mark">Bio page</a>
      </div>
    </div>
  </footer>;
}
const Shell = ({ children }: any) => <div className="min-h-screen bg-[#F4F7F5] text-slate-900"><main className="mx-auto max-w-3xl px-3 pb-[calc(9.25rem+env(safe-area-inset-bottom))] pt-4 sm:px-4 sm:py-10 sm:pb-10 print:pb-0">{children}</main></div>;
const StickyBar = ({ children }: any) => <div className="fixed inset-x-3 bottom-[calc(.75rem+env(safe-area-inset-bottom))] z-40 flex gap-2 rounded-full bg-white/90 p-1.5 shadow-xl ring-1 ring-emerald-900/10 backdrop-blur sm:hidden print:hidden">{children}</div>;

export const AgentBioPage: React.FC = () => {
  const [agent, setAgent] = useState<any>(DEFAULT_AGENT);
  useEffect(() => { api('/api/public/agent').then(d => setAgent({ ...DEFAULT_AGENT, ...d.agent })).catch(() => {}); }, []);
  const featured = [...PROJECTS].sort((a,b)=>{const r=(x:typeof a)=>{const i=IMTIAZ_FOCUS_IDS.indexOf(x.id);return i===-1?99:i;};return r(a)-r(b);}).filter(p => p.inventoryStatus !== 'Verify availability').slice(0, 6);
  return <Shell>
    <div className="overflow-hidden rounded-[28px] bg-white shadow-sm">
      <div className="relative overflow-hidden bg-[#0B3B2E] px-5 pb-6 pt-10 text-white sm:p-8 sm:pt-14">
        <HeroBackdrop />
        <div className="relative [text-shadow:0_1px_10px_rgba(0,0,0,.6)]">
          {agent.photo ? <img decoding="async" src={agent.photo} alt={`${agent.name}, Master Dubai Realtor — UAE off-plan broker`} className="h-24 w-24 shrink-0 aspect-square rounded-full border-4 border-white/80 object-cover shadow-2xl" />
            : <span className="flex h-24 w-24 shrink-0 aspect-square items-center justify-center rounded-full border-4 border-white/80 bg-emerald-600 text-3xl font-extrabold shadow-2xl">MS</span>}
          <h1 className="mt-4 text-[28px] font-extrabold leading-tight sm:text-3xl">{agent.name}</h1>
          <p className="font-semibold text-emerald-200">{agent.title}</p>
          <p className="mt-1 text-sm text-white/90">{agent.areas}{agent.company ? ` · ${agent.company}` : ''}</p>
        </div>
      </div>
      <div className="p-5 sm:p-8">
        <p className="leading-relaxed text-slate-700">{agent.bio || DEFAULT_AGENT.bio}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {['UAE Off-Plan', 'Golden Visa AED 2M+', 'Payment Plans', 'Developer Submissions'].map(t =>
            <span key={t} className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">{t}</span>)}
        </div>
        <p className="mt-5 text-sm text-slate-600">{[agent.phone, agent.email, agent.instagram, agent.brokerCode && `Broker code ${agent.brokerCode}`].filter(Boolean).join(' · ')}</p>
        <div className="mt-5 grid gap-2 min-[430px]:flex min-[430px]:flex-wrap sm:gap-3">
          <a href={wa(agent.whatsappNumber || agent.phone, 'Hi Mark, please send me UAE off-plan options.')} target="_blank" rel="noreferrer" className="rounded-full bg-emerald-700 px-5 py-3 font-bold text-white">WhatsApp Mark</a>
          <a href="/offplan" className="rounded-full border border-emerald-700 px-5 py-3 font-bold text-emerald-800">View off-plan projects</a>
          <a href="/book/mark" className="rounded-full border border-slate-900 px-5 py-3 font-bold text-slate-900">Book meeting / Zoom</a>
          <button onClick={() => navigator.clipboard?.writeText(window.location.href)} className="rounded-full border px-5 py-3 font-bold">Copy bio link</button>
        </div>
      </div>
    </div>
    <h2 className="mb-3 mt-8 text-xl font-extrabold">Projects with inventory</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      {featured.map(p => <a key={p.id} href={`/property/${p.id}`} className="overflow-hidden rounded-3xl bg-white shadow-sm">
        <img src={p.photo} alt={`${p.name} by ${p.developer} in ${p.area}, ${p.emirate} — off-plan project`} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="ep-img w-full" />
        <div className="p-4"><p className="font-bold">{p.name}</p><p className="text-sm text-slate-500">{p.area}, {p.emirate} · from {p.priceFrom}</p>
        <p className="mt-1 text-xs font-bold text-emerald-700">{p.inventoryStatus}</p></div></a>)}
    </div>
    <StickyBar>
      <a href={wa(agent.whatsappNumber || agent.phone, 'Hi Mark, please send me UAE off-plan options.')} target="_blank" rel="noreferrer" className="flex-1 rounded-full bg-emerald-700 py-3 text-center text-sm font-black text-white">WhatsApp Mark</a>
      <a href="/offplan" className="flex-1 rounded-full bg-slate-900 py-3 text-center text-sm font-black text-white">View projects</a>
    </StickyBar>
  </Shell>;
};

export const PropertySharePage: React.FC<{ id: string }> = ({ id }) => {
  const p = PROJECTS.find(x => x.id === id);
  const [agent, setAgent] = useState<any>(DEFAULT_AGENT);
  useEffect(() => { api('/api/public/agent').then(d => setAgent({ ...DEFAULT_AGENT, ...d.agent })).catch(() => {}); }, []);
  if (!p) return <Shell><p>Project not found. <a className="underline" href="/offplan">View all projects</a></p></Shell>;
  const share = `Hi, sharing this UAE off-plan project: ${p.name}, ${p.area} — from ${p.priceFrom}. ${window.location.href} — Mark, Master Dubai Realtor`;
  return <Shell>
    <article className="overflow-hidden rounded-[28px] bg-white shadow-sm print:shadow-none">
      <img src={p.photo} alt={`${p.name} by ${p.developer} in ${p.area}, ${p.emirate} — off-plan project`} decoding="async" referrerPolicy="no-referrer" className="ep-img-hero w-full" />
      <p className="px-6 pt-2 text-[11px] text-slate-400">{cleanCredit(p.photoCredit)}</p>
      <div className="p-5 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">{p.developer} · {p.inventoryStatus}</p>
        <h1 className="mt-1 text-[27px] font-extrabold leading-tight sm:text-3xl">{p.name}</h1>
        <p className="text-slate-500">{p.area}, {p.emirate} · {p.bedsLabel} · Handover {p.handoverLabel}</p>
        <p className="mt-4 text-lg font-semibold">{p.usp}</p>
        <ul className="mt-3 space-y-1.5 text-slate-700">{p.highlights.map(h => <li key={h}>✓ {h}</li>)}</ul>
        <div className="mt-5 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
          <div className="rounded-2xl bg-emerald-50 p-4"><p className="text-xs font-bold text-emerald-800">FROM</p><p className="text-xl font-extrabold">{p.priceFrom}</p></div>
          <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">PAYMENT PLAN</p><p className="font-extrabold">{p.planLabel}</p></div>
        </div>
        {p.goldenVisa && <p className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-900">🏅 {p.gvLabel || 'Golden Visa AED 2M+'} — 10-year residency route, subject to DLD/GDRFA approval.</p>}
        <div className="mt-6 grid gap-2 print:hidden min-[430px]:flex min-[430px]:flex-wrap sm:gap-3">
          <a href={`/offplan?project=${p.id}`} className="rounded-full bg-emerald-700 px-5 py-3 font-bold text-white">Book / Enquire</a>
          <BrochureButton projectId={p.id} projectName={p.name} />
          <a href={wa('', share)} target="_blank" rel="noreferrer" className="rounded-full bg-[#25D366] px-5 py-3 font-bold text-white">Share on WhatsApp</a>
          <button onClick={() => window.print()} className="rounded-full border px-5 py-3 font-bold">Download PDF</button>
          <button onClick={() => navigator.clipboard?.writeText(window.location.href)} className="rounded-full border px-5 py-3 font-bold">Copy link</button>
        </div>
        <p className="mt-5 text-xs text-slate-400">Indicative price/plan, checked {p.lastChecked}. Verify availability, unit and final terms with developer before booking. Off-plan mortgage during construction is capped at 50% LTV, bank-approved.</p>
      </div>
    </article>
    <AgentFooter agent={agent} />
    <StickyBar>
      <a href={`/offplan?project=${p.id}`} className="flex-1 rounded-full bg-emerald-700 py-3 text-center text-sm font-black text-white">Book / Enquire</a>
      <button onClick={() => window.print()} className="flex-1 rounded-full bg-slate-900 py-3 text-sm font-black text-white">Download PDF</button>
    </StickyBar>
  </Shell>;
};

export const OfferPage: React.FC<{ id: string }> = ({ id }) => {
  const [data, setData] = useState<any>(null); const [err, setErr] = useState('');
  useEffect(() => { api(`/api/public/offers/${id}`).then(setData).catch(e => setErr(e.message)); }, [id]);
  if (err) return <Shell><p>{err}</p></Shell>;
  if (!data) return <Shell><p>Loading offer…</p></Shell>;
  const o = data.offer; const rows = (o.breakdown || '').split('\n').filter(Boolean).map((l: string) => l.split('|').map(x => x.trim()));
  const share = `Hi ${o.clientName || ''}, here is your sales offer for ${o.projectName}: ${window.location.href} — Mark, Master Dubai Realtor`;
  return <Shell>
    <article className="offer-print overflow-hidden rounded-[28px] bg-white shadow-sm print:rounded-none print:shadow-none">
      {o.photo && <img src={o.photo} alt={o.projectName} decoding="async" referrerPolicy="no-referrer" className="ep-img-hero w-full" />}
      {o.photoCredit && <p className="px-6 pt-2 text-[11px] text-slate-400">{cleanCredit(o.photoCredit)}</p>}
      <div className="p-5 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Sales Offer{o.clientName ? ` · Prepared for ${o.clientName}` : ''}</p>
        <h1 className="mt-1 text-[27px] font-extrabold leading-tight sm:text-3xl">{o.projectName}</h1>
        <p className="text-slate-500">{[o.developer, o.area, o.emirate, o.bedsLabel, o.handoverLabel && `Handover ${o.handoverLabel}`].filter(Boolean).join(' · ')}</p>
        {o.usp && <p className="mt-4 text-lg font-semibold">{o.usp}</p>}
        {o.highlights && <ul className="mt-3 space-y-1.5 text-slate-700">{o.highlights.split('\n').filter(Boolean).map((h: string) => <li key={h}>✓ {h}</li>)}</ul>}
        <div className="mt-6 rounded-3xl bg-emerald-50 p-5">
          <p className="text-xs font-bold text-emerald-800">OFFER PRICE</p>
          <p className="text-[28px] font-extrabold leading-tight sm:text-3xl">{aed(o.priceAED)}</p>
          {o.planLabel && <p className="mt-1 font-semibold text-slate-700">Payment plan: {o.planLabel}</p>}
          {o.validUntil && <p className="text-sm text-slate-500">Valid until {o.validUntil} · subject to availability</p>}
        </div>
        {rows.length > 0 && <table className="mt-5 w-full text-sm"><thead><tr className="border-b text-left text-slate-500"><th className="py-2">Stage</th><th>%</th><th className="text-right">Amount</th></tr></thead>
          <tbody>{rows.map(([label, pct]: string[], i: number) => <tr key={i} className="border-b"><td className="py-2.5 font-medium">{label}</td><td>{pct}%</td>
            <td className="text-right font-bold">{o.priceAED && pct ? aed(o.priceAED * Number(pct) / 100) : '—'}</td></tr>)}</tbody></table>}
        {o.goldenVisa && <p className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-900">🏅 Golden Visa: property value AED 2M+ may qualify for 10-year residency, subject to DLD/GDRFA approval and Oqood/developer requirements.</p>}
        {o.notes && <p className="mt-4 whitespace-pre-wrap text-slate-700">{o.notes}</p>}
        <div className="mt-6 grid gap-2 print:hidden min-[430px]:flex min-[430px]:flex-wrap sm:gap-3">
          <button onClick={() => window.print()} className="flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-3 font-bold text-white"><Download className="h-4 w-4" /> Download PDF</button>
          <BrochureButton projectId={o.projectId} projectName={o.projectName} />
          <a href={wa('', share)} target="_blank" rel="noreferrer" className="rounded-full bg-[#25D366] px-5 py-3 font-bold text-white">Share on WhatsApp</a>
          <button onClick={() => navigator.clipboard?.writeText(window.location.href)} className="rounded-full border px-5 py-3 font-bold">Copy offer link</button>
        </div>
        <p className="mt-5 text-xs text-slate-400">Disclaimer: indicative offer only — verify availability, unit, price and payment terms with the developer before booking. Off-plan mortgage during construction is capped at 50% LTV, bank-approved. Not a contract.</p>
      </div>
    </article>
    <AgentFooter agent={data.agent} />
    <StickyBar>
      <button onClick={() => window.print()} className="flex-1 rounded-full bg-emerald-700 py-3 text-sm font-black text-white">Download PDF</button>
      <a href={wa('', share)} target="_blank" rel="noreferrer" className="flex-1 rounded-full bg-slate-900 py-3 text-center text-sm font-black text-white">Share WhatsApp</a>
    </StickyBar>
  </Shell>;
};

/* -------- Builder (logged-in) -------- */
const inputCls = 'w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-amber-500';
export const OfferBuilderSection: React.FC = () => {
  const [f, setF] = useState<any>({ projectId: '', clientName: '', projectName: '', developer: '', area: '', emirate: 'Dubai', photo: '', photoCredit: '', usp: '', highlights: '', priceAED: '', planLabel: '', breakdown: 'Down payment | 10\nDuring construction | 40\nOn handover | 50', handoverLabel: '', bedsLabel: '', notes: '', validUntil: '', goldenVisa: false });
  const [created, setCreated] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const pick = (id: string) => {
    const p = PROJECTS.find(x => x.id === id);
    if (!p) return set('projectId', '');
    setF((x: any) => ({ ...x, projectId: id, projectName: p.name, developer: p.developer, area: p.area, emirate: p.emirate, photo: p.photo, photoCredit: cleanCredit(p.photoCredit), usp: p.usp, highlights: p.highlights.join('\n'), planLabel: p.planLabel, handoverLabel: p.handoverLabel, bedsLabel: p.bedsLabel, goldenVisa: p.goldenVisa, priceAED: '' }));
  };
  const create = async () => {
    setBusy(true); setErr('');
    try {
      const d = await api('/api/workspace/offers', { method: 'POST', body: JSON.stringify({ ...f, priceAED: f.priceAED ? Number(String(f.priceAED).replace(/[^0-9.]/g, '')) : undefined }) });
      setCreated(d.item);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const link = created ? `${window.location.origin}/offer/${created.id}` : '';
  const totalPct = useMemo(() => f.breakdown.split('\n').reduce((a: number, l: string) => a + (Number(l.split('|')[1]) || 0), 0), [f.breakdown]);
  return <div className="space-y-4">
    <div className="rounded-3xl border border-slate-800 bg-slate-900 p-4 space-y-3 sm:p-5">
      <h3 className="flex items-center gap-2 font-bold text-white"><Building2 className="h-4 w-4 text-amber-400" /> Sales Offer builder</h3>
      <p className="text-sm text-slate-400">Pick a project or type a property. Enter the exact price/plan for this client — nothing is invented. Then send the offer page link or PDF.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <select className={inputCls} value={f.projectId} onChange={e => pick(e.target.value)}>
          <option value="">Custom property / project…</option>
          {PROJECTS.map(p => <option key={p.id} value={p.id}>{p.name} — {p.area} ({p.inventoryStatus})</option>)}
        </select>
        <input className={inputCls} placeholder="Client name" value={f.clientName} onChange={e => set('clientName', e.target.value)} />
        <input className={inputCls} placeholder="Project / property name *" value={f.projectName} onChange={e => set('projectName', e.target.value)} />
        <input className={inputCls} placeholder="Developer" value={f.developer} onChange={e => set('developer', e.target.value)} />
        <input className={inputCls} placeholder="Area" value={f.area} onChange={e => set('area', e.target.value)} />
        <input className={inputCls} placeholder="Offer price AED (exact, for this client)" inputMode="numeric" value={f.priceAED} onChange={e => set('priceAED', e.target.value)} />
        <input className={inputCls} placeholder="Payment plan (e.g. 10/40/50)" value={f.planLabel} onChange={e => set('planLabel', e.target.value)} />
        <input className={inputCls} placeholder="Handover" value={f.handoverLabel} onChange={e => set('handoverLabel', e.target.value)} />
        <input className={inputCls} placeholder="Beds / unit type" value={f.bedsLabel} onChange={e => set('bedsLabel', e.target.value)} />
        <input type="date" className={inputCls} title="Valid until" value={f.validUntil} onChange={e => set('validUntil', e.target.value)} />
      </div>
      <input className={inputCls} placeholder="USP — one strong line" value={f.usp} onChange={e => set('usp', e.target.value)} />
      <textarea className={`${inputCls} h-20`} placeholder="Highlights, one per line" value={f.highlights} onChange={e => set('highlights', e.target.value)} />
      <label className="block text-xs font-bold text-slate-400">PAYMENT BREAKDOWN — one stage per line: Label | % <span className={totalPct === 100 ? 'text-emerald-400' : 'text-amber-400'}>(total {totalPct}%)</span></label>
      <textarea className={`${inputCls} h-24 font-mono`} value={f.breakdown} onChange={e => set('breakdown', e.target.value)} />
      <textarea className={`${inputCls} h-16`} placeholder="Notes for client (optional)" value={f.notes} onChange={e => set('notes', e.target.value)} />
      <label className="flex min-h-11 items-center gap-2 text-sm text-slate-300"><input type="checkbox" className="h-5 w-5" checked={f.goldenVisa} onChange={e => set('goldenVisa', e.target.checked)} /> Include Golden Visa note</label>
      {err && <p className="text-sm font-semibold text-rose-400">{err}</p>}
      <button disabled={busy || !f.projectName.trim()} onClick={create} className="min-h-12 w-full rounded-2xl bg-amber-500 px-4 py-3 font-bold text-white disabled:opacity-50">{busy ? 'Creating…' : 'Create sales offer page'}</button>
      {created && <div className="space-y-3 rounded-2xl border border-emerald-500/40 bg-emerald-950 p-4">
        <p className="font-bold text-emerald-300">✅ Offer ready for {created.clientName || 'client'} — {created.projectName}</p>
        <p className="break-all text-sm text-slate-300">{link}</p>
        <div className="flex flex-wrap gap-2">
          <a href={link} target="_blank" rel="noreferrer" className="rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white">Open offer / PDF</a>
          <a href={wa('', `Hi ${created.clientName || ''}, here is your sales offer for ${created.projectName}: ${link} — Mark, Master Dubai Realtor`)} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
          <button onClick={() => navigator.clipboard?.writeText(link)} className="flex items-center gap-1.5 rounded-full border border-slate-600 px-4 py-2.5 text-sm font-bold text-slate-200"><Copy className="h-4 w-4" /> Copy link</button>
          <button onClick={() => navigator.share?.({ title: created.projectName, url: link }).catch(() => {})} className="flex items-center gap-1.5 rounded-full border border-slate-600 px-4 py-2.5 text-sm font-bold text-slate-200"><Share2 className="h-4 w-4" /> Share</button>
        </div>
        <p className="text-xs text-slate-400">PDF: open offer → Download PDF (clean print layout).</p>
      </div>}
    </div>
    <div className="rounded-3xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
      <h3 className="font-bold text-white">Your public pages</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href="/agent/mark" target="_blank" rel="noreferrer" className="rounded-full bg-amber-500 px-4 py-2.5 text-sm font-bold text-white">Agent bio page</a>
        <a href="/offplan" target="_blank" rel="noreferrer" className="rounded-full border border-slate-700 px-4 py-2.5 text-sm font-bold text-slate-200">Off-plan portal</a>
      </div>
      <p className="mt-2 text-xs text-slate-400">Edit bio, photo, phone/WhatsApp in Settings → Profile.</p>
    </div>
  </div>;
};
