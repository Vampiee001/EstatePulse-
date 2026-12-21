import React, { useEffect, useState } from 'react';
import { LandingPage } from './components/LandingPage';
import { OffplanPortal } from './components/OffplanPortal';
import { AgentBioPage, PropertySharePage, OfferPage, OfferBuilderSection } from './components/AgentOffer';
import { clearToken, fetchMe, openBillingPortal, startCheckout, type AccountUser } from './lib/auth';
import { Header, NAV } from './components/Header';
import { LeadGenSection } from './components/LeadGenSection';
import { BuyerQualificationSection } from './components/BuyerQualificationSection';
import { WhatsAppExtractorSection } from './components/WhatsAppExtractorSection';
import { MilestoneReminderSection } from './components/MilestoneReminderSection';
import { RoiCalculatorSection } from './components/RoiCalculatorSection';
import { BrokerDatabaseSection } from './components/BrokerDatabaseSection';
import { PipelineSection, InventorySection, ListingPackSection } from './components/CrmSections';
import { PublishSection, WhatsAppConnectSection, ReportsSection, SupportSection, SettingsSection, BusinessSection } from './components/WorkspaceSections';
import { CopilotAssistantDrawer } from './components/CopilotAssistantDrawer';
import { OfflineIndicator } from './components/OfflineIndicator';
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
    if (/^\/(offplan|off-plan)\/?$/.test(path)) return <OffplanPortal />;
    if (/^\/agent\/mark\/?$/.test(path)) return <AgentBioPage />;
    const prop = path.match(/^\/property\/([a-z0-9-]+)\/?$/); if (prop) return <PropertySharePage id={prop[1]} />;
    const offer = path.match(/^\/offer\/([a-z0-9-]+)\/?$/i); if (offer) return <OfferPage id={offer[1]} />;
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
  useEffect(()=>{ if(!account) return; fetch('/api/leads').then(r=>r.json()).then(d=>{ const leads=d.leads||[]; const today=new Date().toISOString().slice(0,10); setLeadStats({total:leads.length,hot:leads.filter((l:any)=>l.qualification?.priority==='hot').length,fresh:leads.filter((l:any)=>l.status==='new').length,unread:leads.filter((l:any)=>!l.readAt).length,overdue:leads.filter((l:any)=>l.nextFollowUp&&l.nextFollowUp<today&&!['closed','lost'].includes(l.status)).length}); }).catch(()=>{}); },[account,activeTab]);
  const [inventory, setInventory] = useState<InventoryProperty[]>(INITIAL_INVENTORY);
  const [notification, setNotification] = useState<string | null>(null);

  // Broker Database with localStorage persistence
  const [brokerProperties, setBrokerProperties] = useState<BrokerProperty[]>(() => {
    try {
      const saved = localStorage.getItem('estatepulse_broker_properties');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return INITIAL_BROKER_PROPERTIES;
  });

  const saveProperties = (props: BrokerProperty[]) => {
    setBrokerProperties(props);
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
    return <LandingPage onAuthenticated={setAccount} billingNotice={billingNotice} />;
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
        <div className="fixed top-14 right-6 z-50 bg-emerald-950 border border-emerald-500/60 text-emerald-300 text-xs px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 animate-bounce">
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
        notifyCount={leadStats.unread + leadStats.overdue + (summary.publishPending||0) + (summary.ticketsOpen||0)}
        onSearch={(q)=>{setSearchQuery(q); setActiveTab('pipeline');}}
        theme={theme} onTheme={applyTheme} />

      {/* Main Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-3 py-4 pb-36 sm:px-6 sm:py-5 md:pb-10 lg:px-8">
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
              </span>
              <span className="hidden text-slate-600 sm:inline">•</span>
              <span className="hidden truncate text-xs text-slate-400 sm:inline">Dubai & Sharjah Freehold Hub</span>
            </div>
            <h2 className="truncate text-xl font-extrabold tracking-tight text-white sm:text-2xl">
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
            </h2>
          </div>

        </div>

        {/* Section View Switching */}
        {activeTab === 'home' && (
          <div className="space-y-5">
            <div className="ep-scroll -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
              {[
                {label:'Total leads', value:leadStats.total, icon:Users, tab:'pipeline', cls:'text-white'},
                {label:'Hot leads', value:leadStats.hot, icon:Flame, tab:'pipeline', cls:'text-[#E8C97E]'},
                {label:'New / follow-up', value:leadStats.fresh, icon:Clock, tab:'pipeline', cls:'text-emerald-300'},
                {label:'Inventory units', value:inventory.length, icon:Package, tab:'inventory', cls:'text-white'},
              ].map(k=>(
                <button key={k.label} onClick={()=>setActiveTab(k.tab)} className="w-[42%] min-w-36 shrink-0 snap-start rounded-3xl border border-white/10 bg-[#111B2E] p-4 text-left sm:w-auto sm:p-5">
                  <k.icon className="mb-3 h-5 w-5 text-[#C99B3F]" />
                  <span className={`block text-3xl font-bold ${k.cls}`}>{k.value}</span>
                  <span className="text-sm text-slate-400">{k.label}</span>
                </button>))}
            </div>
            <div className="rounded-3xl border border-white/10 bg-[#111B2E] p-5">
              <h3 className="mb-1 text-base font-bold text-white">Quick actions</h3>
              <p className="mb-4 text-sm text-slate-400">Boost, generate, qualify, auto-reply, submit to developer.</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {NAV.filter(n=>n.tab!=='home').map(({tab,label,icon:Icon})=>(
                  <button key={tab} onClick={()=>setActiveTab(tab)} className="rounded-2xl border border-white/10 bg-[#0B1220] p-4 text-left hover:border-[#C99B3F]/50">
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
        {activeTab === 'reports' && <ReportsSection />}
        {activeTab === 'business' && <BusinessSection />}
        {activeTab === 'support' && <SupportSection />}
        {activeTab === 'settings' && <SettingsSection email={account.email} name={account.name} onTheme={applyTheme} />}
      </main>


      {moreOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 md:hidden" onClick={()=>setMoreOpen(false)}>
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-[#111B2E] p-5 pb-[calc(6rem+env(safe-area-inset-bottom))]" onClick={e=>e.stopPropagation()}>
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-600" /><div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-white">All tools</h3><button onClick={()=>setMoreOpen(false)} aria-label="Close"><X className="h-5 w-5 text-slate-300"/></button></div>
            <a href="/offplan" className="mb-3 flex items-center justify-between rounded-2xl border border-emerald-500/40 bg-emerald-950/40 p-4">
              <span><span className="block text-sm font-bold text-white">UAE Off-Plan Portal</span>
              <span className="block text-xs text-slate-400">Public client page — share /offplan, enquiries land in Pipeline</span></span>
              <Globe2 className="h-5 w-5 text-emerald-300"/>
            </a>
            <div className="grid grid-cols-3 gap-3">
              {NAV.map(({tab,label,icon:Icon})=>(
                <button key={tab} onClick={()=>{setActiveTab(tab);setMoreOpen(false);}} className={`rounded-2xl border p-4 text-left ${activeTab===tab?'border-[#C99B3F] bg-amber-950/50':'border-white/10 bg-[#0B1220]'}`}>
                  <Icon className="mb-2 h-5 w-5 text-[#E8C97E]"/><span className="block text-[13px] font-semibold text-white">{label}</span>
                </button>))}
            </div>
          </div>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#0B1220]/95 backdrop-blur-xl md:hidden" style={{paddingBottom:'env(safe-area-inset-bottom)'}}>
        <div className="grid grid-cols-5">
          {[{tab:'home',label:'Home',icon:Home},{tab:'pipeline',label:'Pipeline',icon:Users},{tab:'buyer',label:'Qualify',icon:UserCheck},{tab:'portfolio',label:'Listings',icon:Building2}].map(({tab,label,icon:Icon})=>(
            <button key={tab} onClick={()=>setActiveTab(tab)} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${activeTab===tab?'text-[#E8C97E]':'text-slate-400'}`}>
              <span className={`flex h-7 w-12 items-center justify-center rounded-full ${activeTab===tab?'bg-amber-950':''}`}><Icon className="h-5 w-5"/></span>{label}
            </button>))}
          <button onClick={()=>setMoreOpen(true)} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${moreOpen?'text-[#E8C97E]':'text-slate-400'}`}>
            <span className={`flex h-7 w-12 items-center justify-center rounded-full ${moreOpen?'bg-amber-950':''}`}><LayoutGrid className="h-5 w-5"/></span>More
          </button>
        </div>
      </nav>
      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-xs text-slate-400 mt-12">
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
      <CopilotAssistantDrawer />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}
