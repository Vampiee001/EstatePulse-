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
    <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <button onClick={() => setActiveTab('home')} className="flex items-center gap-3 text-left">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E8C97E] to-[#B3862F] shadow-lg shadow-black/30">
          <Building2 className="h-5 w-5 text-[#0B1220]" />
        </span>
        <span>
          <span className="block text-base font-bold leading-tight text-white">EstatePulse <span className="text-[#E8C97E]">UAE</span></span>
          <span className="block text-[11px] leading-tight text-slate-400">Master Dubai Realtor · Broker Copilot</span>
        </span>
      </button>
      <div className="flex items-center gap-2">
        <form className="relative hidden sm:block" onSubmit={(e)=>{e.preventDefault(); onSearch?.(q);}}>
          <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-500" />
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search leads…" className="w-40 lg:w-56 bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-amber-500" />
        </form>
        <button onClick={()=>setActiveTab('pipeline')} aria-label="Notifications" className="relative rounded-xl border border-white/15 p-2 text-slate-200">
          <Bell className="h-4 w-4" />
          {notifyCount>0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">{notifyCount}</span>}
        </button>
        <span className="relative">
          <button onClick={()=>setAddOpen(!addOpen)} aria-label="Quick add" className="rounded-xl bg-sky-600 p-2 text-white"><Plus className="h-4 w-4" /></button>
          {addOpen && <span className="absolute right-0 top-11 z-50 block w-48 rounded-2xl border border-white/10 bg-[#111B2E] p-2 shadow-2xl">
            {[['pipeline','＋ New lead'],['publish','＋ Publish request'],['listingpack','＋ Listing pack'],['support','＋ Support ticket'],['business','＋ Target / commission']].map(([tab,label])=>(
              <button key={tab} onClick={()=>{setActiveTab(tab);setAddOpen(false);}} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-white/5">{label}</button>))}
          </span>}
        </span>
        <button onClick={()=>onTheme?.(theme==='light'?'dark':'light')} aria-label="Toggle theme" className="rounded-xl border border-white/15 p-2 text-slate-200">
          {theme==='light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>
        <button onClick={()=>setArabic(!arabic)} title="Arabic coming soon" className="rounded-xl border border-white/15 px-2.5 py-2 text-xs font-bold text-slate-200">{arabic?'EN':'ع'}</button>
        <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-950/60 px-2.5 py-1 text-[11px] font-medium text-emerald-300 sm:inline">Inventory {inventoryCount}</span>
        {planLabel && <span className="hidden rounded-full border border-amber-500/40 bg-amber-950/60 px-2.5 py-1 text-[11px] font-semibold uppercase text-amber-300 md:inline">{planLabel}</span>}
        <PWAInstallButton />
        {onUpgrade && <button onClick={onUpgrade} className="hidden rounded-xl bg-[#C99B3F] px-3 py-2 text-xs font-bold text-[#0B1220] sm:block">Upgrade Pro</button>}
        {onBilling && <button onClick={onBilling} className="hidden rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-200 md:block">Billing</button>}
        {onLogout && (
          <button onClick={onLogout} aria-label="Log out" title={email || 'Log out'} className="flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-200">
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
