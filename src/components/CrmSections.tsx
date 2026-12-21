import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Check, Plus, Search, Trash2, Upload, Link2, Sparkles, Users, Building2, Package, MessageSquare, Flame, Clock } from 'lucide-react';
import { waLink } from './WorkspaceSections';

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
  readAt?: string; tags?: string; rating?: number; nextFollowUp?: string; country?: string; createdAt?: string;
  qualification?: { score: number; priority: 'hot'|'warm'|'cold'; known: string[]; missing: string[] } }
export interface Unit { id: string; building: string; area?: string; beds?: number; priceAED?: number; status?: string; sizeSqft?: number; notes?: string }
const STATUSES = ['new', 'contacted', 'no_answer', 'viewing', 'offer', 'closed', 'lost'];
const STAGE_CLS: Record<string,string> = { new:'bg-sky-600', contacted:'bg-blue-600', no_answer:'bg-yellow-600', viewing:'bg-violet-600', offer:'bg-orange-600', closed:'bg-emerald-600', lost:'bg-slate-600' };
const flagFor = (lead: Lead) => { const c=(lead.country||'').toLowerCase(); const phone=(lead.whatsapp||lead.contact||'').replace(/[^0-9]/g,'');
  if (c.includes('egypt')||phone.startsWith('20')) return '🇪🇬 Egypt';
  if (c.includes('india')||phone.startsWith('91')) return '🇮🇳 India';
  if (c.includes('pakistan')||phone.startsWith('92')) return '🇵🇰 Pakistan';
  if (phone.startsWith('971')||c.includes('emirates')||c.includes('uae')) return '🇦🇪 UAE';
  return lead.country || ''; };

/* ---------------- Lead pipeline (Starter) ---------------- */
export const PipelineSection: React.FC<{ initialQuery?: string }> = ({ initialQuery = '' }) => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState(initialQuery);
  const [chip, setChip] = useState('all');
  const [rich, setRich] = useState({ priority:'', interest:'', timeline:'', source:'', tag:'', rating:'', sort:'newest' });
  const [form, setForm] = useState({ name: '', contact: '', budgetAED: '', area: '', beds: '', notes: '', interest: '', timeline: '', finance: '', buyerType: '', viewingIntent: '', nextFollowUp: '', tags: '' });
  const [submittedOnly, setSubmittedOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [submitForm, setSubmitForm] = useState<Record<string, { developer: string; project: string; agentCode: string; overrideCold: boolean }>>({});
  const [template, setTemplate] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [matches, setMatches] = useState<Record<string, any[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [importText,setImportText]=useState(''); const [importName,setImportName]=useState(''); const [importPreview,setImportPreview]=useState<any>(null); const [importMsg,setImportMsg]=useState<string|null>(null);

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
      setForm({ name: '', contact: '', budgetAED: '', area: '', beds: '', notes: '', interest: '', timeline: '', finance: '', buyerType: '', viewingIntent: '', nextFollowUp: '', tags: '' });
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
  const previewImport=async(text=importText)=>{ if(!text.trim())return; setBusy(true); try{const isJson=/^\s*[\[{]/.test(text); const d=await api('/api/leads/import',{method:'POST',body:JSON.stringify(isJson?{json:text,dryRun:true}:{csv:text,dryRun:true})}); setImportPreview(d); setImportMsg(null);}catch(e:any){setError(e.message);}finally{setBusy(false);} };
  const confirmImport=async()=>{ setBusy(true); try{const isJson=/^\s*[\[{]/.test(importText); const d=await api('/api/leads/import',{method:'POST',body:JSON.stringify(isJson?{json:importText}:{csv:importText})}); setImportMsg(`Imported ${d.imported} leads (${d.duplicates} duplicates skipped). Pipeline total: ${d.total}.`); setImportPreview(null); setImportText(''); setImportName(''); load();}catch(e:any){setError(e.message);}finally{setBusy(false);} };
  const today = new Date().toISOString().slice(0,10);
  const isOverdue = (l: Lead) => !!l.nextFollowUp && l.nextFollowUp < today && !['closed','lost'].includes(l.status);
  const shownLeads = leads.filter(l =>
    (chip==='all' || (chip==='unread' && !l.readAt) || (chip==='hot' && l.qualification?.priority==='hot') || (chip==='overdue' && isOverdue(l))) &&
    (!rich.priority || l.qualification?.priority===rich.priority) &&
    (!rich.interest || (l.interest||'').toLowerCase().includes(rich.interest.toLowerCase())) &&
    (!rich.timeline || (l.timeline||'').toLowerCase().includes(rich.timeline.toLowerCase())) &&
    (!rich.source || (l.source||'').toLowerCase().includes(rich.source.toLowerCase())) &&
    (!rich.tag || (l.tags||'').toLowerCase().includes(rich.tag.toLowerCase())) &&
    (!rich.rating || (l.rating||0) >= Number(rich.rating))
  ).sort((a,b)=> rich.sort==='oldest' ? a.updatedAt.localeCompare(b.updatedAt)
    : rich.sort==='budget' ? (b.budgetAED||0)-(a.budgetAED||0)
    : rich.sort==='score' ? (b.qualification?.score||0)-(a.qualification?.score||0)
    : b.updatedAt.localeCompare(a.updatedAt));
  const markAllRead = async () => { await Promise.all(leads.filter(l=>!l.readAt).map(l=>api(`/api/leads/${l.id}`,{method:'PATCH',body:JSON.stringify({read:true})}).catch(()=>{}))); load(); };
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
      <div className="flex gap-3 overflow-x-auto pb-1">
        {STATUSES.map(s=>(
          <button key={s} onClick={()=>setFilter(s)} className={`min-w-36 rounded-2xl p-4 text-left text-white ${STAGE_CLS[s]} ${filter===s?'ring-2 ring-white/70':''}`}>
            <span className="block text-[11px] font-bold uppercase tracking-wide opacity-90">● {s.replace('_',' ')}</span>
            <span className="block text-3xl font-bold mt-2">{counts[s]||0}</span>
          </button>))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {[['all',`All ${leads.length}`],['unread','Unread'],['hot','🔥 Hot'],['overdue','Overdue']].map(([k,label])=>(
          <button key={k} onClick={()=>setChip(k)} className={`px-3.5 py-1.5 rounded-full border text-xs font-bold ${chip===k?'bg-white text-slate-950 border-white':'border-slate-700 text-slate-300'}`}>{label}</button>))}
        <button onClick={markAllRead} className="px-3.5 py-1.5 rounded-full border border-slate-700 text-slate-300 text-xs font-bold">✓ Mark all read</button>
      </div>
      <details className={cardCls}>
        <summary className="text-sm font-bold text-white cursor-pointer">Filters</summary>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <select className={inputCls} value={rich.priority} onChange={e=>setRich({...rich,priority:e.target.value})}><option value="">All priorities</option><option value="hot">Hot</option><option value="warm">Warm</option><option value="cold">Cold</option></select>
          <input className={inputCls} placeholder="Interest contains…" value={rich.interest} onChange={e=>setRich({...rich,interest:e.target.value})} />
          <input className={inputCls} placeholder="Timeline contains…" value={rich.timeline} onChange={e=>setRich({...rich,timeline:e.target.value})} />
          <input className={inputCls} placeholder="Source contains…" value={rich.source} onChange={e=>setRich({...rich,source:e.target.value})} />
          <input className={inputCls} placeholder="Tag contains…" value={rich.tag} onChange={e=>setRich({...rich,tag:e.target.value})} />
          <select className={inputCls} value={rich.rating} onChange={e=>setRich({...rich,rating:e.target.value})}><option value="">Any rating</option><option value="3">3★+</option><option value="4">4★+</option><option value="5">5★</option></select>
          <select className={inputCls} value={rich.sort} onChange={e=>setRich({...rich,sort:e.target.value})}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="budget">Budget high→low</option><option value="score">Score high→low</option></select>
          <button className="px-3 py-2 rounded-lg border border-slate-700 text-slate-200 text-sm font-semibold" onClick={()=>{setRich({priority:'',interest:'',timeline:'',source:'',tag:'',rating:'',sort:'newest'});setChip('all');setFilter('all');setQ('');}}>Clear</button>
        </div>
      </details>
      {error && <p className="text-sm text-rose-400">{error}</p>}


      <div className={cardCls}>
        <h3 className="font-bold text-white flex items-center gap-2"><Upload className="w-4 h-4 text-amber-400" /> Import leads (CSV / JSON)</h3>
        <p className="text-xs text-slate-400">Upload your leads file, preview the count, then import. Duplicates (same contact + interest) are skipped. Hot/Warm/Cold/Dropped map to priority and stage.</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className={`${btnCls} cursor-pointer`}>Choose file
            <input type="file" accept=".csv,.json,text/csv,application/json" className="hidden" onChange={async e=>{const f=e.target.files?.[0]; if(!f)return; const text=await f.text(); setImportText(text); setImportName(f.name); previewImport(text);}} />
          </label>
          {importName && <span className="text-xs text-slate-300">{importName}</span>}
          {importPreview && <span className="text-xs text-emerald-300 font-semibold">Preview: {importPreview.ready} ready · {importPreview.duplicates} duplicates · {importPreview.skipped} skipped · Hot {importPreview.byPriority.hot} / Warm {importPreview.byPriority.warm} / Cold {importPreview.byPriority.cold}</span>}
          {importPreview && <button className={btnCls} disabled={busy||!importPreview.ready} onClick={confirmImport}>Import {importPreview.ready} leads</button>}
        </div>
        {importMsg && <p className="text-sm text-emerald-300 font-semibold">{importMsg}</p>}
      </div>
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
          <input type="date" className={inputCls} title="Next follow-up" value={form.nextFollowUp} onChange={(e) => setForm({ ...form, nextFollowUp: e.target.value })} />
          <input className={inputCls} placeholder="Tags (comma separated)" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
        </div>
        <button className={btnCls} disabled={busy || !form.name.trim()} onClick={add}>Save lead</button>
        <details>
          <summary className="text-xs font-semibold text-amber-300 cursor-pointer">Auto-reply template (copy only)</summary>
          <textarea className={`${inputCls} h-20 mt-2`} value={template} onChange={(e) => setTemplate(e.target.value)} />
          <p className="text-[11px] text-slate-500 mt-1">Placeholders auto-fill missing questions only.</p>
          <button className={`${btnCls} mt-2`} onClick={saveTemplate}>Save template</button>
        </details>
      </div>

      {shownLeads.length === 0 && <p className="text-slate-400 text-sm flex items-center gap-2"><Users className="w-4 h-4" /> No leads here yet. Add one above, or qualify a buyer in Qualify and save them.</p>}
      <div className="grid md:grid-cols-2 gap-4">
        {shownLeads.map((lead) => (
          <div key={lead.id} className={cardCls}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-white">{lead.name}</p>
                <p className="text-xs text-slate-400">{[lead.contact, lead.area, bedLabel(lead.beds), fmtAED(lead.budgetAED)].filter((x) => x && x !== '—').join(' · ')}</p>
                {lead.notes && <p className="text-xs text-slate-500 mt-1">{lead.notes}</p>}
                <p className="text-xs text-slate-400 mt-1 flex flex-wrap gap-2">
                  {flagFor(lead) && <span>{flagFor(lead)}</span>}
                  {(lead.whatsapp||lead.contact) && <span className="rounded bg-emerald-500/20 text-emerald-300 px-1.5 font-bold">WA</span>}
                  {!lead.readAt && <span className="rounded bg-sky-500/20 text-sky-300 px-1.5 font-bold">Unread</span>}
                  {lead.tags && <span>🏷 {lead.tags}</span>}
                  {lead.rating ? <span>{'★'.repeat(Math.min(5,lead.rating))}</span> : null}
                  {lead.nextFollowUp ? <span className={isOverdue(lead)?'text-rose-300 font-bold':'text-slate-400'}>Follow-up {lead.nextFollowUp}{isOverdue(lead)?' · overdue':''}</span>
                    : <span className="rounded bg-slate-800 px-1.5 text-slate-400">No follow-up</span>}
                </p>
              </div>
              <button onClick={() => remove(lead.id)} className="text-slate-500 hover:text-rose-400" aria-label="Delete lead"><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={lead.status} onChange={(e) => setStatus(lead, e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white capitalize">
                {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_',' ')}</option>)}
              </select>
              {waLink(lead.whatsapp||lead.contact, `Hi ${lead.name.split(' ')[0]}, thanks for your enquiry${lead.interest?` about ${lead.interest}`:''}. — Mark, Master Dubai Realtor`) &&
              <a href={waLink(lead.whatsapp||lead.contact, `Hi ${lead.name.split(' ')[0]}, thanks for your enquiry${lead.interest?` about ${lead.interest}`:''}. — Mark, Master Dubai Realtor`)!} target="_blank" rel="noreferrer" className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5"/>WhatsApp</a>}
              {!lead.readAt && <button onClick={async()=>{await api(`/api/leads/${lead.id}`,{method:'PATCH',body:JSON.stringify({read:true})}).catch(()=>{});load();}} className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-200 text-xs font-semibold">Mark read</button>}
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
                <p className="text-slate-500">Submitting broker: Mark Stephen, Master Dubai Realtor.</p>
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
  const [chip, setChip] = useState('all');
  const [rich, setRich] = useState({ priority:'', interest:'', timeline:'', source:'', tag:'', rating:'', sort:'newest' });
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
        <p className="text-xs text-slate-400">CSV, upload, or Google Sheets link. Headers like <span className="font-mono text-slate-300">Building, Area, Beds, Price, Status</span> work — “AED 1.65M” too.</p>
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
            {units.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-slate-500">No units yet — import above.</td></tr>}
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
