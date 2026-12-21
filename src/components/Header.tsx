import React, { useState } from 'react';
import { Building2, Home, Users, UserCheck, Megaphone, MessageSquare, ShieldCheck, Calculator, Package, FileText, LogOut, Search, Bell, Plus, Moon, Sun, Globe2, BarChart3, LifeBuoy, Settings, Target } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  inventoryCount: number;
  alertCount?: number;
  email?: string;
  planLabel?: string;
  onLogout?: () => void;
  onUpgrade?: () => void;
  onBilling?: () => void;
  notifyCount?: number;
  onSearch?: (q: string) => void;
  theme?: string;
  onTheme?: (t: string) => void;
}

export const NAV = [
  { tab: 'home', label: 'Home', icon: Home },
  { tab: 'pipeline', label: 'Pipeline', icon: Users },
  { tab: 'buyer', label: 'Qualify', icon: UserCheck },
  { tab: 'portfolio', label: 'Listings', icon: Building2 },
  { tab: 'inventory', label: 'Inventory', icon: Package },
  { tab: 'listingpack', label: 'Listing Pack', icon: FileText },
  { tab: 'leadgen', label: 'Marketing', icon: Megaphone },
  { tab: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
  { tab: 'milestone', label: 'Escrow', icon: ShieldCheck },
  { tab: 'calculator', label: 'ROI', icon: Calculator },
  { tab: 'publish', label: 'Publish', icon: Globe2 },
  { tab: 'offer', label: 'Sales Offer', icon: FileText },
  { tab: 'connect', label: 'WhatsApp Connect', icon: MessageSquare },
  { tab: 'reports', label: 'Reports', icon: BarChart3 },
  { tab: 'business', label: 'Targets & Commission', icon: Target },
  { tab: 'support', label: 'Support', icon: LifeBuoy },
  { tab: 'settings', label: 'Settings', icon: Settings },
];

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab, inventoryCount, alertCount, email, planLabel, onLogout, onUpgrade, onBilling, notifyCount = 0, onSearch, theme = 'light', onTheme }) => {
  const [q, setQ] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [arabic, setArabic] = useState(false);
  return (
  <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B1220]/92 backdrop-blur-xl">
    <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
      <button onClick={() => setActiveTab('home')} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-left">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E8C97E] to-[#B3862F] shadow-lg shadow-black/30">
          <Building2 className="h-5 w-5 text-[#0B1220]" />
        </span>
        <span className="min-w-0">
          <span className="block truncate whitespace-nowrap text-[15px] font-extrabold leading-tight tracking-tight text-white sm:text-base">EstatePulse <span className="text-[#E8C97E]">UAE</span></span>
          <span className="block truncate whitespace-nowrap text-[11px] leading-tight text-slate-400">Master Dubai Realtor · Broker</span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <form className="relative hidden sm:block" onSubmit={(e)=>{e.preventDefault(); onSearch?.(q);}}>
          <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-500" />
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search leads…" className="w-40 lg:w-56 bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-amber-500" />
        </form>
        <button onClick={()=>setActiveTab('pipeline')} aria-label="Notifications" className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-slate-200">
          <Bell className="h-4 w-4" />
          {notifyCount>0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 px-1 py-px text-[9px] font-bold leading-none text-white">{notifyCount>99?"99+":notifyCount}</span>}
        </button>
        <button onClick={()=>setAddOpen(true)} aria-label="Quick add" className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm"><Plus className="h-4 w-4" /></button>
        {addOpen && (
          <span className="fixed inset-0 z-[70] block bg-black/50" onClick={()=>setAddOpen(false)}>
            <span className="absolute inset-x-0 bottom-0 block rounded-t-[28px] bg-[#111B2E] p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-16 sm:w-72 sm:rounded-3xl sm:border sm:border-white/10" onClick={e=>e.stopPropagation()}>
              <span className="mx-auto mb-3 block h-1.5 w-12 rounded-full bg-slate-600 sm:hidden" />
              <span className="mb-2 block px-2 text-xs font-bold uppercase tracking-wider text-slate-400">Quick add</span>
              {[['pipeline','New lead'],['offer','Sales offer'],['publish','Publish request'],['listingpack','Listing pack'],['support','Support ticket'],['business','Target / commission']].map(([tab,label])=>(
                <button key={tab} onClick={()=>{setActiveTab(tab);setAddOpen(false);}} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[15px] font-semibold text-slate-200 hover:bg-white/5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-950 text-amber-300"><Plus className="h-4 w-4" /></span>{label}
                </button>))}
            </span>
          </span>)}
        <button onClick={()=>onTheme?.(theme==='light'?'dark':'light')} aria-label="Toggle theme" className="hidden h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-slate-200 sm:flex">
          {theme==='light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>
        <button onClick={()=>setArabic(!arabic)} title="Arabic coming soon" className="hidden rounded-xl border sm:block border-white/15 px-2.5 py-2 text-xs font-bold text-slate-200">{arabic?'EN':'ع'}</button>
        <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-950/60 px-2.5 py-1 text-[11px] font-medium text-emerald-300 sm:inline">Inventory {inventoryCount}</span>
        {planLabel && <span className="hidden rounded-full border border-amber-500/40 bg-amber-950/60 px-2.5 py-1 text-[11px] font-semibold uppercase text-amber-300 md:inline">{planLabel}</span>}
        <span className="hidden lg:block"><PWAInstallButton /></span>
        {onUpgrade && <button onClick={onUpgrade} className="hidden rounded-xl bg-[#C99B3F] px-3 py-2 text-xs font-bold text-[#0B1220] sm:block">Upgrade Pro</button>}
        {onBilling && <button onClick={onBilling} className="hidden rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-200 md:block">Billing</button>}
        {onLogout && (
          <button onClick={onLogout} aria-label="Log out" title={email || 'Log out'} className="flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-white/15 px-2 text-xs text-slate-200 sm:px-3">
            <LogOut className="h-3.5 w-3.5" /><span className="hidden sm:inline">Log out</span>
          </button>
        )}
      </div>
    </div>
    {/* Desktop / tablet nav — mobile uses bottom bar */}
    <nav className="mx-auto hidden max-w-7xl gap-1 overflow-x-auto px-4 pb-3 sm:px-6 md:flex">
      {NAV.map(({ tab, label, icon: Icon }) => (
        <button key={tab} onClick={() => setActiveTab(tab)}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition ${activeTab === tab ? 'bg-[#C99B3F] font-bold text-[#0B1220]' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}>
          <Icon className="h-4 w-4" />{label}
          {tab === 'portfolio' && !!alertCount && <span className="rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">{alertCount}</span>}
        </button>
      ))}
    </nav>
  </header>
);
};
