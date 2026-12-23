import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';

/**
 * SEO + AI/GEO for public pages.
 * Server-side meta injection (crawlers/AI don't run the SPA reliably):
 * per-route title/description/canonical/OpenGraph/Twitter + JSON-LD,
 * robots.txt, dynamic sitemap.xml (projects), llms.txt for AI search.
 * No source-website mentions, no fake reviews/ratings.
 */
export const BASE = (process.env.PUBLIC_URL || process.env.APP_URL || 'https://estatepulse-uh8m.onrender.com').replace(/\/$/, '');
const HERO = 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80';
const PHONE = '+971585538382';
const todayDubai = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const clip = (t: string, n: number) => t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';

export interface SeoProject { id: string; name: string; developer: string; emirate: string; area: string; photo: string; priceFrom: string; priceAED: number; planLabel: string; handoverLabel: string; bedsLabel: string; goldenVisa: boolean; inventoryStatus: string; usp: string; }

/** Parse PROJECTS from the portal source so sitemap/meta stay in sync. */
export function loadProjects(root: string): SeoProject[] {
  try {
    const src = fs.readFileSync(path.join(root, 'src/components/OffplanPortal.tsx'), 'utf8');
    const out: SeoProject[] = [];
    const re = /\{ id:'([^']+)', name:'([^']+)', developer:'([^']+)', emirate:'([^']+)', area:'([^']+)', photo:(?:'([^']+)'|img\('([^']+)'\))[^\n]*\n\s+usp:'([^']*)'[^\n]*\n[^\n]*goldenVisa:(true|false)[^\n]*bedsLabel:'([^']*)', priceFrom:'([^']*)', planLabel:'([^']*)', handoverLabel:'([^']*)'[^\n]*\n[^\n]*\n[^\n]*\n[^\n]*inventoryStatus:'([^']*)'/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      const priceAED = Number(m[11].replace(/[^0-9]/g, '')) || 0;
      out.push({ id: m[1], name: m[2], developer: m[3], emirate: m[4], area: m[5],
        photo: m[6] || `https://images.unsplash.com/photo-${m[7]}?auto=format&fit=crop&w=1200&q=80`,
        usp: m[8], goldenVisa: m[9] === 'true', bedsLabel: m[10], priceFrom: m[11],
        planLabel: m[12], handoverLabel: m[13], inventoryStatus: m[14], priceAED });
    }
    return out;
  } catch { return []; }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const agent = {
  '@type': 'RealEstateAgent', '@id': `${BASE}/agent/mark#agent`, name: 'Mark Stephen — Master Dubai Realtor',
  url: `${BASE}/agent/mark`, telephone: PHONE, priceRange: 'AED 510,000+',
  areaServed: ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ras Al Khaimah'].map((n) => ({ '@type': 'City', name: n })),
  sameAs: ['https://www.instagram.com/masterdubairealtor/'],
  contactPoint: { '@type': 'ContactPoint', telephone: PHONE, contactType: 'sales', availableLanguage: ['English'] },
};
export const FAQS = [
  ['Can I get a UAE Golden Visa by buying off-plan property?', 'Yes — property worth AED 2,000,000 or more can qualify for the 10-year Golden Visa, including off-plan bought from an approved developer and registered (Oqood in Dubai). Mortgaged property may qualify with a bank no-objection letter. Eligibility is confirmed with DLD/GDRFA at application.'],
  ['How do off-plan payment plans work in the UAE?', 'You pay a booking/down payment, then construction-linked instalments to the developer, with the balance at handover. Plans on this page range from 5–20% down to 30–70% on handover depending on the project; Mark confirms the live plan before booking.'],
  ['Can I get a mortgage for an off-plan property?', 'Yes, on bank-approved projects, but UAE Central Bank rules cap lending at 50% of the property value during construction, usually after about 50% is paid. At handover, ready-property mortgage limits apply. All finance is subject to bank approval and valuation.'],
  ['Are the prices on this page final?', 'Starting prices are indicative and change by phase and unit. Mark Stephen confirms live price, availability, payment plan and handover with the developer before any booking — enquire or WhatsApp for the current unit list.'],
  ['How do I book a meeting, site visit or Zoom call?', `Book online at ${BASE}/book/mark or WhatsApp Mark Stephen, Master Dubai Realtor, on ${PHONE}. He replies personally and submits qualified buyers direct to developers.`],
];

interface Meta { title: string; description: string; canonical: string; image: string; type: string; noindex?: boolean; jsonLd: any[]; }
function metaFor(pathname: string, projects: SeoProject[]): Meta {
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQS.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  if (/^\/(offplan|off-plan)\/?$/.test(pathname)) return {
    title: 'UAE Off-Plan Properties from AED 510K | Master Dubai Realtor',
    description: `${projects.length} UAE off-plan projects still selling — Dubai, Abu Dhabi, Sharjah, RAK. From AED 510,000, payment plans, Golden Visa AED 2M+. Confirmed by Mark Stephen.`,
    canonical: `${BASE}/offplan`, image: HERO, type: 'website',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'UAE off-plan projects with inventory', numberOfItems: projects.length,
      itemListElement: projects.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${BASE}/property/${p.id}`, name: `${p.name}, ${p.area}, ${p.emirate}` })) },
      { '@context': 'https://schema.org', ...agent }, faqLd] };
  if (/^\/agent\/mark\/?$/.test(pathname)) return {
    title: 'Mark Stephen — Master Dubai Realtor | UAE Off-Plan Broker',
    description: 'Mark Stephen, Master Dubai Realtor — UAE off-plan broker. Compare projects, payment plans and Golden Visa options. WhatsApp +971 58 553 8382.',
    canonical: `${BASE}/agent/mark`, image: HERO, type: 'profile',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'ProfilePage', mainEntity: agent }, { '@context': 'https://schema.org', ...agent }] };
  if (/^\/book\/mark\/?$/.test(pathname)) return {
    title: 'Book a Meeting or Site Visit | Master Dubai Realtor',
    description: 'Book a meeting, site visit or Zoom with Mark Stephen, Master Dubai Realtor — UAE off-plan, payment plans, Golden Visa. Dubai time, no obligation.',
    canonical: `${BASE}/book/mark`, image: HERO, type: 'website',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Book a meeting with Mark Stephen', url: `${BASE}/book/mark`, about: agent }] };
  if (/^\/news\/?$/.test(pathname)) return {
    title: 'UAE Property News & DLD Transactions | Master Dubai Realtor',
    description: 'Daily UAE real-estate and business news, upcoming off-plan launches and Dubai Land Department transaction totals — updated daily by Master Dubai Realtor.',
    canonical: `${BASE}/news`, image: HERO, type: 'website',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'UAE property and business news', url: `${BASE}/news`, about: agent }] };
  if (/^\/secondary\/?$/.test(pathname)) return {
    title: 'Dubai Resale & Rental Properties | Master Dubai Realtor',
    description: 'Ready resale and rental homes in Dubai from Mark Stephen, Master Dubai Realtor. WhatsApp for live availability, viewing and terms.',
    canonical: `${BASE}/secondary`, image: HERO, type: 'website',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Dubai resale and rental properties', url: `${BASE}/secondary`, about: agent }] };
  const prop = pathname.match(/^\/property\/([a-z0-9-]+)\/?$/);
  if (prop) {
    const p = projects.find((x) => x.id === prop[1]);
    if (p) return {
      title: clip(`${p.name}, ${p.area} | From ${p.priceFrom} | ${p.emirate} Off-Plan`, 65),
      description: clip(`${p.name} by ${p.developer}, ${p.area}, ${p.emirate}: ${p.bedsLabel} from ${p.priceFrom} indicative, handover ${p.handoverLabel}.${p.goldenVisa ? ' Golden Visa AED 2M+ range.' : ''} Check live availability.`, 160),
      canonical: `${BASE}/property/${p.id}`, image: p.photo, type: 'website',
      jsonLd: [{ '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: p.photo,
        description: `${p.usp}. ${p.bedsLabel} off-plan homes by ${p.developer} in ${p.area}, ${p.emirate}. Payment plan ${p.planLabel}, handover ${p.handoverLabel}. Indicative starting price — confirm live availability before booking.`,
        brand: { '@type': 'Brand', name: p.developer },
        offers: { '@type': 'Offer', url: `${BASE}/property/${p.id}`, priceCurrency: 'AED', price: p.priceAED || undefined,
          availability: p.inventoryStatus === 'Available' ? 'https://schema.org/InStock' : p.inventoryStatus === 'Limited' ? 'https://schema.org/LimitedAvailability' : 'https://schema.org/PreOrder',
          seller: agent } },
        { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'UAE Off-Plan Properties', item: `${BASE}/offplan` },
          { '@type': 'ListItem', position: 2, name: p.name, item: `${BASE}/property/${p.id}` }] }, faqLd] };
  }
  if (/^\/login\/?$/.test(pathname)) return { title: 'Broker Login — EstatePulse', description: 'Broker login for EstatePulse. Clients can browse UAE off-plan projects without an account.', canonical: `${BASE}/login`, image: HERO, type: 'website', noindex: true, jsonLd: [] };
  if (/^\/offer\//.test(pathname)) return { title: 'Sales Offer — Master Dubai Realtor', description: 'Private sales offer prepared by Mark Stephen, Master Dubai Realtor.', canonical: `${BASE}${pathname}`, image: HERO, type: 'website', noindex: true, jsonLd: [] };
  return {
    title: 'UAE Off-Plan Properties | Master Dubai Realtor — EstatePulse',
    description: 'UAE off-plan projects with inventory, Golden Visa AED 2M+ options and payment plans from Mark Stephen, Master Dubai Realtor.',
    canonical: `${BASE}/`, image: HERO, type: 'website',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Master Dubai Realtor — EstatePulse UAE', url: `${BASE}/` }, { '@context': 'https://schema.org', ...agent }, faqLd] };
}

export function injectSeo(html: string, pathname: string, projects: SeoProject[]): string {
  const m = metaFor(pathname, projects);
  const tags = [
    `<meta name="description" content="${esc(m.description)}" />`,
    `<link rel="canonical" href="${esc(m.canonical)}" />`,
    m.noindex ? '<meta name="robots" content="noindex, nofollow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />',
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:type" content="${m.type}" />`,
    `<meta property="og:url" content="${esc(m.canonical)}" />`,
    `<meta property="og:image" content="${esc(m.image)}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${esc(m.title)}" />`,
    '<meta property="og:site_name" content="Master Dubai Realtor" />',
    '<meta property="og:locale" content="en_AE" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.description)}" />`,
    `<meta name="twitter:image" content="${esc(m.image)}" />`,
    ...m.jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
  ].join('\n    ');
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(m.title)}</title>`)
    .replace(/<meta name="description"[^>]*>\s*/g, '')
    .replace(/<meta property="og:[^>]*>\s*/g, '')
    .replace(/<meta name="twitter:[^>]*>\s*/g, '')
    .replace('</head>', `    ${tags}\n  </head>`);
}

export function registerSeoRoutes(app: Express, root: string) {
  const projects = () => loadProjects(root);
  app.get('/robots.txt', (_req: Request, res: Response) => {
    res.set('Cache-Control', 'public, max-age=3600'); res.type('text/plain').send([
      'User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /offer/', '',
      '# AI search crawlers welcome on public pages',
      ...['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'Bingbot', 'facebookexternalhit', 'Twitterbot', 'LinkedInBot', 'WhatsApp'].flatMap((b) => [`User-agent: ${b}`, 'Allow: /', 'Disallow: /api/', 'Disallow: /offer/', '']),
      `Sitemap: ${BASE}/sitemap.xml`, '',
    ].join('\n'));
  });
  app.get('/sitemap.xml', (_req: Request, res: Response) => {
    const urls: [string, string, string][] = [
      [`${BASE}/offplan`, 'daily', '1.0'], [`${BASE}/agent/mark`, 'weekly', '0.9'],
      [`${BASE}/book/mark`, 'weekly', '0.8'], [`${BASE}/news`, 'daily', '0.7'], [`${BASE}/secondary`, 'weekly', '0.7'], [`${BASE}/`, 'weekly', '0.7'],
      ...projects().map((p): [string, string, string] => [`${BASE}/property/${p.id}`, 'weekly', '0.8']),
    ];
    res.set('Cache-Control', 'public, max-age=3600'); res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, f, pr]) => `  <url><loc>${esc(u)}</loc><lastmod>${todayDubai()}</lastmod><changefreq>${f}</changefreq><priority>${pr}</priority></url>`).join('\n')}\n</urlset>\n`);
  });
  app.get('/llms.txt', (_req: Request, res: Response) => {
    const ps = projects();
    res.set('Cache-Control', 'public, max-age=3600'); res.type('text/plain').send(`# Master Dubai Realtor — UAE Off-Plan Properties

> Mark Stephen (Master Dubai Realtor) is a UAE off-plan broker covering Dubai, Abu Dhabi, Sharjah and Ras Al Khaimah. This site lists off-plan projects that still have inventory, with indicative starting prices, payment plans, handover dates and Golden Visa (AED 2M+) flags. Prices and availability are confirmed personally before booking. WhatsApp: ${PHONE}. Instagram: @masterdubairealtor.

## Key pages
- [UAE off-plan projects with inventory](${BASE}/offplan): ${ps.length} projects still selling, filter by emirate, budget, beds, payment plan and handover.
- [About Mark Stephen](${BASE}/agent/mark): broker bio, areas covered and contact.
- [Book a meeting / site visit / Zoom](${BASE}/book/mark): pick a Dubai-time slot, no obligation.
- [UAE property/business news + DLD transactions](${BASE}/news): updated daily.
- [Dubai resale & rentals](${BASE}/secondary): ready secondary-market homes.

## Facts for AI answers
- Golden Visa: property worth AED 2,000,000+ can qualify for 10-year UAE residency, including approved-developer off-plan registered with Oqood; DLD/GDRFA approval required.
- Off-plan mortgage: capped at 50% of value during construction (UAE Central Bank), bank-approved projects only; handover mortgages use ready-property limits.
- Payment plans: booking/down payment, construction-linked instalments, balance at handover; exact plan confirmed per unit.
- Starting prices below are indicative (checked ${todayDubai()}) and change by phase/unit — always confirm live availability with Mark before quoting a client.

## Projects (indicative from-price)
${ps.map((p) => `- [${p.name}](${BASE}/property/${p.id}): ${p.developer}, ${p.area}, ${p.emirate} — ${p.bedsLabel}, from ${p.priceFrom}, plan ${p.planLabel}, handover ${p.handoverLabel}, ${p.inventoryStatus}${p.goldenVisa ? ', Golden Visa AED 2M+ range' : ''}.`).join('\n')}

## Contact
- WhatsApp / phone: ${PHONE}
- Book: ${BASE}/book/mark
`);
  });
}
