import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2, CheckCircle2, ChevronDown, Copy, MapPin, MessageCircle,
  Share2, ShieldCheck, Sparkles, X,
} from 'lucide-react';

/**
 * Public UAE off-plan portal (Master Dubai Realtor), served at /offplan by
 * the same EstatePulse service — no login. Enquiries POST to
 * /api/public/offplan-enquiry and land in Mark's Pipeline.
 * Real projects researched Dec 2026; each card cites its source/date and prices
 * are labelled indicative — verify availability. Photos are developer marketing
 * images (credit + source link on each card) except where labelled indicative.
 * Additional projects/data parsed from dxboffplan.com (credited, prices indicative).
 */

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1400&q=80`;
const HERO = img('1512453979798-5ea266f8880c'); // Dubai skyline / Burj Khalifa sunset

interface Project {
  id: string; name: string; developer: string; emirate: string; area: string; photo: string;
  usp: string; highlights: string[]; goldenVisa: boolean; gvLabel?: string;
  beds: number[]; bedsLabel: string; priceFrom: string; planLabel: string; handoverLabel: string;
  source: string; sourceUrl: string; sourceDate: string;
  photoCredit: string; photoSourceUrl: string;
  budgetBands: string[]; planStyles: string[]; handover: string[];
}


const PROJECTS: Project[] = [
  { id:'arts-district-binghatti', name:'The Arts District by Binghatti', developer:'Binghatti Developers', emirate:'Dubai', area:'Academic City / Al Warsan', photo:'https://binghatti.salescentre.com/_astro/the-arts-district-by-binghatti.DAMdKnex_Utss6.webp',
    usp:'Lowest entry ticket among December 2026 Dubai launches', highlights:['Studio entry point in Academic City corridor','Staged payment plan published at launch','Verify live availability — launch phases sell through'],
    goldenVisa:false, beds:[0], bedsLabel:'Studio (entry)', priceFrom:'AED 510,000', planLabel:'Staged plan (published 20/9/5/10/10/6/40)', handoverLabel:'Q2 2029',
    source:'OffPlan Insider, Dubai Dec 2026 launches', sourceUrl:'https://offplaninsider.com/guides/dubai-off-plan-launches-december-2026/', sourceDate:'Dec 2026',
    photoCredit:'Developer marketing image © Binghatti', photoSourceUrl:'https://www.binghatti.com/en/projects/the-arts-district',
    budgetBands:['under-1m'], planStyles:['Construction-linked'], handover:['2-3 years'] },
  { id:'vincitore-dolce-vita-2', name:'Vincitore Dolce Vita II', developer:'Vincitore', emirate:'Dubai', area:'Arjan', photo:'https://vincitorerealty.com/wp-content/uploads/2025/01/Dolce-Vita-1.webp',
    usp:'Arjan entry price with a back-ended 60% on handover', highlights:['Near Dubai Miracle Garden and schools','Only 40% due before handover on published plan','Good first investment / starter-home bracket'],
    goldenVisa:false, beds:[], bedsLabel:'On enquiry', priceFrom:'AED 702,000', planLabel:'20/20/60', handoverLabel:'Q1 2028',
    source:'OffPlan Insider, Dubai Dec 2026 launches', sourceUrl:'https://offplaninsider.com/guides/dubai-off-plan-launches-december-2026/', sourceDate:'14 Dec 2026',
    photoCredit:'Developer marketing image © Vincitore', photoSourceUrl:'https://vincitorerealty.com/dolce-vita-II/',
    budgetBands:['under-1m'], planStyles:['Construction-linked','Post-handover'], handover:['1-2 years'] },
  { id:'sparklz-danube', name:'Sparklz by Danube', developer:'Danube Properties', emirate:'Dubai', area:'Al Furjan', photo:'https://danubeproperties.com/wp-content/uploads/2025/04/exterior-2_sparklz-700x394-1.jpg',
    usp:'Al Furjan — metro-served, family community, sub-AED 1M entry', highlights:['Al Furjan metro and community retail nearby','Danube flexible-plan reputation — confirm current plan','Popular with end-users working in Jebel Ali / Marina'],
    goldenVisa:false, beds:[], bedsLabel:'On enquiry', priceFrom:'AED 900,000', planLabel:'On enquiry', handoverLabel:'Q2 2028',
    source:'Ahyan Real Estate, Best Off-Plan Dubai Dec 2026', sourceUrl:'https://ahyanrealestate.com/blogs/best-off-plan-projects-in-dubai-december-2026', sourceDate:'Dec 2026',
    photoCredit:'Developer marketing image © Danube Properties', photoSourceUrl:'https://danubeproperties.com/portfolio/sparklz/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked','1% monthly style'], handover:['1-2 years'] },
  { id:'fior-1-emaar', name:'Fior 1 at Rashid Yachts & Marina', developer:'Emaar', emirate:'Dubai', area:'Rashid Yachts & Marina', photo:'https://storage.dxboffplan.com/files/2025/11/Fior-1-at-Rashid-Yachts-Marina-Dubai-9-550x275.png',
    usp:'Emaar waterfront marina living — Golden Visa from entry price', highlights:['Yacht marina master community by Emaar','Entry price already above AED 2M Golden Visa threshold','10/70/20 plan published at launch'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[], bedsLabel:'On enquiry', priceFrom:'AED 2,210,000', planLabel:'10/70/20', handoverLabel:'Jun 2030',
    source:'Dubai Unpacked, New Launches Dec 2026 (checked 10–20 Dec)', sourceUrl:'https://dubaiunpacked.com/articles/new-property-launches-dubai-december-2026', sourceDate:'20 Dec 2026',
    photoCredit:'Developer marketing image © Emaar, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/properties/fior-rashid-yachts-and-marina-dubai/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'] },
  { id:'yas-park-place-aldar', name:'Yas Park Place', developer:'Aldar', emirate:'Abu Dhabi', area:'Yas Island', photo:img('1512632578888-169bbbc64f33'),
    usp:'Aldar on Yas Island — 5% down, 50/50 plan', highlights:['Theme parks, marina, mall and F1 circuit on Yas','Studio to 3-bed range in one release','Larger units can reach Golden Visa value'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[0,1,2,3], bedsLabel:'Studio – 3 BR', priceFrom:'AED 1,390,000', planLabel:'5% down · 50/50', handoverLabel:'Q1 2030',
    source:'Zone Immo, Abu Dhabi off-plan catalogue', sourceUrl:'https://zoneimmo.ae/en/research/best-off-plan-projects-abu-dhabi', sourceDate:'20 Dec 2026',
    photoCredit:'Indicative area photo (Unsplash) — official Aldar image not stable/accessible', photoSourceUrl:'https://www.aldar.com/en/news-and-media/aldar-launches-first-phase-yas-park-place',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked','Post-handover'], handover:['3+ years'] },
  { id:'yas-beach-residence', name:'Yas Beach Residence', developer:'Siadah Development', emirate:'Abu Dhabi', area:'Yas Island', photo:'https://yasbeachresidence.com/wp-content/uploads/2020/11/appartment.jpg',
    usp:'Near-handover Yas Island entry under AED 1M', highlights:['Q1 2027 handover — shortest wait on this page','65% due on/after handover on published plan','Studio and larger family layouts published'],
    goldenVisa:false, beds:[0,2,3], bedsLabel:'Studio, 2–4 BR', priceFrom:'AED 900,000', planLabel:'10% down · 35/65', handoverLabel:'Q1 2027',
    source:'Zone Immo, Abu Dhabi off-plan catalogue', sourceUrl:'https://zoneimmo.ae/en/research/best-off-plan-projects-abu-dhabi', sourceDate:'20 Dec 2026',
    photoCredit:'Developer marketing image © Siadah / Yas Beach Residence', photoSourceUrl:'https://yasbeachresidence.com/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked','Post-handover'], handover:['1-2 years'] },
  { id:'sei-saadiyat-aldar', name:'Sei Saadiyat', developer:'Aldar', emirate:'Abu Dhabi', area:'Saadiyat Island', photo:'https://asset.aldar.com/damascus/launch/mp-seisaadiyat/sei_saadiyat_location_theme_desktop.webp',
    usp:'Saadiyat cultural-district beachfront — Golden Visa entry', highlights:['Louvre Abu Dhabi neighbourhood, natural beach','Aldar premium low-density release','Entry price above AED 2M Golden Visa threshold'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[1,2,3], bedsLabel:'1 – 3 BR', priceFrom:'AED 2,910,000', planLabel:'5% down · 50/50', handoverLabel:'Q2 2031 (verify in SPA)',
    source:'Zone Immo, Abu Dhabi off-plan catalogue', sourceUrl:'https://zoneimmo.ae/en/research/best-off-plan-projects-abu-dhabi', sourceDate:'20 Dec 2026',
    photoCredit:'Developer marketing image © Aldar', photoSourceUrl:'https://www.aldar.com/properties/en/seisaadiyat',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'] },
  { id:'safa-aljada-arada', name:'Safa at Aljada', developer:'Arada', emirate:'Sharjah', area:'Aljada', photo:'https://aradawebcontent.blob.core.windows.net/arada-com/2025/01/Pool-view-of-Safa-buildings-feature.jpg',
    usp:'Sharjah flagship mega-community, more space per dirham', highlights:['Master-planned Aljada retail, parks and boulevard','Popular with families working in Dubai','Arada phased community — later phases reprice'],
    goldenVisa:false, beds:[], bedsLabel:'On enquiry', priceFrom:'AED 1,064,000', planLabel:'On enquiry', handoverLabel:'Q3 2027',
    source:'Emarat Offplan, Sharjah apartments', sourceUrl:'https://emaratoffplan.com/apartments-for-sale-sharjah/', sourceDate:'Dec 2026',
    photoCredit:'Developer marketing image © Arada', photoSourceUrl:'https://www.arada.com/en/latest-news/arada-launches-safa-a-premium-residential-community-dedicated-to-active-living-at-sharjah-megaproject-aljada/',
    budgetBands:['1-2m'], planStyles:['Construction-linked','Post-handover'], handover:['1-2 years'] },
  { id:'gem-maryam-eagle-hills', name:'GEM Residences, Maryam Island', developer:'Eagle Hills', emirate:'Sharjah', area:'Maryam Island', photo:'https://maryamisland.ae/wp-content/uploads/elementor/thumbs/A-Seq_RE_02_-1-r8gg4vj8tvklu62uzigz1w31z8l8ptm95wji7dwz6w.jpg',
    usp:'Waterfront island living without Dubai waterfront prices', highlights:['Beachfront promenade between Al Khan and Al Mamzar','1–4 bed range published','Freehold zone — confirm eligibility for your nationality'],
    goldenVisa:false, beds:[1,2,3], bedsLabel:'1 – 4 BR', priceFrom:'AED 879,000', planLabel:'10% down (confirm plan)', handoverLabel:'Q4 2027',
    source:'Asset Homez, Sharjah apartments', sourceUrl:'https://assethomez.ae/apartments-for-sale-in-sharjah/', sourceDate:'Dec 2026',
    photoCredit:'Developer marketing image © Eagle Hills / Maryam Island', photoSourceUrl:'https://maryamisland.ae/gem-residences/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked','Post-handover'], handover:['1-2 years'] },
  { id:'azizi-florence-sharjah', name:'Azizi Florence', developer:'Azizi Developments', emirate:'Sharjah', area:'Um Fanain', photo:'https://aziziflorence.com/assets/AF_CommunityLevel.webp',
    usp:'2026 Sharjah launch — large family homes, 30/70 plan', highlights:['Family homes from roughly 2,220 sq ft reported','Only 30% before handover on published plan','Close to Golden Visa value — larger units may qualify'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[], bedsLabel:'Family homes — on enquiry', priceFrom:'AED 1,890,000', planLabel:'10% down · 30/70', handoverLabel:'Q3 2029',
    source:'Haven Homes, New Projects in Sharjah', sourceUrl:'https://mail.havenhomesuae.com/en/new-projects/sharjah/', sourceDate:'2026 launch',
    photoCredit:'Developer marketing image © Azizi Developments', photoSourceUrl:'https://www.azizidevelopments.com/sharjah/um-fanain/azizi-florence',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked','Post-handover'], handover:['2-3 years'] },
  { id:'manta-bay-rak', name:'Manta Bay', developer:'Major Developers', emirate:'Ras Al Khaimah', area:'Al Marjan Island', photo:'https://mantabay.ae/wp-content/uploads/2024/11/al-marjan-island-manta-bay-major-1024x724.jpg',
    usp:'Al Marjan resort-island entry beside Wynn development', highlights:['Beachfront island with major resort investment','Studio to 2.5-bed layouts reported','Handover imminent on published date — verify status first'],
    goldenVisa:false, beds:[0,1,2], bedsLabel:'Studio – 2.5 BR', priceFrom:'AED 1,200,000', planLabel:'5/55/40', handoverLabel:'Dec 2026 (verify)',
    source:'Homes.me, Al Marjan Island catalogue', sourceUrl:'https://homes.me/ras-al-khaimah/al-marjan-island', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Major Developers', photoSourceUrl:'https://mantabay.ae/',
    budgetBands:['1-2m'], planStyles:['Construction-linked'], handover:['1-2 years'] },
  { id:'address-al-marjan-emaar', name:'Address Residences Al Marjan Island', developer:'Emaar', emirate:'Ras Al Khaimah', area:'Al Marjan Island', photo:'https://storage.dxboffplan.com/files/2026/02/Address-Residences-Phase-2-at-Al-Marjan-Island-11-550x275.png',
    usp:'Emaar branded residences on Al Marjan Island', highlights:['1–4 bed apartments, penthouses, townhouses and villas reported','Branded-residence positioning for holiday lets','Larger units can reach Golden Visa value'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[1,2,3], bedsLabel:'1 – 4 BR + villas', priceFrom:'AED 1,800,000', planLabel:'80/20 · 20% down', handoverLabel:'Mar 2028',
    source:'OPPS, Al Marjan Island broker guide', sourceUrl:'https://opps.ae/blog/al-marjan-island-off-plan-guide', sourceDate:'Nov 2026',
    photoCredit:'Developer marketing image © Emaar, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/properties/address-residences-phase-2-al-marjan-island-rak/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked'], handover:['1-2 years'] },
  { id:'costa-mare-ellington', name:'Costa Mare', developer:'Ellington Properties', emirate:'Ras Al Khaimah', area:'Al Marjan Island', photo:'https://costa-mare.ellingtonproperties.ae/img/project/homepage/exterior-static.jpg',
    usp:'Ellington beachfront design — Golden Visa from entry', highlights:['Private-beach access reported for the project','Entry price above AED 2M Golden Visa threshold','Design-led developer with Dubai track record'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[], bedsLabel:'On enquiry', priceFrom:'AED 2,100,000', planLabel:'70/30', handoverLabel:'Q3 2028',
    source:'RFR Real Estate, RAK price guide 2026', sourceUrl:'https://www.rfrrealestate.com/ras-al-khaimah-property-prices', sourceDate:'Dec 2026',
    photoCredit:'Developer marketing image © Ellington Properties', photoSourceUrl:'https://ellingtonproperties.ae/en/property-for-sale/costa-mare-ras-al-khaimah',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['1-2 years','2-3 years'] },
  // --- Parsed from dxboffplan.com featured/latest (21 Dec 2026), credited; prices indicative, verify ---
  { id:'safa-two-damac-dxb', name:'Safa Two by De Grisogono Tower B', developer:'Damac Properties', emirate:'Dubai', area:'Business Bay', photo:'https://storage.dxboffplan.com/files/2025/04/Safa-Two-Tower-B-by-Damac-Properties-13.png',
    usp:'Branded Business Bay tower listed on DXBoffplan', highlights:['Canal-side Business Bay location','Branded residences concept','Verify live price — listing price looks like a phase/entry figure'],
    goldenVisa:false, beds:[], bedsLabel:'On enquiry', priceFrom:'AED 750,000', planLabel:'On enquiry', handoverLabel:'2027',
    source:'DXBoffplan featured projects', sourceUrl:'https://dxboffplan.com/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Damac, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/',
    budgetBands:['under-1m'], planStyles:['Construction-linked'], handover:['1-2 years'] },
  { id:'damac-bay-2-cavalli-dxb', name:'Damac Bay 2 by Cavalli Tower B', developer:'Damac Properties', emirate:'Dubai', area:'Dubai Harbour', photo:'https://storage.dxboffplan.com/files/2025/04/Damac-Bay-2-by-Cavalli-Tower-B-at-Dubai-Harbour-12.png',
    usp:'Cavalli-branded harbourfront — Golden Visa entry', highlights:['Dubai Harbour waterfront','Fashion-branded residences','Entry price above AED 2M Golden Visa threshold'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[], bedsLabel:'On enquiry', priceFrom:'AED 4,490,000', planLabel:'On enquiry', handoverLabel:'2028',
    source:'DXBoffplan featured projects', sourceUrl:'https://dxboffplan.com/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Damac, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['1-2 years','2-3 years'] },
  { id:'velor-tower-dxb', name:'Velor Tower', developer:'Ginco Properties', emirate:'Dubai', area:'Business Bay', photo:'https://storage.dxboffplan.com/files/2025/05/Velor-Tower-at-Business-Bay-Dubai-1.png',
    usp:'Large-format Business Bay penthouse living', highlights:['4–5 bedroom layouts listed','Business Bay canal district','Golden Visa value at entry price'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[3], bedsLabel:'4 – 5 BR', priceFrom:'AED 8,250,000', planLabel:'On enquiry', handoverLabel:'2027',
    source:'DXBoffplan featured projects', sourceUrl:'https://dxboffplan.com/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Ginco, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['1-2 years'] },
  { id:'olaia-palm-dxb', name:'Olaia Residences', developer:'Gulf House Real Estate Development', emirate:'Dubai', area:'Palm Jumeirah', photo:'https://storage.dxboffplan.com/files/2025/05/Olaia-Residences-at-Palm-Jumeirah-Dubai-1.png',
    usp:'Palm Jumeirah address — Golden Visa entry', highlights:['Palm Jumeirah island living','1–5 bedroom range listed','Beachfront community'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[1,2,3], bedsLabel:'1 – 5 BR', priceFrom:'AED 3,250,000', planLabel:'On enquiry', handoverLabel:'2027',
    source:'DXBoffplan latest properties', sourceUrl:'https://dxboffplan.com/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Gulf House, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['1-2 years'] },
  { id:'brabus-island-dxb', name:'Brabus Island Residences', developer:'Reportage Properties', emirate:'Abu Dhabi', area:'Al Raha Island', photo:'https://storage.dxboffplan.com/files/2025/05/Brabus-Island-at-Al-Raha-Island-Abu-Dhabi-10.png',
    usp:'Brabus-branded Abu Dhabi island residences', highlights:['Al Raha Island waterfront','2–4 bedroom range listed','Golden Visa value at entry price'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[2,3], bedsLabel:'2 – 4 BR', priceFrom:'AED 2,500,000', planLabel:'On enquiry', handoverLabel:'2029',
    source:'DXBoffplan latest properties', sourceUrl:'https://dxboffplan.com/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Reportage, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['2-3 years','3+ years'] },
  { id:'chelsea-residences-2-dxb', name:'Chelsea Residences 2 by Damac', developer:'Damac Properties', emirate:'Dubai', area:'Dubai Maritime City', photo:'https://storage.dxboffplan.com/files/2025/05/Chelsea-Residences-at-Dubai-Maritime-City-2-2.png',
    usp:'Football-branded Maritime City waterfront', highlights:['Dubai Maritime City seafront','Branded residence concept','Golden Visa value at entry price'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[], bedsLabel:'On enquiry', priceFrom:'AED 2,667,000', planLabel:'On enquiry', handoverLabel:'2029',
    source:'DXBoffplan latest properties', sourceUrl:'https://dxboffplan.com/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Damac, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['2-3 years','3+ years'] },
];


const EMIRATES = ['All UAE', 'Dubai', 'Abu Dhabi', 'Sharjah', 'Ras Al Khaimah'];
const BUDGETS = [
  { value: '', label: 'Any budget' },
  { value: 'under-1m', label: 'Under AED 1M' },
  { value: '1-2m', label: 'AED 1M – 2M' },
  { value: '2m+', label: 'AED 2M+ (Golden Visa)' },
];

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
    (!beds || p.beds.length === 0 || p.beds.includes(Number(beds))) &&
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
        <h2 className="text-2xl font-black text-slate-900">Real off-plan projects</h2>
        <p className="mt-1 text-sm text-slate-500">Starting prices are indicative, sourced Dec 2026 (source on each card) — Mark confirms live price &amp; availability before you book. Photos are developer marketing images (credit on each card) unless labelled indicative.</p>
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
            No projects match those filters yet — <button className="font-bold text-emerald-700 underline" onClick={() => enquire(null)}>register your requirement</button> and Mark will source it.
          </div>
        )}
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <article key={p.id} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-emerald-900/10">
              <button onClick={() => setDetail(p)} className="relative block w-full text-left">
                <img src={p.photo} alt={p.area} loading="lazy" className="h-52 w-full object-cover" />
                <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur">{p.emirate}</span>
                {p.goldenVisa && (
                  <span className="absolute right-3 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-amber-950">{p.gvLabel || 'Golden Visa'}</span>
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
                <p className="mt-3 text-[13px] text-slate-500">{p.developer} · {p.bedsLabel}</p>
                <p className="mt-1 text-base font-black text-slate-900">From {p.priceFrom} <span className="text-xs font-semibold text-slate-400">indicative</span></p>
                <p className="text-[13px] text-slate-500">Plan {p.planLabel} · Handover {p.handoverLabel}</p>
                <p className="mt-1 text-[11px] text-slate-400">Source: {p.source}, {p.sourceDate}. Verify availability.</p>
                <p className="text-[11px] text-slate-400"><a href={p.photoSourceUrl} target="_blank" rel="noreferrer" className="underline">{p.photoCredit}</a></p>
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
          <p>Photos: developer marketing images, credited per project · Extra projects via DXBoffplan · <a href="/" className="font-semibold text-emerald-700">EstatePulse for brokers</a></p>
        </div>
      </footer>

      {/* Detail modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 sm:items-center sm:justify-center" onClick={() => setDetail(null)}>
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="relative">
              <img src={detail.photo} alt={detail.area} className="h-64 w-full object-cover sm:h-80" />
              <button onClick={() => setDetail(null)} aria-label="Close" className="absolute right-3 top-3 rounded-full bg-black/55 p-2 text-white"><X className="h-5 w-5" /></button>
              {detail.goldenVisa && <span className="absolute left-3 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-black uppercase text-amber-950">{detail.gvLabel || 'Golden Visa eligible range'}</span>}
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
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Developer</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.developer}</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Unit types</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.bedsLabel}</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Starting price (indicative)</dt><dd className="mt-0.5 font-semibold text-slate-800">From {detail.priceFrom}</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Payment plan</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.planLabel}</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Handover</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.handoverLabel}</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Source</dt><dd className="mt-0.5 font-semibold text-slate-800"><a href={detail.sourceUrl} target="_blank" rel="noreferrer" className="text-emerald-700 underline">{detail.source}</a>, {detail.sourceDate}</dd></div>
              </dl>
              <p className="mt-4 text-xs text-slate-400">
                Starting price, plan and handover are indicative from the source above and change by phase/unit.
                Mark confirms live price, availability, permit and SPA dates with the developer before booking. <a href={detail.photoSourceUrl} target="_blank" rel="noreferrer" className="underline">{detail.photoCredit}</a>.
                Photo credit is shown on the card; renders are illustrative and final finishes may vary.
              </p>
              <button onClick={() => enquire(detail)} className="mt-5 w-full rounded-full bg-emerald-700 py-3.5 font-bold text-white">Book / Enquire</button>
              <button onClick={() => setDetail(null)} className="mt-2 flex w-full items-center justify-center gap-1 py-2 text-sm font-semibold text-slate-500">
                <ChevronDown className="h-4 w-4" /> Back to projects
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
