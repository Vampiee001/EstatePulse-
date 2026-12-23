import React, { useEffect, useMemo, useState } from 'react';
import { Megaphone, Copy, Check, Save, Plus, Trash2, RefreshCw, ShieldCheck, ExternalLink, MessageCircle } from 'lucide-react';
import { PROJECTS, IMTIAZ_FOCUS_IDS, cleanCredit, type Project } from './OffplanPortal';

/**
 * Campaigns tab: build a complete Meta campaign plan inside EstatePulse —
 * project, objective, audience, budget, ad copy, creative preview, UTM
 * landing link, WhatsApp link, compliance checklist and copy-ready
 * Ads Manager setup steps. Planning/tracking only: saving or marking a
 * campaign "live" here never publishes anything and never spends money.
 * Direct one-tap publishing later needs Meta Marketing API access
 * (developer app, Business Manager/ad-account permission, Page/Instagram
 * assets, securely stored token, app review) + explicit approval.
 */

type Objective = 'leads' | 'whatsapp' | 'traffic';
type Status = 'draft' | 'paused' | 'live';
interface AdCopy { headline: string; primaryText: string; cta: string }
interface Campaign {
  id?: string; name: string; projectId: string; projectName: string;
  objective: Objective; audiencePreset: 'uae' | 'nri' | 'both';
  ageMin: number; ageMax: number; locations: string; interests: string;
  budgetPerDay: number; days: number; adCopies: AdCopy[];
  checklist: Record<string, boolean>; status: Status;
  createdAt?: string; updatedAt?: string;
}

const OBJECTIVES: { key: Objective; label: string; meta: string }[] = [
  { key: 'leads', label: 'Leads', meta: 'Meta objective: Leads (website / instant form)' },
  { key: 'whatsapp', label: 'WhatsApp', meta: 'Meta objective: Engagement → Messages (WhatsApp)' },
  { key: 'traffic', label: 'Traffic', meta: 'Meta objective: Traffic (website visits)' },
];
const AUDIENCES = [
  { key: 'uae' as const, label: 'UAE residents', locations: 'United Arab Emirates (Dubai, Abu Dhabi, Sharjah)', interests: 'Dubai property, Property Finder, Bayut, Emaar, DAMAC' },
  { key: 'nri' as const, label: 'NRI / overseas', locations: 'India (Kerala, Mumbai, Delhi), Philippines, United Kingdom', interests: 'Dubai real estate investment, Golden Visa, NRI investment, Binghatti' },
  { key: 'both' as const, label: 'UAE + NRI', locations: 'UAE + India (Kerala, Mumbai, Delhi), Philippines', interests: 'Dubai property investment, Golden Visa, Property Finder, Bayut' },
];
const CHECKLIST: [string, string][] = [
  ['permit', 'Trakheesi / advertising permit checked where applicable (Dubai adverts)'],
  ['authorisation', 'Brokerage / developer authorisation to market this project confirmed'],
  ['priceVerified', 'Latest price + availability verified with developer (ad says “indicative”)'],
  ['imageRights', 'Image rights OK — developer marketing image, credit kept'],
  ['privacy', 'Privacy / consent: lead form + WhatsApp follow-up wording approved'],
  ['housingRules', 'Meta housing-ad rules checked (no discriminatory targeting/copy)'],
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'campaign';
const aed = (n: number) => `AED ${n.toLocaleString()}`;

function makeCopies(p: Project, objective: Objective): AdCopy[] {
  const cta = objective === 'whatsapp' ? 'Send WhatsApp Message' : objective === 'traffic' ? 'Learn More' : 'Get Offer';
  const gv = p.goldenVisa ? ' Golden Visa options from AED 2M+ (subject to DLD/GDRFA rules).' : '';
  return [
    {
      headline: `${p.area} off-plan from ${p.priceFrom.replace('AED ', 'AED ')}`,
      primaryText: `${p.name} in ${p.area}, ${p.emirate} — indicative prices from ${p.priceFrom}, payment plan ${p.planLabel}, handover ${p.handoverLabel}.${gv} Message Mark, Master Dubai Realtor, for live availability and the right unit for your budget. Prices indicative, subject to developer confirmation.`,
      cta,
    },
    {
      headline: `Don't book before you check availability`,
      primaryText: `${p.usp}. ${p.highlights[0] || ''} ${p.bedsLabel} homes, plan ${p.planLabel}, handover ${p.handoverLabel}. Tap to check current availability — no obligation, personal reply from Mark Stephen, Master Dubai Realtor.`,
      cta,
    },
    {
      headline: `${p.developer} · ${p.area} · ${p.inventoryStatus}`,
      primaryText: `Now selling: ${p.name} (${p.area}). From ${p.priceFrom} indicative · ${p.planLabel} · handover ${p.handoverLabel}.${gv} Shortlist → confirm live unit → book with developer. WhatsApp Mark for details.`,
      cta,
    },
  ];
}

function blankCampaign(p: Project): Campaign {
  return {
    name: `${p.name.split(' by ')[0]} — Meta test`,
    projectId: p.id, projectName: p.name,
    objective: 'leads', audiencePreset: 'both', ageMin: 28, ageMax: 55,
    locations: AUDIENCES[2].locations, interests: AUDIENCES[2].interests,
    budgetPerDay: 50, days: 7,
    adCopies: makeCopies(p, 'leads'),
    checklist: {}, status: 'draft',
  };
}

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
}

export const CampaignsSection: React.FC = () => {
  const sorted = useMemo(() => [...PROJECTS].sort((a, b) => {
    const r = (x: Project) => { const i = IMTIAZ_FOCUS_IDS.indexOf(x.id); return i === -1 ? 99 : i; };
    return r(a) - r(b) || (a.inventoryStatus === 'Available' ? 0 : 1) - (b.inventoryStatus === 'Available' ? 0 : 1);
  }), []);
  const [saved, setSaved] = useState<Campaign[]>([]);
  const [form, setForm] = useState<Campaign>(() => blankCampaign(sorted[0]));
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    api('/api/campaigns').then((d) => setSaved(d.campaigns || [])).catch((e) => setError(e.message));
  }, []);

  const project = PROJECTS.find((p) => p.id === form.projectId) || sorted[0];
  const total = form.budgetPerDay * form.days;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://estatepulse-uh8m.onrender.com';
  const landingUrl = `${origin}/offplan?project=${project.id}&utm_source=meta&utm_medium=cpc&utm_campaign=${slug(form.name)}`;
  const whatsappUrl = `https://wa.me/971585538382?text=${encodeURIComponent(`Hi Mark, I'm interested in ${project.name} (${project.area}). Please share live availability and prices.`)}`;
  const checklistDone = CHECKLIST.filter(([k]) => form.checklist[k]).length;

  const set = (patch: Partial<Campaign>) => setForm((f) => ({ ...f, ...patch }));
  const pickProject = (id: string) => {
    const p = PROJECTS.find((x) => x.id === id) || sorted[0];
    setForm((f) => ({ ...f, projectId: p.id, projectName: p.name, adCopies: makeCopies(p, f.objective) }));
  };
  const pickAudience = (key: Campaign['audiencePreset']) => {
    const a = AUDIENCES.find((x) => x.key === key)!;
    set({ audiencePreset: key, locations: a.locations, interests: a.interests });
  };
  const doCopy = async (key: string, text: string) => {
    await copyText(text); setCopied(key); setTimeout(() => setCopied(null), 2000);
  };

  const setupSteps = [
    `META ADS MANAGER SETUP — ${form.name}`,
    `1. Create campaign → ${OBJECTIVES.find((o) => o.key === form.objective)?.meta}. Name it exactly: ${form.name}`,
    `2. Ad set: locations ${form.locations}; age ${form.ageMin}–${form.ageMax}; interests: ${form.interests}. (Housing ads: keep targeting compliant — no discriminatory narrowing.)`,
    `3. Budget: ${aed(form.budgetPerDay)}/day for ${form.days} days (total test ${aed(total)}). Kill/pause if no qualified lead by AED 150 spend; scale the winner.`,
    `4. Placements: Advantage+ (Facebook + Instagram Feed/Reels/Stories).`,
    `5. Ad creative: use the project image (developer marketing image — download from the preview / project page). Add each ad copy variant below as a separate ad.`,
    ...form.adCopies.map((c, i) => `   Ad ${i + 1} headline: ${c.headline}\n   Primary text: ${c.primaryText}\n   CTA button: ${c.cta}`),
    form.objective === 'whatsapp'
      ? `6. Destination: WhatsApp number +971 58 553 8382 with prefilled message about ${project.name}.`
      : `6. Website URL: ${landingUrl}`,
    `7. Before publishing: finish the compliance checklist in EstatePulse (${checklistDone}/${CHECKLIST.length} done) — permit, authorisation, live price/availability, image rights.`,
    `8. Leads land in EstatePulse Pipeline (UTM campaign name is saved in lead notes). Reply same day; qualify budget/timeline/finance before submitting to developer.`,
  ].join('\n');

  const save = async () => {
    setBusy(true); setError(null); setMsg(null);
    try {
      const payload = { ...form, projectName: project.name };
      const d = form.id
        ? await api(`/api/campaigns/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await api('/api/campaigns', { method: 'POST', body: JSON.stringify(payload) });
      setForm(d.campaign);
      setSaved((prev) => [d.campaign, ...prev.filter((c) => c.id !== d.campaign.id)]);
      setMsg(`Saved as ${d.campaign.status}. Tracking only — nothing published, no money spent.`);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!form.id || !window.confirm(`Delete campaign plan “${form.name}”?`)) return;
    setBusy(true); setError(null);
    try {
      await api(`/api/campaigns/${form.id}`, { method: 'DELETE' });
      setSaved((prev) => prev.filter((c) => c.id !== form.id));
      setForm(blankCampaign(sorted[0])); setMsg('Campaign plan deleted.');
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  const inputCls = 'min-h-11 w-full rounded-xl border border-white/10 bg-[#0B1220] px-3 py-2.5 text-base text-white placeholder:text-slate-500 outline-none focus:border-emerald-500';
  const labelCls = 'mb-1 block text-xs font-semibold text-slate-400';
  const chip = (active: boolean) => `min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${active ? 'bg-emerald-600 text-white' : 'border border-white/15 text-slate-300'}`;

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-base font-bold text-white"><Megaphone className="h-5 w-5 text-emerald-400" /> Campaigns — Meta plan builder</h3>
        <p className="mt-1 text-sm text-slate-400">
          Pick a project, audience and budget — EstatePulse writes the ad copy, landing link and Ads Manager
          setup steps. <strong className="text-slate-200">Planning only: nothing is published and no money is spent from here.</strong>{' '}
          Direct one-tap publishing later needs Meta Marketing API access (developer app, Business Manager /
          ad-account permission, Page &amp; Instagram assets, secure token, app review) plus your explicit approval.
        </p>
        {saved.length > 0 && (
          <div className="ep-scroll mt-4 flex gap-2 overflow-x-auto pb-1">
            <button onClick={() => setForm(blankCampaign(sorted[0]))} className={chip(!form.id)}>
              <span className="inline-flex items-center gap-1"><Plus className="h-4 w-4" /> New plan</span>
            </button>
            {saved.map((c) => (
              <button key={c.id} onClick={() => setForm(c)} className={chip(form.id === c.id)}>
                {c.name} · {c.status}
              </button>
            ))}
          </div>
        )}
        {msg && <p className="mt-3 rounded-xl bg-emerald-950/60 px-3 py-2 text-sm text-emerald-300">{msg}</p>}
        {error && <p className="mt-3 rounded-xl bg-rose-950/60 px-3 py-2 text-sm text-rose-300">{error}</p>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <section className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
            <h4 className="mb-3 text-sm font-bold text-white">1 · Project &amp; objective</h4>
            <label className="block"><span className={labelCls}>Campaign name</span>
              <input className={inputCls} value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
            <label className="mt-3 block"><span className={labelCls}>Project (inventory first)</span>
              <select className={inputCls} value={form.projectId} onChange={(e) => pickProject(e.target.value)}>
                {sorted.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.area} · {p.priceFrom} ({p.inventoryStatus})</option>)}
              </select></label>
            <div className="ep-scroll mt-3 flex gap-2 overflow-x-auto pb-1">
              {OBJECTIVES.map((o) => (
                <button key={o.key} onClick={() => set({ objective: o.key, adCopies: makeCopies(project, o.key) })} className={chip(form.objective === o.key)}>{o.label}</button>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">{OBJECTIVES.find((o) => o.key === form.objective)?.meta}</p>
          </section>

          <section className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
            <h4 className="mb-3 text-sm font-bold text-white">2 · Audience &amp; budget</h4>
            <div className="ep-scroll flex gap-2 overflow-x-auto pb-1">
              {AUDIENCES.map((a) => (
                <button key={a.key} onClick={() => pickAudience(a.key)} className={chip(form.audiencePreset === a.key)}>{a.label}</button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="block"><span className={labelCls}>Age from</span>
                <input type="number" min={18} max={65} className={inputCls} value={form.ageMin}
                  onChange={(e) => set({ ageMin: Number(e.target.value) || 18 })} /></label>
              <label className="block"><span className={labelCls}>Age to</span>
                <input type="number" min={18} max={65} className={inputCls} value={form.ageMax}
                  onChange={(e) => set({ ageMax: Number(e.target.value) || 65 })} /></label>
              <label className="block"><span className={labelCls}>Budget / day (AED)</span>
                <input type="number" min={10} step={10} className={inputCls} value={form.budgetPerDay}
                  onChange={(e) => set({ budgetPerDay: Number(e.target.value) || 10 })} /></label>
              <label className="block"><span className={labelCls}>Days</span>
                <input type="number" min={1} max={90} className={inputCls} value={form.days}
                  onChange={(e) => set({ days: Number(e.target.value) || 1 })} /></label>
            </div>
            <p className="mt-3 rounded-xl bg-emerald-950/50 px-3 py-2 text-sm font-bold text-emerald-300">
              Total test budget: {aed(total)} <span className="font-medium text-emerald-400">({aed(form.budgetPerDay)}/day × {form.days} days — kill if no qualified lead by AED 150)</span>
            </p>
            <label className="mt-3 block"><span className={labelCls}>Locations</span>
              <input className={inputCls} value={form.locations} onChange={(e) => set({ locations: e.target.value })} /></label>
            <label className="mt-3 block"><span className={labelCls}>Interests</span>
              <input className={inputCls} value={form.interests} onChange={(e) => set({ interests: e.target.value })} /></label>
          </section>

          <section className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-white">3 · Ad copy variants</h4>
              <button onClick={() => set({ adCopies: makeCopies(project, form.objective) })}
                className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-3.5 text-[13px] font-semibold text-slate-200">
                <RefreshCw className="h-4 w-4" /> Regenerate
              </button>
            </div>
            <div className="space-y-4">
              {form.adCopies.map((c, i) => (
                <div key={i} className="rounded-2xl border border-white/10 bg-[#0B1220] p-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Ad {i + 1}</p>
                  <input aria-label={`Ad ${i + 1} headline`} className={inputCls} value={c.headline}
                    onChange={(e) => set({ adCopies: form.adCopies.map((x, j) => j === i ? { ...x, headline: e.target.value } : x) })} />
                  <textarea aria-label={`Ad ${i + 1} primary text`} rows={4} className={`${inputCls} mt-2`} value={c.primaryText}
                    onChange={(e) => set({ adCopies: form.adCopies.map((x, j) => j === i ? { ...x, primaryText: e.target.value } : x) })} />
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input aria-label={`Ad ${i + 1} CTA`} className="min-h-11 w-44 rounded-xl border border-white/10 bg-[#111B2E] px-3 text-base text-white outline-none focus:border-emerald-500" value={c.cta}
                      onChange={(e) => set({ adCopies: form.adCopies.map((x, j) => j === i ? { ...x, cta: e.target.value } : x) })} />
                    <button onClick={() => doCopy(`ad${i}`, `${c.primaryText}\n\nHeadline: ${c.headline}\nCTA: ${c.cta}`)}
                      className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200">
                      {copied === `ad${i}` ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copy ad {i + 1}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">Copy uses indicative price/plan/handover only — no ROI promises, no guaranteed availability. Verify live details before publishing.</p>
          </section>
        </div>

        <div className="space-y-4">
          <section className="overflow-hidden rounded-3xl border border-white/10 bg-[#111B2E]">
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-800">
              <img src={project.photo} alt={`${project.name}, ${project.area}`} loading="lazy" decoding="async"
                className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold uppercase text-white">{project.emirate}</span>
              {project.goldenVisa && <span className="absolute right-3 top-3 rounded-full bg-amber-300 px-2.5 py-1 text-[11px] font-black uppercase text-amber-900">{project.gvLabel || 'Golden Visa AED 2M+'}</span>}
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-400">{project.area} · {project.inventoryStatus}</p>
              <h4 className="mt-1 text-lg font-extrabold leading-snug text-white">{form.adCopies[0]?.headline}</h4>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{form.adCopies[0]?.primaryText}</p>
              <p className="mt-2 text-xs text-slate-500">{cleanCredit(project.photoCredit)} · From {project.priceFrom} indicative · {project.planLabel} · Handover {project.handoverLabel}</p>
              <span className="mt-3 inline-flex min-h-11 items-center rounded-full bg-emerald-600 px-5 text-sm font-bold text-white">{form.adCopies[0]?.cta}</span>
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
            <h4 className="mb-3 text-sm font-bold text-white">4 · Links (leads tracked in Pipeline)</h4>
            <label className="block"><span className={labelCls}>Landing URL with UTM</span>
              <input readOnly className={inputCls} value={landingUrl} onFocus={(e) => e.target.select()} /></label>
            <div className="mt-2 flex flex-wrap gap-2">
              <button onClick={() => doCopy('url', landingUrl)} className="flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-sm font-bold text-white">
                {copied === 'url' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copy landing URL
              </button>
              <a href={landingUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200">
                <ExternalLink className="h-4 w-4" /> Preview page
              </a>
              <button onClick={() => doCopy('wa', whatsappUrl)} className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200">
                {copied === 'wa' ? <Check className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />} Copy WhatsApp link
              </button>
            </div>
            <p className="mt-2 break-all text-xs text-slate-500">WhatsApp: {whatsappUrl}</p>
          </section>

          <section className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
            <h4 className="mb-1 flex items-center gap-2 text-sm font-bold text-white"><ShieldCheck className="h-4 w-4 text-emerald-400" /> 5 · Compliance checklist</h4>
            <p className="mb-3 text-xs text-slate-500">{checklistDone}/{CHECKLIST.length} done — finish before publishing in Meta.</p>
            <div className="space-y-1">
              {CHECKLIST.map(([key, label]) => (
                <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-sm text-slate-200">
                  <input type="checkbox" checked={Boolean(form.checklist[key])} className="h-5 w-5 shrink-0 accent-emerald-600"
                    onChange={(e) => set({ checklist: { ...form.checklist, [key]: e.target.checked } })} />
                  <span className={form.checklist[key] ? 'line-through opacity-60' : ''}>{label}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
            <h4 className="mb-3 text-sm font-bold text-white">6 · Meta Ads Manager setup steps</h4>
            <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-white/10 bg-[#0B1220] p-3 text-[13px] leading-relaxed text-slate-200">{setupSteps}</pre>
            <button onClick={() => doCopy('setup', setupSteps)} className="mt-3 flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-600 px-5 text-sm font-bold text-white">
              {copied === 'setup' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copy full setup pack
            </button>
          </section>
        </div>
      </div>

      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex flex-wrap items-center gap-2 rounded-3xl border border-white/10 bg-[#111B2E]/95 p-3 backdrop-blur md:bottom-4">
        <div className="flex gap-1.5" role="group" aria-label="Campaign status (tracking only)">
          {(['draft', 'paused', 'live'] as Status[]).map((s) => (
            <button key={s} onClick={() => set({ status: s })}
              className={`min-h-11 rounded-full px-3.5 text-[13px] font-bold capitalize ${form.status === s ? 'bg-[#C99B3F] text-[#0B1220]' : 'border border-white/15 text-slate-300'}`}>{s}</button>
          ))}
        </div>
        <button onClick={save} disabled={busy} className="flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-600 px-5 text-sm font-bold text-white disabled:opacity-40">
          <Save className="h-4 w-4" /> {busy ? 'Saving…' : form.id ? 'Save plan' : 'Save campaign plan'}
        </button>
        {form.id && (
          <button onClick={remove} disabled={busy} className="flex min-h-11 items-center gap-1.5 rounded-full border border-rose-500/40 px-4 text-sm font-semibold text-rose-300 disabled:opacity-40">
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        )}
        <span className="text-xs text-slate-500">Status is tracking only — “live” here does not publish or spend.</span>
      </div>
    </div>
  );
};
