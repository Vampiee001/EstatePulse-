import React, { useEffect, useRef, useState } from 'react';
import { Copy, Download, FileText, Trash2, Upload } from 'lucide-react';
import { PROJECTS } from './OffplanPortal';

async function api(path:string,init?:RequestInit){const r=await fetch(path,{headers:{'Content-Type':'application/json'},...init});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||`Failed (${r.status})`);return d;}
export const BrochuresSection:React.FC=()=>{
  const [list,setList]=useState<any[]>([]); const [projectId,setProjectId]=useState(PROJECTS[0]?.id||'');
  const [file,setFile]=useState<File|null>(null); const [busy,setBusy]=useState(false); const [msg,setMsg]=useState(''); const [drag,setDrag]=useState(false);
  const inputRef=useRef<HTMLInputElement>(null);
  const load=()=>api('/api/brochures').then(d=>setList(d.brochures||[])).catch(e=>setMsg(e.message));
  useEffect(()=>{load();},[]);
  const project=PROJECTS.find(p=>p.id===projectId);
  const existing=list.find(b=>b.projectId===projectId);
  const pick=(f:File|undefined)=>{ if(!f)return; if(f.type!=='application/pdf'&&!f.name.toLowerCase().endsWith('.pdf')){setMsg('Please choose a PDF brochure.');return;} if(f.size>20_000_000){setMsg('Brochure must be under 20MB.');return;} setFile(f); setMsg(''); };
  const upload=async()=>{
    if(!file||!project)return; setBusy(true); setMsg('Uploading brochure…');
    try{
      const dataUrl=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file);});
      await api('/api/brochures',{method:'POST',body:JSON.stringify({projectId,projectName:project.name,fileName:file.name,title:`${project.name} brochure`,dataUrl})});
      setFile(null); setMsg(`✅ Brochure live for ${project.name}. Clients can download it on the project page.`); load();
    }catch(e:any){setMsg(e.message);}finally{setBusy(false);}
  };
  const remove=async(b:any)=>{ if(!confirm(`Remove brochure for ${b.projectName}?`))return; await api(`/api/brochures/${b.id}`,{method:'DELETE'}); load(); };
  return <div className="space-y-4">
    <div className="rounded-3xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
      <h3 className="flex items-center gap-2 font-bold text-white"><FileText className="h-5 w-5 text-amber-400"/> Developer brochures</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-400">Paste/upload the developer brochure here: pick the project, choose the PDF, tap Upload. Clients then see <strong className="text-slate-200">Download Brochure</strong> on the off-plan detail, property page and sales offer. If no brochure is uploaded, clients see <strong className="text-slate-200">Request Brochure</strong> on WhatsApp.</p>
      <label className="mt-4 block text-xs font-bold uppercase text-slate-400">Project</label>
      <select value={projectId} onChange={e=>setProjectId(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-base text-white">
        {PROJECTS.map(p=><option key={p.id} value={p.id}>{p.name} — {p.area} ({p.inventoryStatus}){list.some(b=>b.projectId===p.id)?' · brochure ✓':''}</option>)}
      </select>
      {existing&&<p className="mt-2 text-sm font-semibold text-emerald-300">Current: {existing.fileName} · {(existing.size/1048576).toFixed(1)}MB — uploading replaces it.</p>}
      <div onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);pick(e.dataTransfer.files?.[0]);}}
        onClick={()=>inputRef.current?.click()} role="button" tabIndex={0} aria-label="Upload PDF brochure"
        className={`mt-3 flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-5 text-center ${drag?'border-amber-400 bg-amber-950/40':'border-slate-700 bg-slate-950'}`}>
        <Upload className="h-8 w-8 text-amber-400"/>
        <p className="mt-2 font-bold text-white">{file?file.name:'Tap to choose developer PDF'}</p>
        <p className="text-xs text-slate-400">{file?`${(file.size/1048576).toFixed(1)}MB · ready to upload`:'or drag & drop · PDF only · max 20MB'}</p>
        <input ref={inputRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={e=>pick(e.target.files?.[0])}/>
      </div>
      {msg&&<p className="mt-3 text-sm font-semibold text-slate-200">{msg}</p>}
      <button disabled={!file||busy} onClick={upload} className="mt-3 min-h-12 w-full rounded-2xl bg-amber-500 font-bold text-white disabled:opacity-40">{busy?'Uploading…':existing?'Replace brochure':'Upload brochure'}</button>
    </div>
    <div className="rounded-3xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
      <h3 className="font-bold text-white">Uploaded brochures ({list.length})</h3>
      {!list.length&&<p className="mt-2 text-sm text-slate-400">None yet. Upload the first developer PDF above.</p>}
      <div className="mt-3 space-y-2">{list.map(b=><div key={b.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-950 p-3">
        <div className="min-w-0 flex-1"><p className="truncate font-bold text-white">{b.projectName}</p><p className="truncate text-xs text-slate-400">{b.fileName} · {(b.size/1048576).toFixed(1)}MB</p></div>
        <a href={b.url} download className="flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-700 px-3 text-xs font-bold text-white"><Download className="h-4 w-4"/> Download</a>
        <button onClick={()=>navigator.clipboard?.writeText(`${window.location.origin}${b.url}`)} className="flex min-h-11 items-center gap-1.5 rounded-full border border-slate-700 px-3 text-xs font-bold text-slate-200"><Copy className="h-4 w-4"/> Copy link</button>
        <button onClick={()=>remove(b)} aria-label={`Remove ${b.projectName} brochure`} className="flex h-11 w-11 items-center justify-center rounded-full border border-rose-800 text-rose-300"><Trash2 className="h-4 w-4"/></button>
      </div>)}</div>
    </div>
  </div>;
};
