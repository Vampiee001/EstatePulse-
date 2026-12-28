import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Video, Building2, Users, Copy, Check, Download, Share2 } from 'lucide-react';

type BookingType = 'meeting' | 'site-visit' | 'zoom';
interface Booking {
  id: string; type: BookingType; date: string; time: string; durationMins: number;
  name: string; whatsapp: string; project?: string; notes?: string;
  status: 'pending' | 'confirmed' | 'declined' | 'cancelled'; source: string;
}
interface Settings { enabled: boolean; days: number[]; startTime: string; endTime: string; slotMins: number; bufferMins: number; timezone: string }
const TYPES: { key: BookingType; label: string; icon: any; hint: string }[] = [
  { key: 'meeting', label: 'Meeting', icon: Users, hint: 'In person with Mark' },
  { key: 'site-visit', label: 'Site Visit', icon: Building2, hint: 'View a project / unit' },
  { key: 'zoom', label: 'Zoom', icon: Video, hint: 'Online video call' },
];
const typeLabel = (t: BookingType) => TYPES.find((x) => x.key === t)?.label || t;
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
const dubaiToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai' }).format(new Date());
const prettyDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const waLink = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
const confirmation = (b: Booking) =>
  `Hi ${b.name.split(/\s+/)[0]}, your ${typeLabel(b.type)}${b.project ? ` for ${b.project}` : ''} on ${prettyDate(b.date)} at ${b.time} (Dubai time) is ${b.status === 'confirmed' ? 'confirmed' : b.status}. ${b.type === 'zoom' && b.status === 'confirmed' ? 'I will share the Zoom link here before the call. ' : ''}— Mark, Master Dubai Realtor`;

/* ---------------- Public booking page /book/mark ---------------- */
export const PublicBookingPage: React.FC = () => {
  const [date, setDate] = useState(dubaiToday());
  const [slots, setSlots] = useState<string[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [type, setType] = useState<BookingType>('site-visit');
  const [time, setTime] = useState('');
  const [form, setForm] = useState({ name: '', whatsapp: '', project: '', notes: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<any>(null);

  const loadSlots = (d: string) => {
    api(`/api/public/booking/mark?date=${d}`)
      .then((data) => { setSettings(data.settings); setSlots(data.slots || []); setTime(''); })
      .catch((e) => setError(e.message));
  };
  useEffect(() => { loadSlots(date); /* eslint-disable-next-line */ }, [date]);

  const dates = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const d = new Date(`${dubaiToday()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  }), []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!time) { setError('Please pick a time slot.'); return; }
    setBusy(true); setError(null);
    try {
      const data = await api('/api/public/booking/mark', {
        method: 'POST', body: JSON.stringify({ type, date, time, ...form }),
      });
      setDone(data);
    } catch (err: any) { setError(err.message); loadSlots(date); } finally { setBusy(false); }
  };
  const inputCls = 'min-h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 outline-none focus:border-emerald-600';

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-slate-900">
      <header className="relative overflow-hidden bg-[#0B1220] px-4 py-8 text-white sm:py-10">
        <img decoding="async" fetchPriority="high" src="https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1600&q=80" alt="" aria-hidden="true"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          className="absolute inset-0 h-full w-full object-cover object-[center_38%]" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-[#06231A]/60 to-black/25" />
        <div className="relative mx-auto max-w-2xl [text-shadow:0_1px_10px_rgba(0,0,0,.6)]">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">Book with Mark</p>
          <h1 className="mt-1 text-2xl font-extrabold">Meeting · Site Visit · Zoom</h1>
          <p className="mt-1 text-sm text-white/90">Mark Stephen, Master Dubai Realtor (broker) · All times Asia/Dubai (GST)</p>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-5 pb-[calc(9.25rem+env(safe-area-inset-bottom))] sm:pb-10">
        {done ? (
          <section className="rounded-3xl bg-white p-5 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100"><Check className="h-6 w-6 text-emerald-700" /></div>
            <h2 className="mt-3 text-xl font-extrabold">Request received</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{done.confirmation}</p>
            <p className="mt-2 text-sm text-slate-500">{typeLabel(done.booking.type)} · {prettyDate(done.booking.date)} · {done.booking.time} Dubai time · {done.booking.durationMins} mins</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <a href={done.icsUrl} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-slate-900 px-4 font-bold text-white">
                <Download className="h-4 w-4" /> Add to calendar (.ics)
              </a>
              <a href={waLink('+971585538382', `Hi Mark, I just booked a ${typeLabel(done.booking.type)} on ${done.booking.date} at ${done.booking.time}. My name is ${done.booking.name}.`)}
                target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center rounded-full bg-[#25D366] px-4 font-bold text-white">
                WhatsApp Mark
              </a>
            </div>
            <a href="/offplan" className="mt-4 block text-center text-sm font-semibold text-emerald-700">Browse UAE off-plan projects →</a>
          </section>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <section className="rounded-3xl bg-white p-4 shadow-sm sm:p-5">
              <h2 className="font-bold">1. What would you like?</h2>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {TYPES.map(({ key, label, icon: Icon, hint }) => (
                  <button type="button" key={key} onClick={() => setType(key)} aria-pressed={type === key}
                    className={`min-h-[84px] rounded-2xl border p-3 text-left ${type === key ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200'}`}>
                    <Icon className="h-5 w-5 text-emerald-700" />
                    <span className="mt-1.5 block text-sm font-bold">{label}</span>
                    <span className="block text-[11px] leading-tight text-slate-500">{hint}</span>
                  </button>
                ))}
              </div>
              <h2 className="mt-5 font-bold">2. Pick a day</h2>
              <div className="ep-scroll -mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1">
                {dates.map((d) => {
                  const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
                  const open = !settings || settings.days?.includes(dow);
                  return (
                    <button type="button" key={d} disabled={!open} onClick={() => setDate(d)} aria-pressed={date === d}
                      className={`min-h-14 w-16 shrink-0 rounded-2xl border px-2 py-2 text-center ${date === d ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white'} ${!open ? 'opacity-35' : ''}`}>
                      <span className="block text-[11px] font-bold uppercase">{DAY_NAMES[dow]}</span>
                      <span className="block text-base font-extrabold">{Number(d.slice(8))}</span>
                    </button>
                  );
                })}
              </div>
              <h2 className="mt-5 font-bold">3. Pick a time <span className="text-xs font-semibold text-slate-500">(Dubai time)</span></h2>
              {slots.length ? (
                <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {slots.map((s) => (
                    <button type="button" key={s} onClick={() => setTime(s)} aria-pressed={time === s}
                      className={`min-h-11 rounded-full border text-sm font-bold ${time === s ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200'}`}>{s}</button>
                  ))}
                </div>
              ) : <p className="mt-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-500">No slots this day — please pick another day or WhatsApp Mark.</p>}
            </section>
            <section className="rounded-3xl bg-white p-4 shadow-sm sm:p-5">
              <h2 className="font-bold">4. Your details</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <input required className={inputCls} placeholder="Your name *" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <input required className={inputCls} placeholder="WhatsApp + country code *" autoComplete="tel" inputMode="tel" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
                <input className={`${inputCls} sm:col-span-2`} placeholder="Project / property (optional)" value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })} />
                <textarea rows={3} className={`${inputCls} sm:col-span-2`} placeholder="Anything Mark should know? Budget, area, questions…" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                <input className="hidden" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} aria-hidden="true" />
              </div>
              {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{error}</p>}
              <button disabled={busy || !time} className="mt-4 min-h-12 w-full rounded-full bg-emerald-700 px-5 text-base font-black text-white disabled:opacity-40">
                {busy ? 'Sending…' : `Request ${typeLabel(type)}${time ? ` · ${prettyDate(date)} ${time}` : ''}`}
              </button>
              <p className="mt-2 text-center text-xs text-slate-500">This is a request — Mark confirms on WhatsApp. No spam.</p>
            </section>
          </form>
        )}
      </main>
    </div>
  );
};

/* ---------------- Mark's Calendar tab ---------------- */
export const CalendarSection: React.FC = () => {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reminders, setReminders] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [resched, setResched] = useState<Record<string, { date: string; time: string }>>({});

  const load = () => api('/api/calendar').then((d) => {
    setSettings(d.settings); setBookings(d.bookings || []); setReminders(d.reminders || []);
  }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const saveSettings = async () => {
    if (!settings) return;
    setError(null);
    try { const d = await api('/api/calendar/settings', { method: 'PUT', body: JSON.stringify(settings) }); setSettings(d.settings); setMsg('Availability saved. Clients book at /book/mark'); }
    catch (e: any) { setError(e.message); }
  };
  const act = async (b: Booking, patch: any) => {
    setError(null);
    try { await api(`/api/calendar/bookings/${b.id}`, { method: 'PATCH', body: JSON.stringify(patch) }); setMsg('Booking updated.'); load(); }
    catch (e: any) { setError(e.message); }
  };
  const copyText = async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard unavailable */ }
    setCopied(key); setTimeout(() => setCopied(null), 2000);
  };
  const shareUrl = `${window.location.origin}/book/mark`;
  const upcoming = bookings.filter((b) => b.status === 'pending' || b.status === 'confirmed');
  const past = bookings.filter((b) => b.status === 'declined' || b.status === 'cancelled');
  const inputCls = 'min-h-11 rounded-xl border border-white/10 bg-[#0B1220] px-3 py-2.5 text-base text-white outline-none focus:border-emerald-500';
  const statusCls: Record<string, string> = { pending: 'bg-amber-500/15 text-amber-300', confirmed: 'bg-emerald-500/15 text-emerald-300', declined: 'bg-rose-500/15 text-rose-300', cancelled: 'bg-slate-500/15 text-slate-300' };

  const bookingCard = (b: Booking) => (
    <article key={b.id} className="rounded-3xl border border-white/10 bg-[#111B2E] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-white">{typeLabel(b.type)}</span>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${statusCls[b.status]}`}>{b.status}</span>
        <span className="text-sm text-slate-400">{prettyDate(b.date)} · {b.time} Dubai · {b.durationMins} mins</span>
      </div>
      <p className="mt-2 text-sm text-slate-300"><strong className="text-white">{b.name}</strong> · {b.whatsapp}{b.project ? ` · ${b.project}` : ''}</p>
      {b.notes && <p className="mt-1 text-sm text-slate-400">{b.notes}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {b.status === 'pending' && <>
          <button onClick={() => act(b, { status: 'confirmed' })} className="min-h-11 rounded-full bg-emerald-600 px-4 text-sm font-bold text-white">Approve</button>
          <button onClick={() => act(b, { status: 'declined' })} className="min-h-11 rounded-full border border-rose-500/40 px-4 text-sm font-semibold text-rose-300">Decline</button>
        </>}
        {b.status === 'confirmed' && (
          <button onClick={() => act(b, { status: 'cancelled' })} className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200">Cancel</button>
        )}
        <a href={waLink(b.whatsapp, confirmation(b))} target="_blank" rel="noreferrer"
          className="flex min-h-11 items-center rounded-full bg-[#25D366] px-4 text-sm font-bold text-white">WhatsApp confirmation</a>
        <button onClick={() => copyText(b.id, confirmation(b))} className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200">
          {copied === b.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === b.id ? 'Copied' : 'Copy text'}
        </button>
        <a href={`/api/public/booking/mark/${b.id}/ics`} className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200">
          <Download className="h-4 w-4" /> .ics
        </a>
      </div>
      {(b.status === 'pending' || b.status === 'confirmed') && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold text-slate-400">Reschedule date
            <input type="date" className={`${inputCls} mt-1 block`} value={resched[b.id]?.date || b.date}
              onChange={(e) => setResched({ ...resched, [b.id]: { date: e.target.value, time: resched[b.id]?.time || b.time } })} />
          </label>
          <label className="text-xs font-semibold text-slate-400">Time (Dubai)
            <input type="time" className={`${inputCls} mt-1 block`} value={resched[b.id]?.time || b.time}
              onChange={(e) => setResched({ ...resched, [b.id]: { date: resched[b.id]?.date || b.date, time: e.target.value } })} />
          </label>
          <button onClick={() => act(b, resched[b.id] || {})} className="min-h-11 rounded-full border border-amber-500/40 px-4 text-sm font-semibold text-amber-300">Reschedule</button>
        </div>
      )}
    </article>
  );

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-base font-bold text-white"><CalendarDays className="h-5 w-5 text-emerald-400" /> My Calendar & Booking</h3>
        <p className="mt-1 text-sm text-slate-400">Clients book Meeting, Site Visit or Zoom. Requests wait for your approval and land in Pipeline as leads. No double booking.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href="/book/mark" target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-sm font-bold text-white">
            <Share2 className="h-4 w-4" /> Open booking page
          </a>
          <button onClick={() => copyText('share', shareUrl)} className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200">
            {copied === 'share' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === 'share' ? 'Copied' : 'Copy booking link'}
          </button>
          <a href={waLink('', `Book a meeting, site visit or Zoom with Mark, Master Dubai Realtor: ${shareUrl}`)} target="_blank" rel="noreferrer"
            className="flex min-h-11 items-center rounded-full bg-[#25D366] px-4 text-sm font-bold text-white">Share on WhatsApp</a>
        </div>
        {msg && <p className="mt-3 rounded-xl bg-emerald-950/60 px-3 py-2 text-sm text-emerald-300">{msg}</p>}
        {error && <p className="mt-3 rounded-xl bg-rose-950/60 px-3 py-2 text-sm text-rose-300">{error}</p>}
      </section>

      {reminders.length > 0 && (
        <section className="rounded-3xl border border-amber-500/30 bg-amber-950/30 p-4">
          <h3 className="font-bold text-amber-200">⏰ Reminders — next 48 hours ({reminders.length})</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-amber-100">
            {reminders.map((r) => <li key={r.id}>{prettyDate(r.date)} {r.time} · {typeLabel(r.type)} · {r.name} ({r.status})</li>)}
          </ul>
        </section>
      )}

      {settings && (
        <section className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-bold text-white">Availability (Asia/Dubai)</h3>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-slate-300">
              <input type="checkbox" className="h-5 w-5 accent-emerald-600" checked={settings.enabled}
                onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })} />
              Booking {settings.enabled ? 'on' : 'off'}
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {DAY_NAMES.map((d, i) => (
              <button key={d} aria-pressed={settings.days.includes(i)}
                onClick={() => setSettings({ ...settings, days: settings.days.includes(i) ? settings.days.filter((x) => x !== i) : [...settings.days, i].sort() })}
                className={`min-h-11 rounded-full px-4 text-sm font-bold ${settings.days.includes(i) ? 'bg-emerald-600 text-white' : 'border border-white/15 text-slate-300'}`}>{d}</button>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="text-xs font-semibold text-slate-400">Start
              <input type="time" className={`${inputCls} mt-1 w-full`} value={settings.startTime} onChange={(e) => setSettings({ ...settings, startTime: e.target.value })} /></label>
            <label className="text-xs font-semibold text-slate-400">End
              <input type="time" className={`${inputCls} mt-1 w-full`} value={settings.endTime} onChange={(e) => setSettings({ ...settings, endTime: e.target.value })} /></label>
            <label className="text-xs font-semibold text-slate-400">Slot length
              <select className={`${inputCls} mt-1 w-full`} value={settings.slotMins} onChange={(e) => setSettings({ ...settings, slotMins: Number(e.target.value) })}>
                {[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} mins</option>)}
              </select></label>
            <label className="text-xs font-semibold text-slate-400">Buffer
              <select className={`${inputCls} mt-1 w-full`} value={settings.bufferMins} onChange={(e) => setSettings({ ...settings, bufferMins: Number(e.target.value) })}>
                {[0, 5, 10, 15, 30].map((m) => <option key={m} value={m}>{m} mins</option>)}
              </select></label>
          </div>
          <button onClick={saveSettings} className="mt-4 min-h-11 rounded-full bg-emerald-600 px-5 text-sm font-bold text-white">Save availability</button>
        </section>
      )}

      <section className="space-y-3">
        <h3 className="px-1 font-bold text-white">Upcoming requests & bookings ({upcoming.length})</h3>
        {upcoming.length ? upcoming.map(bookingCard)
          : <p className="rounded-3xl border border-white/10 bg-[#111B2E] p-5 text-sm text-slate-400">No bookings yet. Share your booking link on WhatsApp, Instagram bio and Marketplace.</p>}
      </section>
      {past.length > 0 && (
        <section className="space-y-3">
          <h3 className="px-1 font-bold text-white">Declined / cancelled ({past.length})</h3>
          {past.map(bookingCard)}
        </section>
      )}
    </div>
  );
};
