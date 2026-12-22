import express from 'express';
import fs from 'fs';
import path from 'path';
import { requireAuth, requireSubscription } from './accounts';

/**
 * Live business news (positive/neutral only) + secondary listings sync.
 * News: public RSS (Google News queries for UAE business/real estate),
 * server-cached 30 min, negative topics filtered out. Headline/source/date/link only.
 * Secondary: Mark's Listings sync to server (public-safe fields only —
 * no tenant/landlord phone, Ejari, unit number) for public /secondary.
 */
const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
const LISTINGS_FILE = path.join(DATA_DIR, 'secondary-listings.json');

const QUERIES = [
  'UAE real estate business',
  'Dubai off-plan property launch developer',
  'UAE economy business investment',
  'Dubai property market sales',
];
const NEGATIVE = /\b(war|killed|kill|death|dead|died|attack|bomb|missile|terror|crime|murder|fraud|scam|arrest|jail|prison|crash|disaster|flood|fire|earthquake|bankrupt|collapse|layoff|layoffs|recession|crisis|conflict|violence|shooting|stab|robbery|theft|suicide|disease|outbreak|sanction)\b/i;
const BUSINESS = /\b(real estate|property|off-plan|offplan|developer|housing|villa|apartment|investment|economy|business|market|sales|launch|project|tourism|trade|bank|finance|golden visa|residency|construction|infrastructure)\b/i;

interface Item { title:string; source:string; date:string; link:string; topic:string }
let cache:{at:number;items:Item[]}|null=null;
const decode=(s:string)=>s.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").trim();
const tag=(xml:string,name:string)=>{const m=xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`,'i'));return m?decode(m[1]):'';};

async function fetchNews():Promise<Item[]>{
  if(cache&&Date.now()-cache.at<30*60_000)return cache.items;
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
  const items=all.slice(0,40);
  if(items.length)cache={at:Date.now(),items};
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

export function registerNewsRoutes(app:express.Express){
  app.get('/api/public/news',async(_req,res)=>{
    const items=await fetchNews();
    res.setHeader('Cache-Control','public, max-age=900');
    res.json({items,updatedAt:new Date(cache?.at||Date.now()).toISOString(),note:'Business & real-estate headlines, positive/neutral only.'});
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
