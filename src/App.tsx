import React, { useEffect, useState } from 'react';
// Code-split: phone visitors to /offplan, /agent/mark, /property, /offer
// download only that page — not the whole broker app (mobile speed).
const LandingPage = React.lazy(() => import('./components/LandingPage').then(m => ({ default: m.LandingPage })));
const OffplanPortal = React.lazy(() => import('./components/OffplanPortal').then(m => ({ default: m.OffplanPortal })));
const AgentBioPage = React.lazy(() => import('./components/AgentOffer').then(m => ({ default: m.AgentBioPage })));
const PropertySharePage = React.lazy(() => import('./components/AgentOffer').then(m => ({ default: m.PropertySharePage })));
const OfferPage = React.lazy(() => import('./components/AgentOffer').then(m => ({ default: m.OfferPage })));
const OfferBuilderSection = React.lazy(() => import('./components/AgentOffer').then(m => ({ default: m.OfferBuilderSection })));
import { clearToken, fetchMe, getToken, openBillingPortal, startCheckout, type AccountUser } from './lib/auth';
import { Header, NAV } from './components/Header';
const lazySection = (load: () => Promise<any>, name: string): React.LazyExoticComponent<React.ComponentType<any>> => React.lazy(() => load().then(m => ({ default: m[name] })));
const LeadGenSection = lazySection(() => import('./components/LeadGenSection'), 'LeadGenSection');
const BuyerQualificationSection = lazySection(() => import('./components/BuyerQualificationSection'), 'BuyerQualificationSection');
const WhatsAppExtractorSection = lazySection(() => import('./components/WhatsAppExtractorSection'), 'WhatsAppExtractorSection');
const MilestoneReminderSection = lazySection(() => import('./components/MilestoneReminderSection'), 'MilestoneReminderSection');
const RoiCalculatorSection = lazySection(() => import('./components/RoiCalculatorSection'), 'RoiCalculatorSection');
const BrokerDatabaseSection = lazySection(() => import('./components/BrokerDatabaseSection'), 'BrokerDatabaseSection');
const PipelineSection = lazySection(() => import('./components/CrmSections'), 'PipelineSection');
const InventorySection = lazySection(() => import('./components/CrmSections'), 'InventorySection');
const ListingPackSection = lazySection(() => import('./components/CrmSections'), 'ListingPackSection');
const PublishSection = lazySection(() => import('./components/WorkspaceSections'), 'PublishSection');
const WhatsAppConnectSection = lazySection(() => import('./components/WorkspaceSections'), 'WhatsAppConnectSection');
const ReportsSection = lazySection(() => import('./components/WorkspaceSections'), 'ReportsSection');
const SupportSection = lazySection(() => import('./components/WorkspaceSections'), 'SupportSection');
const SettingsSection = lazySection(() => import('./components/WorkspaceSections'), 'SettingsSection');
const AutoRepliesSection = lazySection(() => import('./components/AutoRepliesSection'), 'AutoRepliesSection');
const CalendarSection = lazySection(() => import('./components/CalendarSection'), 'CalendarSection');
const CampaignsSection = lazySection(() => import('./components/CampaignsSection'), 'CampaignsSection');
const BrochuresSection = lazySection(() => import('./components/BrochuresSection'), 'BrochuresSection');
const NewsPage = lazySection(() => import('./components/NewsSecondary'), 'NewsPage');
const GuidesPage = lazySection(() => import('./components/Guides'), 'GuidesPage');
const RentingGuidePage = lazySection(() => import('./components/Guides'), 'RentingGuidePage');
const BuyingSellingGuidePage = lazySection(() => import('./components/Guides'), 'BuyingSellingGuidePage');
const SecondaryPage = lazySection(() => import('./components/NewsSecondary'), 'SecondaryPage');
const PartnersPage = lazySection(() => import('./components/Partners'), 'PartnersPage');
const PartnerAgreementPage = lazySection(() => import('./components/Partners'), 'PartnerAgreementPage');
const PartnersAdminSection = lazySection(() => import('./components/Partners'), 'PartnersAdminSection');
const ResetPasswordPage = lazySection(() => import('./components/ResetPassword'), 'ResetPasswordPage');
const AppsHomePage = lazySection(() => import('./components/AppsHome'), 'AppsHomePage');
const VampieeAssistant = lazySection(() => import('./components/VampieeAssistant'), 'VampieeAssistant');
const PublicBookingPage = lazySection(() => import('./components/CalendarSection'), 'PublicBookingPage');
const BusinessSection = lazySection(() => import('./components/WorkspaceSections'), 'BusinessSection');
const CopilotAssistantDrawer = lazySection(() => import('./components/CopilotAssistantDrawer'), 'CopilotAssistantDrawer');
const PageFallback = () => <div className="min-h-[60vh] bg-[#F4F7F5]" aria-label="Loading" />;
import { OfflineIndicator } from './components/OfflineIndicator';
import { InstallBanner } from './components/InstallBanner';
import { INITIAL_INVENTORY } from './data/mockInventory';
import { INITIAL_BROKER_PROPERTIES } from './data/mockBrokerProperties';
import { InventoryProperty, BrokerProperty } from './types';
import { 
  Building2, 
  Sparkles, 
  TrendingUp, 
  MessageSquare, 
  ShieldCheck, 
  Layers, 
  CheckCircle,
  HelpCircle,
  Globe2,
  Bell, Home, Users, UserCheck, LayoutGrid, Flame, Clock, Package, X
} from 'lucide-react';

export default function App() {
  // Public UAE off-plan portal — same service, no login (/offplan).
  if (typeof window !== 'undefined') {
    const path = window.location.pathname;
    if (/^\/(offplan|off-plan)\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><><OffplanPortal /><VampieeAssistant /><InstallBanner /></></React.Suspense>;
    // Broker login is its own clear route; clients never need an account.
    if (/^\/login\/?$/.test(path)) return <BrokerApp />;
    if (/^\/reset-password\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><ResetPasswordPage /></React.Suspense>;
    if (/^\/apps\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><AppsHomePage /></React.Suspense>;
    // Root defaults to the client off-plan portal (no login wall). If Mark
    // is already logged in on this device (installed PWA start_url is /),
    // open his broker app instead.
    if (path === '/' && !getToken()) return <React.Suspense fallback={<PageFallback />}><><OffplanPortal /><VampieeAssistant /><InstallBanner /></></React.Suspense>;
    if (/^\/news\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><><NewsPage /><VampieeAssistant /></></React.Suspense>;
    if (/^\/guides?\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><><GuidesPage /><VampieeAssistant /></></React.Suspense>;
    if (/^\/guide\/renting\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><><RentingGuidePage /><VampieeAssistant /></></React.Suspense>;
    if (/^\/guide\/buying-selling\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><><BuyingSellingGuidePage /><VampieeAssistant /></></React.Suspense>;
    if (/^\/partners\/agreement\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><><PartnerAgreementPage /><VampieeAssistant /></></React.Suspense>;
    if (/^\/partners\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><><PartnersPage /><VampieeAssistant /></></React.Suspense>;
    if (/^\/secondary\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><><SecondaryPage /><VampieeAssistant /></></React.Suspense>;
    if (/^\/book\/mark\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><><PublicBookingPage /><VampieeAssistant /></></React.Suspense>;
    if (/^\/agent\/mark\/?$/.test(path)) return <React.Suspense fallback={<PageFallback />}><><AgentBioPage /><VampieeAssistant /></></React.Suspense>;
    const prop = path.match(/^\/property\/([a-z0-9-]+)\/?$/); if (prop) return <React.Suspense fallback={<PageFallback />}><><PropertySharePage id={prop[1]} /><VampieeAssistant projectId={prop[1]} /></></React.Suspense>;
    const offer = path.match(/^\/offer\/([a-z0-9-]+)\/?$/i); if (offer) return <React.Suspense fallback={<PageFallback />}><><OfferPage id={offer[1]} /><VampieeAssistant /></></React.Suspense>;
  }
  return <BrokerApp />;
}

function BrokerApp() {
  const [account, setAccount] = useState<AccountUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [billingNotice, setBillingNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('home');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const billing = params.get('billing');
    if (billing === 'success') {
      setBillingNotice('Payment received — welcome to EstatePulse! Your subscription activates within a few seconds.');
    } else if (billing === 'cancelled') {
      setBillingNotice('Checkout cancelled — no charge was made. Pick a plan whenever you are ready.');
    }
    if (billing) window.history.replaceState({}, '', window.location.pathname);
    fetchMe().then((user) => {
      setAccount(user);
      setAuthChecked(true);
    });
  }, []);

  const handleLogout = () => {
    clearToken();
    setAccount(null);
  };

  const [moreOpen, setMoreOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  // Light clean portal style is the default; dark stays available via toggle.
  // v2 key so the new default applies once even if dark was stored before.
  const [theme, setTheme] = useState(() => localStorage.getItem('estatepulse_theme_v2') || 'light');
  const [summary, setSummary] = useState<any>({});
  const applyTheme = (t: string) => { setTheme(t); localStorage.setItem('estatepulse_theme_v2', t); };
  useEffect(()=>{ document.body.style.backgroundColor = theme==='light' ? '#F4F7F5' : '#0B1220'; },[theme]);
  useEffect(()=>{ if(!account) return;
    fetch('/api/workspace/prefs').then(r=>r.json()).then(d=>{ if(d.prefs?.theme && localStorage.getItem('estatepulse_theme_v2')) applyTheme(d.prefs.theme); }).catch(()=>{});
    fetch('/api/workspace/summary').then(r=>r.json()).then(setSummary).catch(()=>{});
  },[account,activeTab]);
  const [leadStats, setLeadStats] = useState<{total:number;hot:number;fresh:number;unread:number;overdue:number}>({total:0,hot:0,fresh:0,unread:0,overdue:0});
  useEffect(()=>{ if(!account) return; fetch('/api/leads').then(r=>r.json()).then(d=>{ const leads=d.leads||[]; const today=new Date().toISOString().slice(0,10); setLeadStats({total:d.total??leads.length,hot:leads.filter((l:any)=>l.qualification?.priority==='hot').length,fresh:leads.filter((l:any)=>l.status==='new').length,unread:leads.filter((l:any)=>!l.readAt).length,overdue:leads.filter((l:any)=>l.nextFollowUp&&l.nextFollowUp<today&&!['closed','lost','junk'].includes(l.status)).length}); }).catch(()=>{}); },[account,activeTab]);
  // Real new-lead notifications: bell = unread new leads only (imports/junk
  // excluded server-side). Polls each minute; browser notification pops for
  // genuinely new leads if Mark enabled notifications in Pipeline.
  const [notify, setNotify] = useState<{unreadNew:number;overdue:number;latest:any[]}>({unreadNew:0,overdue:0,latest:[]});
  useEffect(()=>{ if(!account) return; let first=true;
    const seenKey='estatepulse_seen_lead_ids';
    const poll=()=>fetch('/api/notifications').then(r=>r.json()).then(d=>{
      setNotify({unreadNew:d.unreadNew||0,overdue:d.overdue||0,latest:d.latest||[]});
      const seen=new Set<string>(JSON.parse(localStorage.getItem(seenKey)||'[]'));
      const fresh=(d.latest||[]).filter((l:any)=>!seen.has(l.id));
      if(!first && fresh.length && typeof Notification!=='undefined' && Notification.permission==='granted'){
        fresh.slice(0,3).forEach((l:any)=>{ try{ new Notification(`New lead: ${l.name}`,{body:`${l.interest||'Property enquiry'} · ${l.source||''} · ${(l.priority||'').toUpperCase()}`,tag:l.id}); }catch{} });
      }
      (d.latest||[]).forEach((l:any)=>seen.add(l.id));
      localStorage.setItem(seenKey,JSON.stringify([...seen].slice(-200)));
      first=false;
    }).catch(()=>{});
    poll(); const t=setInterval(poll,60000); return ()=>clearInterval(t);
  },[account,activeTab]);
  const [inventory, setInventory] = useState<InventoryProperty[]>(INITIAL_INVENTORY);
  const [notification, setNotification] = useState<string | null>(null);

  // Broker Database with localStorage persistence
  const [brokerProperties, setBrokerProperties] = useState<BrokerProperty[]>(() => {
    try {
      const saved = localStorage.getItem('estatepulse_broker_properties');
      if (saved) return JSON.parse(saved).map((p:any)=>({photos:[],...p,dealType:['FOR_RENT','FOR_SALE','BOTH'].includes(p.dealType)?p.dealType:'FOR_RENT'}));
    } catch (e) {
      console.error(e);
    }
    return INITIAL_BROKER_PROPERTIES;
  });

  const syncListings = (props: BrokerProperty[]) => { fetch('/api/my-listings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({listings:props})}).catch(()=>{}); };
  useEffect(()=>{ if(account) syncListings(brokerProperties); },[account]);
  const saveProperties = (props: BrokerProperty[]) => {
    setBrokerProperties(props); syncListings(props);
    try {
      localStorage.setItem('estatepulse_broker_properties', JSON.stringify(props));
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddBrokerProperty = (prop: BrokerProperty) => {
    const updated = [prop, ...brokerProperties];
    saveProperties(updated);
    setNotification(`Property "${prop.title}" added to your personal database.`);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleUpdateBrokerProperty = (prop: BrokerProperty) => {
    const updated = brokerProperties.map((p) => (p.id === prop.id ? prop : p));
    saveProperties(updated);
    setNotification(`Property "${prop.title}" updated.`);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleDeleteBrokerProperty = (id: string) => {
    const updated = brokerProperties.filter((p) => p.id !== id);
    saveProperties(updated);
    setNotification('Property removed from broker portfolio.');
    setTimeout(() => setNotification(null), 3000);
  };

  // Calculate Urgent / 90-Day RERA Alerts for Header Badge
  const CURRENT_DATE = new Date('2026-10-14T00:00:00');
  const activeAlertCount = brokerProperties.filter((p) => {
    if (!p.leaseEndDate) return false;
    const diffDays = Math.ceil(
      (new Date(p.leaseEndDate).getTime() - CURRENT_DATE.getTime()) / (1000 * 60 * 60 * 24)
    );
    return diffDays <= 95 && diffDays >= 0;
  }).length;

  const handleAddListingToInventory = (newProperty: InventoryProperty) => {
    setInventory((prev) => [newProperty, ...prev]);
    setNotification(`Added "${newProperty.title}" to active brokerage inventory.`);
    setTimeout(() => setNotification(null), 3500);
  };

  if (!authChecked) {
    return <div className={`min-h-screen ${theme==='light' ? 'bg-[#F4F7F5]' : 'bg-slate-950'}`} />;
  }

  if (!account) {
    return <React.Suspense fallback={<PageFallback />}><><LandingPage onAuthenticated={setAccount} billingNotice={billingNotice} /><VampieeAssistant /><InstallBanner /></></React.Suspense>;
  }

  return (
    <div className={`min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950 ${theme==='light'?'ep-light':''}`}>
      {billingNotice && (
        <div className="bg-amber-950/40 border-b border-amber-500/40 text-amber-200 text-xs px-4 py-2">
          {billingNotice}
        </div>
      )}
      {/* Global Toast Notification */}
      {notification && (
        <div className="fixed inset-x-3 top-[calc(4.25rem+env(safe-area-inset-top))] z-50 bg-emerald-950 sm:inset-x-auto sm:right-6 border border-emerald-500/60 text-emerald-300 text-xs px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 animate-bounce">
          <CheckCircle className="w-4 h-4 text-emerald-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main App Navigation Bar */}
      <Header activeTab={activeTab} setActiveTab={setActiveTab} inventoryCount={inventory.length} alertCount={activeAlertCount}
        email={account.email} planLabel={account.plan ? `${account.plan} · ${account.subscriptionStatus||''}` : (!account.billingConfigured ? 'Demo mode' : undefined)}
        onLogout={handleLogout}
        onUpgrade={account.billingConfigured && account.plan !== 'pro' ? () => startCheckout('pro').catch((e)=>setNotification(e.message)) : undefined}
        onBilling={account.billingConfigured && account.plan ? () => openBillingPortal().catch((e)=>setNotification(e.message)) : undefined}
        notifyCount={notify.unreadNew}
        onSearch={(q)=>{setSearchQuery(q); setActiveTab('pipeline');}}
        theme={theme} onTheme={applyTheme} />

      {/* Main Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-3 py-4 pb-[calc(10rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-5 md:pb-10 lg:px-8">
        {/* Dynamic Context Header */}
        <div className="flex items-end justify-between gap-3 px-1 pt-1">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 font-mono">
                {activeTab === 'home' && 'Dashboard'}
                {activeTab === 'portfolio' && 'My Listings & Rent Alerts'}
                {activeTab === 'leadgen' && 'Marketing & Ads'}
                {activeTab === 'buyer' && 'Buyer Qualification'}
                {activeTab === 'whatsapp' && 'WhatsApp Extractor'}
                {activeTab === 'milestone' && 'Escrow & Milestones'}
                {activeTab === 'calculator' && 'Financial Tool • Dubai Yield Simulator'}
                {activeTab === 'pipeline' && 'CRM • Lead Pipeline'}
                {activeTab === 'inventory' && 'Pro • Inventory Import & Matching'}
                {activeTab === 'listingpack' && 'Marketing • Listing Pack Generator'}
                {activeTab === 'settings' && 'Account Settings'}
                {activeTab === 'support' && 'Support Center'}
                {activeTab === 'business' && 'Business'}
                {activeTab === 'reports' && 'Reports'}
                {activeTab === 'connect' && 'WhatsApp'}
                {activeTab === 'publish' && 'Publish Requests'}
                {activeTab === 'offer' && 'Sales Offer'}
                {activeTab === 'autoreplies' && 'Auto-Replies'}
                {activeTab === 'calendar' && 'Calendar & Booking'}
                {activeTab === 'campaigns' && 'Campaigns'}
                {activeTab === 'brochures' && 'Brochures'}
                {activeTab === 'news' && 'Business News'}
                {activeTab === 'secondary' && 'Secondary Market'}
                {activeTab === 'partners' && 'Channel Partners'}
              </span>
              <span className="hidden text-slate-600 sm:inline">•</span>
              <span className="hidden truncate text-xs text-slate-400 sm:inline">Dubai & Sharjah Freehold Hub</span>
            </div>
            <h2 className="text-[19px] font-extrabold leading-snug tracking-tight text-white sm:truncate sm:text-2xl">
              {activeTab === 'home' && 'Good day, Mark'}
              {activeTab === 'portfolio' && 'My Listings, Tenancies & Rent Radar'}
              {activeTab === 'leadgen' && 'Lead Generation & Multi-Channel Marketing'}
              {activeTab === 'buyer' && 'Buyer Qualification & Intelligent Inventory Matching'}
              {activeTab === 'whatsapp' && 'WhatsApp Group Chat Listing & WTB Parser'}
              {activeTab === 'milestone' && 'Off-Plan Landlord Payment Milestones & Escrow Notices'}
              {activeTab === 'calculator' && 'Dubai Net ROI, Closing Costs & Holiday Home Comparison'}
              {activeTab === 'pipeline' && 'Lead Pipeline'}
              {activeTab === 'inventory' && 'Import Your Sheet, Match Every Lead to Units'}
              {activeTab === 'listingpack' && 'One Brief → Marketplace, Bayut, WhatsApp & Instagram Copy'}
              {activeTab === 'settings' && 'Profile, security, look & notifications'}
              {activeTab === 'support' && 'Tickets, quick answers, talk to us'}
              {activeTab === 'business' && 'Targets, commission, attendance & equipment'}
              {activeTab === 'reports' && 'Build, save and pin your reports'}
              {activeTab === 'connect' && 'Connect your number, chat from lead cards'}
              {activeTab === 'publish' && 'Listings waiting for portals & our website'}
              {activeTab === 'offer' && 'Bio page, property share & PDF sales offers'}
              {activeTab === 'autoreplies' && 'Ready client scripts for WhatsApp, Messenger & Instagram'}
              {activeTab === 'calendar' && 'Availability, meeting / site visit / Zoom requests'}
              {activeTab === 'campaigns' && 'Meta campaign plans — project, audience, budget, ad copy, UTM links'}
              {activeTab === 'brochures' && 'Upload developer PDFs — clients download from project pages'}
              {activeTab === 'news' && 'Positive business headlines + upcoming projects'}
              {activeTab === 'secondary' && 'Public resale & rent page — synced from your Listings'}
              {activeTab === 'partners' && 'Referral partners, referrals & commission'}
            </h2>
          </div>

        </div>

        {/* Section View Switching */}
        <React.Suspense fallback={<div className="min-h-40 rounded-3xl bg-white/60" aria-label="Loading" />}>
        {activeTab === 'home' && (
          <div className="space-y-5">
            <div className="ep-scroll -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
              {[
                {label:'Total leads', value:leadStats.total, icon:Users, tab:'pipeline', cls:'text-white'},
                {label:'Hot leads', value:leadStats.hot, icon:Flame, tab:'pipeline', cls:'text-[#E8C97E]'},
                {label:'New / follow-up', value:leadStats.fresh, icon:Clock, tab:'pipeline', cls:'text-emerald-300'},
                {label:'Inventory units', value:inventory.length, icon:Package, tab:'inventory', cls:'text-white'},
              ].map(k=>(
                <button key={k.label} onClick={()=>setActiveTab(k.tab)} className="w-[46%] min-w-[132px] shrink-0 snap-start rounded-3xl border border-white/10 bg-[#111B2E] p-4 text-left sm:w-auto sm:p-5">
                  <k.icon className="mb-3 h-5 w-5 text-[#C99B3F]" />
                  <span className={`block text-3xl font-bold ${k.cls}`}>{k.value}</span>
                  <span className="text-sm text-slate-400">{k.label}</span>
                </button>))}
            </div>
            <div className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
              <h3 className="mb-1 text-base font-bold text-white">Quick actions</h3>
              <p className="mb-4 text-sm text-slate-400">Boost, generate, qualify, auto-reply, submit to developer.</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {NAV.filter(n=>n.tab!=='home').map(({tab,label,icon:Icon})=>(
                  <button key={tab} onClick={()=>setActiveTab(tab)} className="min-h-[76px] rounded-2xl border border-white/10 bg-[#0B1220] p-3.5 text-left hover:border-[#C99B3F]/50 sm:p-4">
                    <Icon className="mb-2 h-5 w-5 text-[#E8C97E]" /><span className="block text-sm font-semibold text-white">{label}</span>
                  </button>))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'home' && ((summary.pinnedReports?.length||0)>0 || (summary.targets?.length||0)>0 || summary.commissionPendingAED>0) && (
          <div className="grid gap-3 sm:grid-cols-3">
            {(summary.pinnedReports||[]).map((r:any)=>(
              <button key={r.id} onClick={()=>setActiveTab('reports')} className="rounded-3xl border border-white/10 bg-[#111B2E] p-5 text-left">
                <span className="text-xs font-bold uppercase text-amber-300">📌 Pinned report</span>
                <span className="block mt-1 font-bold text-white">{r.name}</span>
                <span className="text-xs text-slate-400 capitalize">{r.dataset} · by {r.groupBy}</span>
              </button>))}
            {(summary.targets||[]).slice(0,2).map((t:any)=>(
              <button key={t.id} onClick={()=>setActiveTab('business')} className="rounded-3xl border border-white/10 bg-[#111B2E] p-5 text-left">
                <span className="text-xs font-bold uppercase text-emerald-300">Target · {t.label}</span>
                <span className="block mt-1 text-2xl font-bold text-white">{t.targetAED?Math.min(100,Math.round((t.achievedAED||0)/t.targetAED*100)):0}%</span>
                <span className="text-xs text-slate-400">AED {(t.achievedAED||0).toLocaleString()} / {(t.targetAED||0).toLocaleString()}</span>
              </button>))}
            {summary.commissionPendingAED>0 && (
              <button onClick={()=>setActiveTab('business')} className="rounded-3xl border border-white/10 bg-[#111B2E] p-5 text-left">
                <span className="text-xs font-bold uppercase text-amber-300">Commission pending</span>
                <span className="block mt-1 text-2xl font-bold text-white">AED {summary.commissionPendingAED.toLocaleString()}</span>
              </button>)}
          </div>
        )}
        {activeTab === 'portfolio' && (
          <BrokerDatabaseSection
            properties={brokerProperties}
            onAddProperty={handleAddBrokerProperty}
            onUpdateProperty={handleUpdateBrokerProperty}
            onDeleteProperty={handleDeleteBrokerProperty}
          />
        )}

        {activeTab === 'leadgen' && (
          <LeadGenSection onAddListingToInventory={handleAddListingToInventory} />
        )}

        {activeTab === 'buyer' && (
          <BuyerQualificationSection inventory={inventory} />
        )}

        {activeTab === 'whatsapp' && (
          <WhatsAppExtractorSection onAddListingToInventory={handleAddListingToInventory} />
        )}

        {activeTab === 'milestone' && (
          <MilestoneReminderSection />
        )}

        {activeTab === 'calculator' && (
          <RoiCalculatorSection />
        )}

        {activeTab === 'pipeline' && <PipelineSection key={searchQuery} initialQuery={searchQuery} />}
        {activeTab === 'inventory' && <InventorySection />}
        {activeTab === 'listingpack' && <ListingPackSection />}
        {activeTab === 'publish' && <PublishSection />}
        {activeTab === 'offer' && <OfferBuilderSection />}
        {activeTab === 'connect' && <WhatsAppConnectSection />}
        {activeTab === 'autoreplies' && <AutoRepliesSection />}
        {activeTab === 'calendar' && <CalendarSection />}
        {activeTab === 'campaigns' && <CampaignsSection />}
        {activeTab === 'brochures' && <BrochuresSection />}
        {activeTab === 'news' && <div className="-mx-3 sm:-mx-6"><NewsPage /></div>}
        {activeTab === 'secondary' && <div className="-mx-3 sm:-mx-6"><SecondaryPage /></div>}
        {activeTab === 'partners' && <PartnersAdminSection />}
        {activeTab === 'reports' && <ReportsSection />}
        {activeTab === 'business' && <BusinessSection />}
        {activeTab === 'support' && <SupportSection />}
        {activeTab === 'settings' && <SettingsSection email={account.email} name={account.name} onTheme={applyTheme} />}
        </React.Suspense>
      </main>


      {moreOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 md:hidden" onClick={()=>setMoreOpen(false)}>
          <div className="absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-3xl bg-[#111B2E] p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:p-5" onClick={e=>e.stopPropagation()}>
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-600" /><div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-white">All tools</h3><button onClick={()=>setMoreOpen(false)} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full"><X className="h-5 w-5 text-slate-300"/></button></div>
            <a href="/offplan" className="mb-3 flex items-center justify-between rounded-2xl border border-emerald-500/40 bg-emerald-950/40 p-4">
              <span><span className="block text-sm font-bold text-white">UAE Off-Plan Portal</span>
              <span className="block text-xs text-slate-400">Public client page — share /offplan, enquiries land in Pipeline</span></span>
              <Globe2 className="h-5 w-5 text-emerald-300"/>
            </a>
            <div className="grid grid-cols-3 gap-3">
              {NAV.map(({tab,label,icon:Icon})=>(
                <button key={tab} onClick={()=>{setActiveTab(tab);setMoreOpen(false);}} className={`min-h-[84px] rounded-2xl border p-3.5 text-left sm:p-4 ${activeTab===tab?'border-[#C99B3F] bg-amber-950/50':'border-white/10 bg-[#0B1220]'}`}>
                  <Icon className="mb-2 h-5 w-5 text-[#E8C97E]"/><span className="block text-[13px] font-semibold text-white">{label}</span>
                </button>))}
            </div>
          </div>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#0B1220]/95 backdrop-blur-xl md:hidden" style={{paddingBottom:'env(safe-area-inset-bottom)'}}>
        <div className="grid grid-cols-5">
          {[{tab:'home',label:'Home',icon:Home},{tab:'pipeline',label:'Pipeline',icon:Users},{tab:'buyer',label:'Qualify',icon:UserCheck},{tab:'portfolio',label:'Listings',icon:Building2}].map(({tab,label,icon:Icon})=>(
            <button key={tab} onClick={()=>setActiveTab(tab)} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold ${activeTab===tab?'text-[#E8C97E]':'text-slate-400'}`}>
              <span className={`flex h-7 w-12 items-center justify-center rounded-full ${activeTab===tab?'bg-amber-950':''}`}><Icon className="h-5 w-5"/></span>{label}
            </button>))}
          <button onClick={()=>setMoreOpen(true)} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold ${moreOpen?'text-[#E8C97E]':'text-slate-400'}`}>
            <span className={`flex h-7 w-12 items-center justify-center rounded-full ${moreOpen?'bg-amber-950':''}`}><LayoutGrid className="h-5 w-5"/></span>More
          </button>
        </div>
      </nav>
      {/* Footer */}
      <footer className="mt-12 hidden border-t border-slate-900 bg-slate-950 py-6 text-xs text-slate-400 md:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-amber-400" />
            <span className="font-semibold text-slate-300">
              EstatePulse UAE • Mark Stephen, Master Dubai Realtor (broker)
            </span>
          </div>

          <p className="text-slate-400 text-center md:text-right text-[11px]">
            Designed for licensed UAE real estate professionals. Compliant with RERA, Law No. 8 of 2007 (Escrow Accounts), and Dubai Land Department standards.
          </p>
        </div>
      </footer>

      {/* Interactive AI Broker Copilot Assistant Drawer */}
      <React.Suspense fallback={null}><CopilotAssistantDrawer /></React.Suspense>

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Mobile install prompt (Android home screen) */}
      <InstallBanner />
    </div>
  );
}
