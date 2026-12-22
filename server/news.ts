import express from 'express';
import fs from 'fs';
import path from 'path';
import { requireAuth, requireSubscription } from './accounts';

/**
 * Live business news (positive/neutral only) + secondary listings sync.
 * News: public RSS (Google News queries for UAE business/real estate),
 * refreshed once per Asia/Dubai day (persisted cache) + manual refresh,
 * negative topics filtered out. Headline/source/date/link only.
 * Secondary: Mark's Listings sync to server (public-safe fields only —
 * no tenant/landlord phone, Ejari, unit number) for public /secondary.
 */
const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
const LISTINGS_FILE = path.join(DATA_DIR, 'secondary-listings.json');
const NEWS_CACHE_FILE = path.join(DATA_DIR, 'news-cache.json');

const QUERIES = [
  'UAE real estate business',
  'Dubai off-plan property launch developer',
  'UAE economy business investment',
  'Dubai property market sales',
];
const NEGATIVE = /\b(war|killed|kill|death|dead|died|attack|bomb|missile|terror|crime|murder|fraud|scam|arrest|jail|prison|crash|disaster|flood|fire|earthquake|bankrupt|collapse|layoff|layoffs|recession|crisis|conflict|violence|shooting|stab|robbery|theft|suicide|disease|outbreak|sanction)\b/i;
const BUSINESS = /\b(real estate|property|off-plan|offplan|developer|housing|villa|apartment|investment|economy|business|market|sales|launch|project|tourism|trade|bank|finance|golden visa|residency|construction|infrastructure)\b/i;

interface Item { title:string; source:string; date:string; link:string; topic:string }
interface NewsCache { at:number; day:string; items:Item[] }
const dubaiDay=(t=Date.now())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dubai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
let cache:NewsCache|null=(()=>{try{const c=JSON.parse(fs.readFileSync(NEWS_CACHE_FILE,'utf8'));return c&&Array.isArray(c.items)&&c.items.length?c:null;}catch{return null;}})();
function saveNewsCache(c:NewsCache){try{fs.mkdirSync(DATA_DIR,{recursive:true});const t=`${NEWS_CACHE_FILE}.tmp`;fs.writeFileSync(t,JSON.stringify(c),{mode:0o600});fs.renameSync(t,NEWS_CACHE_FILE);}catch{/* in-memory cache still serves */}}
const decode=(s:string)=>s.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").trim();
const tag=(xml:string,name:string)=>{const m=xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`,'i'));return m?decode(m[1]):'';};

async function fetchNews(force=false):Promise<Item[]>{
  const today=dubaiDay();
  // Daily refresh: serve today's persisted cache; first request on a new
  // Asia/Dubai day (or a manual refresh, max once a minute) refetches.
  if(cache&&cache.day===today&&(!force||Date.now()-cache.at<60_000))return cache.items;
  const all:Item[]=[]; const seen=new Set<string>();
  await Promise.all(QUERIES.map(async q=>{
    try{
      const url=`https://news.google.com/rss/search?q=${encodeURIComponent(q+' when:7d')}&hl=en-AE&gl=AE&ceid=AE:en`;
      const r=await fetch(url,{headers:{'User-Agent':'EstatePulse/1.0'},signal:AbortSignal.timeout(8000)});
      if(!r.ok)return; const xml=await r.text();
      for(const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){
        const rawTitle=tag(m[1],'title'); const link=tag(m[1],'link'); const date=tag(m[1],'pubDate');
        const source=tag(m[1],'source')||'News';
        const title=rawTitle.replace(new RegExp(`\\s*-\\s*${source.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}\\s*$`),'').trim();
        if(!title||!link||seen.has(title.toLowerCase()))continue;
        if(NEGATIVE.test(title)||!BUSINESS.test(title))continue;
        seen.add(title.toLowerCase());
        const topic=/off-plan|offplan|launch|developer|project/i.test(title)?'Upcoming Projects':/golden visa|residency/i.test(title)?'Golden Visa':/real estate|property|housing|villa|apartment/i.test(title)?'Real Estate':'Business';
        all.push({title,source,date,link,topic});
      }
    }catch{/* feed down — others still serve */}
  }));
  all.sort((a,b)=>Date.parse(b.date||'')-Date.parse(a.date||''));
  // Prefer the last 3 days so the daily page stays fresh; top up with
  // older headlines only if a quiet news day leaves too few.
  const cutoff=Date.now()-3*24*60*60_000;
  const fresh=all.filter(i=>Date.parse(i.date||'')>=cutoff);
  const items=(fresh.length>=12?fresh:all).slice(0,40);
  if(items.length){cache={at:Date.now(),day:today,items};saveNewsCache(cache);}
  return items.length?items:(cache?.items||[]);
}

/* Secondary listings sync */
type Store=Record<string,any[]>;
const loadListings=():Store=>{try{return JSON.parse(fs.readFileSync(LISTINGS_FILE,'utf8'));}catch{return{};}};
function saveListings(s:Store){fs.mkdirSync(DATA_DIR,{recursive:true});const t=`${LISTINGS_FILE}.tmp`;fs.writeFileSync(t,JSON.stringify(s,null,2),{mode:0o600});fs.renameSync(t,LISTINGS_FILE);}
const clean=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
const num=(v:unknown)=>{const n=Number(v);return Number.isFinite(n)&&n>0?Math.round(n):undefined;};
function publicListing(p:any){
  return {
    id:clean(p?.id,80), title:clean(p?.title,160), building:clean(p?.building,120), community:clean(p?.community,120),
    propertyType:clean(p?.propertyType,40), bedrooms:clean(p?.bedrooms,40), bathrooms:num(p?.bathrooms), sizeSqft:num(p?.sizeSqft),
    dealType:['FOR_RENT','FOR_SALE','BOTH'].includes(p?.dealType)?p.dealType:'FOR_RENT',
    askingPriceAED:num(p?.askingPriceAED), annualRentAED:num(p?.annualRentAED), chequesRequired:num(p?.chequesRequired),
    rentalStatus:clean(p?.rentalStatus,60), occupancyStatus:clean(p?.occupancyStatus,60), saleStatus:clean(p?.saleStatus,40),
    serviceChargesAED:num(p?.serviceChargesAED), exclusive:Boolean(p?.exclusive),
    amenities:Array.isArray(p?.amenities)?p.amenities.slice(0,12).map((a:any)=>clean(a,60)).filter(Boolean):[],
    photos:Array.isArray(p?.photos)?p.photos.slice(0,10).filter((x:any)=>typeof x==='string'&&x.length<500).map((x:string)=>x):[],
    notes:clean(p?.notes,600),
  };
}
function ownerId():string|undefined{
  const email=(process.env.LEAD_INTAKE_OWNER_EMAIL||'').toLowerCase(); if(!email)return undefined;
  try{const users=JSON.parse(fs.readFileSync(path.join(DATA_DIR,'users.json'),'utf8'));return (Array.isArray(users)?users:[]).find((u:any)=>String(u.email).toLowerCase()===email)?.id;}catch{return undefined;}
}

/* DLD transactions — official Dubai Land Department open-data gateway.
 * Sales group only (mortgages/gifts excluded, so values are registered
 * sale values). Aggregated server-side, cached once per Asia/Dubai day
 * on disk + manual refresh. No numbers are shown if DLD is unreachable
 * and no cache exists. */
const DLD_CACHE_FILE = path.join(DATA_DIR, 'dld-cache.json');
interface DldSummary {
  at:number; day:string; windowFrom:string; windowTo:string;
  latestDay:string; latestCount:number; latestValue:number;
  totalCount:number; totalValue:number;
  offplan:{count:number;value:number}; ready:{count:number;value:number};
  topAreas:{area:string;count:number;value:number}[];
  daily:{date:string;count:number;value:number}[];
}
let dldCache:DldSummary|null=(()=>{try{const c=JSON.parse(fs.readFileSync(DLD_CACHE_FILE,'utf8'));return c&&c.totalCount?c:null;}catch{return null;}})();
const isoDay=(t:number)=>dubaiDay(t);
const dldDate=(iso:string)=>{const[y,m,d]=iso.split('-');return `${m}/${d}/${y}`;};
async function fetchDld(force=false):Promise<DldSummary|null>{
  const today=dubaiDay();
  if(dldCache&&dldCache.day===today&&(!force||Date.now()-dldCache.at<60_000))return dldCache;
  const to=isoDay(Date.now()-24*60*60_000);            // yesterday: latest complete day
  const from=isoDay(Date.now()-7*24*60*60_000);        // last 7 complete days
  try{
    const r=await fetch('https://gateway.dubailand.gov.ae/open-data/transactions',{
      method:'POST',
      headers:{'Content-Type':'application/json',Accept:'application/json',Origin:'https://dubailand.gov.ae',Referer:'https://dubailand.gov.ae/','User-Agent':'Mozilla/5.0 EstatePulse/1.0'},
      body:JSON.stringify({P_FROM_DATE:dldDate(from),P_TO_DATE:dldDate(to),P_GROUP_ID:'1',P_IS_OFFPLAN:'',P_IS_FREE_HOLD:'',P_AREA_ID:'',P_USAGE_ID:'',P_PROP_TYPE_ID:'',P_SORT:'TRANSACTION_NUMBER_ASC',P_TAKE:'8000',P_SKIP:'0'}),
      signal:AbortSignal.timeout(60_000),
    });
    if(!r.ok)throw new Error(String(r.status));
    const rows:any[]=(await r.json())?.response?.result||[];
    const sales=rows.filter(x=>x.GROUP_EN==='Sales'&&String(x.INSTANCE_DATE||'').slice(0,10)>=from&&String(x.INSTANCE_DATE||'').slice(0,10)<=to);
    if(!sales.length)throw new Error('no rows');
    const sum=(list:any[])=>({count:list.length,value:Math.round(list.reduce((s,x)=>s+(Number(x.TRANS_VALUE)||0),0))});
    const byDay=new Map<string,any[]>(); const byArea=new Map<string,any[]>();
    for(const x of sales){
      const d=String(x.INSTANCE_DATE).slice(0,10);
      byDay.set(d,[...(byDay.get(d)||[]),x]);
      const a=String(x.AREA_EN||'Dubai').trim();
      byArea.set(a,[...(byArea.get(a)||[]),x]);
    }
    const daily=[...byDay.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,list])=>({date,...sum(list)}));
    const latest=daily[daily.length-1];
    const total=sum(sales);
    dldCache={
      at:Date.now(),day:today,windowFrom:from,windowTo:to,
      latestDay:latest.date,latestCount:latest.count,latestValue:latest.value,
      totalCount:total.count,totalValue:total.value,
      offplan:sum(sales.filter(x=>x.IS_OFFPLAN)),ready:sum(sales.filter(x=>!x.IS_OFFPLAN)),
      topAreas:[...byArea.entries()].map(([area,list])=>({area,...sum(list)})).sort((a,b)=>b.count-a.count).slice(0,5),
      daily,
    };
    try{fs.mkdirSync(DATA_DIR,{recursive:true});const t=`${DLD_CACHE_FILE}.tmp`;fs.writeFileSync(t,JSON.stringify(dldCache),{mode:0o600});fs.renameSync(t,DLD_CACHE_FILE);}catch{/* memory cache serves */}
    return dldCache;
  }catch{return dldCache;}
}

export function registerNewsRoutes(app:express.Express){
  app.get('/api/public/dld-transactions',async(req,res)=>{
    const dld=await fetchDld(req.query.refresh==='1');
    res.setHeader('Cache-Control','public, max-age=300');
    if(!dld)return res.status(503).json({error:'DLD data is updating — please check back shortly.',source:'Dubai Land Department open data',sourceUrl:'https://dubailand.gov.ae/en/open-data/real-estate-data/',restUrl:'https://dubailand.gov.ae/en/eservices/dubai-rest'});
    res.json({...dld,updatedAt:new Date(dld.at).toISOString(),isToday:dld.day===dubaiDay(),timezone:'Asia/Dubai',
      source:'Dubai Land Department (DLD) open data — registered sales only, mortgages/gifts excluded. Late registrations can revise recent days.',
      sourceUrl:'https://dubailand.gov.ae/en/open-data/real-estate-data/',restUrl:'https://dubailand.gov.ae/en/eservices/dubai-rest'});
  });
  app.get('/api/public/news',async(req,res)=>{
    const items=await fetchNews(req.query.refresh==='1');
    const today=dubaiDay();
    res.setHeader('Cache-Control','public, max-age=300');
    res.json({items,updatedAt:new Date(cache?.at||Date.now()).toISOString(),updatedDay:cache?.day||today,isToday:(cache?.day||today)===today,timezone:'Asia/Dubai',note:'Updated daily. Business & real-estate headlines, positive/neutral only.'});
  });
  const auth=[requireAuth,requireSubscription(false)] as const;
  app.put('/api/my-listings',...auth,(req,res)=>{
    const raw=Array.isArray(req.body?.listings)?req.body.listings.slice(0,300):[];
    const listings=raw.map(publicListing).filter((p:any)=>p.title);
    const store=loadListings(); store[req.user!.id]=listings; saveListings(store);
    res.json({ok:true,count:listings.length});
  });
  app.get('/api/public/secondary',(_req,res)=>{
    const store=loadListings(); const oid=ownerId();
    const listings=oid?(store[oid]||[]):(Object.values(store)[0]||[]);
    res.json({listings});
  });
}
