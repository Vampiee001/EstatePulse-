import React, { useEffect, useState } from 'react';
import { ArrowRight, BadgePercent, Handshake, LayoutDashboard, Link2, MessageCircle, Printer, ShieldCheck, Split, Users } from 'lucide-react';
import { PublicNav } from './NewsSecondary';
import { clearToken, getToken, login, setToken } from '../lib/auth';

const wa = (t: string) => `https://wa.me/971585538382?text=${encodeURIComponent(t)}`;
const api = async (path: string, init: any = {}) => {
  const r = await fetch(path, { ...init, headers: { 'content-type': 'application/json', ...(init.headers || {}) }, body: init.body ? JSON.stringify(init.body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
  return d;
};
const Shell = ({ children }: any) => <div className="ep-premium min-h-screen bg-[#F7F3EC] font-sans text-slate-800">
  <header className="sticky top-0 z-40 bg-white/95 shadow-sm backdrop-blur">
    <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-3 py-2.5 sm:px-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white"><Handshake className="h-5 w-5" /></span>
      <div className="leading-tight"><p className="font-bold text-slate-900">Master Dubai Realtor</p><p className="text-xs text-slate-500">Mark Stephen · Broker · Channel Partners</p></div>
      <a href={wa('Hi Mark, I want to join as a Channel Partner.')} target="_blank" rel="noreferrer" className="ml-auto min-h-11 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-black text-white">WhatsApp</a>
    </div>
    <PublicNav active="partners" />
  </header>
  <main className="mx-auto max-w-6xl px-3 pb-[calc(9.25rem+env(safe-area-inset-bottom))] pt-6 sm:px-4 sm:pb-14">{children}</main>
</div>;
const inputCls = 'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600';
const labelCls = 'block text-xs font-black uppercase tracking-wide text-slate-500';

export const PartnersPage: React.FC = () => {
  const refCode = new URLSearchParams(window.location.search).get('ref') || '';
  const [me, setMe] = useState<any>(null);
  const [mode, setMode] = useState<'join' | 'login'>(refCode ? 'login' : 'join');
  const [form, setForm] = useState<any>({ name: '', email: '', whatsapp: '', password: '', agreementAccepted: false });
  const [client, setClient] = useState<any>({ clientName: '', whatsapp: '', email: '', budgetAED: '', area: '', project: '', timeline: '', finance: 'cash', notes: '', consent: false });
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const load = () => { if (getToken()) api('/api/partners/me').then(setMe).catch(() => setMe(null)); };
  useEffect(() => { document.title = 'Channel Partners — Refer Clients, Earn Commission | Master Dubai Realtor'; load(); }, []);
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const setC = (k: string, v: any) => setClient((f: any) => ({ ...f, [k]: v }));
  const submitAuth = async (e: any) => {
    e.preventDefault(); setBusy(true); setErr(''); setMsg('');
    try {
      if (mode === 'join') { const d = await api('/api/partners/signup', { method: 'POST', body: form }); setToken(d.token); setMsg(d.message); }
      else await login(form.email, form.password);
      load();
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  const submitReferral = async (e: any) => {
    e.preventDefault(); setBusy(true); setErr(''); setMsg('');
    try {
      if (me?.partner) { const d = await api('/api/partners/referrals', { method: 'POST', body: client }); setMsg(d.duplicate ? 'Referral saved — note: this client may already exist in Mark’s CRM, so commission needs Mark’s confirmation.' : `Referral saved (${String(d.priority).toUpperCase()}). Mark will contact your client.`); }
      else { const d = await api('/api/public/partner-referral', { method: 'POST', body: { ...client, partnerCode: refCode } }); setMsg(d.message); }
      setClient({ clientName: '', whatsapp: '', email: '', budgetAED: '', area: '', project: '', timeline: '', finance: 'cash', notes: '', consent: false });
      load();
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  const referralForm = (title: string) => <form onSubmit={submitReferral} className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-900/5">
    <h2 className="text-lg font-black text-[#0F2A44]">{title}</h2>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <div><label className={labelCls}>Client name *</label><input required className={inputCls} value={client.clientName} onChange={e => setC('clientName', e.target.value)} /></div>
      <div><label className={labelCls}>Client WhatsApp *</label><input required className={inputCls} placeholder="+971..." value={client.whatsapp} onChange={e => setC('whatsapp', e.target.value)} /></div>
      <div><label className={labelCls}>Client email</label><input type="email" className={inputCls} value={client.email} onChange={e => setC('email', e.target.value)} /></div>
      <div><label className={labelCls}>Budget AED</label><input inputMode="numeric" className={inputCls} value={client.budgetAED} onChange={e => setC('budgetAED', e.target.value)} /></div>
      <div><label className={labelCls}>Area</label><input className={inputCls} placeholder="Meydan, DLRC, Arjan..." value={client.area} onChange={e => setC('area', e.target.value)} /></div>
      <div><label className={labelCls}>Project interest</label><input className={inputCls} placeholder="KORE, Chavelle, general..." value={client.project} onChange={e => setC('project', e.target.value)} /></div>
      <div><label className={labelCls}>Timeline</label><input className={inputCls} placeholder="This month / 1–3 months" value={client.timeline} onChange={e => setC('timeline', e.target.value)} /></div>
      <div><label className={labelCls}>Cash or mortgage</label><select className={inputCls} value={client.finance} onChange={e => setC('finance', e.target.value)}><option value="cash">Cash</option><option value="mortgage">Mortgage</option><option value="developer payment plan">Developer payment plan</option><option value="not sure">Not sure</option></select></div>
    </div>
    <div className="mt-3"><label className={labelCls}>Notes</label><textarea className={inputCls} rows={3} value={client.notes} onChange={e => setC('notes', e.target.value)} /></div>
    <label className="mt-3 flex gap-2 text-sm text-slate-700"><input type="checkbox" required checked={client.consent} onChange={e => setC('consent', e.target.checked)} className="mt-1 h-4 w-4" /> The client agreed to be contacted by Mark Stephen about UAE property. *</label>
    <button disabled={busy} className="mt-4 min-h-11 rounded-full bg-emerald-700 px-6 py-3 text-sm font-black text-white disabled:opacity-50">{busy ? 'Saving…' : 'Submit referral'}</button>
  </form>;
  return <Shell>
    <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0F2A44] via-[#123B63] to-emerald-900 px-5 py-8 text-white shadow-xl ring-1 ring-amber-300/40 sm:px-8 sm:py-10">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber-300/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl" />
      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-[#0F2A44]"><Handshake className="h-3.5 w-3.5" /> Channel Partners · Master Dubai Realtor</span>
        <h1 className="mt-3 flex items-center gap-2 text-[34px] font-black leading-[1.05] sm:text-5xl"><Users className="h-9 w-9 shrink-0 text-amber-300" /> Refer. Relax. <span className="text-amber-300">Earn.</span></h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/90">Refer a client to <b>Mark Stephen, Master Dubai Realtor</b> — Mark does the qualification, options, viewing, negotiation and developer submission. You earn commission when the deal closes.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <a href="#join" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-amber-300 px-5 py-3 text-sm font-black text-[#0F2A44] shadow hover:bg-amber-200">Join as Partner <ArrowRight className="h-4 w-4" /></a>
          <a href="/partners/agreement" className="inline-flex min-h-11 items-center rounded-full bg-white/10 px-5 py-3 text-sm font-black text-white ring-1 ring-white/35 backdrop-blur hover:bg-white/20">Read the agreement</a>
          <a href={wa('Hi Mark, I want to join as a Channel Partner.')} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-[#25D366] px-5 py-3 text-sm font-black text-white shadow">WhatsApp Mark</a>
        </div>
        <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
          {[[BadgePercent,'Adjustable commission','20% starting point — different % can be agreed per partner or per referral.'],[LayoutDashboard,'Partner dashboard','Your referral link, client tracking and commission status in one login.'],[Split,'Fair split possible','Two partners, same client — Mark can split commission, e.g. 50/50.']].map(([Icon,t,d]: any) =>
            <div key={t} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur"><Icon className="h-6 w-6 text-amber-300" /><p className="mt-2 text-sm font-black">{t}</p><p className="mt-1 text-[13px] leading-snug text-white/85">{d}</p></div>)}
        </div>
      </div>
    </section>
    <div className="mt-5 grid gap-4 md:grid-cols-3">
      {[['1. Join & get approved', 'Create your partner login, accept the agreement, Mark approves your account.'], ['2. Refer with consent', 'Submit your client’s name, WhatsApp, budget, area/project, timeline and cash/mortgage — or share your referral link.'], ['3. Earn on closing', 'Commission is adjustable: 20% of Mark’s net commission actually received is the starting point, and Mark can agree a different % per partner or per referral. Paid only after closing + Mark is paid. If two partners refer the same client, Mark can split the commission between them. Attribution: 12 months.']].map(([t, d]) =>
        <section key={t} className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-amber-600/20"><h2 className="font-black text-[#0F2A44]">{t}</h2><p className="mt-2 text-sm leading-relaxed text-slate-600">{d}</p></section>)}
    </div>
    <p className="mt-4 flex items-start gap-2 text-sm text-slate-600"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /><span>Please don’t quote price, availability or payment terms or collect money; Mark confirms everything live. <a className="font-black text-emerald-700 underline" href="/partners/agreement">Read the Channel Partner Agreement</a>.</span></p>
    {msg && <p className="mt-4 rounded-2xl bg-emerald-50 p-4 text-sm font-bold text-emerald-800">{msg}</p>}
    {err && <p className="mt-4 rounded-2xl bg-rose-50 p-4 text-sm font-bold text-rose-700">{err}</p>}
    {me?.partner ? <div className="mt-6 space-y-5">
      <section className="rounded-3xl bg-[#0F2A44] p-5 text-white">
        <h2 className="text-xl font-black">Welcome, {me.partner.name}</h2>
        <p className="mt-1 text-sm text-white/80">Status: <b>{me.partner.status}</b> · Starting commission: <b>{me.partner.commissionPct}% of net commission received</b> (adjustable per referral) · Code: <b>{me.partner.code}</b></p>
        <p className="mt-2 break-all text-sm">Your referral link: <b>{window.location.origin}/partners?ref={me.partner.code}</b></p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[['Referrals', me.totals.referrals], ['Closed', me.totals.closed], ['Pending AED', Number(me.totals.pendingAED).toLocaleString()], ['Paid AED', Number(me.totals.paidAED).toLocaleString()]].map(([k, v]) =>
            <div key={k as string} className="rounded-2xl bg-white/10 p-3"><p className="text-xs text-white/70">{k}</p><p className="text-xl font-black">{v}</p></div>)}
        </div>
        <button onClick={() => { clearToken(); setMe(null); }} className="mt-4 min-h-11 rounded-full bg-white px-5 py-2.5 text-sm font-black text-[#0F2A44]">Log out</button>
      </section>
      {me.partner.status !== 'active' && <p className="rounded-2xl bg-amber-50 p-4 text-sm font-bold text-amber-800">Your account is {me.partner.status}. Mark must approve it before you can submit referrals — WhatsApp +971585538382 to speed it up.</p>}
      {referralForm('Refer a client')}
      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-900/5">
        <h2 className="text-lg font-black text-[#0F2A44]">My referrals</h2>
        {me.referrals.length === 0 ? <p className="mt-2 text-sm text-slate-500">No referrals yet.</p> : <div className="mt-3 space-y-2">
          {me.referrals.map((r: any) => <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#FAF8F3] p-3 text-sm">
            <b>{r.clientName}</b><span className="text-slate-500">{r.interest}</span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-black capitalize text-emerald-800">{r.status}</span>
            {r.duplicate && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-black text-amber-800">possible duplicate</span>}
            <span className="ml-auto font-bold">Commission: {r.commissionStatus}{(r.myCommissionAED ?? r.commissionAmountAED) ? ` · your share AED ${Number(r.myCommissionAED ?? r.commissionAmountAED).toLocaleString()}` : ''}{r.splitSecondPct ? ` · split ${100-r.splitSecondPct}/${r.splitSecondPct}` : ''}</span>
          </div>)}
        </div>}
      </section>
    </div> : <div className="mt-6 grid gap-5 lg:grid-cols-2">
      {refCode && referralForm('You were referred — request Mark’s help')}
      <form id="join" onSubmit={submitAuth} className="scroll-mt-36 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-amber-600/25">
        <div className="flex gap-2">
          {(['join', 'login'] as const).map(m => <button type="button" key={m} onClick={() => setMode(m)} className={`min-h-11 rounded-full px-5 py-2.5 text-sm font-black ${mode === m ? 'bg-emerald-700 text-white' : 'bg-[#FAF8F3] text-[#0F2A44] ring-1 ring-slate-200'}`}>{m === 'join' ? 'Join as partner' : 'Partner login'}</button>)}
        </div>
        <div className="mt-4 grid gap-3">
          {mode === 'join' && <><div><label className={labelCls}>Full name *</label><input required className={inputCls} value={form.name} onChange={e => set('name', e.target.value)} /></div>
            <div><label className={labelCls}>WhatsApp *</label><input required className={inputCls} placeholder="+971..." value={form.whatsapp} onChange={e => set('whatsapp', e.target.value)} /></div></>}
          <div><label className={labelCls}>Email *</label><input required type="email" className={inputCls} value={form.email} onChange={e => set('email', e.target.value)} /></div>
          <div><label className={labelCls}>Password *</label><input required type="password" minLength={8} className={inputCls} value={form.password} onChange={e => set('password', e.target.value)} /></div>
          {mode === 'join' && <label className="flex gap-2 text-sm text-slate-700"><input type="checkbox" required checked={form.agreementAccepted} onChange={e => set('agreementAccepted', e.target.checked)} className="mt-1 h-4 w-4" /> I read and accept the <a href="/partners/agreement" target="_blank" className="font-black text-emerald-700 underline">Channel Partner Agreement</a> (commission adjustable per partner/referral — 20% starting point, closed deals only; split possible if two partners refer the same client). *</label>}
        </div>
        <button disabled={busy} className="mt-4 min-h-11 rounded-full bg-[#0F2A44] px-6 py-3 text-sm font-black text-white disabled:opacity-50">{busy ? 'Please wait…' : mode === 'join' ? 'Create partner account' : 'Log in'}</button>
      </form>
      {!refCode && <section className="rounded-3xl bg-[#0F2A44] p-5 text-white">
        <h2 className="flex items-center gap-2 text-xl font-black"><MessageCircle className="h-6 w-6 text-amber-300" /> Questions first?</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/80">WhatsApp Mark with who you can refer (no client details needed yet) and he’ll confirm the adjustable commission % for your case.</p>
        <a href={wa('Hi Mark, I want to join as a Channel Partner and refer clients.')} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-[#25D366] px-5 py-3 text-sm font-black text-white">WhatsApp +971585538382</a>
      </section>}
    </div>}
  </Shell>;
};

export const PartnerAgreementPage: React.FC = () => {
  useEffect(() => { document.title = 'Channel Partner Agreement | Master Dubai Realtor'; }, []);
  const clauses: [string, string][] = [
    ['1. Parties', 'This Channel Partner Referral Agreement is between Mark Stephen, Master Dubai Realtor (broker) (“Mark”) and the partner who accepts it online or signs below (“Partner”).'],
    ['2. Role', 'Partner introduces clients to Mark. Partner must not advertise property, quote price/availability/payment terms, collect money, or make promises to clients. All qualification, viewing, negotiation and developer submission is done by Mark.'],
    ['3. Referral process', 'Partner refers clients through the partner dashboard or referral link, only with the client’s consent to be contacted. A referral should include client name, WhatsApp, budget, area/project, timeline and cash/mortgage route. Mark may accept, qualify or decline any referral.'],
    ['4. Commission (adjustable)', 'Commission is adjustable. The starting point is 20% of Mark’s net commission actually received for that client’s closed transaction. Mark may agree a different percentage per partner, per referral or per deal, recorded in writing or in the dashboard for that referral; the recorded percentage for that referral applies. No commission is payable on junk, withdrawn or unclosed referrals, or where Mark’s commission is not received, is refunded or is clawed back.'],
    ['5. Attribution & two referrers', 'A referred client is attributed to Partner for 12 months from the referral date for transactions Mark closes with that client. The first valid referral normally has priority. If two partners refer the same client, or both contributed, Mark makes the final decision and may split the commission between them (for example 50/50) as recorded in the dashboard. The total partner payout for one deal will not exceed the agreed commission pool for that referral unless Mark approves more in writing. Duplicate flags require Mark’s confirmation before commission applies.'],
    ['6. Payment', 'Commission is paid after the transaction closes and Mark has received cleared commission, normally within 14 days of receipt, by bank transfer or agreed method. Partner is responsible for their own tax/licence obligations and must provide payment details and any invoice Mark/company reasonably requires. Payment must comply with applicable UAE/company/RERA rules.'],
    ['7. Conduct & confidentiality', 'Partner must give honest information, respect client privacy, keep client and deal information confidential, and not contact the client to bypass Mark. Partner must not send spam or refer people without consent.'],
    ['8. Term & termination', 'Either party may end this arrangement at any time in writing (including WhatsApp/email). Ending it does not cancel commission already earned on closed, paid deals; attribution for referrals made before termination continues for their 12-month period unless Partner breached this agreement. Mark may suspend a partner account for misuse, false referrals or client complaints.'],
    ['9. General', 'This is a draft referral agreement governed by UAE law. Have a UAE lawyer and Mark’s company review/approve the final version before relying on it for payment. Online acceptance (checkbox with timestamp) or signature below records acceptance of the version shown.'],
  ];
  return <Shell>
    <div className="mx-auto max-w-3xl rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-900/5 print:shadow-none">
      <h1 className="text-2xl font-black text-[#0F2A44]">Channel Partner Referral Agreement</h1>
      <p className="mt-1 text-sm text-slate-500">Mark Stephen · Master Dubai Realtor · WhatsApp +971585538382 · Version 2026-12-28-v2 · Draft — lawyer/company review before signing</p>
      {clauses.map(([t, d]) => <section key={t} className="mt-5"><h2 className="font-black text-[#0F2A44]">{t}</h2><p className="mt-1 text-sm leading-relaxed text-slate-700">{d}</p></section>)}
      <div className="mt-8 grid gap-6 sm:grid-cols-2 text-sm">
        <div><p className="font-black">Mark Stephen, Master Dubai Realtor</p><p className="mt-8 border-t border-slate-400 pt-2">Signature / Date</p></div>
        <div><p className="font-black">Partner name: ______________________</p><p className="mt-8 border-t border-slate-400 pt-2">Signature / Date · WhatsApp: ______________</p></div>
      </div>
      <button onClick={() => window.print()} className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#0F2A44] px-5 py-3 text-sm font-black text-white print:hidden"><Printer className="h-4 w-4" /> Print / Save PDF</button>
      <a href="/partners" className="ml-2 inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-5 py-3 text-sm font-black text-white print:hidden">Join as partner</a>
    </div>
  </Shell>;
};

export const PartnersAdminSection: React.FC = () => {
  const [data, setData] = useState<any>({ partners: [], referrals: [] });
  const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const load = () => api('/api/partners/admin').then(setData).catch((e: any) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const patchPartner = async (id: string, body: any) => { try { await api(`/api/partners/admin/partners/${id}`, { method: 'PATCH', body }); setMsg('Partner updated.'); load(); } catch (e: any) { setErr(e.message); } };
  const patchRef = async (id: string, body: any) => { try { await api(`/api/partners/admin/referrals/${id}`, { method: 'PATCH', body }); setMsg('Referral updated.'); load(); } catch (e: any) { setErr(e.message); } };
  return <div className="space-y-5">
    {msg && <p className="rounded-2xl bg-emerald-950/60 p-4 text-sm font-bold text-emerald-300">{msg}</p>}
    {err && <p className="rounded-2xl bg-rose-950/60 p-4 text-sm font-bold text-rose-300">{err}</p>}
    <section className="rounded-3xl border border-white/10 bg-[#111B2E] p-5">
      <h3 className="text-lg font-bold text-white">Channel partners ({data.partners.length})</h3>
      <p className="mt-1 text-sm text-slate-400">Share join link: <b className="text-slate-200">{window.location.origin}/partners</b> · Agreement: <b className="text-slate-200">{window.location.origin}/partners/agreement</b></p>
      <div className="mt-4 space-y-3">
        {data.partners.map((p: any) => <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#0B1220] p-4 text-sm">
          <div className="min-w-44"><b className="text-white">{p.name}</b><p className="text-xs text-slate-400">{p.email} · {p.whatsapp} · code {p.code}</p></div>
          <span className="rounded-full bg-amber-950 px-2.5 py-1 text-xs font-black capitalize text-amber-300">{p.status}</span>
          <label className="text-xs text-slate-400">Commission % <input type="number" min={0} max={100} defaultValue={p.commissionPct} className="ml-1 w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-white" onBlur={e => patchPartner(p.id, { commissionPct: Number(e.target.value) })} /></label>
          {p.status !== 'active' && <button onClick={() => patchPartner(p.id, { status: 'active' })} className="min-h-10 rounded-full bg-emerald-600 px-4 py-2 font-black text-white">Approve</button>}
          {p.status === 'active' && <button onClick={() => patchPartner(p.id, { status: 'suspended' })} className="min-h-10 rounded-full bg-rose-700 px-4 py-2 font-black text-white">Suspend</button>}
        </div>)}
        {data.partners.length === 0 && <p className="text-sm text-slate-400">No partners yet.</p>}
      </div>
    </section>
    <section className="rounded-3xl border border-white/10 bg-[#111B2E] p-5">
      <h3 className="text-lg font-bold text-white">Partner referrals ({data.referrals.length})</h3>
      <div className="mt-4 space-y-3">
        {data.referrals.map((r: any) => <div key={r.id} className="rounded-2xl bg-[#0B1220] p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-white">{r.clientName}</b><span className="text-slate-400">{r.whatsapp} · {r.interest} · by {r.partnerName}</span>
            {r.duplicate && <span className="rounded-full bg-amber-950 px-2.5 py-1 text-xs font-black text-amber-300">duplicate?</span>}
            <span className="rounded-full bg-emerald-950 px-2.5 py-1 text-xs font-black uppercase text-emerald-300">{r.priority} {r.score}/100</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select defaultValue={r.status} onChange={e => patchRef(r.id, { status: e.target.value })} className="min-h-10 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white">
              {['new', 'qualified', 'viewing', 'booked', 'closed', 'lost', 'junk', 'duplicate'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <label className="text-xs text-slate-400">Commission % (this referral) <input type="number" min={0} max={100} defaultValue={r.commissionPct} className="ml-1 w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white" onBlur={e => patchRef(r.id, { commissionPct: Number(e.target.value) })} /></label>
            <label className="text-xs text-slate-400">Commission pool AED <input type="number" min={0} defaultValue={r.commissionAmountAED || ''} className="ml-1 w-28 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white" onBlur={e => patchRef(r.id, { commissionAmountAED: Number(e.target.value) })} /></label>
            <label className="text-xs text-slate-400">Second partner (split) <select defaultValue={r.secondPartnerId || ''} onChange={e => patchRef(r.id, { secondPartnerId: e.target.value || null })} className="ml-1 min-h-10 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white"><option value="">none</option>{data.partners.filter((p: any) => p.id !== r.partnerId).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label className="text-xs text-slate-400">Second partner split % <input type="number" min={0} max={100} defaultValue={r.splitSecondPct || 0} className="ml-1 w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white" onBlur={e => patchRef(r.id, { splitSecondPct: Number(e.target.value) })} /></label>
            <select defaultValue={r.commissionStatus} onChange={e => patchRef(r.id, { commissionStatus: e.target.value })} className="min-h-10 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white">
              {['none', 'pending', 'earned', 'paid'].map(s => <option key={s} value={s}>commission: {s}</option>)}
            </select>
            <span className="text-xs text-slate-500">{r.commissionPct}% adjustable{r.secondPartnerName ? ` · split with ${r.secondPartnerName} ${100-(r.splitSecondPct||0)}/${r.splitSecondPct||0} (AED ${Math.round((r.commissionAmountAED||0)*(100-(r.splitSecondPct||0))/100).toLocaleString()} / AED ${Math.round((r.commissionAmountAED||0)*(r.splitSecondPct||0)/100).toLocaleString()})` : ''} · attribution to {String(r.attributionExpiresAt || '').slice(0, 10)}</span>
          </div>
        </div>)}
        {data.referrals.length === 0 && <p className="text-sm text-slate-400">No referrals yet.</p>}
      </div>
    </section>
  </div>;
};
