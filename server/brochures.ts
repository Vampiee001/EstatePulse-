import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { requireAuth, requireSubscription } from './accounts';
import { GoogleGenAI } from '@google/genai';
import { loadProjects, type SeoProject } from './seo';
import { VAMPIEE_KNOWLEDGE } from './vampiee-knowledge';
import { DATA_DIR, readJsonStore, writeJsonStore } from './storage';
import { r2Enabled, r2Put, r2Get, r2Delete } from './objectstore';

/**
 * Brochures: Mark uploads developer PDF per project (private manager).
 * Clients download via unguessable public link; no source mention.
 * Files DATA_DIR/brochures/<uuid>.pdf, index DATA_DIR/brochures.json.
 * Also Vampiee public AI assistant chat (Gemini if key, smart fallback).
 */
const DIR = path.join(DATA_DIR, 'brochures');
export interface Brochure { id:string; userId:string; projectId:string; projectName:string; title:string; fileName:string; size:number; uploadedAt:string }
function load(): Brochure[] { const d=readJsonStore<any>('brochures-index',[]); return Array.isArray(d)?d:[]; }
function save(list: Brochure[]) { writeJsonStore('brochures-index', list); }
const clean=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
function ownerId(): string|undefined {
  const email=(process.env.LEAD_INTAKE_OWNER_EMAIL||'').toLowerCase(); if(!email) return undefined;
  const users=readJsonStore<any>('users',[]); return (Array.isArray(users)?users:[]).find((u:any)=>String(u.email).toLowerCase()===email)?.id;
}
const pub=(b:Brochure)=>({projectId:b.projectId,projectName:b.projectName,title:b.title,size:b.size,uploadedAt:b.uploadedAt,url:`/api/public/brochures/${b.id}.pdf`});

export function registerBrochureRoutes(app: express.Express) {
  const auth=[requireAuth,requireSubscription(false)] as const;
  app.get('/api/brochures',...auth,(req,res)=>res.json({brochures:load().filter(b=>b.userId===req.user!.id).map(b=>({...pub(b),id:b.id,fileName:b.fileName}))}));
  // Larger JSON limit just for PDF upload (base64). Registered before global parser in server.ts.
  app.post('/api/brochures',express.json({limit:'28mb'}),...auth,async(req,res)=>{
    const projectId=clean(req.body?.projectId,80).toLowerCase().replace(/[^a-z0-9-]/g,'-');
    const projectName=clean(req.body?.projectName,160);
    const fileName=clean(req.body?.fileName,180)||'brochure.pdf';
    if(!projectId||!projectName) return res.status(400).json({error:'Pick a project first.'});
    const m=/^data:application\/pdf;base64,([A-Za-z0-9+/=\s]+)$/.exec(String(req.body?.dataUrl||''));
    if(!m) return res.status(400).json({error:'Upload a PDF brochure.'});
    const buf=Buffer.from(m[1].replace(/\s/g,''),'base64');
    if(!buf.length||buf.length>20_000_000) return res.status(400).json({error:'Brochure must be under 20MB.'});
    if(buf.subarray(0,5).toString()!=='%PDF-') return res.status(400).json({error:'That file is not a valid PDF.'});
    const list=load(); const old=list.find(b=>b.userId===req.user!.id&&b.projectId===projectId);
    const b:Brochure={id:crypto.randomUUID(),userId:req.user!.id,projectId,projectName,title:clean(req.body?.title,160)||`${projectName} brochure`,fileName,size:buf.length,uploadedAt:new Date().toISOString()};
    if(r2Enabled()){
      try{ await r2Put(`brochures/${b.id}.pdf`,buf,'application/pdf'); }
      catch{ return res.status(502).json({error:'Brochure storage is unavailable right now. Please retry.'}); }
      if(old){ r2Delete(`brochures/${old.id}.pdf`).catch(()=>{}); try{fs.unlinkSync(path.join(DIR,`${old.id}.pdf`));}catch{} }
    } else {
      if(old){ try{fs.unlinkSync(path.join(DIR,`${old.id}.pdf`));}catch{} }
      fs.mkdirSync(DIR,{recursive:true}); fs.writeFileSync(path.join(DIR,`${b.id}.pdf`),buf,{mode:0o644});
    }
    save([b,...list.filter(x=>!(x.userId===b.userId&&x.projectId===projectId))]);
    res.status(201).json({brochure:{...pub(b),id:b.id,fileName:b.fileName}});
  });
  app.delete('/api/brochures/:id',...auth,(req,res)=>{
    const list=load(); const b=list.find(x=>x.id===req.params.id&&x.userId===req.user!.id);
    if(!b) return res.status(404).json({error:'Brochure not found.'});
    try{fs.unlinkSync(path.join(DIR,`${b.id}.pdf`));}catch{}
    if(r2Enabled()) r2Delete(`brochures/${b.id}.pdf`).catch(()=>{});
    save(list.filter(x=>x.id!==b.id)); res.json({ok:true});
  });
  app.get('/api/public/brochures',(_req,res)=>{
    const oid=ownerId(); const list=load().filter(b=>!oid||b.userId===oid);
    const byProject:Record<string,ReturnType<typeof pub>>={}; for(const b of list) if(!byProject[b.projectId]) byProject[b.projectId]=pub(b);
    res.json({brochures:byProject});
  });
  app.get('/api/public/brochures/:file',async(req,res)=>{
    const id=path.basename(req.params.file).replace(/\.pdf$/,'');
    if(!/^[a-f0-9-]{36}$/.test(id)) return res.status(404).end();
    const b=load().find(x=>x.id===id); const file=path.join(DIR,`${id}.pdf`);
    if(!b) return res.status(404).end();
    res.setHeader('Content-Type','application/pdf');
    res.setHeader('Content-Disposition',`attachment; filename="${(b.projectName+' brochure.pdf').replace(/[^a-zA-Z0-9 ._-]/g,'')}"`);
    res.setHeader('Cache-Control','public, max-age=86400');
    if(r2Enabled()){
      try{ const buf=await r2Get(`brochures/${id}.pdf`); if(buf) return res.send(buf); }catch{ /* fall through to disk */ }
    }
    if(!fs.existsSync(file)) return res.status(404).end();
    fs.createReadStream(file).pipe(res);
  });
}

/* ---------------- Vampiee AI assistant (public) ---------------- */
const hits=new Map<string,number[]>();
function budgetOf(text:string):number{
  const t=text.toLowerCase().replace(/,/g,'');
  const m=t.match(/(\d+(?:\.\d+)?)\s*(m|million|k|thousand)?/);
  if(!m) return 0; let n=parseFloat(m[1]); if(m[2]==='m'||m[2]==='million')n*=1e6; else if(m[2])n*=1e3; else if(n<10000)n*=1000;
  return n>=100000?n:0;
}
function matchProjects(projects:SeoProject[],text:string,projectId:string):SeoProject[]{
  const t=text.toLowerCase();
  const scored=projects.map(p=>{
    let s=p.id===projectId?100:0;
    for(const w of [p.name,p.developer,p.area,p.emirate]) if(w&&t.includes(w.toLowerCase()))s+=20;
    for(const w of p.name.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>3)) if(t.includes(w))s+=4;
    if(/golden visa|visa/.test(t)&&p.goldenVisa)s+=15;
    if(p.inventoryStatus==='Available')s+=2;
    return {p,s};
  }).filter(x=>x.s>2).sort((a,b)=>b.s-a.s);
  const budget=budgetOf(text);
  if(budget&&/budget|under|below|max|up to|afford|aed|dirham/.test(t)){
    const within=projects.filter(p=>p.priceAED&&p.priceAED<=budget).sort((a,b)=>(a.inventoryStatus==='Available'?0:1)-(b.inventoryStatus==='Available'?0:1)||a.priceAED-b.priceAED);
    if(within.length)return within.slice(0,4);
  }
  return scored.slice(0,4).map(x=>x.p);
}
const line=(p:SeoProject)=>`• ${p.name} (${p.area}, ${p.emirate}) — from ${p.priceFrom} indicative, plan ${p.planLabel}, handover ${p.handoverLabel}, ${p.inventoryStatus}.`;
function fallback(projects:SeoProject[],text:string,projectId:string){
  const t=text.toLowerCase(); const found=matchProjects(projects,text,projectId);
  if(/kerala|wayanad|kallat/.test(t))return{reply:'Kerala/Wayanad property is separate from Mark’s UAE off-plan portal. Share your name + WhatsApp below and Mark Stephen will help you directly. What budget and timeline are you thinking?',projects:[] as SeoProject[]};
  if(/limestone|mining|tonnes|tons|mou|quarry/.test(t))return{reply:'For limestone/mining, Mark handles it personally — I cannot quote here. Please share: company, specification, volume/tonnes, destination, timeline, and your WhatsApp. Mark will follow up.',projects:[] as SeoProject[]};
  if(/company|work for|agency|brokerage/.test(t))return{reply:'I assist Mark Stephen, Master Dubai Realtor — a Dubai broker (@masterdubairealtor). Personal branding, direct WhatsApp +971 58 553 8382. How can I help: off-plan, secondary, or booking?',projects:found};
  if(/guarantee|guaranteed|roi|return|yield|rental income/.test(t))return{reply:'No guaranteed ROI — returns depend on project, price, rent and market. Mark can share indicative numbers and confirm live terms before you decide. What budget and area are you considering?',projects:found};
  if(/secondary|resale|ready|rent|lease|tenant/.test(t))return{reply:'For resale and rent, see Mark’s Secondary page: /secondary — or tell me area, beds, budget and move-in date, share WhatsApp below, and Mark will shortlist. Off-plan is separate on /offplan.',projects:[] as SeoProject[]};
  if(/app|website|estatepulse|memory to melody|build|software|ai hub/.test(t))return{reply:'Mark also builds apps/websites with AI — EstatePulse (this site/CRM) is live, Memory to Melody is his music app to publish later. For property help, tell me your budget/area and I will shortlist; or WhatsApp Mark.',projects:found};
  if(/available|availability|final price|best price|discount|still there/.test(t))return{reply:'Prices shown are indicative and units move fast — Mark confirms live availability and final price before booking. Share your name + WhatsApp below (and budget) and he will confirm for you.',projects:found};
  if(/who are you|your name|vampiee|mark stephen|about mark/.test(t))return{reply:'I’m Vampiee, Mark Stephen’s AI assistant. Mark is Master Dubai Realtor, a Dubai broker for UAE off-plan + secondary. Ask me projects under your budget, Golden Visa, payment plans, brochure, or book Zoom at /book/mark.',projects:found};
  if(/brochure|pdf|floor ?plan/.test(t)){
    const p=found[0]; return {reply:p?`For ${p.name}, tap Download Brochure on the project page if Mark has uploaded it — or Request Brochure and Mark will send the developer brochure on WhatsApp. Share your name + WhatsApp below and I'll save your request.`:'Tell me the project name and I will point you to its brochure. You can also share name + WhatsApp below and Mark will send it.',projects:found};
  }
  if(/golden visa|visa|residency/.test(t)){
    const gv=projects.filter(p=>p.goldenVisa&&p.priceAED>=2000000&&p.inventoryStatus==='Available').sort((a,b)=>a.priceAED-b.priceAED).slice(0,4);
    return {reply:`Golden Visa: property AED 2M+ can qualify for 10-year residency, including approved off-plan (Oqood), subject to DLD/GDRFA approval. Options now:\n${gv.map(line).join('\n')}\nWhat is your budget and WhatsApp? Mark will confirm live units.`,projects:gv};
  }
  if(/mortgage|loan|finance|bank/.test(t))return{reply:'Off-plan mortgage: bank-approved projects only, max 50% LTV during construction (usually after ~50% paid). At handover, ready-property limits may apply. Developer payment plans are separate. Tell me your budget/down payment and Mark will check the right route.',projects:found};
  if(/payment|plan|down ?payment|installment|instalment/.test(t)){
    const list=found.length?found:projects.filter(p=>p.inventoryStatus==='Available').sort((a,b)=>a.priceAED-b.priceAED).slice(0,4);
    return{reply:`Payment plans vary by project — examples:\n${list.map(line).join('\n')}\nPrices/plans are indicative; Mark confirms live terms before booking. What budget works for you?`,projects:list};
  }
  if(/book|meeting|zoom|visit|call|appointment/.test(t))return{reply:'You can book a meeting, site visit or Zoom at /book/mark — pick a time (Dubai time) and Mark confirms. Or WhatsApp Mark directly. Share name + WhatsApp below and I will save your request too.',projects:found};
  if(found.length)return{reply:`Here are matching projects with inventory:\n${found.map(line).join('\n')}\nPrices are indicative — Mark confirms live availability. Share your budget + WhatsApp below for a shortlist, or ask me about payment plan / Golden Visa / brochure.`,projects:found};
  return{reply:'I am Vampiee, Mark Stephen’s AI assistant. Ask me about UAE off-plan projects, budgets, payment plans, Golden Visa, brochures, or booking a meeting/Zoom. Example: “Projects under AED 1M” or “Golden Visa options”.',projects:[] as SeoProject[]};
}
export function registerVampieeRoutes(app:express.Express,root:string){
  app.post('/api/public/vampiee-chat',async(req,res)=>{
    const ip=req.ip||'unknown'; const now=Date.now();
    const h=(hits.get(ip)||[]).filter(t=>now-t<60_000);
    if(h.length>=20)return res.status(429).json({error:'Too many messages. Please wait a minute or WhatsApp Mark.'});
    h.push(now); hits.set(ip,h);
    const message=clean(req.body?.message,800); const projectId=clean(req.body?.projectId,80);
    if(!message)return res.status(400).json({error:'Type a question for Vampiee.'});
    const projects=loadProjects(root);
    const fb=fallback(projects,message,projectId);
    let reply=fb.reply; let usedAi=false;
    if(process.env.GEMINI_API_KEY){
      try{
        const ai=new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY});
        const ctx=(fb.projects.length?fb.projects:projects.filter(p=>p.inventoryStatus==='Available').slice(0,8)).map(line).join('\n');
        const history=Array.isArray(req.body?.history)?req.body.history.slice(-6).map((m:any)=>`${m.sender==='user'?'Client':'Vampiee'}: ${clean(m.text,300)}`).join('\n'):'';
        const prompt=`${VAMPIEE_KNOWLEDGE}\nAnswer in under 120 words. Use ONLY these project facts for project specifics.\nProjects:\n${ctx}\n${history}\nClient: ${message}`;
        for(const model of [...new Set([process.env.GEMINI_MODEL||'gemini-flash-latest','gemini-flash-latest','gemini-2.5-flash'])]){
          try{ const r=await ai.models.generateContent({model,contents:prompt}); if(r.text?.trim()){reply=r.text.trim().slice(0,1500);usedAi=true;break;} }catch{/* next */}
        }
      }catch{/* fallback */}
    }
    res.json({reply,usedAi,projects:fb.projects.map(p=>({id:p.id,name:p.name,area:p.area,emirate:p.emirate,priceFrom:p.priceFrom,inventoryStatus:p.inventoryStatus}))});
  });
}
