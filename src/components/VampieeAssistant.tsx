import React, { useEffect, useRef, useState } from 'react';
import { Bot, Download, MessageCircle, Send, X } from 'lucide-react';

export interface BrochureInfo { projectId:string; projectName:string; title:string; size:number; url:string }
let cache: Record<string,BrochureInfo>|null=null; let inflight:Promise<any>|null=null;
export function loadBrochures():Promise<Record<string,BrochureInfo>>{
  if(cache)return Promise.resolve(cache);
  if(!inflight)inflight=fetch('/api/public/brochures').then(r=>r.json()).then(d=>{cache=d.brochures||{};return cache;}).catch(()=>({}));
  return inflight;
}
const waMark=(text:string)=>`https://wa.me/971585538382?text=${encodeURIComponent(text)}`;

export const BrochureButton:React.FC<{projectId?:string;projectName:string;className?:string}>=({projectId,projectName,className=''})=>{
  const [b,setB]=useState<BrochureInfo|null>(null); const [loaded,setLoaded]=useState(false);
  useEffect(()=>{ if(!projectId){setLoaded(true);return;} loadBrochures().then(m=>{setB(m[projectId]||null);setLoaded(true);}); },[projectId]);
  if(!loaded)return null;
  if(b)return <a href={b.url} download className={`flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#0F2A44] px-5 py-3 text-center text-sm font-black text-white ${className}`}><Download className="h-4 w-4"/> Download Brochure{b.size?` (${(b.size/1048576).toFixed(1)}MB)`:''}</a>;
  return <a href={waMark(`Hi Mark, please send me the developer brochure for ${projectName}.`)} target="_blank" rel="noreferrer" className={`flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#0F2A44]/30 bg-white px-5 py-3 text-center text-sm font-black text-[#0F2A44] ${className}`}><Download className="h-4 w-4"/> Request Brochure</a>;
};

interface Msg{sender:'user'|'assistant';text:string;projects?:any[]}
export const VampieeAssistant:React.FC<{projectId?:string;projectName?:string}>=({projectId,projectName})=>{
  const [open,setOpen]=useState(false); const [input,setInput]=useState(''); const [busy,setBusy]=useState(false);
  const [leadOpen,setLeadOpen]=useState(false); const [lead,setLead]=useState({name:'',whatsapp:'',budgetAED:'',bookingTimeline:'',finance:'',buyerType:'',viewingIntent:''}); const [leadMsg,setLeadMsg]=useState('');
  const [msgs,setMsgs]=useState<Msg[]>([{sender:'assistant',text:`Hi, I'm Vampiee 👋 ${projectName?`Ask me about ${projectName}.`:'Ask about projects, renting, buying cash/mortgage, selling or Golden Visa.'}`}]);
  const endRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{ if(open)endRef.current?.scrollIntoView({behavior:'smooth'}); },[msgs,open,leadOpen]);
  const send=async(text?:string)=>{
    const q=(text||input).trim(); if(!q||busy)return;
    const next=[...msgs,{sender:'user' as const,text:q}]; setMsgs(next); setInput(''); setBusy(true);
    try{
      const r=await fetch('/api/public/vampiee-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:q,projectId,projectName,history:next.slice(-7)})});
      const d=await r.json().catch(()=>({})); if(!r.ok)throw new Error(d.error||'Vampiee is busy — WhatsApp Mark.');
      setMsgs(m=>[...m,{sender:'assistant',text:d.reply,projects:d.projects}]);
    }catch(e:any){ setMsgs(m=>[...m,{sender:'assistant',text:e.message||'Please WhatsApp Mark directly.'}]); }
    finally{setBusy(false);}
  };
  const submitLead=async(e:React.FormEvent)=>{
    e.preventDefault(); setLeadMsg('Saving…');
    try{
      const transcript=msgs.slice(-6).map(m=>`${m.sender==='user'?'Client':'Vampiee'}: ${m.text}`).join('\n').slice(0,900);
      const r=await fetch('/api/public/offplan-enquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...lead,project:projectName||'UAE off-plan (Vampiee chat)',message:`Vampiee AI chat lead\n${transcript}`})});
      const d=await r.json().catch(()=>({})); if(!r.ok)throw new Error(d.error||'Could not save. WhatsApp Mark instead.');
      setLeadMsg('Saved ✅ Mark will reply on WhatsApp.'); setMsgs(m=>[...m,{sender:'assistant',text:d.acknowledgement||'Saved — Mark will reply on WhatsApp shortly.'}]);
    }catch(err:any){setLeadMsg(err.message);}
  };
  const chips=projectName?[{label:'Payment plan',value:`Payment plan for ${projectName}?`},{label:'Golden Visa?',value:'Golden Visa eligible?'},{label:'Brochure',value:'Send brochure'},{label:'Book Zoom',value:'Book Zoom with Mark'}]:[{label:'Under AED 1M',value:'Projects under AED 1M'},{label:'Golden Visa',value:'Golden Visa options'},{label:'Rent procedure',value:'How to rent in Dubai? Ejari steps?'},{label:'Buy cash / mortgage',value:'Buying procedure cash and mortgage?'},{label:'Book meeting',value:'Book meeting with Mark'}];
  return <>
    {!open&&<button onClick={()=>setOpen(true)} aria-label="Chat with Vampiee AI assistant" className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-3 z-[55] flex h-12 w-12 items-center justify-center gap-2 rounded-full bg-[#0F2A44] font-black text-white shadow-2xl ring-2 ring-amber-300/70 print:hidden sm:bottom-6 sm:right-6 sm:h-auto sm:w-auto sm:min-h-12 sm:py-2.5 sm:pl-3 sm:pr-4">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[#0F2A44]"><Bot className="h-5 w-5"/></span><span className="hidden text-sm sm:inline">Vampiee AI</span></button>}
    {open&&<div className="fixed inset-x-3 bottom-[calc(.5rem+env(safe-area-inset-bottom))] z-[70] flex max-h-[70dvh] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/10 print:hidden sm:inset-x-auto sm:bottom-6 sm:right-6 sm:max-h-[min(70dvh,560px)] sm:w-[380px]" role="dialog" aria-label="Vampiee AI assistant">
      <div className="flex items-center gap-2 bg-[#0F2A44] px-3 py-2 text-white">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[#0F2A44]"><Bot className="h-5 w-5"/></span>
        <p className="min-w-0 flex-1 truncate text-sm font-black">Vampiee <span className="font-semibold text-white/75">· AI assistant</span></p>
        <button onClick={()=>setOpen(false)} aria-label="Close Vampiee" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10"><X className="h-5 w-5"/></button>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-[#FAF8F3] p-2.5">
        {msgs.map((m,i)=><div key={i} className={m.sender==='user'?'ml-10':'mr-6'}>
          <div className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-[13px] leading-snug ${m.sender==='user'?'rounded-br-md bg-[#087A52] text-white':'rounded-bl-md bg-white text-slate-800 shadow-sm ring-1 ring-slate-900/5'}`}>{m.text}</div>
          {(m.projects?.length||0)>0&&<div className="mt-1.5 flex flex-wrap gap-1.5">{(m.projects||[]).map((p:any)=><a key={p.id} href={`/property/${p.id}`} className="rounded-full bg-white px-2 py-1 text-[11px] font-bold text-[#087A52] ring-1 ring-emerald-700/25">{p.name} · {p.priceFrom}</a>)}</div>}
        </div>)}
        {busy&&<p className="text-xs font-semibold text-slate-500">Vampiee is typing…</p>}
        {msgs.length<=1&&<div className="grid grid-cols-2 gap-1.5">{chips.map(c=><button key={c.value} onClick={()=>send(c.value)} className="min-h-9 rounded-full bg-white px-2 py-1 text-[11px] font-bold leading-tight text-[#0F2A44] ring-1 ring-slate-900/10">{c.label}</button>)}</div>}
        {leadOpen&&<form onSubmit={submitLead} className="space-y-1.5 rounded-2xl bg-white p-2.5 ring-1 ring-emerald-700/20">
          <p className="text-sm font-black text-[#0F2A44]">Get shortlist / brochure from Mark</p>
          <input required value={lead.name} onChange={e=>setLead({...lead,name:e.target.value})} placeholder="Your name *" autoComplete="name" className="min-h-10 w-full rounded-xl border px-3 text-base"/>
          <input required value={lead.whatsapp} onChange={e=>setLead({...lead,whatsapp:e.target.value})} placeholder="WhatsApp / phone + country code *" autoComplete="tel" inputMode="tel" className="min-h-10 w-full rounded-xl border px-3 text-base"/>
          <input required value={lead.budgetAED} onChange={e=>setLead({...lead,budgetAED:e.target.value})} placeholder="Budget AED *" inputMode="numeric" className="min-h-10 w-full rounded-xl border px-3 text-base"/>
          <select required value={lead.bookingTimeline} onChange={e=>setLead({...lead,bookingTimeline:e.target.value})} className="min-h-10 w-full rounded-xl border bg-white px-3 text-base" aria-label="Booking timeline"><option value="">When do you plan to book? *</option><option>Ready now</option><option>This month</option><option>1-3 months</option><option>3-6 months</option><option>Just researching</option></select>
          <select required value={lead.finance} onChange={e=>setLead({...lead,finance:e.target.value})} className="min-h-10 w-full rounded-xl border bg-white px-3 text-base" aria-label="Finance route"><option value="">Finance route *</option><option>Developer payment plan</option><option>Off-plan mortgage (max 50% during construction)</option><option>Handover mortgage</option><option>Full cash</option><option>Not sure — advise me</option></select>
          <select required value={lead.buyerType} onChange={e=>setLead({...lead,buyerType:e.target.value})} className="min-h-10 w-full rounded-xl border bg-white px-3 text-base" aria-label="Buyer type"><option value="">Buyer type *</option><option>Investment</option><option>End-use (to live in)</option><option>Holiday home</option><option>Golden Visa buyer</option></select>
          <select required value={lead.viewingIntent} onChange={e=>setLead({...lead,viewingIntent:e.target.value})} className="min-h-10 w-full rounded-xl border bg-white px-3 text-base" aria-label="Viewing preference"><option value="">Viewing preference *</option><option>Site visit / sales gallery</option><option>Zoom / video call with Mark</option><option>WhatsApp details first</option><option>Not yet — just researching</option></select>
          <p className="text-[11px] leading-tight text-slate-500">No obligation — price, availability, plan and viewing are subject to confirmation by Mark Stephen, Master Dubai Realtor.</p>
          <button className="min-h-10 w-full rounded-full bg-[#087A52] text-sm font-black text-white">Save — Mark replies on WhatsApp</button>
          {leadMsg&&<p className="text-xs font-semibold text-slate-600">{leadMsg}</p>}
        </form>}
        <div ref={endRef}/>
      </div>
      <div className="grid grid-cols-2 gap-1.5 border-t bg-white px-2.5 pt-1.5">
        <button onClick={()=>setLeadOpen(v=>!v)} className="min-h-10 rounded-full bg-emerald-50 px-2 text-[11px] font-black leading-tight text-[#087A52] ring-1 ring-emerald-700/25">Share WhatsApp / budget</button>
        <a href={waMark(`Hi Mark, Vampiee assisted me${projectName?` about ${projectName}`:''}. Please help me further.`)} target="_blank" rel="noreferrer" className="flex min-h-10 items-center justify-center gap-1 rounded-full bg-[#25D366] px-2 text-[11px] font-black text-white"><MessageCircle className="h-4 w-4"/> WhatsApp Mark</a>
      </div>
      <form onSubmit={e=>{e.preventDefault();send();}} className="flex gap-1.5 bg-white p-2">
        <input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask Vampiee…" aria-label="Ask Vampiee" className="min-h-10 min-w-0 flex-1 rounded-full border px-3 text-base outline-none focus:border-[#087A52]"/>
        <button disabled={busy||!input.trim()} aria-label="Send" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#087A52] text-white disabled:opacity-40"><Send className="h-5 w-5"/></button>
      </form>
      <p className="bg-white px-2 pb-1.5 text-center text-[10px] leading-tight text-slate-400">Indicative only — Mark confirms live details.</p>
    </div>}
  </>;
};
