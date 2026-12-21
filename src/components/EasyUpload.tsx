import React, { useRef, useState } from 'react';
import { Upload, ClipboardPaste, Link2, Download, FileSpreadsheet, X, CheckCircle2, Loader2 } from 'lucide-react';

export type UploadPayload =
  | { kind: 'text'; text: string; name: string }
  | { kind: 'xlsx'; base64: string; name: string }
  | { kind: 'url'; url: string; name: string };

const MAX_BYTES = 5_000_000;
const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1_048_576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1_048_576).toFixed(1)} MB`);

/**
 * Foolproof upload used for leads + inventory:
 * big tap/drag zone (mobile picker), paste-rows tab, Google Sheet tab,
 * sample-file download, reading progress and plain-English errors.
 * Parent receives a payload and shows preview/confirm below.
 */
export const EasyUpload: React.FC<{
  title: string;
  hint: string;
  sampleName: string;
  sampleCsv: string;
  busy: boolean;
  busyLabel?: string;
  onPayload: (p: UploadPayload) => void;
  onClear: () => void;
  children?: React.ReactNode;
}> = ({ title, hint, sampleName, sampleCsv, busy, busyLabel = 'Working…', onPayload, onClear, children }) => {
  const [tab, setTab] = useState<'file' | 'paste' | 'sheet'>('file');
  const [drag, setDrag] = useState(false);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paste, setPaste] = useState('');
  const [url, setUrl] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const clear = () => { setFileName(''); setFileSize(0); setProgress(null); setError(null); setPaste(''); setUrl(''); onClear(); };

  const readFile = (f: File | undefined) => {
    if (!f) return;
    setError(null);
    const ext = f.name.split('.').pop()?.toLowerCase() || '';
    if (!['csv', 'json', 'xlsx', 'txt', 'tsv'].includes(ext)) {
      setError(`"${f.name}" is a .${ext} file — please pick a CSV, Excel (.xlsx) or JSON file. In Excel/Google Sheets: File → Download → CSV or Excel.`);
      return;
    }
    if (f.size > MAX_BYTES) { setError(`That file is ${fmtSize(f.size)} — limit is 5 MB. Split it or remove extra columns.`); return; }
    if (f.size === 0) { setError('That file is empty. Pick the file with your rows in it.'); return; }
    setFileName(f.name); setFileSize(f.size); setProgress(0);
    const reader = new FileReader();
    reader.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100)); };
    reader.onerror = () => { setProgress(null); setError('Could not read that file. Try picking it again, or paste the rows instead.'); };
    reader.onload = () => {
      setProgress(100);
      if (ext === 'xlsx') {
        const base64 = String(reader.result || '').split(',')[1] || '';
        onPayload({ kind: 'xlsx', base64, name: f.name });
      } else {
        onPayload({ kind: 'text', text: String(reader.result || ''), name: f.name });
      }
      setTimeout(() => setProgress(null), 600);
    };
    if (ext === 'xlsx') reader.readAsDataURL(f); else reader.readAsText(f);
  };

  const downloadSample = () => {
    const blob = new Blob([sampleCsv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = sampleName; a.click();
    URL.revokeObjectURL(a.href);
  };

  const tabBtn = (k: typeof tab, label: React.ReactNode) => (
    <button type="button" onClick={() => { setTab(k); setError(null); }}
      className={`flex-1 min-h-11 px-2 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 ${tab === k ? 'bg-amber-500 text-white' : 'bg-slate-950 border border-slate-800 text-slate-400'}`}>
      {label}
    </button>
  );

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-white flex items-center gap-2 text-base"><Upload className="w-5 h-5 text-amber-400" /> {title}</h3>
          <p className="text-xs text-slate-400 mt-1">{hint}</p>
        </div>
        <button type="button" onClick={downloadSample} className="shrink-0 px-3 py-2 rounded-lg border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5">
          <Download className="w-3.5 h-3.5" /> Sample file
        </button>
      </div>

      <div className="flex gap-2">
        {tabBtn('file', <><FileSpreadsheet className="w-4 h-4" /> File</>)}
        {tabBtn('paste', <><ClipboardPaste className="w-4 h-4" /> Paste rows</>)}
        {tabBtn('sheet', <><Link2 className="w-4 h-4" /> Google Sheet</>)}
      </div>

      {tab === 'file' && (
        <div
          role="button" tabIndex={0} aria-label="Tap to choose a file"
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); readFile(e.dataTransfer.files?.[0]); }}
          className={`cursor-pointer rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors ${drag ? 'border-amber-400 bg-amber-950' : 'border-slate-700 bg-slate-950'}`}
        >
          <Upload className="w-10 h-10 mx-auto text-amber-400" />
          <p className="mt-3 text-base font-bold text-white">Tap here to choose your file</p>
          <p className="mt-1 text-xs text-slate-400">or drag &amp; drop it here · CSV, Excel (.xlsx) or JSON · max 5 MB</p>
          <p className="mt-2 text-[11px] text-slate-500">On your phone: pick from Downloads / Drive / Files. Nothing imports until you confirm the preview.</p>
          <input ref={inputRef} type="file" className="hidden"
            accept=".csv,.xlsx,.json,.txt,.tsv,text/csv,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      )}

      {tab === 'paste' && (
        <div className="space-y-2">
          <p className="text-xs text-slate-400">In Excel / Google Sheets: select all rows (with the header row) → Copy → paste below. Tabs and commas both work.</p>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={6}
            placeholder={'Name,Contact,Status,Interest,Source\nAhmed,9715xxxxxxx,Hot,2BR Al Furjan,FB Ad'}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none font-mono" />
          <button type="button" disabled={busy || !paste.trim()}
            onClick={() => { setError(null); setFileName('Pasted rows'); setFileSize(new Blob([paste]).size); onPayload({ kind: 'text', text: paste, name: 'Pasted rows' }); }}
            className="w-full min-h-11 px-3 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-sm disabled:opacity-60">
            Preview pasted rows
          </button>
        </div>
      )}

      {tab === 'sheet' && (
        <div className="space-y-3">
          <ol className="text-xs text-slate-400 space-y-1 list-decimal list-inside">
            <li>Open your Google Sheet → <b className="text-slate-200">Share</b> → “Anyone with the link” → <b className="text-slate-200">Viewer</b></li>
            <li>Copy the link and paste it below</li>
            <li>Tap Preview — check the count, then confirm import</li>
          </ol>
          <input value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" autoCapitalize="off"
            placeholder="https://docs.google.com/spreadsheets/d/…"
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none" />
          <button type="button" disabled={busy || !/^https:\/\//i.test(url.trim())}
            onClick={() => { setError(null); setFileName('Google Sheet'); setFileSize(0); onPayload({ kind: 'url', url: url.trim(), name: 'Google Sheet' }); }}
            className="w-full min-h-11 px-3 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-sm disabled:opacity-60">
            Import from my Google Sheet
          </button>
        </div>
      )}

      {progress !== null && (
        <div aria-live="polite">
          <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-amber-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-xs text-slate-400 mt-1">Reading file… {progress}%</p>
        </div>
      )}
      {busy && <p className="text-sm text-slate-300 flex items-center gap-2" aria-live="polite"><Loader2 className="w-4 h-4 animate-spin" /> {busyLabel}</p>}
      {error && <p className="text-sm font-semibold text-rose-400 bg-rose-950 border border-rose-500/40 rounded-xl px-3 py-2.5" role="alert">{error}</p>}
      {fileName && !error && (
        <p className="text-sm text-slate-200 flex items-center gap-2 flex-wrap">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <b>{fileName}</b>{fileSize ? <span className="text-slate-400">({fmtSize(fileSize)})</span> : null}
          <button type="button" onClick={clear} className="ml-auto px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs font-bold flex items-center gap-1"><X className="w-3.5 h-3.5" /> Clear</button>
        </p>
      )}
      {children}
    </div>
  );
};
