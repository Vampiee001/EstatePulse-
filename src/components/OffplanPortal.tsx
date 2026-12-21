import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2, CheckCircle2, ChevronDown, Copy, MapPin, MessageCircle,
  Share2, ShieldCheck, Sparkles, X,
} from 'lucide-react';

/**
 * Public UAE off-plan portal (Master Dubai Realtor), served at /offplan by
 * the same EstatePulse service — no login. Enquiries POST to
 * /api/public/offplan-enquiry and land in Mark's Pipeline.
 * Prices/permits/ROI/handover dates are never invented: price and details
 * are on enquiry, photos are indicative.
 */

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1400&q=80`;
const HERO = img('1512453979798-5ea266f8880c'); // Dubai skyline / Burj Khalifa sunset

interface Project {
  id: string; name: string; emirate: string; area: string; photo: string;
  usp: string; highlights: string[]; goldenVisa: boolean;
  beds: number[]; budgetBands: string[]; planStyles: string[]; handover: string[];
}

const PROJECTS: Project[] = [
  {
    id: 'dubai-marina-launch', name: 'Dubai Marina New Launch — Register Interest',
    emirate: 'Dubai', area: 'Dubai Marina', photo: img('1518684079-3c830dcef090'),
    usp: 'Waterfront living in Dubai’s most in-demand rental district',
    highlights: ['Marina promenade, beach and tram on your doorstep', 'Strong tenant demand from professionals and holiday lets', 'Register early for launch allocation and best stacks'],
    goldenVisa: true, beds: [1, 2, 3], budgetBands: ['1-2m', '2m+'],
    planStyles: ['Construction-linked', 'Post-handover'], handover: ['2-3 years', '3+ years'],
  },
  {
    id: 'arjan-launch', name: 'Arjan New Launch — Register Interest',
    emirate: 'Dubai', area: 'Arjan', photo: img('1545324418-cc1a3fa10c00'),
    usp: 'Entry-price off-plan in a fast-growing family community',
    highlights: ['Near Dubai Miracle Garden and major schools', 'Flexible payment plans usually offered at launch', 'Good first investment or end-use starter home'],
    goldenVisa: false, beds: [0, 1, 2], budgetBands: ['under-1m', '1-2m'],
    planStyles: ['Construction-linked', '1% monthly style', 'Post-handover'], handover: ['1-2 years', '2-3 years'],
  },
  {
    id: 'downtown-launch', name: 'Downtown Dubai New Launch — Register Interest',
    emirate: 'Dubai', area: 'Downtown Dubai', photo: img('1512453979798-5ea266f8880c'),
    usp: 'Burj Khalifa district — trophy address, Golden Visa territory',
    highlights: ['Walk to Dubai Mall and the fountains', 'Premium resale and rental positioning', 'Units at AED 2M+ can support Golden Visa applications'],
    goldenVisa: true, beds: [1, 2, 3], budgetBands: ['2m+'],
    planStyles: ['Construction-linked'], handover: ['3+ years'],
  },
  {
    id: 'dubai-south-launch', name: 'Dubai South New Launch — Register Interest',
    emirate: 'Dubai', area: 'Dubai South', photo: img('1541888946425-d81bb19240f5'),
    usp: 'Airport-city growth story at early-cycle prices',
    highlights: ['Next to Al Maktoum International Airport expansion', 'Expo City legacy community nearby', 'Lower entry point than central Dubai'],
    goldenVisa: false, beds: [0, 1, 2, 3], budgetBands: ['under-1m', '1-2m'],
    planStyles: ['Construction-linked', '1% monthly style', 'Post-handover'], handover: ['2-3 years', '3+ years'],
  },
  {
    id: 'yas-island-launch', name: 'Yas Island, Abu Dhabi — Register Interest',
    emirate: 'Abu Dhabi', area: 'Yas Island', photo: img('1512632578888-169bbbc64f33'),
    usp: 'Entertainment-island living with Abu Dhabi stability',
    highlights: ['Theme parks, marina, mall and F1 circuit nearby', 'Popular with families and holiday-let investors', 'Abu Dhabi freehold zones for expat buyers'],
    goldenVisa: true, beds: [1, 2, 3], budgetBands: ['1-2m', '2m+'],
    planStyles: ['Construction-linked', 'Post-handover'], handover: ['2-3 years', '3+ years'],
  },
  {
    id: 'saadiyat-launch', name: 'Saadiyat Island, Abu Dhabi — Register Interest',
    emirate: 'Abu Dhabi', area: 'Saadiyat Island', photo: img('1600596542815-ffad4c1539a9'),
    usp: 'Cultural-district beachfront — Louvre Abu Dhabi neighbourhood',
    highlights: ['Natural beach and museum district', 'Premium, low-density master community', 'Strong long-term capital story'],
    goldenVisa: true, beds: [2, 3], budgetBands: ['2m+'],
    planStyles: ['Construction-linked'], handover: ['3+ years'],
  },
  {
    id: 'aljada-sharjah-launch', name: 'Aljada, Sharjah — Register Interest',
    emirate: 'Sharjah', area: 'Aljada', photo: img('1486406146926-c627a92ad1ab'),
    usp: 'Sharjah’s flagship mega-community, Dubai-border convenience',
    highlights: ['Master-planned community with retail and parks', 'More space per dirham than Dubai', 'Popular with families working in Dubai'],
    goldenVisa: false, beds: [0, 1, 2, 3], budgetBands: ['under-1m', '1-2m'],
    planStyles: ['Construction-linked', 'Post-handover'], handover: ['1-2 years', '2-3 years'],
  },
  {
    id: 'maryam-island-launch', name: 'Maryam Island, Sharjah — Register Interest',
    emirate: 'Sharjah', area: 'Maryam Island', photo: img('1522708323590-d24dbb6b0267'),
    usp: 'Waterfront island living in the heart of Sharjah',
    highlights: ['Beachfront promenade and marina views', 'Waterfront units without Dubai waterfront prices', 'Freehold for all nationalities in this zone'],
    goldenVisa: false, beds: [0, 1, 2], budgetBands: ['under-1m', '1-2m'],
    planStyles: ['Construction-linked', 'Post-handover'], handover: ['1-2 years', '2-3 years'],
  },
  {
    id: 'al-marjan-rak-launch', name: 'Al Marjan Island, Ras Al Khaimah — Register Interest',
    emirate: 'Ras Al Khaimah', area: 'Al Marjan Island', photo: img('1600585154340-be6161a56a0c'),
    usp: 'Resort-island off-plan beside the upcoming Wynn resort',
    highlights: ['Beachfront island with major resort investment', 'Holiday-let and second-home demand', 'Earlier price cycle than Dubai beachfront'],
    goldenVisa: true, beds: [0, 1, 2, 3], budgetBands: ['under-1m', '1-2m', '2m+'],
    planStyles: ['Construction-linked', 'Post-handover'], handover: ['2-3 years', '3+ years'],
  },
  {
    id: 'mina-alarab-rak-launch', name: 'Mina Al Arab, Ras Al Khaimah — Register Interest',
    emirate: 'Ras Al Khaimah', area: 'Mina Al Arab', photo: img('1460317442991-0ec209397118'),
    usp: 'Lagoon-and-beach community living, relaxed pace',
    highlights: ['Beaches, lagoons and nature reserve setting', 'Family villas and apartments in one community', 'Good value versus Dubai coastal areas'],
    goldenVisa: false, beds: [1, 2, 3], budgetBands: ['under-1m', '1-2m'],
    planStyles: ['Construction-linked'], handover: ['1-2 years', '2-3 years'],
  },
];

const EMIRATES = ['All UAE', 'Dubai', 'Abu Dhabi', 'Sharjah', 'Ras Al Khaimah'];
const BUDGETS = [
  { value: '', label: 'Any budget' },
  { value: 'under-1m', label: 'Under AED 1M' },
  { value: '1-2m', label: 'AED 1M – 2M' },
  { value: '2m+', label: 'AED 2M+ (Golden Visa)' },
];
const bedLabel = (b: number) => (b === 0 ? 'Studio' : `${b} BR`);

const inputCls = 'w-full rounded-xl border border-emerald-900/15 bg-white px-3.5 py-3 text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20';
const labelCls = 'mb-1 block text-[13px] font-semibold text-slate-700';

export function OffplanPortal() {
  const [emirate, setEmirate] = useState('All UAE');
  const [area, setArea] = useState('');
  const [budget, setBudget] = useState('');
  const [beds, setBeds] = useState('');
  const [plan, setPlan] = useState('');
  const [handover, setHandover] = useState('');
  const [detail, setDetail] = useState<Project | null>(null);
  const [selected, setSelected] = useState<Project | null>(null);
  const [copied, setCopied] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState({
    name: '', whatsapp: '', budgetAED: '', downPayment: '', paymentPlan: '',
    handoverTimeline: '', purpose: '', finance: '', goldenVisa: '',
    bookingTimeline: '', message: '', website: '',
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ acknowledgement: string; questions: string[]; priority: string } | null>(null);

  useEffect(() => {
    document.title = 'UAE Off-Plan Properties — Master Dubai Realtor';
    document.body.style.backgroundColor = '#F4F7F5';
  }, []);

  const areas = useMemo(
    () => [...new Set(PROJECTS.filter((p) => emirate === 'All UAE' || p.emirate === emirate).map((p) => p.area))],
    [emirate],
  );
  const filtered = PROJECTS.filter((p) =>
    (emirate === 'All UAE' || p.emirate === emirate) &&
    (!area || p.area === area) &&
    (!budget || p.budgetBands.includes(budget)) &&
    (!beds || p.beds.includes(Number(beds))) &&
    (!plan || p.planStyles.includes(plan)) &&
    (!handover || p.handover.includes(handover)),
  );

  const portalUrl = typeof window !== 'undefined' ? `${window.location.origin}/offplan` : '/offplan';
  const shareText = 'UAE off-plan properties — Dubai, Abu Dhabi, Sharjah & Ras Al Khaimah. Register your interest with Mark, Master Dubai Realtor:';
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(portalUrl); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { window.prompt('Copy this link:', portalUrl); }
  };

  const enquire = (p: Project | null) => {
    setSelected(p); setDetail(null); setResult(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setSending(true);
    try {
      const res = await fetch('/api/public/offplan-enquiry', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          project: selected?.name || 'UAE off-plan (general enquiry)',
          emirate: selected?.emirate, area: selected?.area,
          beds: beds || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send your enquiry. Please try again.');
      setResult(data);
    } catch (err: any) {
      setError(err.message || 'Could not send your enquiry. Please try again.');
    } finally { setSending(false); }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="min-h-screen bg-[#F4F7F5] font-sans text-slate-800">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white"><Building2 className="h-5 w-5" /></span>
            <div className="leading-tight">
              <p className="font-bold text-slate-900">Master Dubai Realtor</p>
              <p className="text-xs text-slate-500">Mark Stephen · Broker · UAE Off-Plan</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={copyLink} className="flex items-center gap-1.5 rounded-full border border-emerald-700/30 px-3 py-2 text-[13px] font-semibold text-emerald-800">
              <Copy className="h-4 w-4" />{copied ? 'Copied!' : 'Copy link'}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${portalUrl}`)}`} target="_blank" rel="noreferrer"
              className="flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-2 text-[13px] font-semibold text-white">
              <Share2 className="h-4 w-4" />Share
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <img src={HERO} alt="Dubai skyline at sunset" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/20" />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> UAE Off-Plan · New Launches
          </span>
          <h1 className="mt-4 max-w-2xl text-4xl font-black leading-tight text-white sm:text-5xl">
            Own tomorrow’s address, at today’s launch price.
          </h1>
          <p className="mt-3 max-w-xl text-[15px] text-white/90">
            Dubai, Abu Dhabi, Sharjah &amp; Ras Al Khaimah off-plan — register your interest and
            Mark will confirm price, payment plan and availability for you personally.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {EMIRATES.slice(1).map((e) => (
              <button key={e} onClick={() => { setEmirate(e); setArea(''); document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' }); }}
                className="rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-900 shadow">
                {e}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Filters */}
      <section id="projects" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-8">
        <h2 className="text-2xl font-black text-slate-900">Off-plan collections</h2>
        <p className="mt-1 text-sm text-slate-500">Price &amp; details on enquiry — confirmed by Mark before you book. Photos are indicative of the area.</p>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {EMIRATES.map((e) => (
            <button key={e} onClick={() => { setEmirate(e); setArea(''); }}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${emirate === e ? 'bg-emerald-700 text-white' : 'bg-white text-slate-700 border border-emerald-900/15'}`}>
              {e}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <select aria-label="Area" value={area} onChange={(e) => setArea(e.target.value)} className={inputCls}>
            <option value="">All areas</option>{areas.map((a) => <option key={a}>{a}</option>)}
          </select>
          <select aria-label="Budget" value={budget} onChange={(e) => setBudget(e.target.value)} className={inputCls}>
            {BUDGETS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select>
          <select aria-label="Bedrooms" value={beds} onChange={(e) => setBeds(e.target.value)} className={inputCls}>
            <option value="">Any beds</option><option value="0">Studio</option><option value="1">1 BR</option><option value="2">2 BR</option><option value="3">3 BR</option>
          </select>
          <select aria-label="Payment plan" value={plan} onChange={(e) => setPlan(e.target.value)} className={inputCls}>
            <option value="">Any payment plan</option><option>Construction-linked</option><option>1% monthly style</option><option>Post-handover</option>
          </select>
          <select aria-label="Handover" value={handover} onChange={(e) => setHandover(e.target.value)} className={inputCls}>
            <option value="">Any handover</option><option>1-2 years</option><option>2-3 years</option><option>3+ years</option>
          </select>
        </div>

        {/* Cards */}
        {filtered.length === 0 && (
          <div className="mt-8 rounded-3xl bg-white p-8 text-center text-slate-500">
            No collections match those filters yet — <button className="font-bold text-emerald-700 underline" onClick={() => enquire(null)}>register your requirement</button> and Mark will source it.
          </div>
        )}
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <article key={p.id} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-emerald-900/10">
              <button onClick={() => setDetail(p)} className="relative block w-full text-left">
                <img src={p.photo} alt={p.area} loading="lazy" className="h-52 w-full object-cover" />
                <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur">{p.emirate}</span>
                {p.goldenVisa && (
                  <span className="absolute right-3 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-amber-950">Golden Visa</span>
                )}
              </button>
              <div className="p-5">
                <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-emerald-700"><MapPin className="h-3.5 w-3.5" />{p.area}</p>
                <h3 className="mt-1 text-lg font-black leading-snug text-slate-900">{p.name}</h3>
                <p className="mt-1.5 text-sm font-semibold text-emerald-800">{p.usp}</p>
                <ul className="mt-3 space-y-1.5">
                  {p.highlights.map((h) => (
                    <li key={h} className="flex gap-2 text-[13px] text-slate-600"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{h}</li>
                  ))}
                </ul>
                <p className="mt-3 text-[13px] text-slate-500">{p.beds.map(bedLabel).join(' · ')} · Price on enquiry</p>
                <div className="mt-4 flex gap-2">
                  <button onClick={() => enquire(p)} className="flex-1 rounded-full bg-emerald-700 py-3 text-sm font-bold text-white">Book / Enquire</button>
                  <button onClick={() => setDetail(p)} className="rounded-full border border-emerald-700/30 px-4 py-3 text-sm font-bold text-emerald-800">Details</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Golden Visa + finance rules */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl bg-emerald-900 p-6 text-white">
            <h3 className="flex items-center gap-2 text-xl font-black"><ShieldCheck className="h-5 w-5 text-amber-300" /> UAE Golden Visa — AED 2M+</h3>
            <ul className="mt-3 space-y-2 text-sm text-emerald-50">
              <li>10-year renewable residence for you and your family.</li>
              <li>Property worth AED 2,000,000+ — one unit or several combined.</li>
              <li>Off-plan counts when bought from an approved developer and registered (Oqood in Dubai).</li>
              <li>Mortgaged property can qualify with a bank no-objection letter.</li>
            </ul>
            <p className="mt-3 text-xs text-emerald-200/80">Rules and fees change — eligibility is confirmed with DLD / GDRFA at application. This is general information, not immigration advice.</p>
          </div>
          <div className="rounded-3xl bg-white p-6 ring-1 ring-emerald-900/10">
            <h3 className="text-xl font-black text-slate-900">How off-plan payment works</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><strong className="text-slate-800">Developer payment plan</strong> — instalments during construction, balance at handover. Most buyers start here.</li>
              <li><strong className="text-slate-800">Off-plan mortgage</strong> — UAE Central Bank caps lending at <strong className="text-slate-800">50% of value during construction</strong>, on bank-approved projects, usually after ~50% is paid.</li>
              <li><strong className="text-slate-800">Handover mortgage</strong> — borrow against the completed home at handover, when ready-property limits apply.</li>
            </ul>
            <p className="mt-3 text-xs text-slate-400">All finance is subject to bank approval and valuation. Mark will walk you through the right route for your budget.</p>
          </div>
        </div>
      </section>

      {/* Enquiry form */}
      <section ref={formRef} className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-14">
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-emerald-900/10 sm:p-8">
          <h2 className="text-2xl font-black text-slate-900">Book / Enquire</h2>
          <p className="mt-1 text-sm text-slate-500">
            {selected ? <>Enquiring about <strong className="text-slate-800">{selected.name}</strong>. </> : 'Tell Mark what you are looking for. '}
            He replies personally on WhatsApp — no spam, no obligation.
          </p>
          {result ? (
            <div className="mt-6 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-600/20">
              <p className="flex items-center gap-2 font-bold text-emerald-900"><CheckCircle2 className="h-5 w-5 text-emerald-600" /> Enquiry received</p>
              <p className="mt-2 text-sm text-slate-700">{result.acknowledgement}</p>
              {result.questions.length > 0 && (
                <>
                  <p className="mt-4 text-sm font-semibold text-slate-800">To help Mark assist you faster, he may ask:</p>
                  <ul className="mt-1 list-disc pl-5 text-sm text-slate-600">
                    {result.questions.map((q) => <li key={q} className="capitalize">{q}</li>)}
                  </ul>
                </>
              )}
              <button onClick={() => setResult(null)} className="mt-5 rounded-full border border-emerald-700/30 px-4 py-2 text-sm font-bold text-emerald-800">Send another enquiry</button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
              <div><label className={labelCls}>Your name *</label><input required value={form.name} onChange={set('name')} placeholder="Full name" className={inputCls} autoComplete="name" /></div>
              <div><label className={labelCls}>WhatsApp number *</label><input required value={form.whatsapp} onChange={set('whatsapp')} placeholder="+971 50 000 0000" className={inputCls} autoComplete="tel" inputMode="tel" /></div>
              <div><label className={labelCls}>Budget (AED)</label><input value={form.budgetAED} onChange={set('budgetAED')} placeholder="e.g. 1,500,000" className={inputCls} inputMode="numeric" /></div>
              <div><label className={labelCls}>Down payment / booking amount ready?</label>
                <select value={form.downPayment} onChange={set('downPayment')} className={inputCls}>
                  <option value="">Select…</option><option>Ready now</option><option>Ready within 1 month</option><option>Not yet — planning</option>
                </select></div>
              <div><label className={labelCls}>Payment plan preference</label>
                <select value={form.paymentPlan} onChange={set('paymentPlan')} className={inputCls}>
                  <option value="">Select…</option><option>Construction-linked</option><option>1% monthly style</option><option>Post-handover</option><option>Not sure — advise me</option>
                </select></div>
              <div><label className={labelCls}>Handover timeline</label>
                <select value={form.handoverTimeline} onChange={set('handoverTimeline')} className={inputCls}>
                  <option value="">Select…</option><option>Ready soon (1-2 years)</option><option>2-3 years</option><option>3+ years — best price</option><option>Flexible</option>
                </select></div>
              <div><label className={labelCls}>Purpose</label>
                <select value={form.purpose} onChange={set('purpose')} className={inputCls}>
                  <option value="">Select…</option><option>Investment</option><option>End-use (to live in)</option><option>Holiday home</option>
                </select></div>
              <div><label className={labelCls}>Finance route</label>
                <select value={form.finance} onChange={set('finance')} className={inputCls}>
                  <option value="">Select…</option>
                  <option>Developer payment plan</option>
                  <option>Off-plan mortgage (max 50% during construction)</option>
                  <option>Handover mortgage</option>
                  <option>Full cash</option>
                  <option>Not sure — advise me</option>
                </select></div>
              <div><label className={labelCls}>Golden Visa interest?</label>
                <select value={form.goldenVisa} onChange={set('goldenVisa')} className={inputCls}>
                  <option value="">Select…</option><option>Yes — interested</option><option>No</option><option>Already have one</option>
                </select></div>
              <div><label className={labelCls}>When do you plan to book?</label>
                <select value={form.bookingTimeline} onChange={set('bookingTimeline')} className={inputCls}>
                  <option value="">Select…</option><option>Ready now</option><option>This month</option><option>1-3 months</option><option>Just researching</option>
                </select></div>
              <div className="sm:col-span-2"><label className={labelCls}>Message (optional)</label>
                <textarea value={form.message} onChange={set('message')} rows={3} placeholder="Anything Mark should know — area, beds, developer preference…" className={inputCls} /></div>
              <input value={form.website} onChange={set('website')} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
              {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 sm:col-span-2">{error}</p>}
              <button disabled={sending} className="flex items-center justify-center gap-2 rounded-full bg-emerald-700 py-3.5 font-bold text-white disabled:opacity-60 sm:col-span-2">
                <MessageCircle className="h-5 w-5" />{sending ? 'Sending…' : 'Send enquiry to Mark'}
              </button>
              <p className="text-xs text-slate-400 sm:col-span-2">
                Off-plan mortgage is capped at 50% LTV during construction and subject to bank approval.
                Golden Visa requires AED 2M+ property and DLD/GDRFA approval. Price, availability and
                payment plan are confirmed by Mark before any booking.
              </p>
            </form>
          )}
        </div>
      </section>

      <footer className="border-t border-emerald-900/10 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-center text-xs text-slate-500 sm:flex-row sm:text-left">
          <p><strong className="text-slate-700">Mark Stephen</strong> · Master Dubai Realtor (broker) · UAE off-plan specialist</p>
          <p>Photos: Unsplash (indicative) · <a href="/" className="font-semibold text-emerald-700">EstatePulse for brokers</a></p>
        </div>
      </footer>

      {/* Detail modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 sm:items-center sm:justify-center" onClick={() => setDetail(null)}>
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="relative">
              <img src={detail.photo} alt={detail.area} className="h-64 w-full object-cover sm:h-80" />
              <button onClick={() => setDetail(null)} aria-label="Close" className="absolute right-3 top-3 rounded-full bg-black/55 p-2 text-white"><X className="h-5 w-5" /></button>
              {detail.goldenVisa && <span className="absolute left-3 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-black uppercase text-amber-950">Golden Visa eligible range</span>}
            </div>
            <div className="p-6">
              <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-emerald-700"><MapPin className="h-3.5 w-3.5" />{detail.area} · {detail.emirate}</p>
              <h3 className="mt-1 text-2xl font-black text-slate-900">{detail.name}</h3>
              <p className="mt-2 font-semibold text-emerald-800">{detail.usp}</p>
              <ul className="mt-4 space-y-2">
                {detail.highlights.map((h) => (
                  <li key={h} className="flex gap-2 text-sm text-slate-600"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{h}</li>
                ))}
              </ul>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Unit types</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.beds.map(bedLabel).join(', ')}</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Price</dt><dd className="mt-0.5 font-semibold text-slate-800">On enquiry</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Payment plans to discuss</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.planStyles.join(', ')}</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Handover horizon</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.handover.join(' / ')}</dd></div>
              </dl>
              <p className="mt-4 text-xs text-slate-400">
                Register-interest collection: exact project, price, payment plan, permit and handover date are
                confirmed by Mark with the developer before booking. Photo is indicative of the area.
              </p>
              <button onClick={() => enquire(detail)} className="mt-5 w-full rounded-full bg-emerald-700 py-3.5 font-bold text-white">Book / Enquire</button>
              <button onClick={() => setDetail(null)} className="mt-2 flex w-full items-center justify-center gap-1 py-2 text-sm font-semibold text-slate-500">
                <ChevronDown className="h-4 w-4" /> Back to collections
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
