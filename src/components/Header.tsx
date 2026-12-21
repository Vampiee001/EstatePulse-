import React from 'react';
import { Building2, Home, Users, UserCheck, Megaphone, MessageSquare, ShieldCheck, Calculator, Package, FileText, LogOut } from 'lucide-react';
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
];

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab, inventoryCount, alertCount, email, planLabel, onLogout, onUpgrade, onBilling }) => (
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
