import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Check, Plus, Search, Trash2, Upload, Link2, Sparkles, Users, Building2, Package, MessageSquare, Flame, Clock } from 'lucide-react';
import { waLink } from './WorkspaceSections';
import { EasyUpload, type UploadPayload } from './EasyUpload';

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
const inputCls = 'w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none';
const btnCls = 'px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-60';
const cardCls = 'bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3';
const stageLabel = (s:string)=>({new:'New',contacted:'Contacted',no_answer:'No Answer',viewing:'Viewing',offer:'Offer',closed:'Closed',lost:'Lost',junk:'🗑 Junk',all:'All'} as Record<string,string>)[s]||s;
const initials=(n:string)=>n.trim().split(/\s+/).slice(0,2).map(w=>w[0]?.toUpperCase()).join('')||'?';
export const fmtAED = (n?: number) => (n ? `AED ${n.toLocaleString()}` : '—');
export const bedLabel = (b?: number) => (b === undefined ? '—' : b === 0 ? 'Studio' : `${b}BR`);

export interface Lead { id: string; name: string; contact?: string; budgetAED?: number; area?: string; beds?: number; status: string; notes?: string; source?: string; updatedAt: string;
  interest?: string; whatsapp?: string; timeline?: string; finance?: string; buyerType?: string; viewingIntent?: string;
  submittedTo?: string; submittedProject?: string; submittedAt?: string; submissionSummary?: string;
  readAt?: string; junkReason?: string; sheetSyncedAt?: string; tags?: string; rating?: number; nextFollowUp?: string; country?: string; createdAt?: string;
  qualification?: { score: number; priority: 'hot'|'warm'|'cold'; known: string[]; missing: string[] } }
export interface Unit { id: string; building: string; area?: string; beds?: number; priceAED?: number; status?: string; sizeSqft?: number; notes?: string }
const STATUSES = ['new', 'contacted', 'no_answer', 'viewing', 'offer', 'closed', 'lost', 'junk'];
const STAGE_CLS: Record<string,string> = { new:'bg-sky-600', contacted:'bg-blue-600', no_answer:'bg-yellow-600', viewing:'bg-violet-600', offer:'bg-orange-600', closed:'bg-emerald-600', lost:'bg-slate-600', junk:'bg-zinc-700' };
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
  const [total, setTotal] = useState(0);
  const [sheet, setSheet] = useState<any>(null);
  const [sheetMsg, setSheetMsg] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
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
  const [importPayload,setImportPayload]=useState<any>(null); const [importPreview,setImportPreview]=useState<any>(null); const [importMsg,setImportMsg]=useState<string|null>(null); const [importBusy,setImportBusy]=useState(false);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filter !== 'all') params.set('status', filter);
      if (q) params.set('q', q);
      if (submittedOnly) params.set('submitted', 'true');
      const d = await api(`/api/leads?${params}`);
      setLeads(d.leads); setCounts(d.counts || {}); setTotal(d.total ?? d.leads.length); setError(null);
    } catch (e: any) { setError(e.message); }
  }, [filter, q, submittedOnly]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api('/api/settings/auto-reply').then((d) => setTemplate(d.template)).catch(() => {}); }, []);
  const loadSheet = useCallback(() => { api('/api/settings/sheet-sync').then(setSheet).catch(() => {}); }, []);
  useEffect(() => { loadSheet(); }, [loadSheet]);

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
  const payloadBody=(p:UploadPayload)=> p.kind==='url'?{url:p.url}:p.kind==='xlsx'?{xlsxBase64:p.base64}:(/^\s*[\[{]/.test(p.text)?{json:p.text}:{csv:p.text});
  const previewImport=async(p:UploadPayload)=>{ const body=payloadBody(p); setImportPayload(body); setImportPreview(null); setImportMsg(null); setImportBusy(true); setError(null);
    try{ const d=await api('/api/leads/import',{method:'POST',body:JSON.stringify({...body,dryRun:true})}); setImportPreview(d); }
    catch(e:any){ setError(e.message); setImportPayload(null); } finally{ setImportBusy(false); } };
  const confirmImport=async()=>{ if(!importPayload)return; setImportBusy(true);
    try{ const d=await api('/api/leads/import',{method:'POST',body:JSON.stringify(importPayload)});
      setImportMsg(`✅ Imported ${d.imported} leads (${d.duplicates} duplicates skipped). Pipeline total: ${d.total}.`);
      setImportPreview(null); setImportPayload(null); load(); }
    catch(e:any){ setError(e.message); } finally{ setImportBusy(false); } };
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
  const junkAction = async (lead: Lead) => {
    const path = lead.status === 'junk' ? `/api/leads/${lead.id}/restore` : `/api/leads/${lead.id}/junk`;
    await api(path, { method: 'POST', body: JSON.stringify({}) }).catch((e) => setError(e.message)); load();
  };
  const junkSweep = async () => {
    try { const d = await api('/api/leads/junk-sweep', { method: 'POST', body: '{}' });
      setSheetMsg(d.junked ? `🗑 Auto-clean moved ${d.junked} junk lead(s): ${Object.entries(d.reasons).map(([k, v]) => `${k} ×${v}`).join(', ')}` : '🗑 Auto-clean: no junk found.');
      load(); } catch (e: any) { setError(e.message); }
  };
  const saveSheet = async () => {
    try { await api('/api/settings/sheet-sync', { method: 'PUT', body: JSON.stringify(sheet) });
      setSheetMsg('Sheet sync settings saved. New leads will auto-append when a webhook is set.'); loadSheet(); }
    catch (e: any) { setError(e.message); }
  };
  const syncSheetNow = async () => {
    try { const d = await api('/api/leads/sheet-sync', { method: 'POST', body: '{}' });
      setSheetMsg(`✅ Sheet sync: ${d.synced} lead(s) appended${d.failed ? `, ${d.failed} failed` : ''}.`); loadSheet(); load(); }
    catch (e: any) { setSheetMsg(e.message); }
  };
  const downloadExport = async (kind: 'xlsx' | 'csv') => {
    try {
      const res = await fetch(`/api/leads/export.${kind}`);
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `estatepulse-leads.${kind}`; a.click();
      URL.revokeObjectURL(a.href);
    } catch (e: any) { setError(e.message); }
  };
  const enableNotifications = async () => {
    if (typeof Notification === 'undefined') { setSheetMsg('Browser notifications not supported here.'); return; }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    setSheetMsg(perm === 'granted' ? '🔔 Notifications ON — new leads will pop up while EstatePulse is open.' : 'Notifications not allowed in browser settings.');
  };
  const prioCls = (p?: string) => p === 'hot' ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
    : p === 'warm' ? 'bg-amber-500/20 text-amber-300 border-amber-500/50' : 'bg-slate-700/40 text-slate-300 border-slate-600';

  return (
    <div className="space-y-4">
      {/* Stage KPI row — horizontal scroll */}
      <div className="ep-scroll -mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
        {STATUSES.map(s=>(
          <button key={s} onClick={()=>setFilter(filter===s?'all':s)} aria-pressed={filter===s}
            className={`w-32 shrink-0 snap-start rounded-3xl p-3.5 text-left text-white transition ${STAGE_CLS[s]} ${filter===s?'ring-2 ring-emerald-600 ring-offset-2 ring-offset-transparent':''}`}>
            <span className="block truncate text-[11px] font-bold uppercase tracking-wide opacity-90">● {stageLabel(s)}</span>
            <span className="mt-1 block text-[28px] font-extrabold leading-none">{counts[s]||0}</span>
          </button>))}
      </div>
      {/* Stage chips — single scroll row */}
      <div className="ep-scroll -mx-3 flex gap-2 overflow-x-auto px-3 pb-0.5 sm:mx-0 sm:px-0">
        {['all', ...STATUSES].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-bold ${filter === s ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-800 bg-slate-950 text-slate-400'}`}>
            {stageLabel(s)}{s !== 'all' && counts[s] ? ` (${counts[s]})` : s==='all' ? ` (${total})` : ''}
          </button>
        ))}
        <button onClick={() => setSubmittedOnly(!submittedOnly)} className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-bold ${submittedOnly ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-800 bg-slate-950 text-slate-400'}`}>Submitted to developer</button>
      </div>
      <span className="relative block">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search leads…" className={`${inputCls} !rounded-full py-2.5 pl-9`} />
      </span>
      <div className="ep-scroll -mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-0.5 sm:mx-0 sm:px-0">
        {[['all',`All ${shownLeads.length}`],['unread','Unread'],['hot','🔥 Hot'],['overdue','Overdue']].map(([k,label])=>(
          <button key={k} onClick={()=>setChip(k)} className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-bold ${chip===k?'border-amber-500 bg-amber-500 text-white':'border-slate-700 text-slate-300'}`}>{label}</button>))}
        <button onClick={markAllRead} className="shrink-0 whitespace-nowrap rounded-full border border-slate-700 px-3.5 py-2 text-xs font-bold text-slate-300">✓ Mark all read</button>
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
        <h3 className="font-bold text-white">🔔 New-lead alerts · 🗑 Junk · 📊 Excel / Google Sheet sync</h3>
        <p className="text-xs text-slate-400">New leads land here in Pipeline (bell = real unread new leads, imports/junk excluded). Spam auto-junks; junk is hidden from All. Sheet columns match your 2026 Leads sheet.</p>
        <div className="flex flex-wrap gap-2">
          <button onClick={enableNotifications} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold min-h-11">
            {notifPerm === 'granted' ? '🔔 Notifications ON' : 'Enable notifications'}
          </button>
          <button onClick={() => downloadExport('xlsx')} className="px-3 py-2 rounded-lg bg-amber-500 text-white text-xs font-bold min-h-11">⬇ Download Excel (.xlsx)</button>
          <button onClick={() => downloadExport('csv')} className="px-3 py-2 rounded-lg border border-slate-700 text-slate-200 text-xs font-bold min-h-11">⬇ CSV</button>
          <button onClick={junkSweep} className="px-3 py-2 rounded-lg bg-zinc-700 text-white text-xs font-bold min-h-11">🗑 Auto-clean junk ({counts.junk || 0})</button>
          <button onClick={syncSheetNow} className="px-3 py-2 rounded-lg border border-emerald-500/60 text-emerald-300 text-xs font-bold min-h-11">Sync to Google Sheet now{sheet ? ` (${sheet.pending} pending)` : ''}</button>
        </div>
        <details>
          <summary className="text-xs font-semibold text-amber-300 cursor-pointer">Google Sheet auto-append setup (one time)</summary>
          <div className="space-y-2 pt-2">
            <p className="text-xs text-slate-400">In your 2026 Leads sheet: Extensions → Apps Script, paste the script below, Deploy → Web app (execute as you, access: anyone), then paste the web-app URL here. After that every new lead auto-appends. Or share the sheet with <b>edit</b> access so Spark can append directly.</p>
            <pre className="whitespace-pre-wrap bg-slate-950 border border-slate-800 rounded-lg p-3 text-[11px] text-slate-300">{`function doPost(e){var d=JSON.parse(e.postData.contents);var sh=SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];d.rows.forEach(function(r){sh.appendRow(r)});return ContentService.createTextOutput(JSON.stringify({ok:true,added:d.rows.length})).setMimeType(ContentService.MimeType.JSON)}`}</pre>
            <input className={inputCls} placeholder="Apps Script web-app URL (https://script.google.com/macros/s/…/exec)"
              value={sheet?.sheetWebhookUrl || ''} onChange={(e) => setSheet({ ...sheet, sheetWebhookUrl: e.target.value })} />
            <input className={inputCls} placeholder="Your Google Sheet link (optional)"
              value={sheet?.sheetUrl || ''} onChange={(e) => setSheet({ ...sheet, sheetUrl: e.target.value })} />
            <label className="flex items-center gap-2 text-xs text-slate-300 min-h-11">
              <input type="checkbox" className="w-5 h-5" checked={sheet?.sheetAutoSync !== false}
                onChange={(e) => setSheet({ ...sheet, sheetAutoSync: e.target.checked })} />
              Auto-append every new lead to the sheet
            </label>
            <button onClick={saveSheet} className={btnCls}>Save sheet sync</button>
            {sheet?.configured && <p className="text-xs text-emerald-300">Configured · {sheet.synced} synced · {sheet.pending} pending{sheet.lastError ? ` · last error: ${sheet.lastError}` : ''}</p>}
          </div>
        </details>
        {sheetMsg && <p className="text-sm text-emerald-300 font-semibold">{sheetMsg}</p>}
      </div>

      <EasyUpload
        title="Import leads — easy upload"
        hint="File, pasted rows, or your Google Sheet. Preview first — nothing imports until you tap Import. Duplicates are skipped automatically."
        sampleName="estatepulse-leads-sample.csv"
        sampleCsv={"Name,Contact,Status,Interest,Source\nAhmed Khan,971501234567,Hot,2BR Al Furjan,FB Ad\nSara Ali,971509876543,Warm,Off-plan Dubai Marina,Marketplace\n"}
        busy={importBusy} busyLabel="Checking your leads…"
        onPayload={previewImport}
        onClear={()=>{setImportPayload(null);setImportPreview(null);setImportMsg(null);}}
      >
        {importPreview && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950 px-4 py-3 space-y-2">
            <p className="text-sm font-bold text-emerald-300">Preview: {importPreview.ready} leads ready · {importPreview.duplicates} duplicates · {importPreview.skipped} skipped</p>
            <p className="text-xs text-slate-300">🔥 Hot {importPreview.byPriority.hot} · Warm {importPreview.byPriority.warm} · Cold {importPreview.byPriority.cold} · Unset {importPreview.byPriority.unset}</p>
            {importPreview.sample?.length>0 && <ul className="text-xs text-slate-400 space-y-0.5">{importPreview.sample.map((l:any,i:number)=><li key={i}>• {l.name} — {l.status}{l.interest?` · ${l.interest}`:''}</li>)}</ul>}
            <button className="w-full min-h-12 px-3 py-3 rounded-xl bg-amber-500 text-white font-bold text-base disabled:opacity-60" disabled={importBusy||!importPreview.ready} onClick={confirmImport}>
              {importPreview.ready ? `Import ${importPreview.ready} leads now` : 'Nothing new to import'}
            </button>
          </div>
        )}
        {importMsg && <p className="text-sm text-emerald-300 font-bold">{importMsg}</p>}
      </EasyUpload>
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
      <div className="grid gap-3 lg:grid-cols-2">
        {shownLeads.map((lead) => (
          <div key={lead.id} className={cardCls}>
            <div className="flex items-start gap-3">
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-950 text-sm font-extrabold text-emerald-300">
                {initials(lead.name)}
                <span title={lead.qualification?.priority||'cold'} className={`absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white ${lead.qualification?.priority==='hot'?'bg-rose-500':lead.qualification?.priority==='warm'?'bg-amber-400':'bg-slate-400'}`} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-white">{lead.name}{!lead.readAt && <span className="ml-2 rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300">Unread</span>}</p>
                <p className="text-xs text-slate-400">{[lead.contact, lead.area, bedLabel(lead.beds), fmtAED(lead.budgetAED)].filter((x) => x && x !== '—').join(' · ')}</p>
                {(lead.interest||lead.source) && <p className="truncate text-xs font-medium text-slate-400 mt-0.5">{[lead.interest,lead.source].filter(Boolean).join(' · ')}</p>}
                {lead.notes && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{lead.notes}</p>}
                <p className="text-xs text-slate-400 mt-1 flex flex-wrap gap-2">
                  {flagFor(lead) && <span>{flagFor(lead)}</span>}
                  {(lead.whatsapp||lead.contact) && <span className="rounded bg-emerald-500/20 text-emerald-300 px-1.5 font-bold">WA</span>}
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
                {STATUSES.map((s) => <option key={s} value={s}>{stageLabel(s)}</option>)}
              </select>
              {waLink(lead.whatsapp||lead.contact, `Hi ${lead.name.split(' ')[0]}, thanks for your enquiry${lead.interest?` about ${lead.interest}`:''}. — Mark, Master Dubai Realtor`) &&
              <a href={waLink(lead.whatsapp||lead.contact, `Hi ${lead.name.split(' ')[0]}, thanks for your enquiry${lead.interest?` about ${lead.interest}`:''}. — Mark, Master Dubai Realtor`)!} target="_blank" rel="noreferrer" className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5"/>WhatsApp</a>}
              {!lead.readAt && <button onClick={async()=>{await api(`/api/leads/${lead.id}`,{method:'PATCH',body:JSON.stringify({read:true})}).catch(()=>{});load();}} className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-200 text-xs font-semibold">Mark read</button>}
              <button onClick={() => findMatches(lead)} className="px-2.5 py-1.5 rounded-lg border border-amber-500/50 text-amber-300 text-xs font-semibold">Match my inventory (Pro)</button>
              {lead.qualification && <span className={`px-2 py-1 rounded-lg border text-[11px] font-bold uppercase ${prioCls(lead.qualification.priority)}`}>{lead.qualification.priority} {lead.qualification.score}/100</span>}
              {lead.submittedAt && <span className="px-2 py-1 rounded-lg border border-emerald-500/50 bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">Submitted → {lead.submittedTo}</span>}
              {lead.status === 'junk' && <span className="px-2 py-1 rounded-lg border border-zinc-500 bg-zinc-800 text-zinc-300 text-[11px] font-bold">🗑 Junk{lead.junkReason ? ` · ${lead.junkReason}` : ''}</span>}
              {lead.sheetSyncedAt && <span className="px-2 py-1 rounded-lg border border-emerald-500/40 text-emerald-300 text-[11px] font-bold">Sheet ✓</span>}
              <button onClick={() => junkAction(lead)} className="px-2.5 py-1.5 rounded-lg border border-zinc-600 text-zinc-300 text-xs font-semibold">{lead.status === 'junk' ? 'Restore' : '🗑 Junk'}</button>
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
  const [importPayload, setImportPayload] = useState<any>(null);
  const [importPreview, setImportPreview] = useState<any>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [replace, setReplace] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { const d = await api(`/api/inventory?q=${encodeURIComponent(q)}`); setUnits(d.units); setError(null); }
    catch (e: any) { setError(e.message); }
  }, [q]);
  useEffect(() => { load(); }, [load]);

  const payloadBody=(p:UploadPayload)=> p.kind==='url'?{url:p.url}:p.kind==='xlsx'?{xlsxBase64:p.base64}:{csv:p.text};
  const previewImport=async(p:UploadPayload)=>{ const body=payloadBody(p); setImportPayload(body); setImportPreview(null); setMsg(null); setImportBusy(true); setError(null);
    try{ setImportPreview(await api('/api/inventory/import',{method:'POST',body:JSON.stringify({...body,dryRun:true})})); }
    catch(e:any){ setError(e.message); setImportPayload(null); } finally{ setImportBusy(false); } };
  const confirmImport=async()=>{ if(!importPayload)return; setImportBusy(true); setMsg(null);
    try{ const d=await api('/api/inventory/import',{method:'POST',body:JSON.stringify({...importPayload,replace})});
      setMsg(`✅ Imported ${d.imported} units${d.skipped?` (${d.skipped} rows skipped)`:''}. You now have ${d.total} units.`);
      setImportPreview(null); setImportPayload(null); load(); }
    catch(e:any){ setError(e.message); } finally{ setImportBusy(false); } };
  const remove = async (id: string) => { await api(`/api/inventory/${id}`, { method: 'DELETE' }).catch((e) => setError(e.message)); load(); };

  return (
    <div className="space-y-5">
      <EasyUpload
        title="Import your inventory (Pro) — easy upload"
        hint="File, pasted rows, or your Google Sheet (e.g. Mark Inventory). Preview first — nothing imports until you tap Import."
        sampleName="estatepulse-inventory-sample.csv"
        sampleCsv={"Building,Area,Beds,Price,Status,Size\nAzizi Berton,Al Furjan,2,1199000,Vacant,906\nOrro 24 Torino,Arjan,0,48000,Vacant,420\n"}
        busy={importBusy} busyLabel="Checking your units…"
        onPayload={previewImport}
        onClear={()=>{setImportPayload(null);setImportPreview(null);setMsg(null);}}
      >
        <label className="text-xs text-slate-400 flex items-center gap-2 min-h-11">
          <input type="checkbox" className="w-5 h-5" checked={replace} onChange={(e)=>setReplace(e.target.checked)} />
          Replace existing inventory (off = add to current units)
        </label>
        {importPreview && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950 px-4 py-3 space-y-2">
            <p className="text-sm font-bold text-emerald-300">Preview: {importPreview.ready} units ready · {importPreview.skipped} rows skipped</p>
            {importPreview.sample?.length>0 && <ul className="text-xs text-slate-400 space-y-0.5">{importPreview.sample.map((u:any,i:number)=><li key={i}>• {u.building}{u.area?` · ${u.area}`:''}{u.priceAED?` · ${fmtAED(u.priceAED)}`:''}</li>)}</ul>}
            <button className="w-full min-h-12 px-3 py-3 rounded-xl bg-amber-500 text-white font-bold text-base disabled:opacity-60" disabled={importBusy||!importPreview.ready} onClick={confirmImport}>
              Import {importPreview.ready} units now
            </button>
          </div>
        )}
        {msg && <p className="text-sm text-emerald-300 font-bold">{msg}</p>}
        {error && <p className="text-sm font-semibold text-rose-400" role="alert">{error}</p>}
      </EasyUpload>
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
