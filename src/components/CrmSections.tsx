import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Check, Plus, Search, Trash2, Upload, Link2, Sparkles, Users, Building2, Package } from 'lucide-react';

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
const inputCls = 'w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none';
const btnCls = 'px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-60';
const cardCls = 'bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3';
export const fmtAED = (n?: number) => (n ? `AED ${n.toLocaleString()}` : '—');
export const bedLabel = (b?: number) => (b === undefined ? '—' : b === 0 ? 'Studio' : `${b}BR`);

export interface Lead { id: string; name: string; contact?: string; budgetAED?: number; area?: string; beds?: number; status: string; notes?: string; source?: string; updatedAt: string;
  interest?: string; whatsapp?: string; timeline?: string; finance?: string; buyerType?: string; viewingIntent?: string;
  submittedTo?: string; submittedProject?: string; submittedAt?: string; submissionSummary?: string;
  qualification?: { score: number; priority: 'hot'|'warm'|'cold'; known: string[]; missing: string[] } }
export interface Unit { id: string; building: string; area?: string; beds?: number; priceAED?: number; status?: string; sizeSqft?: number; notes?: string }
const STATUSES = ['new', 'contacted', 'viewing', 'offer', 'closed', 'lost'];

/* ---------------- Lead pipeline (Starter) ---------------- */
export const PipelineSection: React.FC = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ name: '', contact: '', budgetAED: '', area: '', beds: '', notes: '', interest: '', timeline: '', finance: '', buyerType: '', viewingIntent: '' });
  const [submittedOnly, setSubmittedOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [submitForm, setSubmitForm] = useState<Record<string, { developer: string; project: string; agentCode: string; overrideCold: boolean }>>({});
  const [template, setTemplate] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [matches, setMatches] = useState<Record<string, any[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filter !== 'all') params.set('status', filter);
      if (q) params.set('q', q);
      if (submittedOnly) params.set('submitted', 'true');
      const d = await api(`/api/leads?${params}`);
      setLeads(d.leads); setCounts(d.counts || {}); setError(null);
    } catch (e: any) { setError(e.message); }
  }, [filter, q, submittedOnly]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api('/api/settings/auto-reply').then((d) => setTemplate(d.template)).catch(() => {}); }, []);

  const add = async () => {
    setBusy(true);
    try {
      await api('/api/leads', { method: 'POST', body: JSON.stringify({ ...form, budgetAED: form.budgetAED ? Number(form.budgetAED.replace(/[^0-9.]/g, '')) : undefined, beds: form.beds === '' ? undefined : Number(form.beds), source: 'manual' }) });
      setForm({ name: '', contact: '', budgetAED: '', area: '', beds: '', notes: '', interest: '', timeline: '', finance: '', buyerType: '', viewingIntent: '' });
      load();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const setStatus = async (lead: Lead, status: string) => {
    await api(`/api/leads/${lead.id}`, { method: 'PATCH', body: JSON.stringify({ status }) }).catch((e) => setError(e.message));
    load();
  };
  const remove = async (id: string) => { await api(`/api/leads/${id}`, { method: 'DELETE' }).catch((e) => setError(e.message)); load(); };
  const findMatches = async (lead: Lead) => {
    try {
      const d = await api('/api/inventory/match', { method: 'POST', body: JSON.stringify({ leadId: lead.id }) });
      setMatches((m) => ({ ...m, [lead.id]: d.matches }));
    } catch (e: any) { setError(e.message); }
  };

  const copyText = async (key: string, text: string) => { await navigator.clipboard.writeText(text).catch(() => {}); setCopied(key); setTimeout(() => setCopied(null), 2000); };
  const genReply = async (lead: Lead) => {
    try { const d = await api(`/api/leads/${lead.id}/auto-reply`, { method: 'POST', body: JSON.stringify({ template }) });
      setReplyText((m) => ({ ...m, [lead.id]: d.text })); } catch (e: any) { setError(e.message); }
  };
  const saveTemplate = async () => {
    try { await api('/api/settings/auto-reply', { method: 'PUT', body: JSON.stringify({ template, agentName: 'Mark Stephen, Master Dubai Realtor' }) }); setError(null); }
    catch (e: any) { setError(e.message); }
  };
  const submitDeveloper = async (lead: Lead) => {
    const f = submitForm[lead.id] || { developer: '', project: lead.interest || '', agentCode: '', overrideCold: false };
    if (lead.qualification?.priority === 'cold' && !f.overrideCold &&
        !window.confirm(`This lead is COLD (${lead.qualification.score}/100, missing: ${lead.qualification.missing.join(', ')}). Submit to developer anyway?`)) return;
    try {
      const d = await api(`/api/leads/${lead.id}/submit-developer`, { method: 'POST',
        body: JSON.stringify({ ...f, overrideCold: true, agentName: 'Mark Stephen, Master Dubai Realtor' }) });
      setReplyText((m) => ({ ...m, [`sub-${lead.id}`]: d.summary })); load();
    } catch (e: any) { setError(e.message); }
  };
  const prioCls = (p?: string) => p === 'hot' ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
    : p === 'warm' ? 'bg-amber-500/20 text-amber-300 border-amber-500/50' : 'bg-slate-700/40 text-slate-300 border-slate-600';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {['all', ...STATUSES].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`px-3 py-1.5 rounded-lg border text-xs font-semibold capitalize ${filter === s ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'}`}>
            {s}{s !== 'all' && counts[s] ? ` (${counts[s]})` : ''}
          </button>
        ))}
        <button onClick={() => setSubmittedOnly(!submittedOnly)} className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${submittedOnly ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'}`}>Submitted to developer</button>
        <span className="relative ml-auto">
          <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search leads…" className={`${inputCls} pl-8 w-52`} />
        </span>
      </div>
      {error && <p className="text-sm text-rose-400">{error}</p>}

      <div className={cardCls}>
        <h3 className="font-bold text-white flex items-center gap-2"><Plus className="w-4 h-4 text-amber-400" /> Add lead</h3>
        <div className="grid sm:grid-cols-3 gap-3">
          <input className={inputCls} placeholder="Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className={inputCls} placeholder="Phone / WhatsApp" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
          <input className={inputCls} placeholder="Budget AED (e.g. 1800000)" value={form.budgetAED} onChange={(e) => setForm({ ...form, budgetAED: e.target.value })} />
          <input className={inputCls} placeholder="Area (e.g. Al Furjan)" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
          <select className={inputCls} value={form.beds} onChange={(e) => setForm({ ...form, beds: e.target.value })}>
            <option value="">Beds — any</option><option value="0">Studio</option><option value="1">1BR</option><option value="2">2BR</option><option value="3">3BR</option><option value="4">4BR+</option>
          </select>
          <input className={inputCls} placeholder="Notes (mortgage, timeline…)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <input className={inputCls} placeholder="Project / interest (off-plan)" value={form.interest} onChange={(e) => setForm({ ...form, interest: e.target.value })} />
          <input className={inputCls} placeholder="Timeline (e.g. this month)" value={form.timeline} onChange={(e) => setForm({ ...form, timeline: e.target.value })} />
          <select className={inputCls} value={form.finance} onChange={(e) => setForm({ ...form, finance: e.target.value })}>
            <option value="">Finance — unknown</option><option value="cash">Cash</option><option value="mortgage">Mortgage</option><option value="pre-approved">Mortgage pre-approved</option>
          </select>
          <select className={inputCls} value={form.buyerType} onChange={(e) => setForm({ ...form, buyerType: e.target.value })}>
            <option value="">Buyer — unknown</option><option value="end-user">End-user</option><option value="investor">Investor</option>
          </select>
          <input className={inputCls} placeholder="Viewing intent (e.g. this weekend)" value={form.viewingIntent} onChange={(e) => setForm({ ...form, viewingIntent: e.target.value })} />
        </div>
        <button className={btnCls} disabled={busy || !form.name.trim()} onClick={add}>Save lead</button>
        <details>
          <summary className="text-xs font-semibold text-amber-300 cursor-pointer">Auto-reply template (acknowledgement + qualifying questions — copy only, never auto-sent)</summary>
          <textarea className={`${inputCls} h-20 mt-2`} value={template} onChange={(e) => setTemplate(e.target.value)} />
          <p className="text-[11px] text-slate-500 mt-1">Placeholders: {'{name}'} {'{listing}'} {'{questions}'} — questions auto-fill with only what is missing. Signed as broker Mark Stephen, Master Dubai Realtor.</p>
          <button className={`${btnCls} mt-2`} onClick={saveTemplate}>Save template</button>
        </details>
      </div>

      {leads.length === 0 && <p className="text-slate-400 text-sm flex items-center gap-2"><Users className="w-4 h-4" /> No leads here yet. Add one above, or qualify a buyer in Function B and save them.</p>}
      <div className="grid md:grid-cols-2 gap-4">
        {leads.map((lead) => (
          <div key={lead.id} className={cardCls}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-white">{lead.name}</p>
                <p className="text-xs text-slate-400">{[lead.contact, lead.area, bedLabel(lead.beds), fmtAED(lead.budgetAED)].filter((x) => x && x !== '—').join(' · ')}</p>
                {lead.notes && <p className="text-xs text-slate-500 mt-1">{lead.notes}</p>}
              </div>
              <button onClick={() => remove(lead.id)} className="text-slate-500 hover:text-rose-400" aria-label="Delete lead"><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={lead.status} onChange={(e) => setStatus(lead, e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white capitalize">
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button onClick={() => findMatches(lead)} className="px-2.5 py-1.5 rounded-lg border border-amber-500/50 text-amber-300 text-xs font-semibold">Match my inventory (Pro)</button>
              {lead.qualification && <span className={`px-2 py-1 rounded-lg border text-[11px] font-bold uppercase ${prioCls(lead.qualification.priority)}`}>{lead.qualification.priority} {lead.qualification.score}/100</span>}
              {lead.submittedAt && <span className="px-2 py-1 rounded-lg border border-emerald-500/50 bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">Submitted → {lead.submittedTo}</span>}
              <button onClick={() => setOpenId(openId === lead.id ? null : lead.id)} className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-200 text-xs font-semibold">{openId === lead.id ? 'Close' : 'Qualify / auto-reply / submit'}</button>
            </div>
            {openId === lead.id && (
              <div className="text-xs space-y-3 border-t border-slate-800 pt-3">
                {lead.qualification && <p className="text-slate-400">Known: <span className="text-emerald-300">{lead.qualification.known.join(', ') || 'none'}</span><br/>Missing: <span className="text-amber-300">{lead.qualification.missing.join(', ') || 'none'}</span></p>}
                <div className="flex gap-2">
                  <button onClick={() => genReply(lead)} className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold">Generate auto-reply</button>
                  {replyText[lead.id] && <button onClick={() => copyText(lead.id, replyText[lead.id])} className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-200 text-xs font-semibold">{copied === lead.id ? 'Copied' : 'Copy reply'}</button>}
                </div>
                {replyText[lead.id] && <pre className="whitespace-pre-wrap bg-slate-950 border border-slate-800 rounded-lg p-3 text-slate-300 font-sans">{replyText[lead.id]}</pre>}
                <div className="grid sm:grid-cols-3 gap-2">
                  <input className={inputCls} placeholder="Developer name/company *" value={(submitForm[lead.id]?.developer) || ''}
                    onChange={(e) => setSubmitForm((m) => ({ ...m, [lead.id]: { developer: e.target.value, project: m[lead.id]?.project ?? lead.interest ?? '', agentCode: m[lead.id]?.agentCode || '', overrideCold: false } }))} />
                  <input className={inputCls} placeholder="Project *" value={(submitForm[lead.id]?.project) ?? lead.interest ?? ''}
                    onChange={(e) => setSubmitForm((m) => ({ ...m, [lead.id]: { developer: m[lead.id]?.developer || '', project: e.target.value, agentCode: m[lead.id]?.agentCode || '', overrideCold: false } }))} />
                  <input className={inputCls} placeholder="Broker code (optional)" value={(submitForm[lead.id]?.agentCode) || ''}
                    onChange={(e) => setSubmitForm((m) => ({ ...m, [lead.id]: { developer: m[lead.id]?.developer || '', project: m[lead.id]?.project ?? lead.interest ?? '', agentCode: e.target.value, overrideCold: false } }))} />
                </div>
                <p className="text-slate-500">Submitting broker: Mark Stephen, Master Dubai Realtor. Blocked if contact/project missing; cold leads need confirmation.</p>
                <button onClick={() => submitDeveloper(lead)} className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold">Submit to developer</button>
                {(replyText[`sub-${lead.id}`] || lead.submissionSummary) && (
                  <div className="space-y-2">
                    <pre className="whitespace-pre-wrap bg-slate-950 border border-emerald-900 rounded-lg p-3 text-slate-300 font-sans">{replyText[`sub-${lead.id}`] || lead.submissionSummary}</pre>
                    <button onClick={() => copyText(`sub-${lead.id}`, replyText[`sub-${lead.id}`] || lead.submissionSummary || '')} className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-200 text-xs font-semibold">{copied === `sub-${lead.id}` ? 'Copied' : 'Copy submission (WhatsApp-ready)'}</button>
                  </div>
                )}
              </div>
            )}
            {matches[lead.id] && (
              <div className="text-xs space-y-1.5 border-t border-slate-800 pt-2">
                {matches[lead.id].length === 0 && <p className="text-slate-500">No matching units — import inventory in the Inventory tab.</p>}
                {matches[lead.id].map((m: any) => (
                  <p key={m.unit.id} className="text-slate-300"><b className="text-white">{m.unit.building}</b> · {m.unit.area || ''} · {bedLabel(m.unit.beds)} · {fmtAED(m.unit.priceAED)} <span className="text-emerald-400">({m.reasons.join(', ')})</span></p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

/* ---------------- Inventory import + search (Pro) ---------------- */
export const InventorySection: React.FC = () => {
  const [units, setUnits] = useState<Unit[]>([]);
  const [q, setQ] = useState('');
  const [csv, setCsv] = useState('');
  const [url, setUrl] = useState('');
  const [replace, setReplace] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { const d = await api(`/api/inventory?q=${encodeURIComponent(q)}`); setUnits(d.units); setError(null); }
    catch (e: any) { setError(e.message); }
  }, [q]);
  useEffect(() => { load(); }, [load]);

  const doImport = async (payload: object) => {
    setBusy(true); setMsg(null);
    try {
      const d = await api('/api/inventory/import', { method: 'POST', body: JSON.stringify({ ...payload, replace }) });
      setMsg(`Imported ${d.imported} units${d.skipped ? ` (${d.skipped} rows skipped)` : ''}. You now have ${d.total} units.`);
      setCsv(''); setUrl(''); load();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const onFile = async (f: File | undefined) => { if (f) doImport({ csv: await f.text() }); };
  const remove = async (id: string) => { await api(`/api/inventory/${id}`, { method: 'DELETE' }).catch((e) => setError(e.message)); load(); };

  return (
    <div className="space-y-5">
      <div className={cardCls}>
        <h3 className="font-bold text-white flex items-center gap-2"><Building2 className="w-4 h-4 text-amber-400" /> Import your inventory (Pro)</h3>
        <p className="text-xs text-slate-400">Paste CSV, upload a .csv, or paste your Google Sheets link (sharing on). Headers like <span className="font-mono text-slate-300">Building, Area, Beds, Price, Status</span> are recognised automatically — prices like “AED 1.65M” work too.</p>
        <textarea className={`${inputCls} h-28 font-mono text-xs`} placeholder={'Building,Area,Beds,Price,Status\nAzizi Berton,Al Furjan,2,1199000,Vacant'} value={csv} onChange={(e) => setCsv(e.target.value)} />
        <div className="flex flex-wrap gap-2 items-center">
          <button className={btnCls} disabled={busy || !csv.trim()} onClick={() => doImport({ csv })}>Import pasted CSV</button>
          <label className="px-3 py-2 rounded-lg border border-slate-700 text-slate-200 text-sm font-semibold cursor-pointer flex items-center gap-1.5">
            <Upload className="w-4 h-4" /> Upload .csv
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          <label className="text-xs text-slate-400 flex items-center gap-1.5">
            <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace existing inventory
          </label>
        </div>
        <div className="flex gap-2">
          <span className="relative flex-1"><Link2 className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-500" />
            <input className={`${inputCls} pl-8`} placeholder="Google Sheets link or CSV URL (https://…)" value={url} onChange={(e) => setUrl(e.target.value)} /></span>
          <button className={btnCls} disabled={busy || !url.trim()} onClick={() => doImport({ url })}>Import from link</button>
        </div>
        {msg && <p className="text-sm text-emerald-400">{msg}</p>}
        {error && <p className="text-sm text-rose-400">{error}</p>}
      </div>

      <div className="flex items-center gap-3">
        <span className="relative"><Search className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search building / area…" className={`${inputCls} pl-8 w-64`} /></span>
        <span className="text-xs text-slate-500">{units.length} units, cheapest first</span>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-800">
        <table className="w-full text-sm">
          <thead className="bg-slate-900 text-slate-400 text-left"><tr>{['Building', 'Area', 'Beds', 'Price', 'Status', 'Size', ''].map((h) => <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {units.map((u) => (
              <tr key={u.id} className="border-t border-slate-900 bg-slate-950 text-slate-300">
                <td className="px-4 py-2.5 text-white font-semibold">{u.building}</td><td className="px-4 py-2.5">{u.area || '—'}</td>
                <td className="px-4 py-2.5">{bedLabel(u.beds)}</td><td className="px-4 py-2.5">{fmtAED(u.priceAED)}</td>
                <td className="px-4 py-2.5">{u.status || '—'}</td><td className="px-4 py-2.5">{u.sizeSqft ? `${u.sizeSqft.toLocaleString()} sq ft` : '—'}</td>
                <td className="px-4 py-2.5"><button onClick={() => remove(u.id)} className="text-slate-500 hover:text-rose-400" aria-label="Delete unit"><Trash2 className="w-4 h-4" /></button></td>
              </tr>
            ))}
            {units.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-slate-500">No units yet — import your sheet above, then match leads against it from the Pipeline tab.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ---------------- Listing pack (Starter) ---------------- */
const PACK_FIELDS: [string, string][] = [
  ['marketplaceTitle', 'Facebook Marketplace title'],
  ['marketplaceDescription', 'Facebook Marketplace description'],
  ['bayutDescription', 'Bayut / Property Finder description'],
  ['whatsappBroadcast', 'WhatsApp broadcast'],
  ['instagramCaption', 'Instagram caption'],
];
export const ListingPackSection: React.FC = () => {
  const [form, setForm] = useState({ building: '', area: '', beds: '2', priceAED: '', sizeSqft: '', status: 'Vacant', features: '', purpose: 'sale' });
  const [pack, setPack] = useState<Record<string, string> | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const generate = async () => {
    setBusy(true); setError(null);
    try { setPack(await api('/api/listing-pack', { method: 'POST', body: JSON.stringify(form) })); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const copy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(key); setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-5">
      <div className={cardCls}>
        <h3 className="font-bold text-white flex items-center gap-2"><Package className="w-4 h-4 text-amber-400" /> One brief → every channel</h3>
        <div className="grid sm:grid-cols-3 gap-3">
          <input className={inputCls} placeholder="Building / project *" value={form.building} onChange={(e) => set('building', e.target.value)} />
          <input className={inputCls} placeholder="Area *" value={form.area} onChange={(e) => set('area', e.target.value)} />
          <select className={inputCls} value={form.beds} onChange={(e) => set('beds', e.target.value)}>
            <option value="0">Studio</option><option value="1">1BR</option><option value="2">2BR</option><option value="3">3BR</option><option value="4">4BR+</option>
          </select>
          <input className={inputCls} placeholder="Price AED" value={form.priceAED} onChange={(e) => set('priceAED', e.target.value)} />
          <input className={inputCls} placeholder="Size sq ft" value={form.sizeSqft} onChange={(e) => set('sizeSqft', e.target.value)} />
          <select className={inputCls} value={form.purpose} onChange={(e) => set('purpose', e.target.value)}>
            <option value="sale">For sale</option><option value="rent">For rent (per year)</option>
          </select>
          <input className={inputCls} placeholder="Status (Vacant / Rented…)" value={form.status} onChange={(e) => set('status', e.target.value)} />
          <input className={`${inputCls} sm:col-span-2`} placeholder="Features (near metro, pool/gym, furnished…)" value={form.features} onChange={(e) => set('features', e.target.value)} />
        </div>
        <button className={btnCls} disabled={busy || !form.building.trim() || !form.area.trim()} onClick={generate}>
          <span className="flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> {busy ? 'Writing…' : 'Generate listing pack'}</span>
        </button>
        {error && <p className="text-sm text-rose-400">{error}</p>}
      </div>
      {pack && PACK_FIELDS.map(([key, label]) => (
        <div key={key} className={cardCls}>
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-white text-sm">{label}</h4>
            <button onClick={() => copy(key, pack[key] || '')} className="flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200">
              {copied === key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied === key ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="whitespace-pre-wrap text-sm text-slate-300 font-sans">{pack[key]}</pre>
        </div>
      ))}
    </div>
  );
};
