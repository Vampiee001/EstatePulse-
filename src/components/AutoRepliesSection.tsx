import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Check, Save, RotateCcw, Plus, Trash2, Star, MessageSquare } from 'lucide-react';

type Channel = 'whatsapp' | 'messenger' | 'instagram';
interface Script {
  id: string; title: string; category: string; enabled: boolean;
  isDefaultWelcome: boolean; whatsapp: string; messenger: string; instagram: string;
}
const CHANNELS: { key: Channel; label: string }[] = [
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'messenger', label: 'Messenger' },
  { key: 'instagram', label: 'Instagram' },
];
const FIELDS = [
  ['name', 'Client name', 'Ahmed'],
  ['project', 'Project / listing', 'Arts District by Binghatti'],
  ['budget', 'Budget', 'AED 600,000'],
  ['area', 'Area', 'Dubai Marina'],
  ['viewingTime', 'Viewing time', 'tomorrow 5 PM'],
] as const;

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (m, k) => values[k]?.trim() || m);

export const AutoRepliesSection: React.FC = () => {
  const [scripts, setScripts] = useState<Script[]>([]);
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [category, setCategory] = useState('All');
  const [values, setValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/api/autoreplies').then((d) => setScripts(d.scripts || [])).catch((e) => setError(e.message));
  }, []);

  const categories = useMemo(() => ['All', ...Array.from(new Set(scripts.map((s) => s.category)))], [scripts]);
  const visible = scripts.filter((s) => category === 'All' || s.category === category);

  const update = (id: string, patch: Partial<Script>) => {
    setScripts((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    setDirty(true);
  };
  const setDefault = (id: string) => {
    setScripts((prev) => prev.map((s) => ({ ...s, isDefaultWelcome: s.id === id })));
    setDirty(true);
  };
  const copy = async (script: Script) => {
    const text = fill(script[channel], values);
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
    }
    setCopied(script.id); setTimeout(() => setCopied(null), 2000);
  };
  const save = async () => {
    setBusy(true); setError(null);
    try {
      const d = await api('/api/autoreplies', { method: 'PUT', body: JSON.stringify({ scripts }) });
      setScripts(d.scripts); setDirty(false);
      setMsg('Saved. Default welcome also synced to WhatsApp Connect template (on/off stays in WhatsApp tab).');
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const reset = async () => {
    if (!window.confirm('Reset all auto-reply scripts to the ready defaults? Your edits will be removed.')) return;
    setBusy(true); setError(null);
    try {
      const d = await api('/api/autoreplies/reset', { method: 'POST' });
      setScripts(d.scripts); setDirty(false); setMsg('Reset to ready defaults.');
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const addCustom = () => {
    const id = `custom-${Date.now()}`;
    const text = 'Hi {name}, thanks for your message about {project}. I have received it and will confirm the details for you shortly.\n\nMay I know your budget and timeline?\n\n— Mark, Master Dubai Realtor';
    setScripts((prev) => [...prev, { id, title: 'New script', category: 'Custom', enabled: true, isDefaultWelcome: false, whatsapp: text, messenger: text, instagram: text }]);
    setCategory('Custom'); setDirty(true);
  };

  const inputCls = 'min-h-11 w-full rounded-xl border border-white/10 bg-[#0B1220] px-3 py-2.5 text-base text-white placeholder:text-slate-500 outline-none focus:border-emerald-500';
  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-white/10 bg-[#111B2E] p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-base font-bold text-white"><MessageSquare className="h-5 w-5 text-emerald-400" /> Auto-Replies</h3>
        <p className="mt-1 text-sm text-slate-400">
          Ready client scripts — acknowledgement + qualifying questions only. They never quote price, availability or terms;
          verify latest details before sending anything specific. Edit, enable/disable, copy for WhatsApp, Messenger or Instagram.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {FIELDS.map(([key, label, ph]) => (
            <label key={key} className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-400">{label} <span className="text-slate-500">{`{${key}}`}</span></span>
              <input className={inputCls} placeholder={ph} value={values[key] || ''}
                onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
            </label>
          ))}
        </div>
        <div className="ep-scroll mt-4 flex gap-2 overflow-x-auto pb-1">
          {CHANNELS.map((c) => (
            <button key={c.key} onClick={() => setChannel(c.key)}
              className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${channel === c.key ? 'bg-emerald-600 text-white' : 'border border-white/15 text-slate-300'}`}>
              {c.label}
            </button>
          ))}
          <span className="mx-1 w-px shrink-0 bg-white/10" />
          {categories.map((c) => (
            <button key={c} onClick={() => setCategory(c)}
              className={`min-h-11 shrink-0 rounded-full px-3.5 text-[13px] font-semibold ${category === c ? 'bg-[#C99B3F] text-[#0B1220]' : 'border border-white/15 text-slate-300'}`}>
              {c}
            </button>
          ))}
        </div>
        {msg && <p className="mt-3 rounded-xl bg-emerald-950/60 px-3 py-2 text-sm text-emerald-300">{msg}</p>}
        {error && <p className="mt-3 rounded-xl bg-rose-950/60 px-3 py-2 text-sm text-rose-300">{error}</p>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {visible.map((script) => (
          <article key={script.id} className={`rounded-3xl border bg-[#111B2E] p-4 sm:p-5 ${script.enabled ? 'border-white/10' : 'border-white/5 opacity-60'}`}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <input aria-label="Script title" value={script.title}
                  onChange={(e) => update(script.id, { title: e.target.value })}
                  className="w-full bg-transparent text-[15px] font-bold text-white outline-none" />
                <p className="text-xs text-slate-400">{script.category}{script.isDefaultWelcome ? ' · ⭐ default welcome' : ''}</p>
              </div>
              <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-300">
                <input type="checkbox" checked={script.enabled} className="h-5 w-5 accent-emerald-600"
                  onChange={(e) => update(script.id, { enabled: e.target.checked })} />
                {script.enabled ? 'On' : 'Off'}
              </label>
            </div>
            <textarea aria-label={`${script.title} ${channel} text`} rows={8} value={script[channel]}
              onChange={(e) => update(script.id, { [channel]: e.target.value } as Partial<Script>)}
              className="mt-3 w-full rounded-2xl border border-white/10 bg-[#0B1220] p-3 text-base leading-relaxed text-slate-100 outline-none focus:border-emerald-500" />
            <p className="mt-2 text-xs text-slate-500">Preview fills {'{name} {project} {budget} {area} {viewingTime}'} from the fields above when you copy.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => copy(script)} disabled={!script.enabled}
                className="flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-sm font-bold text-white disabled:opacity-40">
                {copied === script.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied === script.id ? 'Copied' : `Copy ${CHANNELS.find((c) => c.key === channel)?.label}`}
              </button>
              {!script.isDefaultWelcome && (
                <button onClick={() => setDefault(script.id)}
                  className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200">
                  <Star className="h-4 w-4" /> Default welcome
                </button>
              )}
              {script.category === 'Custom' && (
                <button onClick={() => { setScripts((p) => p.filter((s) => s.id !== script.id)); setDirty(true); }}
                  className="flex min-h-11 items-center gap-1.5 rounded-full border border-rose-500/40 px-4 text-sm font-semibold text-rose-300">
                  <Trash2 className="h-4 w-4" /> Delete
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {visible.length === 0 && <p className="rounded-3xl border border-white/10 bg-[#111B2E] p-5 text-sm text-slate-400">Loading scripts…</p>}

      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex flex-wrap gap-2 rounded-3xl border border-white/10 bg-[#111B2E]/95 p-3 backdrop-blur md:bottom-4">
        <button onClick={save} disabled={busy || !dirty}
          className="flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-600 px-5 text-sm font-bold text-white disabled:opacity-40">
          <Save className="h-4 w-4" /> {busy ? 'Saving…' : dirty ? 'Save scripts' : 'Saved'}
        </button>
        <button onClick={addCustom} className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200">
          <Plus className="h-4 w-4" /> Add script
        </button>
        <button onClick={reset} disabled={busy}
          className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200 disabled:opacity-40">
          <RotateCcw className="h-4 w-4" /> Reset defaults
        </button>
      </div>
    </div>
  );
};
