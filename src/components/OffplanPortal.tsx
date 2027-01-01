import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BrochureButton } from './VampieeAssistant';
import { PublicNav } from './NewsSecondary';
import {
  ArrowRight, BadgePercent, Building2, CheckCircle2, ChevronDown, Copy, Handshake, MapPin, MessageCircle,
  Share2, ShieldCheck, Sparkles, Users, X, Heart, Search,
} from 'lucide-react';

/**
 * Public UAE off-plan portal (Master Dubai Realtor), served at /offplan by
 * the same EstatePulse service — no login. Enquiries POST to
 * /api/public/offplan-enquiry and land in Mark's Pipeline.
 * Real projects researched Dec 2026. Internal source data stays in code/README
 * only — never shown in ads or on public pages (Mark's instruction). Public
 * cards show indicative price + checked date + developer image credit name only.
 * Inventory focus (21 Dec 2026): only projects still selling; each has inventoryStatus
 * Available/Limited/Verify availability + evidence note + lastChecked. Sold-out/completed removed.
 */

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1400&q=80`;
const HERO = 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1000&q=75'; // Dubai skyline, mobile-sized for LCP

export interface Project {
  id: string; name: string; developer: string; emirate: string; area: string; photo: string;
  usp: string; highlights: string[]; goldenVisa: boolean; gvLabel?: string;
  beds: number[]; bedsLabel: string; priceFrom: string; planLabel: string; handoverLabel: string;
  source: string; sourceUrl: string; sourceDate: string;
  photoCredit: string; photoSourceUrl: string;
  budgetBands: string[]; planStyles: string[]; handover: string[];
  inventoryStatus: 'Available' | 'Limited' | 'Verify availability'; inventoryNote: string; lastChecked: string;
}

/** Public credit: developer name only — strip any source website mention. */
export const cleanCredit = (credit: string) => credit
  .replace(/, via [^—]+$/, '').replace(/ \(Unsplash\)/, '')
  .replace(/ — official .*$/, '').replace(/ — developer render not published yet$/, '');
/** Public inventory note: strip source website mentions. */
export const cleanNote = (note: string) => note
  .replace(/ \(OffPlan Insider\)/g, '').replace(/^DXBoffplan-listed — /, 'Listed — ');

export const PROJECTS: Project[] = [
  // --- 1 Jan 2027 update (Mark: always update projects on the website); sources internal only ---
  { id:'canvas-residence-imtiaz', name:'Canvas Residence by Imtiaz', developer:'Imtiaz Developments', emirate:'Dubai', area:'Dubai International Academic City', photo:'https://nahyrealestate.com/fotos-projetos/canvas-residence-by-imtiaz/canvas-residence-by-imtiaz-verified-38b81ddd8e.jpg',
    usp:'New Imtiaz launch opposite the universities — EOI open', highlights:['330 furnished homes, studio to 3 BR','Academic City student + Silicon Oasis tenant pool','Official price list and plan to be confirmed — register interest first'],
    goldenVisa:false, beds:[0,1,2,3], bedsLabel:'Studio – 3 BR', priceFrom:'Price on request', planLabel:'EOI open — plan on enquiry', handoverLabel:'Q1 2030',
    source:'DLD project 4633 registered 18 Dec 2026; agent EOI material Dec 2026, official price list not published', sourceUrl:'https://nahyrealestate.com/projects/canvas-residence-by-imtiaz', sourceDate:'1 Jan 2027',
    photoCredit:'Developer marketing image © Imtiaz Developments', photoSourceUrl:'https://nahyrealestate.com/projects/canvas-residence-by-imtiaz',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Verify availability', inventoryNote:'EOI stage — official price/plan not yet published, confirm before booking', lastChecked:'1 Jan 2027' },
  { id:'the-tropics-damac-islands', name:'The Tropics at DAMAC Islands', developer:'DAMAC Properties', emirate:'Dubai', area:'DAMAC Islands, Dubailand', photo:'https://continentalclub.ae/wp-content/uploads/damac-islands-the-tropics-2-4-6-37625.webp',
    usp:'First apartments in DAMAC Islands — studios from AED 699,000', highlights:['Studio from AED 699,000, 1 BR from AED 1,180,000','Lagoon community: beaches, waterfalls, aqua park','EOI open — official payment plan to be confirmed'],
    goldenVisa:false, beds:[0,1], bedsLabel:'Studio – 1 BR + study', priceFrom:'AED 699,000', planLabel:'EOI open — plan on enquiry', handoverLabel:'Dec 2030 (planned)',
    source:'DAMAC campaign material Dec 2026, checked 1 Jan 2027', sourceUrl:'https://www.tex.ae/project/the-tropics-damac-islands', sourceDate:'1 Jan 2027',
    photoCredit:'Developer marketing image © DAMAC Properties', photoSourceUrl:'https://continentalclub.ae/ru/project/damac-islands-the-tropics-1-3-5-damac-islands-ru/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Verify availability', inventoryNote:'EOI stage — confirm allocation, plan and refund terms in writing', lastChecked:'1 Jan 2027' },
  { id:'camellia-masaar-arada', name:'Camellia at Masaar', developer:'Arada', emirate:'Sharjah', area:'Masaar', photo:'https://data.jnahouse.com/pj/G6fuyrpvxvLR/i/1546.jpg',
    usp:'New Arada forest-community villas & townhouses — coming soon', highlights:['Contemporary villas and townhouses with private gardens','Masaar green spine, tracks and family amenities','Prices, sizes and handover to be announced — register interest'],
    goldenVisa:false, beds:[], bedsLabel:'Townhouses & villas — on enquiry', priceFrom:'Price on request', planLabel:'To be announced', handoverLabel:'To be announced',
    source:'Arada agent announcement 24 Dec 2026, checked 1 Jan 2027', sourceUrl:'https://yesproperty.com/camellia-at-masaar-sharjah/', sourceDate:'1 Jan 2027',
    photoCredit:'Developer marketing image © Arada', photoSourceUrl:'https://jnahouse.com/projects/camellia-at-masaar/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Verify availability', inventoryNote:'Pre-launch — not on sale yet, no price or date announced', lastChecked:'1 Jan 2027' },
  { id:'greenz-residences-danube', name:'Greenz Residences by Danube', developer:'Danube Properties', emirate:'Dubai', area:'Academic City / Al Rowaiyah', photo:'https://topluxuryproperty.com/UploadFile/gallery/Location_Advantage_of_Greenz_danube_639122975162233138.webp',
    usp:'Danube Greenz apartments unveiling 6 Jan 2027 — register first', highlights:['New apartment release in the Greenz community','Beside Academic City and Dubai Silicon Oasis','Price, plan and handover confirmed at unveiling'],
    goldenVisa:false, beds:[], bedsLabel:'Apartments — on enquiry', priceFrom:'Price on request', planLabel:'To be announced 6 Jan 2027', handoverLabel:'To be announced',
    source:'Danube unveiling invitation 6 Jan 2027, checked 1 Jan 2027', sourceUrl:'https://www.mitchellscommercialrealty.com/developer-news', sourceDate:'1 Jan 2027',
    photoCredit:'Developer marketing image © Danube Properties', photoSourceUrl:'https://topluxuryproperty.com/ae/dubai-projects/greenz-by-danube-at-academic-city-dubai/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked','1% monthly style'], handover:['3+ years'], inventoryStatus:'Verify availability', inventoryNote:'Pre-launch — details confirmed at 6 Jan 2027 unveiling', lastChecked:'1 Jan 2027' },
  { id:'atria-holm-arjan', name:'Atria by HOLM', developer:'HOLM Developments', emirate:'Dubai', area:'Arjan', photo:'https://dubai-immo.com/wp-content/uploads/2026/12/Atria-by-Holm-arjan-525x328.jpg',
    usp:'Arjan tower with a natural-light atrium — coming soon', highlights:['Studio to 3 BR around a central atrium','Near Miracle Garden, Sports City and Dubai Hills','Official price, plan and registration date to be confirmed'],
    goldenVisa:false, beds:[0,1,2,3], bedsLabel:'Studio – 3 BR', priceFrom:'Price on request', planLabel:'To be announced', handoverLabel:'To be announced',
    source:'HOLM design material + agent reports Dec 2026, checked 1 Jan 2027', sourceUrl:'https://reemnassralla.com/atria', sourceDate:'1 Jan 2027',
    photoCredit:'Developer marketing image © HOLM Developments', photoSourceUrl:'https://dubai-immo.com/es/properties/seascape/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked'], handover:['2-3 years'], inventoryStatus:'Verify availability', inventoryNote:'Pre-launch — confirm registration, price and plan before booking', lastChecked:'1 Jan 2027' },
  { id:'wadeem-gardens-phase2-modon', name:'Wadeem Gardens Phase 2 by Modon', developer:'Modon Properties', emirate:'Abu Dhabi', area:'Hudayriyat Island', photo:'https://projects.astanauae.com/wadeem-gardens/img/villa-6br-arabic.jpg',
    usp:'Luxury 4–6 BR island villas — registration open', highlights:['Gated villa clusters on Hudayriyat Island','2.3 km climate-controlled spine, schools and clubhouses','Phase 2 price and plan confirmed on enquiry'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[3], bedsLabel:'4 – 6 BR villas', priceFrom:'Price on request', planLabel:'On enquiry', handoverLabel:'On enquiry',
    source:'Modon coming-soon/registration material checked 1 Jan 2027; phase 1 terms not carried over', sourceUrl:'https://graf.ae/modon/wadeem-gardens/', sourceDate:'1 Jan 2027',
    photoCredit:'Developer marketing image © Modon Properties', photoSourceUrl:'https://projects.astanauae.com/wadeem-gardens/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Verify availability', inventoryNote:'Registration open — confirm Phase 2 price, plan and handover', lastChecked:'1 Jan 2027' },
  { id:'arts-district-binghatti', name:'The Arts District by Binghatti', developer:'Binghatti Developers', emirate:'Dubai', area:'Academic City / Al Warsan', photo:'https://binghatti.salescentre.com/_astro/the-arts-district-by-binghatti.DAMdKnex_Utss6.webp',
    usp:'Lowest entry ticket among December 2026 Dubai launches', highlights:['Studio entry point in Academic City corridor','Staged payment plan published at launch','Verify live availability — launch phases sell through'],
    goldenVisa:false, beds:[0], bedsLabel:'Studio (entry)', priceFrom:'AED 510,000', planLabel:'Staged plan (published 20/9/5/10/10/6/40)', handoverLabel:'Q2 2029',
    source:'OffPlan Insider, Dubai Dec 2026 launches', sourceUrl:'https://offplaninsider.com/guides/dubai-off-plan-launches-december-2026/', sourceDate:'Dec 2026',
    photoCredit:'Developer marketing image © Binghatti', photoSourceUrl:'https://www.binghatti.com/en/projects/the-arts-district',
    budgetBands:['under-1m'], planStyles:['Construction-linked'], handover:['2-3 years'], inventoryStatus:'Available', inventoryNote:'New launch — Phase 2 launched 19 Dec 2026, sales open (OffPlan Insider)', lastChecked:'21 Dec 2026' },
  { id:'vincitore-dolce-vita-2', name:'Vincitore Dolce Vita II', developer:'Vincitore', emirate:'Dubai', area:'Arjan', photo:'https://media.offplaninsider.com/2026/12/vincitore-dolce-vita-2-arjan-exterior-800.webp',
    usp:'Arjan entry price with a back-ended 60% on handover', highlights:['Near Dubai Miracle Garden and schools','Only 40% due before handover on published plan','Good first investment / starter-home bracket'],
    goldenVisa:false, beds:[], bedsLabel:'On enquiry', priceFrom:'AED 702,000', planLabel:'20/20/60', handoverLabel:'Q1 2028',
    source:'OffPlan Insider, Dubai Dec 2026 launches', sourceUrl:'https://offplaninsider.com/guides/dubai-off-plan-launches-december-2026/', sourceDate:'14 Dec 2026',
    photoCredit:'Developer marketing image © Vincitore, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/vincitore-dolce-vita-2-arjan/',
    budgetBands:['under-1m'], planStyles:['Construction-linked','Post-handover'], handover:['1-2 years'], inventoryStatus:'Available', inventoryNote:'Sales opened Dec 2026 (OffPlan Insider)', lastChecked:'21 Dec 2026' },
  { id:'sparklz-danube', name:'Sparklz by Danube', developer:'Danube Properties', emirate:'Dubai', area:'Al Furjan', photo:'https://danubeproperties.com/wp-content/uploads/2025/04/exterior-2_sparklz-700x394-1.jpg',
    usp:'Al Furjan — metro-served, family community, sub-AED 1M entry', highlights:['Al Furjan metro and community retail nearby','Danube flexible-plan reputation — confirm current plan','Popular with end-users working in Jebel Ali / Marina'],
    goldenVisa:false, beds:[], bedsLabel:'On enquiry', priceFrom:'AED 900,000', planLabel:'69/31', handoverLabel:'Q2 2028',
    source:'Bayut Danube new projects + Ahyan Real Estate, Best Off-Plan Dubai Dec 2026', sourceUrl:'https://ahyanrealestate.com/blogs/best-off-plan-projects-in-dubai-december-2026', sourceDate:'Dec 2026',
    photoCredit:'Developer marketing image © Danube Properties', photoSourceUrl:'https://danubeproperties.com/portfolio/sparklz/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked','1% monthly style'], handover:['1-2 years'], inventoryStatus:'Available', inventoryNote:'Listed as newly launched / selling on Bayut new projects', lastChecked:'21 Dec 2026' },
  { id:'fior-1-emaar', name:'Fior 1 at Rashid Yachts & Marina', developer:'Emaar', emirate:'Dubai', area:'Rashid Yachts & Marina', photo:'https://storage.dxboffplan.com/files/2025/11/Fior-1-at-Rashid-Yachts-Marina-Dubai-9-550x275.png',
    usp:'Emaar waterfront marina living — Golden Visa from entry price', highlights:['Yacht marina master community by Emaar','Entry price already above AED 2M Golden Visa threshold','10/70/20 plan published at launch'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[], bedsLabel:'On enquiry', priceFrom:'AED 2,210,000', planLabel:'10/70/20', handoverLabel:'Jun 2030',
    source:'Dubai Unpacked, New Launches Dec 2026 (checked 10–20 Dec)', sourceUrl:'https://dubaiunpacked.com/articles/new-property-launches-dubai-december-2026', sourceDate:'20 Dec 2026',
    photoCredit:'Developer marketing image © Emaar, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/properties/fior-rashid-yachts-and-marina-dubai/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'December 2026 Emaar launch, bookings opened', lastChecked:'21 Dec 2026' },
  { id:'yas-park-place-aldar', name:'Yas Park Place', developer:'Aldar', emirate:'Abu Dhabi', area:'Yas Island', photo:'https://off-plan-abudhabi.com/wp-content/uploads/2026/11/yas-park-place-01-residences-and-gardens.webp',
    usp:'Aldar on Yas Island — 5% down, 50/50 plan', highlights:['Theme parks, marina, mall and F1 circuit on Yas','Studio to 3-bed range in one release','Larger units can reach Golden Visa value'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[0,1,2,3], bedsLabel:'Studio – 3 BR', priceFrom:'AED 1,390,000', planLabel:'5% down · 50/50', handoverLabel:'Q1 2030',
    source:'Zone Immo, Abu Dhabi off-plan catalogue', sourceUrl:'https://zoneimmo.ae/en/research/best-off-plan-projects-abu-dhabi', sourceDate:'20 Dec 2026',
    photoCredit:'Developer marketing image © Aldar', photoSourceUrl:'https://off-plan-abudhabi.com/projects/yas-park-place/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked','Post-handover'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'On Aldar selling-now list, 20 Dec 2026 catalogue', lastChecked:'21 Dec 2026' },
  { id:'yas-beach-residence', name:'Yas Beach Residence', developer:'Siadah Development', emirate:'Abu Dhabi', area:'Yas Island', photo:'https://yasbeachresidence.com/wp-content/uploads/2020/11/appartment.jpg',
    usp:'Near-handover Yas Island entry under AED 1M', highlights:['Q1 2027 handover — shortest wait on this page','65% due on/after handover on published plan','Studio and larger family layouts published'],
    goldenVisa:false, beds:[0,2,3], bedsLabel:'Studio, 2–4 BR', priceFrom:'AED 900,000', planLabel:'10% down · 35/65', handoverLabel:'Q1 2027',
    source:'Zone Immo, Abu Dhabi off-plan catalogue', sourceUrl:'https://zoneimmo.ae/en/research/best-off-plan-projects-abu-dhabi', sourceDate:'20 Dec 2026',
    photoCredit:'Developer marketing image © Siadah / Yas Beach Residence', photoSourceUrl:'https://yasbeachresidence.com/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked','Post-handover'], handover:['1-2 years'], inventoryStatus:'Verify availability', inventoryNote:'Near handover Q1 2027 — confirm remaining developer units', lastChecked:'21 Dec 2026' },
  { id:'sei-saadiyat-aldar', name:'Sei Saadiyat', developer:'Aldar', emirate:'Abu Dhabi', area:'Saadiyat Island', photo:'https://jamokaproperties.ae/sei-saadiyat/img/hero-1200.webp',
    usp:'Saadiyat cultural-district beachfront — Golden Visa entry', highlights:['Louvre Abu Dhabi neighbourhood, natural beach','Aldar premium low-density release','Entry price above AED 2M Golden Visa threshold'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[1,2,3], bedsLabel:'1 – 3 BR', priceFrom:'AED 2,910,000', planLabel:'5% down · 50/50', handoverLabel:'Q2 2031 (verify in SPA)',
    source:'Zone Immo, Abu Dhabi off-plan catalogue', sourceUrl:'https://zoneimmo.ae/en/research/best-off-plan-projects-abu-dhabi', sourceDate:'20 Dec 2026',
    photoCredit:'Developer marketing image © Aldar', photoSourceUrl:'https://www.aldar.com/properties/en/seisaadiyat',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'On Aldar selling-now list, 20 Dec 2026 catalogue', lastChecked:'21 Dec 2026' },
  { id:'safa-aljada-arada', name:'Safa at Aljada', developer:'Arada', emirate:'Sharjah', area:'Aljada', photo:'https://aradawebcontent.blob.core.windows.net/arada-com/2025/01/Pool-view-of-Safa-buildings-feature.jpg',
    usp:'Sharjah flagship mega-community, more space per dirham', highlights:['Master-planned Aljada retail, parks and boulevard','Popular with families working in Dubai','Arada phased community — later phases reprice'],
    goldenVisa:false, beds:[1,2,3], bedsLabel:'1 – 3 BR', priceFrom:'AED 1,064,000', planLabel:'5% down · 5/30/65', handoverLabel:'2027–2028 (by phase)',
    source:'Emarat Offplan, Sharjah apartments', sourceUrl:'https://emaratoffplan.com/apartments-for-sale-sharjah/', sourceDate:'Dec 2026',
    photoCredit:'Developer marketing image © Arada', photoSourceUrl:'https://www.arada.com/en/latest-news/arada-launches-safa-a-premium-residential-community-dedicated-to-active-living-at-sharjah-megaproject-aljada/',
    budgetBands:['1-2m'], planStyles:['Construction-linked','Post-handover'], handover:['1-2 years'], inventoryStatus:'Available', inventoryNote:'Now selling — Safa 1 / Safa Parkview phases on sale', lastChecked:'21 Dec 2026' },
  { id:'gem-maryam-eagle-hills', name:'GEM Residences, Maryam Island', developer:'Eagle Hills', emirate:'Sharjah', area:'Maryam Island', photo:'https://maryamisland.ae/wp-content/uploads/elementor/thumbs/A-Seq_RE_02_-1-r8gg4vj8tvklu62uzigz1w31z8l8ptm95wji7dwz6w.jpg',
    usp:'Waterfront island living without Dubai waterfront prices', highlights:['Beachfront promenade between Al Khan and Al Mamzar','1–4 bed range published','Freehold zone — confirm eligibility for your nationality'],
    goldenVisa:false, beds:[1,2,3], bedsLabel:'1 – 4 BR', priceFrom:'AED 879,000', planLabel:'10% down (confirm plan)', handoverLabel:'Q4 2027',
    source:'Asset Homez, Sharjah apartments', sourceUrl:'https://assethomez.ae/apartments-for-sale-in-sharjah/', sourceDate:'Dec 2026',
    photoCredit:'Developer marketing image © Eagle Hills / Maryam Island', photoSourceUrl:'https://maryamisland.ae/gem-residences/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked','Post-handover'], handover:['1-2 years'], inventoryStatus:'Verify availability', inventoryNote:'Under construction Q4 2027 — confirm remaining developer units', lastChecked:'21 Dec 2026' },
  { id:'azizi-florence-sharjah', name:'Azizi Florence', developer:'Azizi Developments', emirate:'Sharjah', area:'Um Fanain', photo:'https://aziziflorence.com/assets/AF_CommunityLevel.webp',
    usp:'2026 Sharjah launch — large family homes, 30/70 plan', highlights:['Family homes from roughly 2,220 sq ft reported','Only 30% before handover on published plan','Close to Golden Visa value — larger units may qualify'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[], bedsLabel:'Family homes — on enquiry', priceFrom:'AED 1,890,000', planLabel:'10% down · 30/70', handoverLabel:'Q3 2029',
    source:'Haven Homes, New Projects in Sharjah', sourceUrl:'https://mail.havenhomesuae.com/en/new-projects/sharjah/', sourceDate:'2026 launch',
    photoCredit:'Developer marketing image © Azizi Developments', photoSourceUrl:'https://www.azizidevelopments.com/sharjah/um-fanain/azizi-florence',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked','Post-handover'], handover:['2-3 years'], inventoryStatus:'Limited', inventoryNote:'Only 5 units shown in Sharjah new-projects listing', lastChecked:'21 Dec 2026' },

  { id:'address-al-marjan-emaar', name:'Address Residences Al Marjan Island', developer:'Emaar', emirate:'Ras Al Khaimah', area:'Al Marjan Island', photo:'https://storage.dxboffplan.com/files/2026/02/Address-Residences-Phase-2-at-Al-Marjan-Island-11-550x275.png',
    usp:'Emaar branded residences — only limited townhouses left', highlights:['Phase 2 reported sold out — remaining townhouses only','Branded-residence positioning for holiday lets','Golden Visa value at current asking level'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[3], bedsLabel:'Townhouses (remaining)', priceFrom:'AED 8,483,888', planLabel:'10/70/20', handoverLabel:'Q4 2028',
    source:'OPPS, Al Marjan Island broker guide', sourceUrl:'https://opps.ae/blog/al-marjan-island-off-plan-guide', sourceDate:'Nov 2026',
    photoCredit:'Developer marketing image © Emaar, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/properties/address-residences-phase-2-al-marjan-island-rak/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked'], handover:['1-2 years'], inventoryStatus:'Limited', inventoryNote:'Phase 2 sold out; only a few townhouses shown available Dec 2026', lastChecked:'21 Dec 2026' },
  { id:'costa-mare-ellington', name:'Costa Mare', developer:'Ellington Properties', emirate:'Ras Al Khaimah', area:'Al Marjan Island', photo:'https://costa-mare.ellingtonproperties.ae/img/project/homepage/exterior-static.jpg',
    usp:'Ellington beachfront design — Golden Visa from entry', highlights:['Private-beach access reported for the project','Entry price above AED 2M Golden Visa threshold','Design-led developer with Dubai track record'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[1,2], bedsLabel:'1 – 2 BR (remaining)', priceFrom:'AED 2,632,828', planLabel:'20/50/30', handoverLabel:'Q3 2028',
    source:'RFR Real Estate, RAK price guide 2026', sourceUrl:'https://www.rfrrealestate.com/ras-al-khaimah-property-prices', sourceDate:'Dec 2026',
    photoCredit:'Developer marketing image © Ellington Properties', photoSourceUrl:'https://ellingtonproperties.ae/en/property-for-sale/costa-mare-ras-al-khaimah',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['1-2 years','2-3 years'], inventoryStatus:'Limited', inventoryNote:'11 of 26 released homes unsold, checked 20 Dec 2026', lastChecked:'21 Dec 2026' },
  // --- Parsed from dxboffplan.com (21 Dec 2026), credited; inventory-checked below ---

  { id:'damac-bay-2-cavalli-dxb', name:'Damac Bay 2 by Cavalli Tower B', developer:'Damac Properties', emirate:'Dubai', area:'Dubai Harbour', photo:'https://storage.dxboffplan.com/files/2025/04/Damac-Bay-2-by-Cavalli-Tower-B-at-Dubai-Harbour-12.png',
    usp:'Cavalli-branded harbourfront — Golden Visa entry', highlights:['Dubai Harbour waterfront','Fashion-branded residences','Entry price above AED 2M Golden Visa threshold'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[], bedsLabel:'On enquiry', priceFrom:'AED 4,490,000', planLabel:'On enquiry', handoverLabel:'2028',
    source:'DXBoffplan featured projects', sourceUrl:'https://dxboffplan.com/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Damac, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['1-2 years','2-3 years'], inventoryStatus:'Verify availability', inventoryNote:'DXBoffplan-listed — confirm live developer inventory', lastChecked:'21 Dec 2026' },


  { id:'brabus-island-dxb', name:'Brabus Island Residences', developer:'Reportage Properties', emirate:'Abu Dhabi', area:'Al Raha Island', photo:'https://storage.dxboffplan.com/files/2025/05/Brabus-Island-at-Al-Raha-Island-Abu-Dhabi-10.png',
    usp:'Brabus-branded Abu Dhabi island residences', highlights:['Al Raha Island waterfront','2–4 bedroom range listed','Golden Visa value at entry price'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[2,3], bedsLabel:'2 – 4 BR', priceFrom:'AED 2,500,000', planLabel:'On enquiry', handoverLabel:'2029',
    source:'DXBoffplan latest properties', sourceUrl:'https://dxboffplan.com/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Reportage, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['2-3 years','3+ years'], inventoryStatus:'Verify availability', inventoryNote:'DXBoffplan-listed — confirm live developer inventory', lastChecked:'21 Dec 2026' },
  { id:'chelsea-residences-2-dxb', name:'Chelsea Residences 2 by Damac', developer:'Damac Properties', emirate:'Dubai', area:'Dubai Maritime City', photo:'https://storage.dxboffplan.com/files/2025/05/Chelsea-Residences-at-Dubai-Maritime-City-2-2.png',
    usp:'Football-branded Maritime City waterfront', highlights:['Dubai Maritime City seafront','Branded residence concept','Golden Visa value at entry price'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[1,2,3], bedsLabel:'1 – 3 BR', priceFrom:'AED 2,160,000', planLabel:'20/40/40', handoverLabel:'Q4 2029',
    source:'DXBoffplan latest properties', sourceUrl:'https://dxboffplan.com/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Damac, via DXBoffplan', photoSourceUrl:'https://dxboffplan.com/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['2-3 years','3+ years'], inventoryStatus:'Available', inventoryNote:'Developer units listed available (1–3 BR), Dec 2026', lastChecked:'21 Dec 2026' },
  // --- December 2026 launches with sales open / units available (OffPlan Insider, checked 21 Dec 2026) ---
  { id:'sky-harmony-2-jvc', name:'Sky Harmony 2', developer:'Peace Homes Development', emirate:'Dubai', area:'Jumeirah Village Circle', photo:'https://media.offplaninsider.com/2026/12/sky-harmony-2-jvc-street-800.webp',
    usp:'Natuzzi Italia furnished JVC homes from AED 690K', highlights:['Fully furnished by Natuzzi Italia','Choice of 30/70, 50/50 or 20% + 1% monthly plans','20+ amenities incl. pool, cinema and mini golf'],
    goldenVisa:false, beds:[0,1,2], bedsLabel:'Studio – 2 BR + duplexes', priceFrom:'AED 690,000', planLabel:'30/70 · 50/50 · 1% monthly options', handoverLabel:'Q4 2028',
    source:'OffPlan Insider project page, verified with developer', sourceUrl:'https://offplaninsider.com/projects/sky-harmony-2-jvc/', sourceDate:'20 Dec 2026',
    photoCredit:'Developer marketing image © Peace Homes Development, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/sky-harmony-2-jvc/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked','1% monthly style'], handover:['2-3 years'], inventoryStatus:'Verify availability', inventoryNote:'EOI open at launch — confirm allocation / remaining units', lastChecked:'21 Dec 2026' },
  { id:'rove-home-greens', name:'Rove Home The Greens', developer:'IRTH Group / Rove', emirate:'Dubai', area:'The Greens', photo:'https://media.offplaninsider.com/2026/12/rove-home-the-greens-exterior-park-800.webp',
    usp:'201 furnished Rove homes — Golden Visa entry, 60% on handover', highlights:['Launched 17 Dec 2026, 1–2 BR furnished','Optional Rove Managed Living (manage + lease)','Walk to Dubai Internet City Metro'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[1,2], bedsLabel:'1 – 2 BR', priceFrom:'AED 2,300,000', planLabel:'10/30/60', handoverLabel:'Q4 2029',
    source:'OffPlan Insider project page, verified with developer', sourceUrl:'https://offplaninsider.com/projects/rove-home-the-greens/', sourceDate:'20 Dec 2026',
    photoCredit:'Developer marketing image © IRTH and Rove, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/rove-home-the-greens/',
    budgetBands:['2m+'], planStyles:['Construction-linked','Post-handover'], handover:['2-3 years','3+ years'], inventoryStatus:'Available', inventoryNote:'New launch 17 Dec 2026 — 1 & 2 BR shown Available', lastChecked:'21 Dec 2026' },
  { id:'eterea-zoya-majan', name:'Etérea by Zoya', developer:'Zoya Developments', emirate:'Dubai', area:'Majan', photo:'https://media.offplaninsider.com/2026/12/eterea-by-zoya-majan-tower-palms-800.webp',
    usp:'92 furnished Majan homes, 40% paid after handover', highlights:['1 BR from AED 1.13M, 2 BR from AED 1.4M','15% booking, 40% over 40 months after handover','All homes sold fully furnished'],
    goldenVisa:true, gvLabel:'Golden Visa possible (penthouse)', beds:[1,2,3], bedsLabel:'1 – 3 BR', priceFrom:'AED 1,130,000', planLabel:'15/34/11/40 post-handover', handoverLabel:'Q3 2029',
    source:'OffPlan Insider project page, verified with developer', sourceUrl:'https://offplaninsider.com/projects/eterea-by-zoya-majan/', sourceDate:'16 Dec 2026',
    photoCredit:'Developer marketing image © Zoya Developments, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/eterea-by-zoya-majan/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked','1% monthly style','Post-handover'], handover:['2-3 years'], inventoryStatus:'Available', inventoryNote:'1, 2 & 3 BR all shown Available on developer price list', lastChecked:'21 Dec 2026' },
  { id:'oleander-yoo-dubai-islands', name:'Oleander Residences by YOO', developer:'Panchshil Realty', emirate:'Dubai', area:'Dubai Islands', photo:'https://media.offplaninsider.com/2026/12/oleander-residences-by-yoo-dubai-islands-tower-downtown-view-800.webp',
    usp:'Boutique 74-home YOO-designed Dubai Islands building', highlights:['2 to 3.5 BR with study layouts','Infinity pool, spa and outdoor cinema amenity floor','Golden Visa value from entry price'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[2,3], bedsLabel:'2 – 3.5 BR', priceFrom:'AED 2,500,000', planLabel:'On enquiry', handoverLabel:'Q4 2028',
    source:'OffPlan Insider project page, verified with developer', sourceUrl:'https://offplaninsider.com/projects/oleander-residences-by-yoo-dubai-islands/', sourceDate:'11 Dec 2026',
    photoCredit:'Developer marketing image © Panchshil Realty, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/oleander-residences-by-yoo-dubai-islands/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['2-3 years'], inventoryStatus:'Available', inventoryNote:'December 2026 launch, sales open — 74 homes only', lastChecked:'21 Dec 2026' },
  { id:'the-grounds-aldar', name:'The Grounds by Aldar', developer:'Aldar Properties', emirate:'Dubai', area:'Dubai Silicon Oasis', photo:'https://media.offplaninsider.com/2026/11/the-grounds-by-aldar-running-track-green-spaces-2400.webp',
    usp:'Aldar townhouses/villas, 5% down — phase 1 selling', highlights:['1,081 homes in phase 1 of ~12,000-home community','3 BR townhouse from AED 2.65M, 5% down','Parks, trails, schools and hospital in masterplan'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[3], bedsLabel:'3 – 4 BR townhouses/villas', priceFrom:'AED 2,650,000', planLabel:'5% down · 5/55/40', handoverLabel:'On enquiry',
    source:'OffPlan Insider project page, verified with developer', sourceUrl:'https://offplaninsider.com/projects/the-grounds-by-aldar/', sourceDate:'14 Dec 2026',
    photoCredit:'Developer marketing image © Aldar, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/the-grounds-by-aldar/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'Phase 1 townhouses/twin villas shown Available; bookings by appointment', lastChecked:'21 Dec 2026' },
  { id:'chavelle-imtiaz-meydan', name:'Chavelle by Imtiaz', developer:'Imtiaz Developments', emirate:'Dubai', area:'Meydan Horizon', photo:'https://media.offplaninsider.com/2026/12/chavelle-by-imtiaz-tower-meydan-skyline-800.webp',
    usp:'Meydan Horizon launch — 60% on handover, Golden Visa entry', highlights:['1 BR 800 sq ft from AED 2.1M','40/60 plan, only 20% on booking','Launched 8 Dec 2026'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[1,2,3], bedsLabel:'1 – 3 BR + duplex/penthouse', priceFrom:'AED 2,100,000', planLabel:'20/5/5/5/5/60', handoverLabel:'Mar 2029',
    source:'OffPlan Insider project page, verified with developer', sourceUrl:'https://offplaninsider.com/projects/chavelle-by-imtiaz/', sourceDate:'18 Dec 2026',
    photoCredit:'Developer marketing image © Imtiaz Developments, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/chavelle-by-imtiaz/',
    budgetBands:['2m+'], planStyles:['Construction-linked','Post-handover'], handover:['2-3 years'], inventoryStatus:'Available', inventoryNote:'Focus project — unit types shown Available, confirm live allocation', lastChecked:'23 Dec 2026' },
  { id:'marsa-view-imkan', name:'Marsa View Residences', developer:'IMKAN Properties', emirate:'Abu Dhabi', area:'Al Reem Island', photo:'https://media.offplaninsider.com/2026/12/marsa-view-residences-balcony-sea-view-2400.webp',
    usp:'Waterfront Al Reem launch, 60% on handover', highlights:['232 homes, 1–4 BR, direct beach access','1 BR from AED 1.75M, 40/60 plan','Launched December 2026'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[1,2,3], bedsLabel:'1 – 4 BR', priceFrom:'AED 1,750,000', planLabel:'40/60', handoverLabel:'Q1 2030',
    source:'OffPlan Insider project page, verified with developer', sourceUrl:'https://offplaninsider.com/projects/marsa-view-residences/', sourceDate:'18 Dec 2026',
    photoCredit:'Developer marketing image © IMKAN Properties, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/marsa-view-residences/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'1–4 BR all shown Available on developer price list', lastChecked:'21 Dec 2026' },
  { id:'seed-residences-modon', name:'Seed Residences, AlMarkaz ADGM', developer:'Modon Properties', emirate:'Abu Dhabi', area:'AlMarkaz ADGM', photo:'https://media.offplaninsider.com/2026/12/seed-residences-almarkaz-adgm-tower-800.webp',
    usp:'ADGM financial-district tower — Golden Visa entry, 40/60', highlights:['1 BR from AED 2.1M beside L’IMAD Towers','Freehold, all nationalities','40% during construction, 60% on handover'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[1,2,3], bedsLabel:'1 – 4 BR', priceFrom:'AED 2,100,000', planLabel:'40/60', handoverLabel:'Q1 2031',
    source:'OffPlan Insider project page, verified with developer', sourceUrl:'https://offplaninsider.com/projects/seed-residences-almarkaz-adgm/', sourceDate:'18 Dec 2026',
    photoCredit:'Developer marketing image © Modon, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/seed-residences-almarkaz-adgm/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'1–3 BR shown Available; penthouse on request', lastChecked:'21 Dec 2026' },
  { id:'aram-tower-reem', name:'Aram Tower', developer:'Urban Capital', emirate:'Abu Dhabi', area:'Al Reem Island', photo:'https://db80kgvqx45r.cloudfront.net/urban_capital_aram_tower_al_reem_aerial_render_2625677b78.jpg',
    usp:'145 Al Reem homes, maid’s room in every unit, already 16.4% built', highlights:['Launched Dec 2026, construction started Jan 2026','1–3 BR, each with maid’s room','Handover expected 2028'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[1,2,3], bedsLabel:'1 – 3 BR', priceFrom:'AED 1,800,000', planLabel:'On enquiry', handoverLabel:'2028',
    source:'OffPlan Insider project page, verified with developer', sourceUrl:'https://offplaninsider.com/projects/aram-tower-al-reem-island/', sourceDate:'17 Dec 2026',
    photoCredit:'Developer marketing image © Urban Capital Development', photoSourceUrl:'https://www.propertynewsint.com/news/urban-capital-launches-145-unit-aram-tower-on-abu-dhabis-al-reem-island',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked'], handover:['1-2 years','2-3 years'], inventoryStatus:'Available', inventoryNote:'December 2026 launch, 145 homes released', lastChecked:'21 Dec 2026' },

  // --- Nakheel + latest launches (21 Dec 2026), inventory-checked; sources internal only ---
  { id:'palm-central-frond-d-nakheel', name:'Palm Central Private Residences — Frond D', developer:'Nakheel', emirate:'Dubai', area:'Palm Jebel Ali', photo:'https://media.offplaninsider.com/2026/09/palm-central-private-residences-palm-jebel-ali-aerial-800.webp',
    usp:'Newest Palm Jebel Ali apartments — Golden Visa entry, 70/30 plan', highlights:['216 waterfront homes launched 24 Nov 2026','1–5 BR apartments, duplex townhouses and penthouses','Direct beach access between Fronds C and D'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[1,2,3], bedsLabel:'1 – 5 BR + townhouses', priceFrom:'AED 2,500,000', planLabel:'20% down · 70/30 (1–2 BR) · 60/40 larger', handoverLabel:'Oct 2030',
    source:'Nakheel official launch 24 Nov 2026 + price sheet via Topdar 18 Dec 2026', sourceUrl:'https://www.nakheel.com/en/new-launches/palm-central-private-residences', sourceDate:'18 Dec 2026',
    photoCredit:'Developer marketing image © Nakheel, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/palm-central-private-residences-palm-jebel-ali/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'Latest release Nov 2026 — selling, confirm live units', lastChecked:'21 Dec 2026' },
  { id:'palm-springs-phase2-nakheel', name:'Palm Springs Phase 2 — Aliso Townhouses', developer:'Nakheel', emirate:'Dubai', area:'Hessyan, Jebel Ali (beside Palm Jebel Ali)', photo:'https://media.offplaninsider.com/2026/12/palm-springs-phase-2-by-nakheel-jebel-ali-4-plex-townhouses-800.webp',
    usp:'Phase 1 sold out in 4 days — Phase 2 townhouses now released', highlights:['3–4 BR Aliso townhouses, private gardens','10% down, 40% on handover','Canyon Park, country club and racquet club community'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[3], bedsLabel:'3 – 4 BR townhouses (+ villas)', priceFrom:'AED 3,840,000', planLabel:'10% down · 60/40', handoverLabel:'Oct 2030',
    source:'Nakheel Phase 2 release 15–16 Dec 2026, price list verified', sourceUrl:'https://offplaninsider.com/projects/palm-springs-phase-2-by-nakheel-jebel-ali/', sourceDate:'19 Dec 2026',
    photoCredit:'Developer marketing image © Nakheel, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/palm-springs-phase-2-by-nakheel-jebel-ali/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'Released 16 Dec 2026 — 3 BR shown Available, high demand', lastChecked:'21 Dec 2026' },
  { id:'bay-grove-nakheel', name:'Bay Grove Residences', developer:'Nakheel', emirate:'Dubai', area:'Dubai Islands', photo:'https://media.offplaninsider.com/2026/10/bay-grove-residences-nakheel-aerial-bay-800.webp',
    usp:'Nakheel beachfront apartments under AED 2M entry', highlights:['Phase 3 from AED 1.9M, final Phase 4 from AED 2M','Beach boardwalk, infinity pool, Marina District','Larger units reach Golden Visa value'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[1,2,3], bedsLabel:'1 – 4 BR', priceFrom:'AED 1,900,000', planLabel:'20% down · 70/30', handoverLabel:'Mar–Jun 2029 by phase',
    source:'Nakheel price sheets Phase 3/4, verified', sourceUrl:'https://offplaninsider.com/projects/bay-grove-residences-dubai-islands/', sourceDate:'20 Nov 2026, checked 21 Dec 2026',
    photoCredit:'Developer marketing image © Nakheel, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/bay-grove-residences-dubai-islands/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked'], handover:['2-3 years'], inventoryStatus:'Available', inventoryNote:'Two phases on sale — 1–4 BR shown Available', lastChecked:'21 Dec 2026' },
  { id:'bay-estate-nakheel', name:'Bay Estate', developer:'Nakheel', emirate:'Dubai', area:'Dubai Islands', photo:'https://media.offplaninsider.com/2026/09/bay-estate-nakheel-villa-garden-pool-800.webp',
    usp:'Gated lagoon villas/townhouses by Nakheel — Golden Visa', highlights:['3–4 BR townhouses and garden villas','Swimming lagoons, beach club, pool clubhouses','Average prices published — exact unit on enquiry'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[3], bedsLabel:'3 – 4 BR townhouses/villas', priceFrom:'AED 5,900,000', planLabel:'20% down · 60/40', handoverLabel:'Jan 2031',
    source:'Nakheel average prices by type, verified', sourceUrl:'https://offplaninsider.com/projects/bay-estate-dubai-islands/', sourceDate:'20 Nov 2026, checked 21 Dec 2026',
    photoCredit:'Developer marketing image © Nakheel, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/bay-estate-dubai-islands/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Verify availability', inventoryNote:'EOI/sales stage — confirm live inventory and exact price', lastChecked:'21 Dec 2026' },
  { id:'beach-collection-frond-j-nakheel', name:'The Beach Collection — Palm Jebel Ali Frond J', developer:'Nakheel', emirate:'Dubai', area:'Palm Jebel Ali', photo:'https://www.evaraproperties.io/img/launch-radar/nakheel-frond-j/bluejay-villa-beach-side.webp',
    usp:'Ultra-luxury beachfront villas, private beach — EOI open', highlights:['5–6 BR beach villas on Frond J','20% booking, 70/30 plan','One of final frond villa opportunities'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[3], bedsLabel:'5 – 6 BR villas', priceFrom:'AED 26,030,000', planLabel:'20% down · 70/30', handoverLabel:'Mar 2030',
    source:'Nakheel broker toolkit price sheet Dec 2026 via Element One, checked 10 Dec', sourceUrl:'https://elementone.me/new-launches/nakheel-palm-jebel-ali-beach-collection', sourceDate:'10 Dec 2026',
    photoCredit:'Developer marketing image © Nakheel', photoSourceUrl:'https://www.evaraproperties.io/launch-radar/nakheel-frond-j/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Limited', inventoryNote:'EOI open Dec 2026 — limited frond release, allocation only', lastChecked:'21 Dec 2026' },
  { id:'solaya-8-meraas', name:'Solaya 8 by Meraas', developer:'Meraas', emirate:'Dubai', area:'La Mer, Jumeirah 1', photo:'https://media.offplaninsider.com/2026/09/solaya-beach-buildings-800.webp',
    usp:'Foster + Partners beachfront — latest La Mer launch', highlights:['2–5 BR, private crescent beach, headland position','20% down, 40% on handover','Golden Visa from entry price'],
    goldenVisa:true, gvLabel:'Golden Visa AED 2M+', beds:[2,3], bedsLabel:'2 – 5 BR', priceFrom:'AED 16,560,000', planLabel:'20% down · 20/40/40', handoverLabel:'Apr 2030',
    source:'Meraas price list verified 21 Dec 2026', sourceUrl:'https://offplaninsider.com/projects/solaya-8-la-mer/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Meraas, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/solaya-8-la-mer/',
    budgetBands:['2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'New launch Dec 2026 — selling, confirm residence', lastChecked:'21 Dec 2026' },
  { id:'shahrukhz-residences-danube', name:'Shahrukhz Residences by Danube', developer:'Danube Properties', emirate:'Dubai', area:'Dubai Maritime City', photo:'https://shahrukhzresidences.ae/images/shahrukhz-residences-danube-tower-yacht-marina.webp',
    usp:'Fully furnished waterfront tower — only 30% before handover', highlights:['Studio–3 BR furnished, sea views','30/70 plan, 10% to start','40+ amenities, residents yacht'],
    goldenVisa:true, gvLabel:'Golden Visa possible (1 BR+)', beds:[0,1,2,3], bedsLabel:'Studio – 3 BR', priceFrom:'AED 1,731,000', planLabel:'10% start · 30/70', handoverLabel:'Dec 2029',
    source:'Danube inventory 23 Nov / price list checked 11 Dec 2026', sourceUrl:'https://offplanhelp.com/launches/shahrukhz-residences-by-danube/', sourceDate:'11 Dec 2026',
    photoCredit:'Developer marketing image © Danube Properties', photoSourceUrl:'https://shahrukhzresidences.ae/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked','Post-handover'], handover:['2-3 years','3+ years'], inventoryStatus:'Available', inventoryNote:'Selling — cheapest studio AED 1.731M checked 11 Dec', lastChecked:'21 Dec 2026' },
  { id:'globna-dubai-south', name:'Globna', developer:'Crystal Bay Development', emirate:'Dubai', area:'Dubai South', photo:'https://media.offplaninsider.com/2026/12/globna-dubai-south-exterior-800.webp',
    usp:'Latest Dubai South launch — studio under AED 700K, sales open', highlights:['Studio–3 BR boutique building, 72 homes','20% booking, post-handover option up to 50 months','40 homes unsold checked 20 Dec 2026'],
    goldenVisa:false, beds:[0,1,2,3], bedsLabel:'Studio – 3 BR', priceFrom:'AED 683,791', planLabel:'20% down · 20/20/60 (options)', handoverLabel:'Q3 2028',
    source:'Developer listing 17 Dec 2026, checked 21 Dec', sourceUrl:'https://homes.me/projects/globna', sourceDate:'17 Dec 2026',
    photoCredit:'Developer marketing image © Crystal Bay Development, via OffPlan Insider', photoSourceUrl:'https://offplaninsider.com/projects/globna-dubai-south/',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked','Post-handover','1% monthly style'], handover:['1-2 years'], inventoryStatus:'Available', inventoryNote:'Sales open 17 Dec — 40 of 45 released unsold', lastChecked:'21 Dec 2026' },
  // --- Parsed internally from broker/off-plan sites + second-source verified 21 Dec 2026; sources never shown publicly ---
  { id:'derby-heights-amis', name:'Derby Heights by AMIS', developer:'AMIS Development', emirate:'Dubai', area:'MBR District 11, Meydan', photo:'https://uae.hsproperty.ae/assets/img/img-01c1f2bdd827ab9c-800.webp',
    usp:'Boutique Meydan building — 70% due on handover', highlights:['51 homes, 1–2 BR, rooftop infinity pool','10% booking, 20% during construction','Near Meydan Racecourse, Downtown about 12 min'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[1,2], bedsLabel:'1 – 2 BR', priceFrom:'AED 1,317,739', planLabel:'10/20/70', handoverLabel:'Q4 2027',
    source:'H&S Property off-plan page + Homes.me developer listing 17 Dec 2026', sourceUrl:'https://uae.hsproperty.ae/off-plan-projects/', sourceDate:'17 Dec 2026',
    photoCredit:'Developer marketing image © AMIS Development', photoSourceUrl:'https://uae.hsproperty.ae/off-plan-projects/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked'], handover:['1-2 years'], inventoryStatus:'Available', inventoryNote:'Selling — developer price list checked 17 Dec 2026', lastChecked:'21 Dec 2026' },
  { id:'waterfront-missoni-reem', name:'Waterfront by Missoni', developer:'Emirates Developments', emirate:'Abu Dhabi', area:'Al Reem Island', photo:'https://uae.hsproperty.ae/assets/img/img-33a6d7bf1c945bb4-800.webp',
    usp:'Missoni-branded waterfront tower — 5% to book, 60% on handover', highlights:['250 residences, 38 floors, sea/canal views','1 BR from AED 1.9M, 2 BR from AED 2.6M','Resort pool deck, waterfront balconies, padel'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[1,2,3], bedsLabel:'1 – 5 BR', priceFrom:'AED 1,900,000', planLabel:'5% down · 40/60', handoverLabel:'Q2 2030',
    source:'H&S Property off-plan page + developer listing checked 21 Dec 2026', sourceUrl:'https://uae.hsproperty.ae/off-plan-projects/', sourceDate:'21 Dec 2026',
    photoCredit:'Developer marketing image © Emirates Developments', photoSourceUrl:'https://uae.hsproperty.ae/off-plan-projects/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'Now selling — launched Oct 2026, confirm live units', lastChecked:'21 Dec 2026' },
  { id:'maserati-island-samana', name:'Maserati Island by Samana Collecta', developer:'Samana Collecta', emirate:'Dubai', area:'The World Islands', photo:'https://uae.hsproperty.ae/assets/img/img-c5e693f694a54897-800.webp',
    usp:'Maserati-branded island homes — 1% monthly plan options', highlights:['First release 232 homes with private pools','Studios from AED 1.5M, boat-access island living','Post-handover payment options published'],
    goldenVisa:true, gvLabel:'Golden Visa possible (2M+ units)', beds:[0,1,2,3], bedsLabel:'Studio – 3 BR + villas', priceFrom:'AED 1,500,000', planLabel:'1% monthly / 50% post-handover options', handoverLabel:'Q4 2030 – Q1 2031',
    source:'H&S Property off-plan page + developer price list 3 Dec 2026, DLD project 4397', sourceUrl:'https://uae.hsproperty.ae/off-plan-projects/', sourceDate:'3 Dec 2026',
    photoCredit:'Developer marketing image © Samana Collecta', photoSourceUrl:'https://uae.hsproperty.ae/off-plan-projects/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked','1% monthly style','Post-handover'], handover:['3+ years'], inventoryStatus:'Available', inventoryNote:'On sale — first release, confirm allocation', lastChecked:'21 Dec 2026' },

  // --- Mark's Imtiaz focus (23 Dec 2026); sources internal only, never shown publicly ---
  { id:'kore-imtiaz-dlrc', name:'KORE by Imtiaz', developer:'Imtiaz Developments', emirate:'Dubai', area:'Dubai Land Residence Complex (DLRC)', photo:'https://smproperties.ae/images/projects/kore-1.jpg',
    usp:'Wellness-focused furnished homes — post-handover plan option', highlights:['Current available studio from AED 706,354 checked 22 Dec; launch price was AED 679,000','50/50 plan or 60/40 with 40% over 3 years after handover','Studio, 1 and 2 BR; gym, padel, rooftop pools and recovery spaces'],
    goldenVisa:false, beds:[0,1,2], bedsLabel:'Studio – 2 BR', priceFrom:'AED 706,354', planLabel:'20% down · 50/50 or 60/40 post-handover', handoverLabel:'Q4 2028',
    source:'Developer factsheet via broker project pages + current price list checked 22 Dec 2026', sourceUrl:'https://impalarealestate.com/projects/kore-by-imtiaz/', sourceDate:'22 Dec 2026',
    photoCredit:'Developer marketing image © Imtiaz Developments', photoSourceUrl:'https://smproperties.ae/blog-kore-by-imtiaz-dubai-land-residence-complex',
    budgetBands:['under-1m','1-2m'], planStyles:['Construction-linked','Post-handover'], handover:['2-3 years'], inventoryStatus:'Available', inventoryNote:'Focus project — 18 released homes unsold checked 22 Dec 2026', lastChecked:'23 Dec 2026' },
  { id:'the-vault-imtiaz-majan', name:'The Vault by Imtiaz', developer:'Imtiaz Developments', emirate:'Dubai', area:'Majan', photo:'https://graf.ae/images/projects/the-vault/hero.webp',
    usp:'Commercial focus: boutique freehold offices + retail in Majan', highlights:['69 offices from 676 sq ft and 8 retail units from 893 sq ft','Offices from AED 1,340,000; retail from AED 2,400,000','Commercial purchase: confirm VAT, DLD fee and live unit before booking'],
    goldenVisa:false, beds:[], bedsLabel:'Offices & retail (commercial)', priceFrom:'AED 1,340,000', planLabel:'20/30/50', handoverLabel:'Q4 2028 target — verify',
    source:'Developer launch terms + current price list checked 22 Dec 2026; DLD planned completion differs', sourceUrl:'https://impalarealestate.com/projects/the-vault-by-imtiaz/', sourceDate:'22 Dec 2026',
    photoCredit:'Developer marketing image © Imtiaz Developments', photoSourceUrl:'https://graf.ae/imtiaz/the-vault/',
    budgetBands:['1-2m','2m+'], planStyles:['Construction-linked'], handover:['2-3 years'], inventoryStatus:'Limited', inventoryNote:'Focus project — 2 units unsold on checked price list 22 Dec; handover date to verify in SPA', lastChecked:'23 Dec 2026' },
];

export const IMTIAZ_FOCUS_IDS = ['canvas-residence-imtiaz','chavelle-imtiaz-meydan','kore-imtiaz-dlrc','the-vault-imtiaz-majan'];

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
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState('inventory');
  const [detail, setDetail] = useState<Project | null>(null);
  const [selected, setSelected] = useState<Project | null>(null);
  const [copied, setCopied] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState({
    name: '', whatsapp: '', budgetAED: '', downPayment: '', paymentPlan: '',
    handoverTimeline: '', buyerType: '', finance: '', goldenVisa: '',
    bookingTimeline: '', viewingIntent: '', message: '', website: '',
  });
  const [sending, setSending] = useState(false);
  const [visibleCount, setVisibleCount] = useState(9);
  const [showFilters, setShowFilters] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [viewMode, setViewMode] = useState<'grid'|'list'>('grid');
  const [savedOnly, setSavedOnly] = useState(false);
  const [saved, setSaved] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('ep-saved-projects') || '[]'); } catch { return []; } });
  const toggleSaved = (id: string) => setSaved((prev) => { const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]; try { localStorage.setItem('ep-saved-projects', JSON.stringify(next)); } catch {} return next; });
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ acknowledgement: string; questions: string[]; priority: string } | null>(null);

  const utm = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const q = new URLSearchParams(window.location.search);
    const parts = ['utm_source','utm_medium','utm_campaign','utm_content'].map(k=>q.get(k)?`${k}=${q.get(k)}`:'').filter(Boolean);
    return parts.join(' ');
  }, []);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const proj = PROJECTS.find((x) => x.id === q.get('project'));
    if (proj) setSelected(proj);
    document.title = 'UAE Off-Plan Properties from AED 510K | Master Dubai Realtor';
    document.body.style.backgroundColor = '#F4F7F5';
  }, []);

  useEffect(() => { setVisibleCount(9); }, [emirate, area, budget, beds, plan, handover, availableOnly, sortBy, keyword, savedOnly]);
  useEffect(() => {
    const el = formRef.current; if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setFormVisible(e.isIntersecting), { threshold: 0.12 });
    io.observe(el); return () => io.disconnect();
  }, []);
  const areas = useMemo(
    () => [...new Set(PROJECTS.filter((p) => emirate === 'All UAE' || p.emirate === emirate).map((p) => p.area))],
    [emirate],
  );
  const priceNum = (p: Project) => Number(p.priceFrom.replace(/[^0-9]/g, '')) || Number.MAX_SAFE_INTEGER;
  const invRank = (p: Project) => (p.inventoryStatus === 'Available' ? 0 : p.inventoryStatus === 'Limited' ? 1 : 2);
  const focusRank = (p: Project) => { const i = IMTIAZ_FOCUS_IDS.indexOf(p.id); return i === -1 ? 99 : i; };
  const filtered = PROJECTS.filter((p) =>
    (emirate === 'All UAE' || p.emirate === emirate) &&
    (!area || p.area === area) &&
    (!budget || p.budgetBands.includes(budget)) &&
    (!beds || p.beds.length === 0 || p.beds.includes(Number(beds))) &&
    (!plan || p.planStyles.includes(plan)) &&
    (!handover || p.handover.includes(handover)) &&
    (!availableOnly || p.inventoryStatus === 'Available') &&
    (!savedOnly || saved.includes(p.id)) &&
    (!keyword.trim() || `${p.name} ${p.area} ${p.emirate} ${p.developer}`.toLowerCase().includes(keyword.trim().toLowerCase())),
  ).sort((a, b) =>
    sortBy === 'price-asc' ? priceNum(a) - priceNum(b)
    : sortBy === 'price-desc' ? priceNum(b) - priceNum(a)
    : focusRank(a) - focusRank(b) || invRank(a) - invRank(b) || priceNum(a) - priceNum(b),
  );
  const availableCount = PROJECTS.filter((p) => p.inventoryStatus === 'Available').length;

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
    e.preventDefault(); setError('');
    const missing = [
      !form.name.trim() && 'your name',
      form.whatsapp.replace(/\D/g, '').length < 7 && 'a valid WhatsApp number with country code',
      !(Number(form.budgetAED.replace(/[^0-9.]/g, '')) >= 1000) && 'your budget (AED)',
      !form.bookingTimeline && 'booking timeline',
      !form.finance && 'finance route',
      !form.buyerType && 'buyer type (investment / end-use)',
      !form.viewingIntent && 'viewing preference',
    ].filter(Boolean) as string[];
    if (missing.length) { setError(`Please complete: ${missing.join(', ')}. This helps Mark shortlist correctly — no obligation.`); return; }
    setSending(true);
    try {
      const res = await fetch('/api/public/offplan-enquiry', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          project: selected?.name || 'UAE off-plan (general enquiry)', message: [form.message, utm ? `[Ad tracking: ${utm}]` : ''].filter(Boolean).join(' '),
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
    <div className="ep-client ep-premium min-h-screen bg-[#F7F3EC] font-sans text-slate-800">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white"><Building2 className="h-5 w-5" /></span>
            <div className="min-w-0 leading-tight">
              <p className="whitespace-nowrap font-bold text-slate-900">Master Dubai Realtor</p>
              <p className="truncate text-xs text-slate-500">Mark Stephen · Broker · UAE Off-Plan</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={copyLink} className="hidden min-h-11 items-center gap-1.5 rounded-full border border-emerald-700/30 px-3 py-2 text-[13px] font-semibold text-emerald-800 min-[400px]:flex">
              <Copy className="h-4 w-4" />{copied ? 'Copied!' : 'Copy link'}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${portalUrl}`)}`} target="_blank" rel="noreferrer"
              className="hidden min-h-11 items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-2 text-[13px] font-semibold text-white sm:flex">
              <Share2 className="h-4 w-4" />Share
            </a>
            <a href="/login" className="flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-[#0F2A44] px-4 py-2 text-[13px] font-black text-white">Broker Login</a>
          </div>
        </div>
        <PublicNav active="offplan" />
      </header>

      {/* Hero */}
      <section className="ep-premium-hero relative overflow-hidden bg-[#0A1626]">
        <img decoding="async" src={HERO} alt="Dubai skyline and Burj Khalifa at sunset — UAE off-plan properties" onError={(e)=>{(e.target as HTMLImageElement).style.display='none';}} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/20" />
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-8 sm:py-20">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> {PROJECTS.length} projects with inventory · Imtiaz focus checked 23 Dec 2026
          </span>
          <p className="mt-5 text-[12px] font-bold uppercase tracking-[0.28em] text-[#C9A86A]">— Dubai Real Estate</p>
          <h1 className="ep-serif mt-2 max-w-2xl text-[44px] font-medium leading-[1.02] text-white sm:text-7xl">
            Find your place<br /><span className="italic text-[#E8C97E]">in Dubai.</span>
          </h1>
          <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-white/90">
            Explore developer launches, ready homes and investment properties with Mark Stephen, Master Dubai Realtor. UAE off-plan from AED 510,000 — Mark confirms live price and availability personally.
          </p>
          <div className="mt-4 grid gap-2 min-[430px]:flex min-[430px]:flex-wrap">
            <a href="https://wa.me/971585538382?text=Hi%20Mark%2C%20I%27m%20interested%20in%20UAE%20off-plan.%20Please%20share%20available%20projects%20in%20my%20budget." target="_blank" rel="noreferrer" className="ep-cta-wa rounded-full px-5 py-3.5 text-center text-sm font-black shadow">WhatsApp Mark — fastest reply</a>
            <a href="#projects" className="ep-cta-navy rounded-full px-5 py-3.5 text-center text-sm font-black shadow">Browse {availableCount} available projects</a>
          </div>
          <p className="mt-3 text-[13px] font-semibold text-white/85">Personal reply from Mark Stephen, broker · Indicative prices confirmed before booking</p>
        </div>
      </section>

      {/* Premium search panel */}
      <section aria-label="Search properties" className="relative z-10 mx-auto -mt-6 max-w-6xl px-3 sm:px-4">
        <div className="grid grid-cols-2 gap-3 border border-[#E3D9C6] bg-[#FBF8F1] p-4 shadow-xl lg:grid-cols-4">
          <label className="text-sm font-bold text-[#14231B]">Market
            <select aria-label="Market" defaultValue="offplan" onChange={(e)=>{ if(e.target.value==='secondary'||e.target.value==='rentals') window.location.href='/secondary'; }} className="mt-1.5 w-full border border-[#D8CDB6] bg-white px-3 py-3 font-semibold">
              <option value="all">All markets</option><option value="offplan">Off-plan</option><option value="secondary">Secondary sale</option><option value="rentals">Rentals</option>
            </select></label>
          <label className="text-sm font-bold text-[#14231B]">Location
            <select aria-label="Location" value={emirate} onChange={(e)=>{setEmirate(e.target.value); setArea('');}} className="mt-1.5 w-full border border-[#D8CDB6] bg-white px-3 py-3 font-semibold">
              {EMIRATES.map(e=><option key={e} value={e}>{e==='All UAE'?'All locations':e}</option>)}
            </select></label>
          <label className="text-sm font-bold text-[#14231B]">Property type
            <select aria-label="Property type" value={beds} onChange={(e)=>setBeds(e.target.value)} className="mt-1.5 w-full border border-[#D8CDB6] bg-white px-3 py-3 font-semibold">
              <option value="">All types</option><option value="0">Studio</option><option value="1">1 bedroom</option><option value="2">2 bedrooms</option><option value="3">3+ bedrooms</option>
            </select></label>
          <label className="text-sm font-bold text-[#14231B]">Keywords
            <input aria-label="Keywords" value={keyword} onChange={(e)=>setKeyword(e.target.value)} placeholder="Building, community" className="mt-1.5 w-full border border-[#D8CDB6] bg-white px-3 py-3 font-semibold" /></label>
          <a href="#projects" className="col-span-2 flex items-center justify-center gap-2 bg-[#14231B] px-5 py-4 text-base font-bold text-white lg:col-span-4">Search properties <Search className="h-4 w-4 text-[#C9A86A]" /></a>
        </div>
      </section>

      {/* Trust strip: honest signals, no fake proof */}
      <section aria-label="Why enquire with Mark" className="border-b border-[#E7E0D2] bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 py-4 text-center lg:grid-cols-4">
          {[['Personal reply','Mark replies himself on WhatsApp'],['Inventory checked','Available / Limited shown honestly'],['No obligation','Price & plan confirmed before booking'],['Easy next step','Enquire, WhatsApp, or book a call']].map(([t,d])=>(
            <div key={t} className="rounded-2xl bg-[#FAF8F3] px-3 py-3 ring-1 ring-[#E7E0D2]">
              <p className="text-sm font-black text-[#0F2A44]">{t}</p><p className="mt-0.5 text-[13px] leading-snug text-[#52606D]">{d}</p>
            </div>))}
        </div>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-2 px-4 pb-4">
          <span className="text-sm font-bold text-[#0F2A44]">Easy closing:</span>
          <span className="ep-chip rounded-full px-3 py-1.5 text-[13px] font-semibold">1 · Shortlist by budget</span>
          <span className="ep-chip rounded-full px-3 py-1.5 text-[13px] font-semibold">2 · Confirm live unit &amp; plan</span>
          <span className="ep-chip rounded-full px-3 py-1.5 text-[13px] font-semibold">3 · Book with developer</span>
          <a href="/book/mark" className="ep-cta-book rounded-full px-4 py-2 text-sm font-black">Book meeting / Zoom</a>
          <a href="/agent/mark" className="rounded-full px-3 py-2 text-sm font-bold text-[#087A52] underline">Meet your broker</a>
        </div>
      </section>
      {/* Channel Partners branding */}
      <section aria-label="Channel Partners" className="bg-[#FAF8F3] px-3 pt-5 sm:px-4">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0F2A44] via-[#123B63] to-emerald-900 px-5 py-7 text-white shadow-xl ring-1 ring-amber-300/40 sm:px-8 sm:py-9">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber-300/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl" />
          <div className="relative grid items-center gap-6 lg:grid-cols-[1.35fr_1fr]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-[#0F2A44]"><Handshake className="h-3.5 w-3.5" /> Channel Partners · Mark Stephen</span>
              <h2 className="mt-3 text-[30px] font-black leading-[1.08] sm:text-4xl">Refer. Relax. <span className="text-amber-300">Earn.</span></h2>
              <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-white/90">Know someone buying in Dubai or the UAE? Introduce them to <b>Mark Stephen, Master Dubai Realtor</b> — Mark handles qualification, options, viewing, negotiation and developer submission. You earn commission when the deal closes.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href="/partners" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-amber-300 px-5 py-3 text-sm font-black text-[#0F2A44] shadow hover:bg-amber-200">Join as Partner <ArrowRight className="h-4 w-4" /></a>
                <a href="/partners/agreement" className="inline-flex min-h-11 items-center rounded-full bg-white/10 px-5 py-3 text-sm font-black text-white ring-1 ring-white/35 backdrop-blur hover:bg-white/20">Read the agreement</a>
              </div>
            </div>
            <div className="grid gap-2.5">
              {[['Adjustable commission','20% starting point — Mark can agree a different % per partner or per referral.'],['Your own dashboard','Referral link, client tracking and commission status in one login.'],['Two referrers? Fair split','Same client from two partners — Mark can split the commission, e.g. 50/50.']].map(([t,d])=>(
                <div key={t} className="flex gap-3 rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15 backdrop-blur">
                  <BadgePercent className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                  <div><p className="text-sm font-black">{t}</p><p className="mt-0.5 text-[13px] leading-snug text-white/85">{d}</p></div>
                </div>))}
              <p className="flex items-center gap-1.5 px-1 text-[13px] font-semibold text-white/85"><Users className="h-4 w-4 text-amber-300" /> Friends, family, colleagues, community — anyone can refer with the client’s consent.</p>
            </div>
          </div>
        </div>
      </section>


      {/* Mark's Imtiaz focus */}
      <section aria-label="Imtiaz focus projects" className="mx-auto max-w-6xl px-3 pt-6 sm:px-4">
        <div className="rounded-3xl bg-[#0F2A44] p-4 text-white sm:p-5">
          <p className="text-xs font-black uppercase tracking-widest text-amber-300">★ Focus projects · Imtiaz</p>
          <h2 className="mt-1 text-xl font-black">Chavelle · KORE · The Vault</h2>
          <p className="mt-1 text-sm text-white/85">Meydan Horizon homes from AED 2,100,000 · DLRC wellness homes from AED 706,354 · Majan offices/retail from AED 1,340,000. Indicative — Mark confirms live unit, plan and handover.</p>
          <div className="mt-3 flex flex-wrap gap-2">{IMTIAZ_FOCUS_IDS.map(id=>{const p=PROJECTS.find(x=>x.id===id)!;return <a key={id} href={`/property/${id}`} className="rounded-full bg-white px-3.5 py-2 text-[13px] font-black text-[#0F2A44]">{p.name} · {p.priceFrom}</a>;})}</div>
        </div>
      </section>

      {/* Filters */}
      <section id="projects" className="mx-auto max-w-6xl scroll-mt-20 px-3 pt-7 sm:px-4 sm:pt-8">
        <p className="text-[12px] font-bold uppercase tracking-[0.28em] text-[#8A6D3B]">— Property Collection</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <h2 className="ep-serif text-4xl font-medium leading-[1.05] text-[#14231B] sm:text-5xl">Browse<br />properties</h2>
          <div className="flex flex-col gap-2" role="group" aria-label="View mode">
            <button onClick={()=>setViewMode('grid')} aria-pressed={viewMode==='grid'} className={`min-h-11 px-6 py-2.5 font-bold ${viewMode==='grid'?'bg-[#14231B] text-white':'border border-[#D8CDB6] bg-white text-[#14231B]'}`}>Grid</button>
            <button onClick={()=>setViewMode('list')} aria-pressed={viewMode==='list'} className={`min-h-11 px-6 py-2.5 font-bold ${viewMode==='list'?'bg-[#14231B] text-white':'border border-[#D8CDB6] bg-white text-[#14231B]'}`}>List</button>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Property market">
          <button onClick={()=>setSavedOnly(false)} className={`min-h-11 px-5 py-2.5 font-bold ${!savedOnly?'bg-[#14231B] text-white':'border border-[#D8CDB6] bg-white'}`}>All properties</button>
          <button onClick={()=>setSavedOnly(false)} className="min-h-11 border border-[#D8CDB6] bg-white px-5 py-2.5 font-bold">Off-plan</button>
          <a href="/secondary" className="flex min-h-11 items-center border border-[#D8CDB6] bg-white px-5 py-2.5 font-bold">Secondary sale</a>
          <a href="/secondary" className="flex min-h-11 items-center border border-[#D8CDB6] bg-white px-5 py-2.5 font-bold">Rentals</a>
          <button onClick={()=>setSavedOnly(true)} aria-pressed={savedOnly} className={`min-h-11 px-5 py-2.5 font-bold ${savedOnly?'bg-[#14231B] text-white':'border border-[#D8CDB6] bg-white'}`}>Saved{saved.length?` (${saved.length})`:''}</button>
        </div>
        <p className="mt-1 text-sm text-slate-500">Only projects still selling — {availableCount} Available, plus Limited / Verify-availability stock, Imtiaz focus projects checked 23 Dec 2026. Sold-out and completed projects are removed. Starting prices are indicative; Mark confirms live units before you book. </p>
        <div className="ep-scroll -mx-3 mt-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
          {EMIRATES.map((e) => (
            <button key={e} onClick={() => { setEmirate(e); setArea(''); }}
              className={`min-h-11 shrink-0 rounded-full px-4 py-2 text-sm font-bold ${emirate === e ? 'bg-emerald-700 text-white' : 'bg-white text-slate-700 border border-emerald-900/15'}`}>
              {e}
            </button>
          ))}
        </div>
        {/* One-tap budget paths — the way most buyers actually shop */}
        <div className="ep-scroll -mx-3 mt-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="Shop by budget">
          {BUDGETS.map((b) => (
            <button key={b.value || 'any'} onClick={() => setBudget(b.value)} aria-pressed={budget === b.value}
              className={`min-h-11 shrink-0 rounded-full px-4 py-2 text-sm font-bold ${budget === b.value ? 'bg-[#0F2A44] text-white' : 'bg-white text-slate-700 border border-emerald-900/15'}`}>
              {b.value === '' ? 'Any budget' : b.label}
            </button>
          ))}
          <button onClick={() => setAvailableOnly((v) => !v)} aria-pressed={availableOnly}
            className={`min-h-11 shrink-0 rounded-full px-4 py-2 text-sm font-bold ${availableOnly ? 'bg-emerald-700 text-white' : 'bg-white text-slate-700 border border-emerald-900/15'}`}>
            ● Available only ({availableCount})
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}
            className="flex min-h-11 items-center gap-1.5 rounded-full border border-emerald-700/30 bg-white px-4 py-2 text-sm font-bold text-emerald-800">
            {showFilters ? 'Hide filters' : 'More filters: area, beds, plan, handover'}
            <ChevronDown className={`h-4 w-4 transition ${showFilters ? 'rotate-180' : ''}`} />
          </button>
          <span className="text-sm text-slate-500" aria-live="polite">{filtered.length} projects · Imtiaz focus first, then Available</span>
          {(area || beds || plan || handover || budget || availableOnly || emirate !== 'All UAE') && (
            <button onClick={() => { setEmirate('All UAE'); setArea(''); setBudget(''); setBeds(''); setPlan(''); setHandover(''); setAvailableOnly(false); }}
              className="min-h-11 rounded-full px-3 py-2 text-sm font-bold text-rose-700 underline">Clear all</button>
          )}
        </div>
        {showFilters && (
        <div className="mt-3 grid grid-cols-2 gap-2 [&>select]:min-w-0 sm:grid-cols-3 lg:grid-cols-5">
          <select aria-label="Area" value={area} onChange={(e) => setArea(e.target.value)} className={inputCls}>
            <option value="">All areas</option>{areas.map((a) => <option key={a}>{a}</option>)}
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
          <select aria-label="Sort projects" value={sortBy} onChange={(e) => setSortBy(e.target.value)} className={inputCls}>
            <option value="inventory">Sort: Available first</option>
            <option value="price-asc">Sort: Price low → high</option>
            <option value="price-desc">Sort: Price high → low</option>
          </select>
        </div>
        )}

        {/* Cards */}
        {filtered.length === 0 && (
          <div className="mt-8 rounded-3xl bg-white p-8 text-center text-slate-500">
            No projects match those filters yet — <button className="font-bold text-emerald-700 underline" onClick={() => enquire(null)}>register your requirement</button> and Mark will source it.
          </div>
        )}
        <div className={viewMode==='list' ? 'mt-6 grid gap-5' : 'mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3'}>
          {filtered.slice(0, visibleCount).map((p) => (
            <article key={p.id} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-emerald-900/10">
              <button onClick={() => setDetail(p)} aria-label={`View ${p.name} details`} className="relative block w-full text-left">
                <img src={p.photo} alt={`${p.name} by ${p.developer} in ${p.area}, ${p.emirate} — off-plan project`} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="ep-img w-full" />
                <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur">{p.emirate}</span>
                <span className={`absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white ${p.inventoryStatus === 'Available' ? 'bg-[#087A52]' : p.inventoryStatus === 'Limited' ? 'bg-[#B45309]' : 'bg-[#475569]'}`}>● {p.inventoryStatus}</span>
                {IMTIAZ_FOCUS_IDS.includes(p.id) && (<span className="absolute bottom-3 right-3 rounded-full bg-[#0F2A44] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-amber-300">★ Imtiaz Focus</span>)}
                {p.goldenVisa && (
                  <span className="absolute right-16 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-amber-950">{p.gvLabel || 'Golden Visa'}</span>
                )}
              </button>
              <div className="relative p-4 sm:p-5">
                <button onClick={() => toggleSaved(p.id)} aria-label={saved.includes(p.id) ? `Remove ${p.name} from saved` : `Save ${p.name}`} aria-pressed={saved.includes(p.id)} className="absolute -top-7 right-4 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-lg ring-1 ring-black/10">
                  <Heart className={`h-6 w-6 ${saved.includes(p.id) ? 'fill-rose-600 text-rose-600' : 'text-[#14231B]'}`} />
                </button>
                <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-emerald-700"><MapPin className="h-3.5 w-3.5" />{p.area}</p>
                <h3 className="mt-1 text-lg font-black leading-snug text-slate-900"><a href={`/property/${p.id}`} className="hover:underline">{p.name}</a></h3>
                <p className="mt-1.5 text-sm font-semibold text-emerald-800">{p.usp}</p>
                <ul className="mt-3 space-y-1.5">
                  {p.highlights.slice(0, 2).map((h) => (
                    <li key={h} className="flex gap-2 text-[13px] text-slate-600"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{h}</li>
                  ))}
                </ul>
                <p className="mt-3 text-[13px] text-slate-500">{p.developer} · {p.bedsLabel}</p>
                <p className="ep-price mt-2 text-xl font-black">{p.priceFrom.startsWith('AED') ? <>From {p.priceFrom} <span className="text-xs font-semibold text-[#52606D]">indicative</span></> : p.priceFrom}</p>
                <div className="mt-2 flex flex-wrap gap-1.5"><span className="ep-chip rounded-full px-2.5 py-1 text-[12px] font-bold">Plan {p.planLabel}</span><span className="ep-chip rounded-full px-2.5 py-1 text-[12px] font-bold">Handover {p.handoverLabel}</span></div>
                <p className="mt-2 text-[12px] font-semibold text-emerald-800">{cleanNote(p.inventoryNote)} · Checked {p.lastChecked}</p>
                <div className="mt-4 flex gap-2">
                  <button onClick={() => enquire(p)} className="ep-cta-navy flex-1 rounded-full py-3 text-sm font-black">Check availability</button>
                  <button onClick={() => setDetail(p)} className="rounded-full border border-emerald-700/30 px-4 py-3 text-sm font-bold text-emerald-800">Details</button>
                </div>
              </div>
            </article>
          ))}
        </div>
        {filtered.length > visibleCount && (
          <div className="mt-6 text-center">
            <button onClick={() => setVisibleCount((v) => v + 9)} className="ep-cta-navy min-h-12 rounded-full px-6 py-3.5 text-sm font-black shadow">
              Show more projects ({filtered.length - visibleCount} remaining)
            </button>
            <p className="mt-2 text-[13px] text-slate-500">Showing {Math.min(visibleCount, filtered.length)} of {filtered.length} — or WhatsApp Mark your budget for a shortlist.</p>
          </div>
        )}
      </section>

      {/* Social proof: honest placeholder until real reviews supplied */}
      <section className="mx-auto max-w-6xl px-3 pt-8 sm:px-4">
        <div className="rounded-3xl bg-white p-5 text-center ring-1 ring-[#E7E0D2] sm:p-6">
          <h2 className="text-lg font-black text-[#0F2A44]">Client stories coming soon</h2>
          <p className="mx-auto mt-1 max-w-xl text-sm text-[#52606D]">No fake reviews here. Ask Mark on WhatsApp for references and recent buyer experiences before you book.</p>
          <a href="/agent/mark" className="mt-3 inline-block rounded-full border-2 border-[#0F2A44] px-4 py-2 text-sm font-black text-[#0F2A44]">About Mark Stephen</a>
        </div>
      </section>

      {/* Golden Visa + finance rules */}
      <section className="mx-auto max-w-6xl px-3 py-8 sm:px-4 sm:py-10">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="relative overflow-hidden rounded-3xl bg-emerald-900 p-6 text-white">
            <img decoding="async" loading="lazy" src={img('1518684079-3c830dcef090')} alt="Burj Al Arab, Dubai — UAE Golden Visa property"
              onError={(e)=>{(e.target as HTMLImageElement).style.display='none';}}
              className="absolute inset-0 h-full w-full object-cover object-[center_40%]" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-[#06231A]/70 to-black/30" />
            <div className="relative [text-shadow:0_1px_8px_rgba(0,0,0,.55)]">
            <h2 className="flex items-center gap-2 text-xl font-black"><ShieldCheck className="h-5 w-5 text-amber-300" /> UAE Golden Visa — AED 2M+</h2>
            <ul className="mt-3 space-y-2 text-sm text-emerald-50">
              <li>10-year renewable residence for you and your family.</li>
              <li>Property worth AED 2,000,000+ — one unit or several combined.</li>
              <li>Off-plan counts when bought from an approved developer and registered (Oqood in Dubai).</li>
              <li>Mortgaged property can qualify with a bank no-objection letter.</li>
            </ul>
            <p className="mt-3 text-xs text-emerald-200/80">Rules and fees change — eligibility is confirmed with DLD / GDRFA at application. This is general information, not immigration advice.</p>
            </div>
          </div>
          <div className="rounded-3xl bg-white p-6 ring-1 ring-emerald-900/10">
            <h2 className="text-xl font-black text-slate-900">How off-plan payment works</h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><strong className="text-slate-800">Developer payment plan</strong> — instalments during construction, balance at handover. Most buyers start here.</li>
              <li><strong className="text-slate-800">Off-plan mortgage</strong> — UAE Central Bank caps lending at <strong className="text-slate-800">50% of value during construction</strong>, on bank-approved projects, usually after ~50% is paid.</li>
              <li><strong className="text-slate-800">Handover mortgage</strong> — borrow against the completed home at handover, when ready-property limits apply.</li>
            </ul>
            <p className="mt-3 text-xs text-slate-400">All finance is subject to bank approval and valuation. Mark will walk you through the right route for your budget.</p>
          </div>
        </div>
      </section>

      
      {/* FAQ — Golden Visa / payment / mortgage (also FAQPage schema server-side) */}
      <section aria-label="Off-plan frequently asked questions" className="mx-auto max-w-3xl px-3 pb-10 sm:px-4">
        <h2 className="text-2xl font-black text-[#0F2A44]">UAE off-plan questions, answered</h2>
        <div className="mt-4 space-y-3">
          {[
            ['Can I get a UAE Golden Visa by buying off-plan property?', 'Yes — property worth AED 2,000,000 or more can qualify for the 10-year Golden Visa, including off-plan bought from an approved developer and registered (Oqood in Dubai). Mortgaged property may qualify with a bank no-objection letter. Eligibility is confirmed with DLD/GDRFA at application.'],
            ['How do off-plan payment plans work in the UAE?', 'You pay a booking/down payment, then construction-linked instalments to the developer, with the balance at handover. Plans here range from 5–20% down to 30–70% on handover depending on the project; Mark confirms the live plan before booking.'],
            ['Can I get a mortgage for an off-plan property?', 'Yes, on bank-approved projects, but UAE Central Bank rules cap lending at 50% of the property value during construction, usually after about 50% is paid. At handover, ready-property mortgage limits apply. All finance is subject to bank approval and valuation.'],
            ['Are the prices on this page final?', 'Starting prices are indicative and change by phase and unit. Mark confirms live price, availability, payment plan and handover with the developer before any booking.'],
            ['How do I book a meeting, site visit or Zoom call?', 'Use the booking page or WhatsApp Mark — he replies personally and submits qualified buyers direct to developers.'],
          ].map(([q, a]) => (
            <details key={q} className="rounded-3xl bg-white p-5 ring-1 ring-[#E7E0D2]">
              <summary className="cursor-pointer text-[15px] font-black text-[#0F2A44]">{q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-[#52606D]">{a}</p>
            </details>
          ))}
        </div>
        <p className="mt-4 text-sm text-[#52606D]">More: <a href="/agent/mark" className="font-bold text-[#087A52] underline">about Mark Stephen</a> · <a href="/book/mark" className="font-bold text-[#087A52] underline">book a meeting / site visit / Zoom</a> · <a href="#projects" className="font-bold text-[#087A52] underline">browse projects with inventory</a></p>
      </section>

      {/* Enquiry form */}
      <section ref={formRef} className="mx-auto max-w-3xl scroll-mt-20 px-3 pb-10 sm:px-4 sm:pb-14">
        <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-emerald-900/10 sm:p-8">
          <h2 className="text-2xl font-black text-[#0F2A44]">Enquire with Mark Stephen</h2>
          <p className="mt-1 text-sm text-slate-500">Please complete the required fields (*) so Mark can shortlist correctly. <br className="sm:hidden" />
            {selected ? <>Enquiring about <strong className="text-slate-800">{selected.name}</strong>. </> : 'Tell Mark what you are looking for. '}
            He replies personally on WhatsApp — no obligation. Prefer to talk first? <a href="/book/mark" className="font-bold text-[#087A52] underline">Book a meeting, site visit or Zoom</a>.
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
              <div><label className={labelCls}>WhatsApp / phone number *</label><input required value={form.whatsapp} onChange={set('whatsapp')} placeholder="+971 50 000 0000" className={inputCls} autoComplete="tel" inputMode="tel" /></div>
              <div><label className={labelCls}>Budget (AED) *</label><input required value={form.budgetAED} onChange={set('budgetAED')} placeholder="e.g. 1,500,000" className={inputCls} inputMode="numeric" /></div>
              <div><label className={labelCls}>When do you plan to book? *</label>
                <select required value={form.bookingTimeline} onChange={set('bookingTimeline')} className={inputCls}>
                  <option value="">Select timeline…</option><option>Ready now</option><option>This month</option><option>1-3 months</option><option>3-6 months</option><option>Just researching</option>
                </select></div>
              <div><label className={labelCls}>Finance route *</label>
                <select required value={form.finance} onChange={set('finance')} className={inputCls}>
                  <option value="">Select finance…</option>
                  <option>Developer payment plan</option>
                  <option>Off-plan mortgage (max 50% during construction)</option>
                  <option>Handover mortgage</option>
                  <option>Full cash</option>
                  <option>Not sure — advise me</option>
                </select></div>
              <div><label className={labelCls}>Buyer type *</label>
                <select required value={form.buyerType} onChange={set('buyerType')} className={inputCls}>
                  <option value="">Select buyer type…</option><option>Investment</option><option>End-use (to live in)</option><option>Holiday home</option><option>Golden Visa buyer</option>
                </select></div>
              <div className="sm:col-span-2"><label className={labelCls}>Viewing preference *</label>
                <select required value={form.viewingIntent} onChange={set('viewingIntent')} className={inputCls}>
                  <option value="">Select viewing preference…</option>
                  <option>Site visit / sales gallery</option>
                  <option>Zoom / video call with Mark</option>
                  <option>WhatsApp details first</option>
                  <option>Not yet — just researching</option>
                </select>
                <p className="mt-1 text-xs text-slate-400">Preference only — Mark confirms any viewing with you directly; submitting does not book or reserve anything.</p></div>
              <button type="button" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore} className="flex min-h-11 items-center justify-between rounded-2xl border border-emerald-700/25 px-4 py-2.5 text-left text-sm font-bold text-emerald-800 sm:col-span-2"><span>{showMore ? 'Hide extra details' : 'Add details (optional) — down payment, plan, handover, Golden Visa'}</span><ChevronDown className={`h-4 w-4 transition ${showMore ? 'rotate-180' : ''}`} /></button>
              {showMore && (<>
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
              <div><label className={labelCls}>Golden Visa interest?</label>
                <select value={form.goldenVisa} onChange={set('goldenVisa')} className={inputCls}>
                  <option value="">Select…</option><option>Yes — interested</option><option>No</option><option>Already have one</option>
                </select></div>
              <div className="sm:col-span-2"><label className={labelCls}>Message (optional)</label>
                <textarea value={form.message} onChange={set('message')} rows={3} placeholder="Anything Mark should know — area, beds, developer preference…" className={inputCls} /></div>
              </>)}
              <input value={form.website} onChange={set('website')} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
              {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 sm:col-span-2">{error}</p>}
              <button disabled={sending} className="flex items-center justify-center gap-2 rounded-full bg-emerald-700 py-3.5 font-bold text-white disabled:opacity-60 sm:col-span-2">
                <MessageCircle className="h-5 w-5" />{sending ? 'Sending…' : 'Send — Mark replies on WhatsApp'}
              </button>
              <p className="text-xs text-slate-400 sm:col-span-2">
                Submitting this form does not reserve a unit or promise any price, discount,
                availability, payment plan or viewing. Off-plan mortgage is capped at 50% LTV during
                construction and subject to bank approval. Golden Visa requires AED 2M+ property and
                DLD/GDRFA approval. Mark Stephen confirms live details with you before any booking.
              </p>
            </form>
          )}
        </div>
      </section>

      <div aria-hidden={formVisible} className={`fixed inset-x-3 bottom-[calc(.75rem+env(safe-area-inset-bottom))] z-40 flex gap-2 rounded-full bg-white/85 p-1.5 shadow-xl ring-1 ring-emerald-900/10 backdrop-blur transition-transform duration-300 sm:hidden ${formVisible ? 'pointer-events-none translate-y-[140%]' : ''}`}>
        <a href="https://wa.me/971585538382?text=Hi%20Mark%2C%20I%27m%20interested%20in%20UAE%20off-plan." target="_blank" rel="noreferrer" className="ep-cta-wa flex-1 rounded-full py-3.5 text-center text-sm font-black shadow-lg">WhatsApp Mark</a>
        <button onClick={() => enquire(selected)} className="ep-cta-navy flex-1 rounded-full py-3.5 text-sm font-black shadow-lg">Enquire now</button>
      </div>
      <footer className="border-t border-emerald-900/10 bg-white pt-6 pb-[calc(9.25rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-center text-xs text-slate-500 sm:flex-row sm:text-left">
          <p><strong className="text-slate-700">Mark Stephen</strong> · Master Dubai Realtor (broker) · UAE off-plan specialist</p>
          <nav aria-label="Site" className="flex flex-wrap justify-center gap-x-3 gap-y-1"><a href="/offplan" className="font-semibold text-emerald-700">Off-plan projects</a><a href="/guides" className="font-semibold text-emerald-700">Rent / Buy / Sell guides</a><a href="/agent/mark" className="font-semibold text-emerald-700">About Mark</a><a href="/book/mark" className="font-semibold text-emerald-700">Book a meeting</a><a href="/login" className="font-semibold text-emerald-700">EstatePulse for brokers</a></nav>
        </div>
      </footer>

      {/* Detail modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 sm:items-center sm:justify-center" onClick={() => setDetail(null)}>
          <div className="max-h-[94dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="relative">
              <img src={detail.photo} alt={`${detail.name} by ${detail.developer} in ${detail.area}, ${detail.emirate} — off-plan project`} decoding="async" referrerPolicy="no-referrer" className="ep-img-hero w-full" />
              <button onClick={() => setDetail(null)} aria-label="Close" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white"><X className="h-5 w-5" /></button>
              {detail.goldenVisa && <span className="absolute left-3 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-black uppercase text-amber-950">{detail.gvLabel || 'Golden Visa eligible range'}</span>}
            </div>
            <div className="p-4 sm:p-6">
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
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Starting price (indicative)</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.priceFrom.startsWith('AED') ? `From ${detail.priceFrom}` : detail.priceFrom}</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Payment plan</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.planLabel}</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Handover</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.handoverLabel}</dd></div>
                <div className="rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-600/20"><dt className="text-xs font-bold uppercase text-emerald-700">Inventory — checked {detail.lastChecked}</dt><dd className="mt-0.5 font-semibold text-slate-800">● {detail.inventoryStatus} — {cleanNote(detail.inventoryNote)}</dd></div>
                <div className="rounded-2xl bg-[#F4F7F5] p-3"><dt className="text-xs font-bold uppercase text-slate-400">Checked</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail.lastChecked} · indicative price</dd></div>
              </dl>
              <p className="mt-4 text-xs text-slate-400">
                Starting price, plan and handover are indicative and change by phase/unit.
                Mark confirms live price, availability, permit and SPA dates with the developer before booking. {cleanCredit(detail.photoCredit)}.
                Photo credit is shown on the card; renders are illustrative and final finishes may vary.
              </p>
              <button onClick={() => enquire(detail)} className="ep-cta-navy mt-5 w-full rounded-full py-3.5 font-black">Check availability with Mark</button>
              <BrochureButton projectId={detail.id} projectName={detail.name} className="mt-2 w-full" />
              <a href={`/property/${detail.id}`} className="mt-2 block w-full rounded-full border border-emerald-700 py-3 text-center text-sm font-bold text-emerald-800">Share this property page</a>
              <a href="/agent/mark" className="mt-2 block text-center text-sm font-semibold text-slate-600 underline">About Mark Stephen, Master Dubai Realtor</a>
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
