import React, { useEffect } from 'react';
import { BookOpen, CheckCircle2, Home, KeyRound, MessageCircle } from 'lucide-react';
import { PublicNav } from './NewsSecondary';

const wa = (t: string) => `https://wa.me/971585538382?text=${encodeURIComponent(t)}`;
const Shell = ({ active, children }: any) => <div className="ep-premium min-h-screen bg-[#F7F3EC] font-sans text-slate-800">
  <header className="sticky top-0 z-40 bg-white/95 shadow-sm backdrop-blur">
    <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-3 py-2.5 sm:px-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white"><BookOpen className="h-5 w-5" /></span>
      <div className="leading-tight"><p className="font-bold text-slate-900">Master Dubai Realtor</p><p className="text-xs text-slate-500">Mark Stephen · Broker · UAE Property</p></div>
      <a href={wa('Hi Mark, I read your guide. My budget and timeline are: ')} target="_blank" rel="noreferrer" className="ml-auto min-h-11 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-black text-white">WhatsApp</a>
    </div>
    <PublicNav active={active} />
  </header>
  <main className="mx-auto max-w-6xl px-3 pb-[calc(9.25rem+env(safe-area-inset-bottom))] pt-6 sm:px-4 sm:pb-14">{children}</main>
</div>;

type Section = { title: string; steps: string[] };
const Guide = ({ title, intro, sections, cta }: { title: string; intro: string; sections: Section[]; cta: string }) => <>
  <h1 className="text-[28px] font-black leading-tight text-[#0F2A44]">{title}</h1>
  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#52606D]">{intro}</p>
  <div className="mt-4 flex flex-wrap gap-2">
    <a href="/guide/renting" className="min-h-11 rounded-full bg-white px-4 py-2.5 text-sm font-black text-[#0F2A44] ring-1 ring-emerald-900/15">Renting guide</a>
    <a href="/guide/buying-selling" className="min-h-11 rounded-full bg-white px-4 py-2.5 text-sm font-black text-[#0F2A44] ring-1 ring-emerald-900/15">Buying &amp; selling guide</a>
    <a href="/secondary" className="min-h-11 rounded-full bg-white px-4 py-2.5 text-sm font-black text-[#0F2A44] ring-1 ring-emerald-900/15">Resale &amp; rent listings</a>
    <a href="/offplan" className="min-h-11 rounded-full bg-white px-4 py-2.5 text-sm font-black text-[#0F2A44] ring-1 ring-emerald-900/15">Off-plan projects</a>
  </div>
  <div className="mt-6 grid gap-4 lg:grid-cols-2">
    {sections.map(s => <section key={s.title} className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-900/5">
      <h2 className="flex items-center gap-2 text-lg font-black text-[#0F2A44]"><KeyRound className="h-5 w-5 text-[#087A52]" />{s.title}</h2>
      <ol className="mt-3 space-y-2.5">
        {s.steps.map((step, i) => <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-slate-700"><span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-black text-[#087A52]">{i + 1}</span><span>{step}</span></li>)}
      </ol>
    </section>)}
  </div>
  <section className="mt-6 rounded-3xl bg-[#0F2A44] p-5 text-white shadow-sm">
    <h2 className="flex items-center gap-2 text-xl font-black"><Home className="h-6 w-6 text-amber-300" /> Talk to Mark Stephen</h2>
    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/80">Send your budget, area, timeline and cash or mortgage route. Mark will qualify the right options and confirm live price, availability and fees before you commit.</p>
    <a href={wa(cta)} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-sm font-black text-white"><MessageCircle className="h-5 w-5" /> WhatsApp +971585538382</a>
    <p className="mt-4 flex gap-2 text-xs leading-relaxed text-white/65"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> General guide only, not legal, tax or mortgage advice. Fees, caps and rules can change — verify current amounts with DLD/RERA, the trustee, developer and your bank before signing or paying.</p>
  </section>
</>;

export const RentingGuidePage: React.FC = () => {
  useEffect(() => { document.title = 'How to Rent in Dubai — Step by Step | Master Dubai Realtor'; }, []);
  return <Shell active="guides"><Guide
    title="How to Rent in Dubai"
    intro="A simple step-by-step for tenants: documents, checks before you pay, Ejari, DEWA, renewal and handover — with Mark Stephen, Master Dubai Realtor."
    cta="Hi Mark, I want to rent in Dubai. Area/beds: , budget AED/year: , move-in timeline: , cheques: "
    sections={[
      { title: '1. Prepare & search', steps: ['Documents usually needed: passport, UAE residence visa and Emirates ID; a UAE cheque book/account is normally needed for rent cheques.', 'Set budget, area, beds, furnished or unfurnished, move-in date and how many cheques you can pay — fewer cheques can help negotiation.', 'Verify the listing permit (Trakheesi), broker/company details, title deed and that the person signing is the owner or has authority (e.g. POA/management agreement).'] },
      { title: '2. Agree the terms', steps: ['Agree annual rent, number of cheques, start date, contract length, maintenance responsibility, parking, chiller/AC charges and any rent-free days — in writing.', 'Security deposit is market practice around 5% of annual rent unfurnished and 10% furnished; the law does not fix one amount, so confirm it in the contract and keep the receipt.', 'Agency fee is commonly around 5% of annual rent + VAT and is negotiable — confirm who pays and get an invoice/receipt.'] },
      { title: '3. Contract & Ejari', steps: ['Sign the Unified Tenancy Contract with owner/tenant details, property details, rent, cheques, deposit and special conditions.', 'Register Ejari — it is mandatory in Dubai and needed for DEWA, visa and disputes. Typical cost is about AED 177.75 online or AED 220 at a trustee centre; verify current fee.', 'Renew Ejari every year when the tenancy renews; keep the Ejari certificate with your contract and receipts.'] },
      { title: '4. Move in', steps: ['Activate DEWA: refundable deposit is commonly AED 2,000 for an apartment and AED 4,000 for a villa, plus connection/activation charges — verify current amounts.', 'Do a handover inspection with dated photos/video, meter readings, keys/access cards, appliance condition and any existing damage noted in writing.', 'Keep receipts for rent, deposit, agency fee, Ejari and DEWA. Pay only to the verified owner/ authorised party named in the contract.'] },
      { title: '5. Renewal, notice & leaving', steps: ['Rent increases at renewal are capped by the RERA Rental Index based on how far rent is below market average; check the index and required notice before renewal.', 'Changes to contract terms and eviction have notice rules (often 90 days for term changes and 12 months for certain eviction grounds) — get advice for your exact case, this is not legal advice.', 'Before leaving: give notice as per contract/law, settle DEWA/chiller, repair tenant damage, return keys and agree deposit refund deductions with receipts/photos.'] },
    ]} /></Shell>;
};

export const BuyingSellingGuidePage: React.FC = () => {
  useEffect(() => { document.title = 'Buying & Selling in Dubai — Cash & Mortgage | Master Dubai Realtor'; }, []);
  return <Shell active="guides"><Guide
    title="Buying & Selling in Dubai — Cash and Mortgage"
    intro="Ready resale, off-plan, cash and mortgage routes explained step by step. No approval is promised: banks, developers and authorities confirm each case."
    cta="Hi Mark, I want to buy/sell in Dubai. Budget AED: , timeline: , cash or mortgage: , ready or off-plan: "
    sections={[
      { title: 'Ready / resale — cash', steps: ['Agree price and sign Form F (MOU) via the broker system; buyer usually pays a deposit of about 10% as agreed in the MOU, with a clear completion date and conditions.', 'Broker/owner arrange Contract A (seller-broker), Contract B (buyer-broker) and the developer e-NOC confirming service charges are clear.', 'Cash buyers: prepare manager cheque(s), passport/ID and source-of-funds/KYC documents if the bank/trustee asks. Transfer can often complete the same day at a DLD trustee office once NOC and cheques are ready.', 'At transfer: DLD transfer fee is 4% of price (buyer pays by convention unless agreed otherwise), trustee fee commonly AED 4,000 + VAT for AED 500,000+ or AED 2,000 + VAT below, plus admin/title deed charges — verify current fees. New title deed is issued to the buyer.'] },
      { title: 'Ready / resale — mortgage', steps: ['Get mortgage pre-approval first (income, liabilities, credit history, residency status). Loan-to-value limits differ for residents/non-residents, first/next property and value — bank confirms, subject to policy.', 'After Form F, the bank values the property and issues a final offer letter; sign it and complete bank conditions/insurance if required.', 'If the seller has a loan, the buyer bank issues a liability/settlement process: seller bank liability letter, settlement cheque, mortgage release, then transfer and new mortgage registration.', 'Budget for DLD 4%, trustee/admin fees, bank valuation/processing, and mortgage registration commonly 0.25% of the loan amount + fees — verify all current charges with bank/trustee before signing.'] },
      { title: 'Off-plan — cash', steps: ['Reserve the unit (EOI/booking form) only after confirming live unit, price, payment plan, handover estimate and permit details with Mark.', 'Pay booking/down payment and instalments only to the project escrow account named in the SPA — never to a personal account. Keep every receipt.', 'Sign the Sale & Purchase Agreement (SPA). The developer registers Oqood (interim registration) with DLD, normally within 90 days; DLD fee is 4% of price plus admin/Oqood charges as per developer/DLD — verify who pays and when.', 'Pay instalments on schedule, then at handover do snagging/inspection, clear final payments/service charges, receive keys and title deed. There is no second 4% DLD fee at handover if already paid on Oqood.'] },
      { title: 'Off-plan — mortgage', steps: ['Most buyers follow the developer payment plan during construction first, then arrange a handover mortgage for the final balance.', 'During construction, mortgage lending is generally capped around 50% LTV and only with approved developer/project, Oqood and bank approval — never promised.', 'Near handover, bank re-checks income/valuation and issues final offer; mortgage registration fee commonly 0.25% of loan + bank/trustee fees — verify current amounts.', 'Golden Visa: property from AED 2,000,000+ may qualify subject to approved developer/Oqood, valuation and official approval — Mark will confirm current rules, no guarantee.'] },
      { title: 'Selling your property', steps: ['Valuation first: recent DLD transactions, building, view, floor, tenancy status and service charges decide a realistic asking price.', 'Sign Form A with your broker and get the marketing/Trakheesi permit before advertising. Prepare title deed, passport/ID, service-charge statement and tenancy/Ejari if rented.', 'Offers are recorded, then Form F (MOU) with deposit and completion date. Seller clears service charges for developer e-NOC; if mortgaged, request liability letter early.', 'Complete at DLD trustee office: buyer/bank cheques, DLD/trustee fees as agreed, mortgage release if any, and title deed transfer to buyer. Keep completion statement and receipts.'] },
      { title: 'Before you pay anything', steps: ['Verify permit, title deed/Oqood, owner/developer identity, escrow account for off-plan, and exact fees in writing.', 'Never pay cash to a personal account for a booking, deposit or instalment. Use manager cheque / bank transfer to the named escrow, developer, trustee or verified party with receipt.', 'Tell Mark your budget, timeline, cash or mortgage, ready or off-plan, and end-use or investment — he will shortlist only options that fit and confirm live details.'] },
    ]} /></Shell>;
};

export const GuidesPage: React.FC = () => {
  useEffect(() => { document.title = 'Dubai Property Guides — Rent, Buy, Sell | Master Dubai Realtor'; }, []);
  return <Shell active="guides">
    <h1 className="text-[28px] font-black text-[#0F2A44]">Dubai Property Guides</h1>
    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#52606D]">Plain step-by-step procedures from Mark Stephen, Master Dubai Realtor — renting, buying cash or mortgage, off-plan and selling.</p>
    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      <a href="/guide/renting" className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-900/5"><h2 className="text-xl font-black text-[#0F2A44]">How to Rent in Dubai</h2><p className="mt-2 text-sm text-slate-600">Documents, deposit, agency fee, Unified Contract, Ejari, DEWA, renewal caps and handover.</p><span className="mt-4 inline-block min-h-11 rounded-full bg-[#087A52] px-5 py-3 text-sm font-black text-white">Read renting guide</span></a>
      <a href="/guide/buying-selling" className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-900/5"><h2 className="text-xl font-black text-[#0F2A44]">Buying &amp; Selling — Cash &amp; Mortgage</h2><p className="mt-2 text-sm text-slate-600">Form F, NOC, DLD 4%, trustee transfer, off-plan escrow/Oqood, mortgage LTV and selling steps.</p><span className="mt-4 inline-block min-h-11 rounded-full bg-[#087A52] px-5 py-3 text-sm font-black text-white">Read buying &amp; selling guide</span></a>
    </div>
    <p className="mt-6 text-xs leading-relaxed text-slate-500">General guide only, not legal, tax or mortgage advice. Verify current fees and rules before signing or paying. WhatsApp Mark Stephen on +971585538382 with budget and timeline.</p>
  </Shell>;
};
