import { useCallback, useEffect, useState } from "react";
import AppLayout from "../components/AppLayout";
import { api } from "../lib/api";
import { useLang } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";
import { Building2, CheckCircle2, Copy, CreditCard, Send, ShieldCheck } from "lucide-react";

const t = {
  id: {
    title: "Upgrade ke Pro", subtitle: "Transfer manual, lalu kirim konfirmasi untuk diverifikasi admin.",
    active: "Paket Pro Anda aktif", activeSub: "Anda memiliki akses tanpa batas selama paket aktif.",
    transfer: "Transfer ke rekening berikut", price: "Biaya Pro", duration: "Masa aktif", days: "hari",
    account: "Nomor rekening", holder: "Atas nama", bank: "Bank", instructions: "Instruksi",
    confirmation: "Konfirmasi transfer", senderName: "Nama pengirim", senderBank: "Bank pengirim (opsional)", reference: "Nomor referensi transfer (opsional)", transferDate: "Tanggal transfer", notes: "Catatan untuk admin (opsional)", submit: "Kirim untuk verifikasi", submitted: "Pengajuan pembayaran dikirim", pending: "Menunggu verifikasi admin", approved: "Disetujui", rejected: "Ditolak", history: "Riwayat pembayaran", noHistory: "Belum ada pengajuan pembayaran.", unavailable: "Pembayaran manual belum tersedia", unavailableSub: "Admin belum mengatur rekening penerima. Silakan coba lagi nanti.", copied: "Nomor rekening disalin", rejection: "Catatan penolakan",
  },
  en: {
    title: "Upgrade to Pro", subtitle: "Transfer manually, then submit confirmation for an admin to verify.",
    active: "Your Pro plan is active", activeSub: "You have unlimited access while your plan remains active.",
    transfer: "Transfer to this account", price: "Pro price", duration: "Duration", days: "days",
    account: "Account number", holder: "Account holder", bank: "Bank", instructions: "Instructions",
    confirmation: "Transfer confirmation", senderName: "Sender name", senderBank: "Sender bank (optional)", reference: "Transfer reference (optional)", transferDate: "Transfer date", notes: "Note for admin (optional)", submit: "Submit for verification", submitted: "Payment submission sent", pending: "Awaiting admin verification", approved: "Approved", rejected: "Rejected", history: "Payment history", noHistory: "No payment submissions yet.", unavailable: "Manual payment is not available", unavailableSub: "An admin has not configured a recipient account yet. Please try again later.", copied: "Account number copied", rejection: "Rejection note",
  },
};

const money = (value) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value || 0);

export default function Upgrade() {
  const { lang } = useLang();
  const { user } = useAuth();
  const c = t[lang];
  const [settings, setSettings] = useState(null);
  const [payments, setPayments] = useState([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ sender_name: "", sender_bank: "", transfer_reference: "", transfer_at: new Date().toISOString().slice(0, 10), notes: "" });

  const load = useCallback(async () => {
    const [config, history] = await Promise.all([api.get("/payments/manual-settings"), api.get("/payments/my")]);
    setSettings(config.data);
    setPayments(history.data);
  }, []);
  useEffect(() => { load().catch(() => toast.error("Tidak dapat memuat pembayaran")); }, [load]);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.post("/payments/manual", form);
      toast.success(c.submitted);
      setForm({ sender_name: "", sender_bank: "", transfer_reference: "", transfer_at: new Date().toISOString().slice(0, 10), notes: "" });
      await load();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Pengajuan tidak dapat dikirim");
    } finally { setSaving(false); }
  };
  const copyAccount = async () => { await navigator.clipboard.writeText(settings.account_number); toast.success(c.copied); };
  const statusLabel = (status) => ({ pending: c.pending, approved: c.approved, rejected: c.rejected }[status] || status);
  const statusClass = (status) => ({ pending: "text-amber-300 border-amber-400/30 bg-amber-400/10", approved: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10", rejected: "text-red-300 border-red-400/30 bg-red-400/10" }[status] || "text-zinc-400 border-white/10");

  return <AppLayout><div className="p-6 lg:p-12 max-w-5xl" data-testid="upgrade-page">
    <div className="max-w-2xl">
      <p className="text-[11px] text-indigo-300 uppercase tracking-[0.2em] font-mono">PRD CreativeAI</p>
      <h1 className="font-display text-4xl font-black mt-3">{c.title}</h1>
      <p className="text-zinc-500 mt-3 text-sm leading-relaxed">{c.subtitle}</p>
    </div>
    {user?.plan === "pro" && <div className="mt-8 flex gap-4 border border-emerald-500/25 bg-emerald-500/5 p-5 rounded-xl" data-testid="pro-active-notice"><CheckCircle2 className="text-emerald-400 shrink-0" size={20} /><div><p className="font-semibold text-sm">{c.active}</p><p className="text-zinc-500 text-xs mt-1">{c.activeSub}</p></div></div>}
    {settings?.configured === false ? <div className="mt-10 border border-dashed border-white/15 p-10 rounded-xl" data-testid="manual-payment-unavailable"><Building2 size={24} className="text-zinc-600 mb-4" /><p className="font-semibold">{c.unavailable}</p><p className="text-zinc-500 text-sm mt-2">{c.unavailableSub}</p></div> : settings && <>
      <div className="mt-10 grid lg:grid-cols-[1.1fr_0.9fr] gap-6">
        <section className="border border-white/10 bg-[#121212] rounded-xl p-6" data-testid="manual-payment-account-card">
          <div className="flex items-center gap-2 text-indigo-300"><Building2 size={16} /><p className="text-xs font-mono uppercase tracking-widest">{c.transfer}</p></div>
          <div className="mt-7 space-y-5">
            <div><p className="text-[10px] uppercase tracking-widest text-zinc-500">{c.bank}</p><p className="font-semibold mt-1" data-testid="payment-bank-name">{settings.bank_name}</p></div>
            <div><p className="text-[10px] uppercase tracking-widest text-zinc-500">{c.account}</p><div className="flex items-center gap-2 mt-1"><p className="font-display text-2xl font-black tracking-wide" data-testid="payment-account-number">{settings.account_number}</p><button type="button" onClick={copyAccount} title={c.copied} aria-label={c.copied} className="p-2 text-zinc-400 hover:text-white transition-colors duration-150" data-testid="copy-payment-account-button"><Copy size={15} /></button></div></div>
            <div><p className="text-[10px] uppercase tracking-widest text-zinc-500">{c.holder}</p><p className="font-semibold mt-1" data-testid="payment-account-holder">{settings.account_holder}</p></div>
            {settings.instructions && <div className="pt-4 border-t border-white/10"><p className="text-[10px] uppercase tracking-widest text-zinc-500">{c.instructions}</p><p className="text-sm text-zinc-400 leading-relaxed mt-2" data-testid="payment-instructions">{settings.instructions}</p></div>}
          </div>
        </section>
        <section className="border border-indigo-500/30 bg-indigo-500/5 rounded-xl p-6" data-testid="pro-plan-summary"><CreditCard size={18} className="text-indigo-300" /><p className="font-display text-2xl font-black mt-5" data-testid="pro-price">{money(settings.pro_price)}</p><p className="text-zinc-500 text-xs mt-1">{c.price}</p><div className="mt-7 pt-5 border-t border-indigo-300/15"><p className="text-[10px] uppercase tracking-widest text-zinc-500">{c.duration}</p><p className="font-semibold mt-1" data-testid="pro-duration">{settings.pro_duration_days} {c.days}</p></div><div className="mt-7 flex gap-2 text-xs text-zinc-400"><ShieldCheck size={15} className="text-indigo-300 shrink-0" />{c.pending}</div></section>
      </div>
      {user?.plan !== "pro" && <form onSubmit={submit} className="mt-6 border border-white/10 bg-[#121212] rounded-xl p-6" data-testid="manual-payment-form">
        <div className="flex items-center gap-2"><Send size={16} className="text-indigo-300" /><h2 className="font-display font-bold">{c.confirmation}</h2></div>
        <div className="grid sm:grid-cols-2 gap-4 mt-6"><label className="text-xs text-zinc-400">{c.senderName}<input required value={form.sender_name} onChange={(e) => setForm({ ...form, sender_name: e.target.value })} className="mt-2 w-full bg-[#0D0D0F] border border-white/10 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60" data-testid="payment-sender-name-input" /></label><label className="text-xs text-zinc-400">{c.senderBank}<input value={form.sender_bank} onChange={(e) => setForm({ ...form, sender_bank: e.target.value })} className="mt-2 w-full bg-[#0D0D0F] border border-white/10 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60" data-testid="payment-sender-bank-input" /></label><label className="text-xs text-zinc-400">{c.transferDate}<input required type="date" value={form.transfer_at} onChange={(e) => setForm({ ...form, transfer_at: e.target.value })} className="mt-2 w-full bg-[#0D0D0F] border border-white/10 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60" data-testid="payment-transfer-date-input" /></label><label className="text-xs text-zinc-400">{c.reference}<input value={form.transfer_reference} onChange={(e) => setForm({ ...form, transfer_reference: e.target.value })} className="mt-2 w-full bg-[#0D0D0F] border border-white/10 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60" data-testid="payment-reference-input" /></label></div><label className="block text-xs text-zinc-400 mt-4">{c.notes}<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} className="mt-2 w-full bg-[#0D0D0F] border border-white/10 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60" data-testid="payment-notes-input" /></label><button disabled={saving} className="btn-primary mt-6 px-5 py-2.5 rounded-full text-sm font-semibold flex items-center gap-2 disabled:opacity-50" data-testid="payment-submit-button"><Send size={14} />{c.submit}</button>
      </form>}
    </>}
    <section className="mt-10" data-testid="payment-history-section"><h2 className="font-display text-lg font-bold">{c.history}</h2>{payments.length === 0 ? <p className="text-zinc-500 text-sm mt-4" data-testid="payment-history-empty">{c.noHistory}</p> : <div className="mt-4 space-y-3">{payments.map((payment) => <article key={payment.payment_id} className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-[#121212] rounded-xl p-4" data-testid={`payment-history-${payment.payment_id}`}><div><p className="font-semibold text-sm">{money(payment.amount)} · Pro</p><p className="text-zinc-500 text-xs mt-1">{payment.transfer_at} · {payment.sender_name}</p>{payment.status === "rejected" && payment.rejection_reason && <p className="text-red-300 text-xs mt-2">{c.rejection}: {payment.rejection_reason}</p>}</div><span className={`text-[10px] uppercase tracking-widest font-mono border rounded-full px-2.5 py-1 ${statusClass(payment.status)}`} data-testid={`payment-status-${payment.payment_id}`}>{statusLabel(payment.status)}</span></article>)}</div>}</section>
  </div></AppLayout>;
}