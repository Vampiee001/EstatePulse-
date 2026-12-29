import React, { useEffect, useState } from 'react';
import { Building2, ExternalLink, Newspaper, RefreshCw, Sparkles } from 'lucide-react';
import { PROJECTS, IMTIAZ_FOCUS_IDS } from './OffplanPortal';

export const PublicNav:React.FC<{active:string}>=({active})=>{
  const links=[['offplan','Off-Plan','/offplan'],['secondary','Secondary','/secondary'],['news','News','/news'],['guides','Guides','/guides'],['partners','Partners','/partners'],['bio','Bio','/agent/mark'],['book','Book','/book/mark']];
  return <nav aria-label="Main" className="border-t border-emerald-900/10 bg-white">
    <div className="ep-scroll mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-3 py-2 sm:px-4">
      {links.map(([k,label,href])=><a key={k} href={href} aria-current={active===k?'page':undefined} className={`min-h-11 shrink-0 rounded-full px-4 py-2.5 text-sm font-black ${active===k?'bg-[#087A52] text-white':'bg-[#FAF8F3] text-[#0F2A44] ring-1 ring-emerald-900/10'}`}>{label}</a>)}
      <a href="/login" className="ml-auto min-h-11 shrink-0 whitespace-nowrap rounded-full bg-[#0F2A44] px-5 py-2.5 text-sm font-black text-white">Broker Login</a>
    </div>
  </nav>;
};
const Shell=({active,children}:any)=><div className="ep-premium min-h-screen bg-[#F7F3EC] font-sans text-slate-800">
  <header className="sticky top-0 z-40 bg-white/95 shadow-sm backdrop-blur">
    <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-3 py-2.5 sm:px-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white"><Building2 className="h-5 w-5"/></span>
      <div className="leading-tight"><p className="font-bold text-slate-900">Master Dubai Realtor</p><p className="text-xs text-slate-500">Mark Stephen · Broker · UAE Property</p></div>
      <a href="https://wa.me/971585538382" target="_blank" rel="noreferrer" className="ml-auto min-h-11 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-black text-white">WhatsApp</a>
    </div>
    <PublicNav active={active}/>
  </header>
  <main className="mx-auto max-w-6xl px-3 pb-[calc(9.25rem+env(safe-area-inset-bottom))] pt-6 sm:px-4 sm:pb-14">{children}</main>
</div>;
const fmtDate=(d:string)=>{const t=Date.parse(d);return Number.isFinite(t)?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Dubai'}):'';};
const aedShort=(n:number)=>n>=1e9?`AED ${(n/1e9).toFixed(2)}B`:n>=1e6?`AED ${(n/1e6).toFixed(1)}M`:`AED ${Math.round(n).toLocaleString()}`;
const titleCase=(s:string)=>s.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());

export const NewsPage:React.FC=()=>{
  const [items,setItems]=useState<any[]>([]); const [topic,setTopic]=useState('All'); const [err,setErr]=useState('');
  const [updatedAt,setUpdatedAt]=useState(''); const [isToday,setIsToday]=useState(false); const [refreshing,setRefreshing]=useState(false);
  const [dld,setDld]=useState<any>(null); const [dldErr,setDldErr]=useState(false);
  const load=(force=false)=>{setRefreshing(true);
    fetch(`/api/public/dld-transactions${force?'?refresh=1':''}`).then(r=>r.json()).then(d=>{if(d.totalCount){setDld(d);setDldErr(false);}else setDldErr(true);}).catch(()=>setDldErr(true));
    fetch(`/api/public/news${force?'?refresh=1':''}`).then(r=>r.json()).then(d=>{setItems(d.items||[]);setUpdatedAt(d.updatedAt||'');setIsToday(Boolean(d.isToday));setErr('');}).catch(()=>setErr('News is updating — please check back shortly.')).finally(()=>setRefreshing(false));};
  useEffect(()=>{document.title='UAE Business & Real Estate News | Master Dubai Realtor';load();},[]);
  const topics=['All','Real Estate','Upcoming Projects','Golden Visa','Business'];
  const shown=items.filter(i=>topic==='All'||i.topic===topic);
  const upcoming=[...PROJECTS].filter(p=>p.inventoryStatus!=='Verify availability').sort((a,b)=>{const r=(x:typeof a)=>{const i=IMTIAZ_FOCUS_IDS.indexOf(x.id);return i===-1?99:i;};return r(a)-r(b)||Number(a.priceFrom.replace(/[^0-9]/g,''))-Number(b.priceFrom.replace(/[^0-9]/g,''));}).slice(0,6);
  return <Shell active="news">
    <h1 className="flex items-center gap-2 text-[28px] font-black text-[#0F2A44]"><Newspaper className="h-7 w-7 text-[#087A52]"/> Business News</h1>
    <p className="mt-1 max-w-2xl text-sm text-[#52606D]">UAE business & real-estate headlines only — positive and neutral updates, upcoming projects and market opportunities. No bad-news topics.</p>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-black text-[#087A52]">{updatedAt?(isToday?`Updated today · ${fmtDate(updatedAt)}`:`Updated ${fmtDate(updatedAt)}`):'Updating daily…'}</span>
      <button onClick={()=>load(true)} disabled={refreshing} className="flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#0F2A44] ring-1 ring-emerald-900/15 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${refreshing?'animate-spin':''}`}/>{refreshing?'Refreshing…':'Refresh'}</button>
      <span className="text-xs font-semibold text-slate-500">Fresh headlines every day (Dubai time)</span>
    </div>
    <section aria-label="DLD transactions" className="mt-6 rounded-3xl bg-[#0F2A44] p-4 text-white shadow-sm sm:p-5">
      <h2 className="text-xl font-black">DLD Transactions</h2>
      {dld?<>
        <p className="mt-1 text-xs font-semibold text-white/70">Registered sales · {fmtDate(dld.windowFrom)} – {fmtDate(dld.windowTo)} · {dld.isToday?'Updated today':`Updated ${fmtDate(dld.updatedAt)}`}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[['Latest day',fmtDate(dld.latestDay),`${dld.latestCount.toLocaleString()} sales`],['Latest day value',aedShort(dld.latestValue),'registered value'],['Last 7 days',`${dld.totalCount.toLocaleString()} sales`,aedShort(dld.totalValue)],['Off-plan share',`${Math.round(dld.offplan.count/dld.totalCount*100)}%`,`${dld.offplan.count.toLocaleString()} off-plan · ${dld.ready.count.toLocaleString()} ready`]].map(([l,v,s])=><div key={l} className="rounded-2xl bg-white/10 p-3"><p className="text-[11px] font-black uppercase text-emerald-200">{l}</p><p className="mt-1 text-lg font-black leading-tight">{v}</p><p className="text-xs font-semibold text-white/70">{s}</p></div>)}
        </div>
        <div className="mt-4">
          <div className="flex justify-between text-xs font-black"><span>Off-plan {aedShort(dld.offplan.value)}</span><span>Ready / secondary {aedShort(dld.ready.value)}</span></div>
          <div className="mt-1.5 flex h-3 overflow-hidden rounded-full bg-white/20"><div className="bg-emerald-400" style={{width:`${dld.offplan.value/(dld.offplan.value+dld.ready.value)*100}%`}}/><div className="bg-amber-300" style={{width:`${dld.ready.value/(dld.offplan.value+dld.ready.value)*100}%`}}/></div>
        </div>
        <p className="mt-4 text-xs font-black uppercase text-emerald-200">Top areas by sales (7 days)</p>
        <div className="mt-2 flex flex-wrap gap-2">{dld.topAreas.map((a:any)=><span key={a.area} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold">{titleCase(a.area)} · {a.count.toLocaleString()} · {aedShort(a.value)}</span>)}</div>
      </>:<p className="mt-2 text-sm font-semibold text-white/80">{dldErr?'DLD figures are updating — check the official source below.':'Loading DLD transactions…'}</p>}
      <p className="mt-4 text-xs leading-relaxed text-white/60">Source: Dubai Land Department open data, registered sales only (mortgages/gifts excluded); recent days can revise with late registrations. <a className="font-bold text-emerald-200 underline" href="https://dubailand.gov.ae/en/open-data/real-estate-data/" target="_blank" rel="noreferrer">DLD Real Estate Data</a> · <a className="font-bold text-emerald-200 underline" href="https://dubailand.gov.ae/en/eservices/dubai-rest" target="_blank" rel="noreferrer">Dubai REST</a></p>
    </section>
    <div className="ep-scroll -mx-3 mt-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">{topics.map(t=><button key={t} onClick={()=>setTopic(t)} className={`min-h-11 shrink-0 rounded-full px-4 py-2 text-sm font-bold ${topic===t?'bg-[#0F2A44] text-white':'bg-white text-slate-700 ring-1 ring-emerald-900/15'}`}>{t}</button>)}</div>
    {err&&<p className="mt-4 rounded-2xl bg-white p-4 font-semibold">{err}</p>}
    {!items.length&&!err&&<p className="mt-4 text-sm font-semibold text-slate-500">Loading latest headlines…</p>}
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map((i,idx)=><a key={idx} href={i.link} target="_blank" rel="noreferrer" className="flex flex-col rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
        <span className="w-fit rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black uppercase text-[#087A52]">{i.topic}</span>
        <span className="mt-2 font-bold leading-snug text-[#0F2A44]">{i.title}</span>
        <span className="mt-auto flex items-center gap-1 pt-3 text-xs font-semibold text-slate-500">{i.source} · {fmtDate(i.date)} <ExternalLink className="h-3.5 w-3.5"/></span>
      </a>)}
    </div>
    <h2 className="mt-10 flex items-center gap-2 text-2xl font-black text-[#0F2A44]"><Sparkles className="h-6 w-6 text-amber-500"/> Upcoming Projects</h2>
    <p className="mt-1 text-sm text-[#52606D]">New launches still selling — indicative prices, Mark confirms live inventory.</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {upcoming.map(p=><a key={p.id} href={`/property/${p.id}`} className="overflow-hidden rounded-3xl bg-white shadow-sm">
        <img src={p.photo} alt={`${p.name} in ${p.area}`} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="ep-img w-full"/>
        <div className="p-4"><p className="text-xs font-black uppercase text-[#087A52]">{p.area} · {p.emirate} · {p.inventoryStatus}</p>
        <p className="mt-1 font-black text-[#0F2A44]">{p.name}</p><p className="text-sm text-slate-600">From {p.priceFrom} · Plan {p.planLabel} · Handover {p.handoverLabel}</p></div>
      </a>)}
    </div>
  </Shell>;
};

export const SecondaryPage:React.FC=()=>{
  const [list,setList]=useState<any[]>([]); const [filter,setFilter]=useState('ALL'); const [loaded,setLoaded]=useState(false);
  useEffect(()=>{document.title='Secondary Market — Resale & Rent | Master Dubai Realtor';fetch('/api/public/secondary').then(r=>r.json()).then(d=>{setList(d.listings||[]);setLoaded(true);}).catch(()=>setLoaded(true));},[]);
  const shown=list.filter(p=>filter==='ALL'||p.dealType===filter||p.dealType==='BOTH');
  const aed=(n?:number)=>n?`AED ${n.toLocaleString()}`:'Price on enquiry';
  return <Shell active="secondary">
    <h1 className="text-[28px] font-black text-[#0F2A44]">Secondary Market</h1>
    <p className="mt-1 max-w-2xl text-sm text-[#52606D]">Ready resale and rental homes from Mark Stephen's listings. For new launches, see <a className="font-bold text-[#087A52] underline" href="/offplan">Off-Plan</a>. New to the process? Read the <a className="font-bold text-[#087A52] underline" href="/guide/renting">renting guide</a> or <a className="font-bold text-[#087A52] underline" href="/guide/buying-selling">buying &amp; selling guide (cash &amp; mortgage)</a>.</p>
    <div className="mt-4 flex gap-2">{[['ALL','All'],['FOR_SALE','For Sale'],['FOR_RENT','For Rent']].map(([v,l])=><button key={v} onClick={()=>setFilter(v)} className={`min-h-11 rounded-full px-4 py-2 text-sm font-bold ${filter===v?'bg-[#087A52] text-white':'bg-white ring-1 ring-emerald-900/15'}`}>{l}</button>)}</div>
    {loaded&&!shown.length&&<div className="mt-6 rounded-3xl bg-white p-6 text-center shadow-sm">
      <p className="font-black text-[#0F2A44]">Listings updating</p>
      <p className="mt-1 text-sm text-slate-600">Mark is adding resale & rental homes here. WhatsApp your area + budget for current options.</p>
      <a href="https://wa.me/971585538382?text=Hi%20Mark%2C%20please%20send%20secondary%20market%20options%20(resale%2Frent)%20in%20my%20budget." target="_blank" rel="noreferrer" className="mt-4 inline-block min-h-11 rounded-full bg-[#25D366] px-5 py-3 font-black text-white">WhatsApp Mark</a>
    </div>}
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map((p,i)=><article key={p.id||i} className="overflow-hidden rounded-3xl bg-white shadow-sm">
        {p.photos?.[0]?<img src={p.photos[0]} alt={p.title} loading="lazy" decoding="async" className="ep-img w-full"/>:<div className="ep-img flex w-full items-center justify-center bg-emerald-50 text-4xl">🏠</div>}
        <div className="p-4">
          <p className="flex flex-wrap gap-1.5">{(p.dealType!=='FOR_RENT')&&<span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-black text-amber-900">FOR SALE</span>}{(p.dealType!=='FOR_SALE')&&<span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-[#087A52]">FOR RENT</span>}</p>
          <h2 className="mt-2 font-black leading-snug text-[#0F2A44]">{p.title}</h2>
          <p className="text-sm text-slate-600">{[p.building,p.community,p.bedrooms,p.bathrooms&&`${p.bathrooms} bath`,p.sizeSqft&&`${p.sizeSqft.toLocaleString()} sq ft`].filter(Boolean).join(' · ')}</p>
          {p.dealType!=='FOR_RENT'&&<p className="mt-2 font-black text-[#0F2A44]">{aed(p.askingPriceAED)}</p>}
          {p.dealType!=='FOR_SALE'&&<p className="mt-1 font-black text-[#087A52]">{aed(p.annualRentAED)}/yr{p.chequesRequired?` · ${p.chequesRequired} cheques`:''}</p>}
          <p className="mt-1 text-xs font-semibold text-slate-500">{p.rentalStatus||p.occupancyStatus||p.saleStatus||''}</p>
          <a href={`https://wa.me/971585538382?text=${encodeURIComponent(`Hi Mark, I am interested in ${p.title} (${p.community}). Please share details and viewing time.`)}`} target="_blank" rel="noreferrer" className="mt-3 block min-h-11 rounded-full bg-[#087A52] py-3 text-center text-sm font-black text-white">WhatsApp Mark</a>
        </div>
      </article>)}
    </div>
  </Shell>;
};
