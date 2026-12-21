import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Check, Plus, Search, Trash2, Globe2, Home, MessageSquare, BarChart3, LifeBuoy,
  Settings, Target, Wallet, Trophy, Clock, Package, Pin, Download, ShieldCheck, Bell, Moon, Sun } from 'lucide-react';
import { PasswordInput } from './PasswordInput';

export async function wapi(path: string, init?: RequestInit) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
export const inputCls = 'w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none';
export const btnCls = 'px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-60';
export const ghostCls = 'px-3 py-2 rounded-lg border border-slate-700 text-slate-200 text-sm font-semibold';
export const cardCls = 'bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3';
export const fmt = (n?: number) => (n ? `AED ${Math.round(n).toLocaleString()}` : '—');
export const waLink = (phone?: string, text?: string) => {
  const digits = (phone || '').replace(/[^0-9]/g, '');
  if (digits.length < 7) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
};
export function useCollection(coll: string) {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { const d = await wapi(`/api/workspace/${coll}`); setItems(d.items); setError(null); }
    catch (e: any) { setError(e.message); }
  }, [coll]);
  useEffect(() => { load(); }, [load]);
  const add = async (body: any) => { await wapi(`/api/workspace/${coll}`, { method: 'POST', body: JSON.stringify(body) }); load(); };
  const patch = async (id: string, body: any) => { await wapi(`/api/workspace/${coll}/${id}`, { method: 'PATCH', body: JSON.stringify(body) }); load(); };
  const remove = async (id: string) => { await wapi(`/api/workspace/${coll}/${id}`, { method: 'DELETE' }); load(); };
  return { items, error, setError, load, add, patch, remove };
}
const CopyBtn = ({ text, label = 'Copy' }: { text: string; label?: string }) => {
  const [done, setDone] = useState(false);
  return <button className={ghostCls} onClick={async () => { await navigator.clipboard.writeText(text).catch(() => {}); setDone(true); setTimeout(() => setDone(false), 2000); }}>
    <span className="flex items-center gap-1.5">{done ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}{done ? 'Copied' : label}</span></button>;
};

/* ---------------- Publish requests ---------------- */
export const PublishSection: React.FC = () => {
  const { items, error, setError, add, patch, remove } = useCollection('publish');
  const [channel, setChannel] = useState('portals');
  const [status, setStatus] = useState('pending');
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ title: '', portal: 'Bayut', area: '', priceAED: '', beds: '2', description: '' });
  const [busy, setBusy] = useState(false);
  const shown = items.filter(i => i.channel === channel && (status === 'all' || i.status === status) &&
    [i.title, i.area, i.portal, i.description].join(' ').toLowerCase().includes(q.toLowerCase()));

  const create = async () => {
    setBusy(true);
    try {
      let pack = '';
      try {
        const d = await wapi('/api/listing-pack', { method: 'POST', body: JSON.stringify({
          building: form.title, area: form.area || 'Dubai', beds: form.beds, priceAED: form.priceAED, features: form.description }) });
        pack = channel === 'website'
          ? `${d.marketplaceTitle}\n\n${d.marketplaceDescription}`
          : `${d.marketplaceTitle}\n\n${d.bayutDescription}`;
      } catch { pack = `${form.title}\n${form.area}\n${form.description}`; }
      await add({ ...form, channel, priceAED: form.priceAED ? Number(form.priceAED.replace(/[^0-9.]/g, '')) : undefined,
        beds: Number(form.beds), pack, status: 'pending' });
      setForm({ title: '', portal: 'Bayut', area: '', priceAED: '', beds: '2', description: '' });
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return <div className="space-y-5">
    <div className="flex flex-wrap gap-2">
      <button onClick={() => setChannel('portals')} className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 ${channel === 'portals' ? 'bg-sky-600 text-white' : 'bg-slate-900 text-slate-300 border border-slate-800'}`}><Globe2 className="w-4 h-4" /> Portals</button>
      <button onClick={() => setChannel('website')} className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 ${channel === 'website' ? 'bg-sky-600 text-white' : 'bg-slate-900 text-slate-300 border border-slate-800'}`}><Home className="w-4 h-4" /> Our website</button>
    </div>
    <p className="text-xs text-slate-400">Copy-ready packs for Property Finder, Bayut, Dubizzle or your website. No portal API — you paste, we track approval.</p>
    <div className={cardCls}>
      <h3 className="font-bold text-white flex items-center gap-2"><Plus className="w-4 h-4 text-amber-400" /> New publish request</h3>
      <div className="grid sm:grid-cols-3 gap-3">
        <input className={inputCls} placeholder="Listing title / building *" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
        <input className={inputCls} placeholder="Area" value={form.area} onChange={e => setForm({ ...form, area: e.target.value })} />
        {channel === 'portals'
          ? <select className={inputCls} value={form.portal} onChange={e => setForm({ ...form, portal: e.target.value })}>
              {['Property Finder', 'Bayut', 'Dubizzle', 'Facebook Marketplace'].map(p => <option key={p}>{p}</option>)}</select>
          : <input className={inputCls} value="Our website" disabled />}
        <input className={inputCls} placeholder="Price AED" value={form.priceAED} onChange={e => setForm({ ...form, priceAED: e.target.value })} />
        <select className={inputCls} value={form.beds} onChange={e => setForm({ ...form, beds: e.target.value })}>
          <option value="0">Studio</option><option value="1">1BR</option><option value="2">2BR</option><option value="3">3BR</option><option value="4">4BR+</option></select>
        <input className={inputCls} placeholder="Key features" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
      </div>
      <button className={btnCls} disabled={busy || !form.title.trim()} onClick={create}>{busy ? 'Writing pack…' : 'Generate pack → Pending'}</button>
      {error && <p className="text-sm text-rose-400">{error}</p>}
    </div>
    <div className={cardCls}>
      <div className="flex flex-wrap gap-2">
        {['pending', 'approved', 'rejected', 'all'].map(s =>
          <button key={s} onClick={() => setStatus(s)} className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${status === s ? 'bg-sky-600 text-white' : 'text-slate-300 border border-slate-700'}`}>
            {s} ({items.filter(i => i.channel === channel && (s === 'all' || i.status === s)).length})</button>)}
      </div>
      <span className="relative block"><Search className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-500" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search properties, areas, descriptions…" className={`${inputCls} pl-8`} /></span>
    </div>
    {shown.length === 0 && <div className={`${cardCls} text-center text-slate-400`}>Nothing here.</div>}
    {shown.map(i => <div key={i.id} className={cardCls}>
      <div className="flex items-start justify-between gap-2">
        <div><p className="font-bold text-white">{i.title}</p>
          <p className="text-xs text-slate-400">{[i.channel === 'portals' ? i.portal : 'Our website', i.area, fmt(i.priceAED)].filter(x => x && x !== '—').join(' · ')}</p></div>
        <span className={`px-2 py-1 rounded-lg text-[11px] font-bold uppercase ${i.status === 'approved' ? 'bg-emerald-500/20 text-emerald-300' : i.status === 'rejected' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'}`}>{i.status}</span>
      </div>
      {i.pack && <pre className="whitespace-pre-wrap text-xs text-slate-300 font-sans bg-slate-950 border border-slate-800 rounded-lg p-3 max-h-40 overflow-auto">{i.pack}</pre>}
      <div className="flex flex-wrap gap-2">
        {i.pack && <CopyBtn text={i.pack} label="Copy for portal" />}
        {i.status !== 'approved' && <button className={btnCls} onClick={() => patch(i.id, { status: 'approved' })}>Approve</button>}
        {i.status !== 'rejected' && <button className={ghostCls} onClick={() => patch(i.id, { status: 'rejected' })}>Reject</button>}
        {i.status !== 'pending' && <button className={ghostCls} onClick={() => patch(i.id, { status: 'pending' })}>Back to pending</button>}
        <button className={ghostCls} onClick={() => remove(i.id)} aria-label="Delete"><Trash2 className="w-4 h-4" /></button>
      </div>
    </div>)}
  </div>;
};

/* ---------------- WhatsApp connect (QR linked device) ---------------- */
export const WhatsAppConnectSection: React.FC = () => {
  const [st, setSt] = useState<any>(null);
  const [convs, setConvs] = useState<any[]>([]);
  const [sel, setSel] = useState<string>('');
  const [phone, setPhone] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tpl, setTpl] = useState('');

  const loadStatus = useCallback(async () => {
    try { const d = await wapi('/api/whatsapp/status'); setSt(d); if (!tpl) setTpl(d.settings?.autoReplyTemplate || ''); }
    catch (e: any) { setErr(e.message); }
  }, [tpl]);
  const loadConvs = useCallback(async () => {
    try { const d = await wapi('/api/whatsapp/conversations'); setConvs(d.conversations || []); } catch { /* not fatal */ }
  }, []);
  useEffect(() => { loadStatus(); loadConvs(); }, []); // eslint-disable-line
  // Poll while QR/connecting (QR rotates) and refresh chats when connected.
  useEffect(() => {
    if (!st || (st.status !== 'qr' && st.status !== 'connecting' && !st.connected)) return;
    const t = setInterval(() => { loadStatus(); if (st.connected) loadConvs(); }, 3000);
    return () => clearInterval(t);
  }, [st?.status, st?.connected]); // eslint-disable-line

  const act = async (path: string) => {
    setBusy(true); setErr(null);
    try { const d = await wapi(path, { method: 'POST', body: '{}' }); setSt(d); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const send = async () => {
    const to = (sel || phone).replace(/[^0-9]/g, '');
    if (!to || !text.trim()) return;
    setBusy(true); setErr(null);
    try {
      await wapi('/api/whatsapp/send', { method: 'POST', body: JSON.stringify({ phone: to, text: text.trim() }) });
      setText(''); setSel(to); setMsg('Sent from your WhatsApp.'); setTimeout(() => setMsg(null), 3000);
      loadConvs();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const saveSettings = async (patchObj: any) => {
    try { const d = await wapi('/api/whatsapp/settings', { method: 'PUT', body: JSON.stringify(patchObj) });
      setSt((p: any) => ({ ...p, settings: d.settings })); setMsg('Saved.'); setTimeout(() => setMsg(null), 2500);
    } catch (e: any) { setErr(e.message); }
  };
  const active = convs.find(c => c.phone === sel);
  const connected = !!st?.connected;

  return <div className="space-y-5">
    <div className={`${cardCls} border-amber-500/40`}>
      <p className="text-sm text-amber-200"><strong>Unofficial connection — read first.</strong> This links EstatePulse as a WhatsApp Web device.
      WhatsApp can restrict numbers that send bulk or automated messages. Use it for normal 1-to-1 chats only:
      manual sends, no broadcasts. EstatePulse rate-limits sends to protect your number.</p>
    </div>

    <div className={cardCls}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="font-bold text-white flex items-center gap-2"><MessageSquare className="w-4 h-4 text-emerald-400" /> My WhatsApp</h3>
        <span className={`text-xs font-bold ${connected ? 'text-emerald-300' : 'text-slate-400'}`}>
          {connected ? `● Connected${st.phone ? ` · +${st.phone}` : ''}${st.name ? ` (${st.name})` : ''}`
            : st?.status === 'qr' ? '◐ Scan the QR code'
            : st?.status === 'connecting' ? '◐ Connecting…' : '○ Not connected'}</span>
      </div>
      {st?.lastError && <p className="text-sm text-rose-400">{st.lastError}</p>}
      {err && <p className="text-sm text-rose-400">{err}</p>}
      {msg && <p className="text-sm text-emerald-400">{msg}</p>}

      {!connected && st?.status !== 'qr' && (
        <button className={btnCls} disabled={busy} onClick={() => act('/api/whatsapp/connect')}>
          {busy || st?.status === 'connecting' ? 'Starting…' : 'Connect WhatsApp (show QR)'}</button>
      )}
      {st?.status === 'qr' && st.qr && (
        <div className="flex flex-col sm:flex-row gap-4 items-start">
          <img decoding="async" src={st.qr} alt="WhatsApp QR code" className="w-64 h-64 rounded-xl bg-white p-2" />
          <ol className="text-sm text-slate-300 space-y-2 list-decimal pl-5">
            <li>Open <strong>WhatsApp Business</strong> on your phone.</li>
            <li><strong>Settings → Linked devices → Link a device.</strong></li>
            <li>Point the camera at this QR code.</li>
            <li>QR refreshes automatically — if it expires, a new one appears here.</li>
          </ol>
        </div>
      )}
      {connected && (
        <div className="flex flex-wrap gap-2">
          <button className={ghostCls} disabled={busy} onClick={() => act('/api/whatsapp/disconnect')}>Disconnect / log out device</button>
          <button className={ghostCls} onClick={() => { loadStatus(); loadConvs(); }}>Refresh chats</button>
        </div>
      )}
      <p className="text-xs text-slate-500">Keep your phone online periodically — WhatsApp logs out linked devices that stay disconnected for about 14 days.
      You can also remove EstatePulse anytime in WhatsApp → Linked devices.</p>
    </div>

    <div className={cardCls}>
      <h3 className="font-bold text-white">Welcome auto-reply</h3>
      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input type="checkbox" checked={!!st?.settings?.autoReplyEnabled}
          onChange={e => saveSettings({ autoReplyEnabled: e.target.checked })} />
        Send acknowledgement to a new chat (once per contact per 24h) — OFF by default
      </label>
      <textarea className={inputCls} rows={2} value={tpl} onChange={e => setTpl(e.target.value)}
        placeholder="Hi, thanks for your message…" />
      <button className={ghostCls} onClick={() => saveSettings({ autoReplyTemplate: tpl })}>Save template</button>
    </div>

    <div className={cardCls}>
      <h3 className="font-bold text-white">Conversations</h3>
      {convs.length === 0 && <p className="text-sm text-slate-400">No chats yet. New WhatsApp messages appear here after you connect.</p>}
      <div className="space-y-2">
        {convs.map(c => (
          <button key={c.phone} onClick={() => setSel(c.phone)}
            className={`w-full text-left rounded-xl border px-3 py-2 ${sel === c.phone ? 'border-amber-500 bg-slate-950' : 'border-slate-800 bg-slate-950/60'}`}>
            <span className="text-sm font-bold text-white">{c.leadName || c.name || `+${c.phone}`}</span>
            {c.leadName && <span className="ml-2 text-[11px] font-bold text-emerald-300">CRM LEAD</span>}
            <span className="block text-xs text-slate-400 truncate">
              {c.lastMessage?.fromMe ? 'You: ' : ''}{c.lastMessage?.text}</span>
          </button>
        ))}
      </div>
      {active && (
        <div className="space-y-2 max-h-72 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3">
          {active.messages.map((m: any) => (
            <div key={m.id} className={`flex ${m.fromMe ? 'justify-end' : 'justify-start'}`}>
              <p className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.fromMe ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-100'}`}>
                {m.text}
                <span className="block text-[10px] opacity-70 mt-1">{new Date(m.at).toLocaleString()}</span>
              </p>
            </div>
          ))}
        </div>
      )}
      <div className="grid sm:grid-cols-3 gap-3">
        <input className={inputCls} placeholder="Lead phone (+971…)" value={sel || phone}
          onChange={e => { setSel(''); setPhone(e.target.value); }} />
        <input className={`${inputCls} sm:col-span-2`} placeholder="Type a message (manual send only)…" value={text}
          onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') send(); }} />
      </div>
      <button className={btnCls} disabled={busy || !connected || !text.trim() || !(sel || phone)} onClick={send}>
        {connected ? 'Send from my WhatsApp' : 'Connect WhatsApp to send'}</button>
    </div>
  </div>;
};

/* ---------------- Report builder ---------------- */
export const ReportsSection: React.FC = () => {
  const saved = useCollection('reports');
  const [cfg, setCfg] = useState({ name: '', dataset: 'leads', groupBy: 'status', from: '', to: '', chart: 'bars' });
  const [rows, setRows] = useState<{ label: string; count: number }[]>([]);
  const [ran, setRan] = useState(false);
  const run = async (c = cfg) => {
    let data: any[] = [];
    if (c.dataset === 'leads') data = (await wapi('/api/leads')).leads;
    else if (c.dataset === 'listings') data = (await wapi('/api/inventory')).units;
    else data = (await wapi('/api/workspace/publish')).items;
    const inRange = data.filter(d => {
      const t = (d.createdAt || d.updatedAt || '').slice(0, 10);
      return (!c.from || t >= c.from) && (!c.to || t <= c.to);
    });
    const key = (d: any) => String(
      c.groupBy === 'priority' ? (d.qualification?.priority || d.priority || 'unknown')
      : c.groupBy === 'source' ? (d.source || d.portal || d.channel || 'unknown')
      : (d.status || 'unknown'));
    const map = new Map<string, number>();
    inRange.forEach(d => map.set(key(d), (map.get(key(d)) || 0) + 1));
    setRows([...map.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count));
    setRan(true);
  };
  const csv = () => {
    const blob = new Blob([`Group,Count\n${rows.map(r => `"${r.label}",${r.count}`).join('\n')}`], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'estatepulse-report.csv'; a.click();
  };
  const max = Math.max(1, ...rows.map(r => r.count));
  const total = rows.reduce((a, r) => a + r.count, 0);
  let acc = 0;
  const donut = rows.map((r, i) => {
    const start = total ? acc / total * 360 : 0; acc += r.count;
    const end = total ? acc / total * 360 : 0;
    return `${['#C99B3F', '#14B8A6', '#38BDF8', '#F472B6', '#A78BFA', '#94A3B8'][i % 6]} ${start}deg ${end}deg`;
  }).join(',');
  return <div className="space-y-5">
    <div className={cardCls}>
      <h3 className="font-bold text-white flex items-center gap-2"><BarChart3 className="w-4 h-4 text-amber-400" /> Report builder</h3>
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="text-xs text-slate-400">Data<select className={inputCls} value={cfg.dataset} onChange={e => setCfg({ ...cfg, dataset: e.target.value })}>
          <option value="leads">Leads</option><option value="listings">Listings / inventory</option><option value="publish">Publish requests</option></select></label>
        <label className="text-xs text-slate-400">Group by<select className={inputCls} value={cfg.groupBy} onChange={e => setCfg({ ...cfg, groupBy: e.target.value })}>
          <option value="status">Status</option><option value="priority">Priority</option><option value="source">Source</option></select></label>
        <label className="text-xs text-slate-400">Measure<select className={inputCls}><option>Count</option></select></label>
        <label className="text-xs text-slate-400">From<input type="date" className={inputCls} value={cfg.from} onChange={e => setCfg({ ...cfg, from: e.target.value })} /></label>
        <label className="text-xs text-slate-400">To<input type="date" className={inputCls} value={cfg.to} onChange={e => setCfg({ ...cfg, to: e.target.value })} /></label>
        <div className="flex items-end gap-1">{['bars', 'donut', 'table'].map(c =>
          <button key={c} onClick={() => setCfg({ ...cfg, chart: c })} className={`px-3 py-2 rounded-lg text-xs font-bold capitalize ${cfg.chart === c ? 'bg-amber-500 text-slate-950' : 'border border-slate-700 text-slate-300'}`}>{c}</button>)}</div>
      </div>
      <button className={`${btnCls} w-full`} onClick={() => run()}>Run report</button>
      <div className="flex flex-wrap gap-2">
        <button className={ghostCls} disabled={!ran} onClick={csv}><span className="flex items-center gap-1.5"><Download className="w-4 h-4" /> CSV</span></button>
        <input className={`${inputCls} max-w-52`} placeholder="Report name" value={cfg.name} onChange={e => setCfg({ ...cfg, name: e.target.value })} />
        <button className={ghostCls} disabled={!cfg.name.trim()} onClick={() => saved.add({ ...cfg, measure: 'count' })}>Save</button>
        <button className={ghostCls} disabled={!cfg.name.trim()} onClick={() => saved.add({ ...cfg, measure: 'count', pinned: true })}>
          <span className="flex items-center gap-1.5"><Pin className="w-4 h-4" /> Pin to dashboard</span></button>
      </div>
      {saved.error && <p className="text-sm text-rose-400">{saved.error}</p>}
    </div>
    {ran && <div className={cardCls}>
      {rows.length === 0 && <p className="text-sm text-slate-400">No data in this range.</p>}
      {cfg.chart === 'bars' && rows.map(r => <div key={r.label} className="space-y-1">
        <div className="flex justify-between text-xs"><span className="capitalize text-slate-300">{r.label.replace('_', ' ')}</span><b className="text-white">{r.count}</b></div>
        <div className="h-3 rounded-full bg-slate-950"><div className="h-3 rounded-full bg-amber-500" style={{ width: `${r.count / max * 100}%` }} /></div></div>)}
      {cfg.chart === 'donut' && rows.length > 0 && <div className="flex items-center gap-5">
        <div className="h-36 w-36 rounded-full shrink-0" style={{ background: `conic-gradient(${donut})` }} />
        <div className="space-y-1 text-sm">{rows.map(r => <p key={r.label} className="capitalize text-slate-300">{r.label.replace('_', ' ')}: <b className="text-white">{r.count}</b></p>)}</div></div>}
      {cfg.chart === 'table' && <table className="w-full text-sm"><tbody>{rows.map(r =>
        <tr key={r.label} className="border-t border-slate-800"><td className="py-2 capitalize text-slate-300">{r.label.replace('_', ' ')}</td><td className="py-2 text-right font-bold text-white">{r.count}</td></tr>)}</tbody></table>}
    </div>}
    {saved.items.length > 0 && <div className={cardCls}>
      <h3 className="font-bold text-white">Saved reports</h3>
      {saved.items.map(r => <div key={r.id} className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-white font-semibold">{r.name}</span>
        <span className="text-xs text-slate-400 capitalize">{r.dataset} · by {r.groupBy}{r.pinned ? ' · pinned' : ''}</span>
        <span className="ml-auto flex gap-2">
          <button className={ghostCls} onClick={() => { const c = { ...cfg, ...r }; setCfg(c); run(c); }}>Run</button>
          <button className={ghostCls} onClick={() => saved.patch(r.id, { pinned: !r.pinned })}>{r.pinned ? 'Unpin' : 'Pin'}</button>
          <button className={ghostCls} onClick={() => saved.remove(r.id)} aria-label="Delete report"><Trash2 className="w-4 h-4" /></button>
        </span></div>)}
    </div>}
  </div>;
};

/* ---------------- Support center ---------------- */
const FAQ: [string, string][] = [
  ['Leads from Meta are not coming in', 'Check the ad is active and messages go to your Page/Instagram. EstatePulse checks Messenger, Instagram and email hourly and alerts you here in chat.'],
  ['WhatsApp shows "disconnected"', 'Open EstatePulse → WhatsApp → Connect and scan the QR again (WhatsApp Business → Settings → Linked devices → Link a device). Keep your phone online periodically.'],
  ['An agent cannot see a lead', 'Leads are private per account. The agent must log in with the account the lead was saved under.'],
  ['How do I add a new user?', 'They sign up on the EstatePulse home page with their email. Billing/plan is per account.'],
  ['I forgot my password', 'Use Account settings → Security if still logged in. If locked out, contact support — password reset email is not live yet.'],
  ['Notifications do not come on my phone', 'Allow notifications for your browser/Muse app, and check Account settings → Notifications toggles.'],
  ['Listings are not on Bayut / Property Finder', 'Publish requests here create copy-ready packs. Paste into the portal and mark Approved — there is no direct portal API.'],
  ['How are report numbers counted?', 'Reports count your saved leads/listings in the date range, grouped by status, priority or source.'],
];
export const SupportSection: React.FC = () => {
  const tickets = useCollection('tickets');
  const [prefs, setPrefs] = useState<any>({});
  const [form, setForm] = useState({ subject: '', category: 'general', priority: 'normal', message: '' });
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  useEffect(() => { wapi('/api/workspace/prefs').then(d => setPrefs(d.prefs)).catch(() => {}); }, []);
  const tiles = [
    ['Open', tickets.items.filter(t => t.status === 'open').length],
    ['Waiting for you', tickets.items.filter(t => t.status === 'waiting').length],
    ['Resolved (30 days)', tickets.items.filter(t => t.status === 'resolved' && Date.now() - new Date(t.updatedAt).getTime() < 30 * 864e5).length],
    ['Avg first reply', '—'],
  ];
  const shown = tickets.items.filter(t => (filter === 'all' || t.status === filter) &&
    [t.subject, t.message, t.category].join(' ').toLowerCase().includes(q.toLowerCase()));
  const wa = waLink(prefs.supportWhatsapp, 'Hi, I need help with EstatePulse.');
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-3">
      <span className="rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-300 px-3 py-1.5 text-xs font-bold">● All systems working</span>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {tiles.map(([label, v]) => <div key={label as string} className={cardCls}>
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="text-3xl font-bold text-white">{v}</p></div>)}
    </div>
    <div className={cardCls}>
      <h3 className="font-bold text-white flex items-center gap-2"><LifeBuoy className="w-4 h-4 text-amber-400" /> New ticket</h3>
      <div className="grid sm:grid-cols-3 gap-3">
        <input className={`${inputCls} sm:col-span-2`} placeholder="Subject *" value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} />
        <select className={inputCls} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
          {['general', 'leads', 'whatsapp', 'listings', 'billing', 'account'].map(c => <option key={c}>{c}</option>)}</select>
        <textarea className={`${inputCls} sm:col-span-3 h-20`} placeholder="What happened?" value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} />
      </div>
      <button className={btnCls} disabled={!form.subject.trim()} onClick={async () => { await tickets.add(form); setForm({ subject: '', category: 'general', priority: 'normal', message: '' }); }}>Open ticket</button>
      {tickets.error && <p className="text-sm text-rose-400">{tickets.error}</p>}
    </div>
    <div className={cardCls}>
      <div className="flex flex-wrap gap-2">{['all', 'open', 'waiting', 'resolved'].map(s =>
        <button key={s} onClick={() => setFilter(s)} className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${filter === s ? 'bg-sky-600 text-white' : 'border border-slate-700 text-slate-300'}`}>{s}</button>)}</div>
      <input className={inputCls} placeholder="Search tickets…" value={q} onChange={e => setQ(e.target.value)} />
      {shown.length === 0 && <p className="text-sm text-slate-400">No tickets yet. Open one above when you need help.</p>}
      {shown.map(t => <div key={t.id} className="border-t border-slate-800 pt-3 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <b className="text-white text-sm">{t.subject}</b>
          <span className="text-[11px] uppercase font-bold text-amber-300">{t.status}</span>
          <span className="text-xs text-slate-500 capitalize">{t.category} · {new Date(t.createdAt).toLocaleDateString()}</span>
          <span className="ml-auto flex gap-2">
            {t.status !== 'resolved' && <button className={ghostCls} onClick={() => tickets.patch(t.id, { status: 'resolved' })}>Resolve</button>}
            {t.status === 'resolved' && <button className={ghostCls} onClick={() => tickets.patch(t.id, { status: 'open' })}>Reopen</button>}
            <button className={ghostCls} onClick={() => tickets.remove(t.id)} aria-label="Delete ticket"><Trash2 className="w-4 h-4" /></button>
          </span></div>
        {t.message && <p className="text-sm text-slate-400">{t.message}</p>}
      </div>)}
    </div>
    <div className={cardCls}>
      <h3 className="font-bold text-white">Talk to us</h3>
      <p className="text-xs text-slate-400">Set your support contacts in Account settings. Until then, tickets above are saved to your account.</p>
      <div className="flex flex-wrap gap-2">
        {wa && <a className={btnCls} href={wa} target="_blank" rel="noreferrer">WhatsApp support</a>}
        {prefs.supportEmail && <a className={ghostCls} href={`mailto:${prefs.supportEmail}`}>Email {prefs.supportEmail}</a>}
      </div>
    </div>
    <div className={cardCls}>
      <h3 className="font-bold text-white">Quick answers</h3>
      {FAQ.map(([q2, a]) => <details key={q2} className="border-t border-slate-800 pt-2">
        <summary className="text-sm font-semibold text-slate-200 cursor-pointer">{q2}</summary>
        <p className="text-sm text-slate-400 mt-1">{a}</p></details>)}
    </div>
  </div>;
};

/* ---------------- Account settings ---------------- */
export const SettingsSection: React.FC<{ email?: string; name?: string | null; onTheme?: (t: string) => void }> = ({ email, name, onTheme }) => {
  const [tab, setTab] = useState('profile');
  const [prefs, setPrefs] = useState<any>({});
  const [displayName, setDisplayName] = useState(name || '');
  const [pw, setPw] = useState({ current: '', next: '', again: '' });
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { wapi('/api/workspace/prefs').then(d => setPrefs(d.prefs)).catch(() => {}); }, []);
  const savePrefs = async (p: any) => {
    try { const d = await wapi('/api/workspace/prefs', { method: 'PUT', body: JSON.stringify(p) }); setPrefs(d.prefs); setMsg('Saved.'); setError(null); }
    catch (e: any) { setError(e.message); }
  };
  const initials = (displayName || email || 'M').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const notif = prefs.notifications || {};
  return <div className="space-y-5">
    <div className="flex flex-wrap gap-2">
      {[['profile', 'Profile'], ['security', 'Security'], ['look', 'Look'], ['notifications', 'Notifications'], ['dashboard', 'My dashboard'], ['support', 'Support']].map(([k, label]) =>
        <button key={k} onClick={() => setTab(k)} className={`px-3.5 py-2 rounded-xl text-sm font-bold ${tab === k ? 'bg-sky-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-300'}`}>{label}</button>)}
    </div>
    {msg && <p className="text-sm text-emerald-400">{msg}</p>}
    {error && <p className="text-sm text-rose-400">{error}</p>}
    {tab === 'profile' && <div className={cardCls}>
      <div className="flex items-center gap-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-950 border border-amber-500/50 text-xl font-bold text-amber-300">{initials}</span>
        <div><p className="text-lg font-bold text-white">{displayName || 'Mark Stephen'}</p>
          <p className="text-xs text-slate-400">Broker · 2FA off</p>
          <p className="text-xs text-slate-400">{email}</p></div>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <input className={inputCls} placeholder="Display name" value={displayName} onChange={e => setDisplayName(e.target.value)} />
        <input className={inputCls} placeholder="Company" value={prefs.company || ''} onChange={e => setPrefs({ ...prefs, company: e.target.value })} />
        <input className={inputCls} placeholder="Phone" value={prefs.phone || ''} onChange={e => setPrefs({ ...prefs, phone: e.target.value })} />
        <input className={inputCls} placeholder="WhatsApp number" value={prefs.whatsappNumber || ''} onChange={e => setPrefs({ ...prefs, whatsappNumber: e.target.value })} />
        <input className={inputCls} placeholder="Public title (Master Dubai Realtor · Broker)" value={prefs.agentTitle || ''} onChange={e => setPrefs({ ...prefs, agentTitle: e.target.value })} />
        <input className={inputCls} placeholder="Areas (Dubai · Abu Dhabi · Sharjah · RAK)" value={prefs.agentAreas || ''} onChange={e => setPrefs({ ...prefs, agentAreas: e.target.value })} />
        <input className={inputCls} placeholder="Public email" value={prefs.publicEmail || ''} onChange={e => setPrefs({ ...prefs, publicEmail: e.target.value })} />
        <input className={inputCls} placeholder="Instagram (@masterdubairealtor)" value={prefs.instagram || ''} onChange={e => setPrefs({ ...prefs, instagram: e.target.value })} />
        <input className={inputCls} placeholder="Broker code (optional)" value={prefs.brokerCode || ''} onChange={e => setPrefs({ ...prefs, brokerCode: e.target.value })} />
      </div>
      <textarea className={`${inputCls} h-24`} placeholder="Agent bio for your public page /agent/mark" value={prefs.agentBio || ''} onChange={e => setPrefs({ ...prefs, agentBio: e.target.value })} />
      <label className="block text-sm font-semibold text-slate-300">Agent photo
        <input type="file" accept="image/*" className="mt-1 block w-full text-sm text-slate-400" onChange={e => {
          const file = e.target.files?.[0]; if (!file) return;
          if (file.size > 320000) { setError('Photo too large — please choose one under 320 KB.'); return; }
          const r = new FileReader(); r.onload = () => setPrefs((p: any) => ({ ...p, agentPhoto: String(r.result) })); r.readAsDataURL(file);
        }} />
      </label>
      {prefs.agentPhoto && <img decoding="async" src={prefs.agentPhoto} alt="Agent" className="h-20 w-20 rounded-full object-cover" />}
      <p className="text-xs text-slate-400">Public bio page: <a className="font-bold text-amber-300 underline" href="/agent/mark" target="_blank" rel="noreferrer">/agent/mark</a> — save profile to publish changes.</p>
      <button className={btnCls} onClick={async () => {
        await wapi('/api/auth/profile', { method: 'PATCH', body: JSON.stringify({ name: displayName }) }).catch((e: any) => setError(e.message));
        savePrefs({ displayName, company: prefs.company || '', phone: prefs.phone || '', whatsappNumber: prefs.whatsappNumber || '', agentTitle: prefs.agentTitle || '', agentAreas: prefs.agentAreas || '', agentBio: prefs.agentBio || '', publicEmail: prefs.publicEmail || '', instagram: prefs.instagram || '', brokerCode: prefs.brokerCode || '', agentPhoto: prefs.agentPhoto || '' });
      }}>Save profile</button>
    </div>}
    {tab === 'security' && <div className="space-y-5">
      <div className={cardCls}>
        <h3 className="font-bold text-white">Change password</h3>
        <p className="text-xs text-slate-400">Use one you do not use anywhere else.</p>
        <PasswordInput className={inputCls} placeholder="Current password" autoComplete="current-password"
          value={pw.current} onChange={v => { setPw({ ...pw, current: v }); setError(null); }} />
        <PasswordInput className={inputCls} placeholder="New password (8+ chars, letters + number)" autoComplete="new-password"
          value={pw.next} onChange={v => { setPw({ ...pw, next: v }); setError(null); }} />
        <PasswordInput placeholder="Confirm new password (type it again)" autoComplete="new-password" ariaLabel="Confirm new password"
          className={`${inputCls} ${pw.again && pw.next !== pw.again ? '!border-rose-500' : pw.again && pw.next === pw.again ? '!border-emerald-500' : ''}`}
          value={pw.again} onChange={v => { setPw({ ...pw, again: v }); setError(null); }} />
        {pw.next && (pw.next.length < 8 || !/[A-Za-z]/.test(pw.next) || !/[0-9]/.test(pw.next)) &&
          <p className="text-xs text-rose-400">New password must be 8+ characters with letters and a number.</p>}
        {pw.next && pw.again && pw.next !== pw.again && <p className="text-xs text-rose-400" role="alert">Passwords do not match.</p>}
        {pw.next && pw.again && pw.next === pw.again && pw.next.length >= 8 &&
          <p className="text-xs text-emerald-400 flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Passwords match.</p>}
        <button className={btnCls}
          disabled={!pw.current || pw.next.length < 8 || !/[A-Za-z]/.test(pw.next) || !/[0-9]/.test(pw.next) || pw.next !== pw.again}
          onClick={async () => {
          try { await wapi('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: pw.current, newPassword: pw.next }) });
            setPw({ current: '', next: '', again: '' }); setMsg('Password changed.'); setError(null); }
          catch (e: any) { setError(e.message); }
        }}>Save new password</button>
      </div>
      <div className={cardCls}>
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-amber-400" /> Two-factor login</h3>
          <span className="text-xs font-bold text-slate-400">● OFF</span></div>
        <p className="text-sm text-slate-400">Authenticator app (Google/Microsoft Authenticator) is recommended. 2FA is not live in EstatePulse yet — this is a placeholder, not active protection. Use a strong unique password meanwhile.</p>
      </div>
    </div>}
    {tab === 'look' && <div className={cardCls}>
      <h3 className="font-bold text-white">Look</h3>
      <div className="flex gap-2">
        <button className={prefs.theme === 'dark' ? btnCls : ghostCls} onClick={() => { savePrefs({ theme: 'dark' }); onTheme?.('dark'); }}>
          <span className="flex items-center gap-1.5"><Moon className="w-4 h-4" /> Dark</span></button>
        <button className={prefs.theme !== 'dark' ? btnCls : ghostCls} onClick={() => { savePrefs({ theme: 'light' }); onTheme?.('light'); }}>
          <span className="flex items-center gap-1.5"><Sun className="w-4 h-4" /> Light</span></button>
        <button className={ghostCls} onClick={() => savePrefs({ language: prefs.language === 'ar' ? 'en' : 'ar' })}>
          {prefs.language === 'ar' ? 'English' : 'عربي (soon)'}</button>
      </div>
      <p className="text-xs text-slate-400">Arabic layout is a placeholder — full translation comes later.</p>
    </div>}
    {tab === 'notifications' && <div className={cardCls}>
      <h3 className="font-bold text-white flex items-center gap-2"><Bell className="w-4 h-4 text-amber-400" /> Notifications</h3>
      {[['newLeads', 'New leads'], ['followUps', 'Follow-up reminders'], ['publish', 'Publish requests'], ['support', 'Support replies'], ['emailDigest', 'Email digest']].map(([k, label]) =>
        <label key={k} className="flex items-center justify-between text-sm text-slate-200 border-t border-slate-800 pt-3">
          {label}<input type="checkbox" checked={notif[k] !== false}
            onChange={e => savePrefs({ notifications: { [k]: e.target.checked } })} /></label>)}
      <p className="text-xs text-slate-400">Preferences saved to your account. Push delivery depends on your browser/app permissions.</p>
    </div>}
    {tab === 'dashboard' && <div className={cardCls}>
      <h3 className="font-bold text-white">My dashboard</h3>
      <p className="text-sm text-slate-400">Pin reports in Report builder and set targets in Business — they show on Home.</p>
      <select className={inputCls} value={prefs.dashboardLayout || 'standard'} onChange={e => savePrefs({ dashboardLayout: e.target.value })}>
        <option value="standard">Standard</option><option value="compact">Compact</option><option value="kpi">KPI focus</option></select>
    </div>}
    {tab === 'support' && <div className={cardCls}>
      <h3 className="font-bold text-white">Support contacts</h3>
      <input className={inputCls} placeholder="Support email" value={prefs.supportEmail || ''} onChange={e => setPrefs({ ...prefs, supportEmail: e.target.value })} />
      <input className={inputCls} placeholder="Support WhatsApp (+971…)" value={prefs.supportWhatsapp || ''} onChange={e => setPrefs({ ...prefs, supportWhatsapp: e.target.value })} />
      <button className={btnCls} onClick={() => savePrefs({ supportEmail: prefs.supportEmail || '', supportWhatsapp: prefs.supportWhatsapp || '' })}>Save</button>
    </div>}
  </div>;
};

/* ---------------- Business: targets, commission, more ---------------- */
export const BusinessSection: React.FC = () => {
  const targets = useCollection('targets');
  const commissions = useCollection('commissions');
  const equipment = useCollection('equipment');
  const attendance = useCollection('attendance');
  const [t, setT] = useState({ label: '', targetAED: '', dealsTarget: '' });
  const [c, setC] = useState({ label: '', client: '', dealAED: '', ratePct: '2', dueDate: '' });
  const [eq, setEq] = useState('');
  const today = new Date().toISOString().slice(0, 10);
  const pendingComm = commissions.items.filter(i => i.status !== 'paid').reduce((a, i) => a + (i.amountAED || 0), 0);
  return <div className="space-y-5">
    <div className={cardCls}>
      <h3 className="font-bold text-white flex items-center gap-2"><Target className="w-4 h-4 text-amber-400" /> Targets</h3>
      <div className="grid sm:grid-cols-3 gap-3">
        <input className={inputCls} placeholder="Label (e.g. December)" value={t.label} onChange={e => setT({ ...t, label: e.target.value })} />
        <input className={inputCls} placeholder="Target AED" value={t.targetAED} onChange={e => setT({ ...t, targetAED: e.target.value })} />
        <input className={inputCls} placeholder="Deals target" value={t.dealsTarget} onChange={e => setT({ ...t, dealsTarget: e.target.value })} />
      </div>
      <button className={btnCls} disabled={!t.label.trim()} onClick={async () => { await targets.add({ label: t.label, targetAED: Number(t.targetAED) || undefined, dealsTarget: Number(t.dealsTarget) || undefined }); setT({ label: '', targetAED: '', dealsTarget: '' }); }}>Add target</button>
      {targets.items.map(i => {
        const pct = i.targetAED ? Math.min(100, (i.achievedAED || 0) / i.targetAED * 100) : 0;
        return <div key={i.id} className="border-t border-slate-800 pt-3 space-y-2">
          <div className="flex flex-wrap gap-2 text-sm"><b className="text-white">{i.label}</b>
            <span className="text-slate-400">{fmt(i.achievedAED)} / {fmt(i.targetAED)} · {i.dealsDone || 0}/{i.dealsTarget || '—'} deals</span>
            <span className="ml-auto flex gap-2">
              <button className={ghostCls} onClick={() => { const v = prompt('Achieved AED'); if (v) targets.patch(i.id, { achievedAED: Number(v) }); }}>Update</button>
              <button className={ghostCls} onClick={() => targets.remove(i.id)} aria-label="Delete target"><Trash2 className="w-4 h-4" /></button></span></div>
          <div className="h-2.5 rounded-full bg-slate-950"><div className="h-2.5 rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
        </div>;
      })}
    </div>
    <div className={cardCls}>
      <h3 className="font-bold text-white flex items-center gap-2"><Wallet className="w-4 h-4 text-amber-400" /> My commission
        <span className="ml-auto text-sm text-amber-300">{fmt(pendingComm)} pending</span></h3>
      <div className="grid sm:grid-cols-3 gap-3">
        <input className={inputCls} placeholder="Deal / property *" value={c.label} onChange={e => setC({ ...c, label: e.target.value })} />
        <input className={inputCls} placeholder="Client" value={c.client} onChange={e => setC({ ...c, client: e.target.value })} />
        <input className={inputCls} placeholder="Deal AED" value={c.dealAED} onChange={e => setC({ ...c, dealAED: e.target.value })} />
        <input className={inputCls} placeholder="Rate %" value={c.ratePct} onChange={e => setC({ ...c, ratePct: e.target.value })} />
        <input type="date" className={inputCls} value={c.dueDate} onChange={e => setC({ ...c, dueDate: e.target.value })} />
      </div>
      <button className={btnCls} disabled={!c.label.trim()} onClick={async () => { await commissions.add({ ...c, dealAED: Number(c.dealAED) || undefined, ratePct: Number(c.ratePct) || undefined }); setC({ label: '', client: '', dealAED: '', ratePct: '2', dueDate: '' }); }}>Add commission</button>
      {commissions.items.map(i => <div key={i.id} className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3 text-sm">
        <b className="text-white">{i.label}</b><span className="text-slate-400">{i.client || ''} · {fmt(i.amountAED)} · {i.status}{i.dueDate ? ` · due ${i.dueDate}` : ''}</span>
        <span className="ml-auto flex gap-2">
          {i.status !== 'paid' && <button className={ghostCls} onClick={() => commissions.patch(i.id, { status: 'paid' })}>Mark paid</button>}
          <button className={ghostCls} onClick={() => commissions.remove(i.id)} aria-label="Delete commission"><Trash2 className="w-4 h-4" /></button></span>
      </div>)}
    </div>
    <div className="grid md:grid-cols-2 gap-5">
      <div className={cardCls}>
        <h3 className="font-bold text-white flex items-center gap-2"><Trophy className="w-4 h-4 text-amber-400" /> Leaderboard</h3>
        <p className="text-sm text-slate-400">Solo workspace for now — team leaderboard appears when agents share a workspace. Your targets above are your scoreboard.</p>
        <h3 className="font-bold text-white flex items-center gap-2 pt-2"><MessageSquare className="w-4 h-4 text-amber-400" /> Conversations</h3>
        <p className="text-sm text-slate-400">WhatsApp chats live in the WhatsApp tab (QR linked device). Pipeline lead cards also open wa.me chats.</p>
      </div>
      <div className={cardCls}>
        <h3 className="font-bold text-white flex items-center gap-2"><Clock className="w-4 h-4 text-amber-400" /> My attendance</h3>
        <button className={btnCls} onClick={() => attendance.add({ date: today, status: 'present' })}>Check in today</button>
        <p className="text-sm text-slate-400">{attendance.items.filter(a => a.date === today).length ? 'Checked in today ✓' : 'Not checked in today.'} · {attendance.items.length} records</p>
        <h3 className="font-bold text-white flex items-center gap-2 pt-2"><Package className="w-4 h-4 text-amber-400" /> My equipment</h3>
        <div className="flex gap-2"><input className={inputCls} placeholder="e.g. Keys — Orro 24" value={eq} onChange={e => setEq(e.target.value)} />
          <button className={btnCls} disabled={!eq.trim()} onClick={async () => { await equipment.add({ label: eq }); setEq(''); }}>Add</button></div>
        {equipment.items.map(i => <div key={i.id} className="flex items-center gap-2 text-sm">
          <span className="text-slate-200">{i.label}</span><span className="text-xs text-slate-500">{i.status}</span>
          <button className={`${ghostCls} ml-auto`} onClick={() => equipment.remove(i.id)} aria-label="Remove equipment"><Trash2 className="w-4 h-4" /></button></div>)}
      </div>
    </div>
  </div>;
};
export { Settings };
