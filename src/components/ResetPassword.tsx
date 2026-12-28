import React, { useState } from 'react';

export function ResetPasswordPage() {
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(''); setBusy(true);
    try {
      if (token) {
        if (pw.length < 8) { setMsg('Password must be at least 8 characters.'); return; }
        if (pw !== pw2) { setMsg('Passwords do not match.'); return; }
        const r = await fetch('/api/auth/reset-password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, newPassword: pw }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { setMsg(d.error || 'This reset link is invalid or expired.'); return; }
        setDone(true); setMsg('Password set ✅ You can now log in.');
      } else {
        const r = await fetch('/api/auth/reset-request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) });
        const d = await r.json().catch(() => ({}));
        setMsg(d.message || 'If that email has an account, a reset link will be sent.');
      }
    } catch { setMsg('Network error — please try again.'); }
    finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen bg-[#F4F7F5] px-4 py-10">
      <div className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5">
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Mark Stephen · Master Dubai Realtor</p>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900">{token ? 'Set your password' : 'Reset password'}</h1>
        <p className="mt-2 text-sm text-slate-600">{token ? 'Choose a new password for your EstatePulse account. This link works once and expires in 2 hours.' : 'Enter your account email and we will send a reset link.'}</p>
        <form onSubmit={submit} className="mt-5 space-y-3">
          {token ? (<>
            <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (8+ characters)" className="w-full rounded-xl border border-slate-300 px-4 py-3" required />
            <input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Repeat new password" className="w-full rounded-xl border border-slate-300 px-4 py-3" required />
          </>) : (
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" className="w-full rounded-xl border border-slate-300 px-4 py-3" required />
          )}
          <button disabled={busy} className="w-full rounded-xl bg-emerald-700 px-4 py-3 font-bold text-white disabled:opacity-60">{busy ? 'Please wait…' : token ? 'Set password' : 'Send reset link'}</button>
        </form>
        {msg && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{msg}</p>}
        {done && <a href="/login" className="mt-4 block text-center font-bold text-emerald-700 underline">Go to login →</a>}
        <p className="mt-6 text-center text-xs text-slate-500">Need help? WhatsApp Mark +971585538382</p>
      </div>
    </main>
  );
}
