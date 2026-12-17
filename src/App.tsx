import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Archive, ArrowDown, ArrowLeftRight, ArrowRight, ArrowUp, ArrowUpDown, AtSign, BadgeCheck, Ban, Banknote, BarChart3, Bell, Boxes, Briefcase, Building2, Calculator, CalendarClock, CalendarDays, CalendarPlus, CheckCircle2, ChevronDown, ChevronLeft, CircleDollarSign, ClipboardList, ClipboardPaste, Clock, Columns3, Copy, CreditCard, Crown, Database, Download, Eraser, Eye, Facebook, FileCheck2, FileSpreadsheet, FileText, FileUp, FileWarning, Filter, Flame, FolderOpen, Gauge, Globe, HandCoins, History, Info, KeyRound, Landmark, Languages, Layers, LayoutDashboard, LayoutGrid, LayoutTemplate, Lightbulb, ListChecks, Lock, LockOpen, LogIn, LogOut, Mail, MapPin, MessageCircle, Package, Pause, Pencil, Percent, Phone, PieChart as PieIcon, Play, Plus, Receipt, RefreshCw, RotateCcw, Rows3, Save, Search, Send, Settings, ShieldCheck, Sigma, SlidersHorizontal, Smartphone, Sparkles, Table2, Target, Trash2, TrendingDown, TrendingUp, Trophy, Upload, User, UserCheck, UserX, Users, Wallet, X } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell as RCell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import logoUrl from './assets/tarteebk-logo.png';
const __UB = (() => {
/* ================= نظام المحاسبة بالاستخدام =================
   كل استخدام فعلي لميزة = سجل في usage_log بالمبلغ وإجمالي المستحق بعده.
   أسعار الميزات وتفعيل/إيقاف المحاسبة في usage_pricing (يعدّلها الأدمن).
   طلبات سداد المستحق بإنستاباي في usage_payments — اعتماد الأدمن يصفّر المستحق
   (المستحق = إجمالي المحسوب − إجمالي طلبات السداد المعتمدة).
   السوبر أدمن accordixsupport@gmail.com لا يُحسب عليه أي مبلغ. */

type UsageFeatureId =
  | 'upload' | 'dashboard' | 'personFile' | 'pivot'
  | 'managerReport' | 'excelExport' | 'pdfExport' | 'emailExport';

const SUPER_ADMIN_EMAIL = 'accordixsupport@gmail.com';
const USAGE_INSTAPAY = '01203488137';

const USAGE_FEATURES: { id: UsageFeatureId; label: string; defaultPrice: number }[] = [
  { id: 'upload', label: 'رفع ملف إكسل', defaultPrice: 5 },
  { id: 'dashboard', label: 'فتح داشبورد', defaultPrice: 2 },
  { id: 'personFile', label: 'ملف الشخص', defaultPrice: 3 },
  { id: 'pivot', label: 'Pivot Table', defaultPrice: 5 },
  { id: 'managerReport', label: 'تقرير المدير والمناديب', defaultPrice: 10 },
  { id: 'excelExport', label: 'تصدير Excel', defaultPrice: 3 },
  { id: 'pdfExport', label: 'تصدير PDF', defaultPrice: 5 },
  { id: 'emailExport', label: 'إرسال إيميل', defaultPrice: 5 },
];
const usageLabel = (id: string) => USAGE_FEATURES.find((f) => f.id === id)?.label || id;

interface UsagePricing {
  enabled: boolean;
  prices: Record<UsageFeatureId, number>;
  updatedAt: string;
  updatedBy: string;
}
const DEFAULT_USAGE_PRICING: UsagePricing = {
  enabled: true,
  prices: Object.fromEntries(USAGE_FEATURES.map((f) => [f.id, f.defaultPrice])) as Record<UsageFeatureId, number>,
  updatedAt: '',
  updatedBy: '',
};

interface UsageUser { id: string; name: string; username: string; email?: string }
interface UsageLogValue {
  userId: string; username: string; name: string; email: string;
  feature: UsageFeatureId; featureLabel: string; amount: number;
  totalDueAfter: number; at: string;
}
interface UsagePaymentValue {
  userId: string; username: string; name: string; email: string;
  amount: number; method: string; instapayNumber: string; reference: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string; decidedAt: string; decidedBy: string; note: string;
}
interface Rec<T> { id: string; value: T; created_at: string; updated_at: string }

const isSuperAdmin = (username?: string | null) =>
  !!username && username.trim().toLowerCase() === SUPER_ADMIN_EMAIL;

const fmtMoney = (n: number) =>
  isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—';
const fmtDT = (s: string) => {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return `${d.toLocaleDateString('en-GB')} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};
const uid = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

async function api(action: string, args: Record<string, unknown>) {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action, args }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return json.data;
}
const listRecs = async <T,>(collection: string): Promise<Rec<T>[]> =>
  ((await api('records.list', { collection }))?.records || []) as Rec<T>[];

function normalizePricing(v: Partial<UsagePricing> | null | undefined): UsagePricing {
  const prices = { ...DEFAULT_USAGE_PRICING.prices };
  if (v?.prices) {
    USAGE_FEATURES.forEach((f) => {
      const p = Number((v.prices as Record<string, unknown>)[f.id]);
      if (isFinite(p) && p >= 0) prices[f.id] = p;
    });
  }
  return {
    enabled: v?.enabled !== false,
    prices,
    updatedAt: v?.updatedAt || '',
    updatedBy: v?.updatedBy || '',
  };
}

interface UsageData {
  pricingRec: Rec<UsagePricing> | null;
  pricing: UsagePricing;
  logs: Rec<UsageLogValue>[];
  payments: Rec<UsagePaymentValue>[];
}
export async function loadUsageData(): Promise<UsageData> {
  const [pricingRecs, logs, payments] = await Promise.all([
    listRecs<UsagePricing>('usage_pricing'),
    listRecs<UsageLogValue>('usage_log'),
    listRecs<UsagePaymentValue>('usage_payments'),
  ]);
  const pricingRec = pricingRecs[0] || null;
  return {
    pricingRec,
    pricing: normalizePricing(pricingRec?.value),
    logs: logs.slice().sort((a, b) => String(b.value.at || b.created_at).localeCompare(String(a.value.at || a.created_at))),
    payments: payments.slice().sort((a, b) => String(b.value.requestedAt || b.created_at).localeCompare(String(a.value.requestedAt || a.created_at))),
  };
}

const sameUser = (v: { userId?: string; username?: string }, user: UsageUser) =>
  (!!user.id && v.userId === user.id)
  || (!!user.username && !!v.username && v.username.trim().toLowerCase() === user.username.trim().toLowerCase());

function usageDueFor(data: Pick<UsageData, 'logs' | 'payments'>, user: UsageUser): number {
  if (isSuperAdmin(user.username) || isSuperAdmin(user.email)) return 0;
  const charged = data.logs.filter((r) => sameUser(r.value, user)).reduce((a, r) => a + (Number(r.value.amount) || 0), 0);
  const paid = data.payments
    .filter((r) => sameUser(r.value, user) && r.value.status === 'approved')
    .reduce((a, r) => a + (Number(r.value.amount) || 0), 0);
  return Math.max(0, Math.round((charged - paid) * 100) / 100);
}

export async function createUsageLog(value: UsageLogValue): Promise<Rec<UsageLogValue>> {
  return (await api('records.create', {
    collection: 'usage_log', value, idempotency_key: uid('usage'),
  })) as Rec<UsageLogValue>;
}

/* ================= عناصر واجهة بنفس شكل النظام ================= */
const card = 'bg-[var(--surface)] border border-[var(--line)] rounded-[18px]';
const btnTeal = 'flex items-center justify-center gap-2 bg-[var(--teal)] text-white font-extrabold rounded-2xl px-5 py-3 hover:bg-[#0B5F58] hover:-translate-y-0.5 hover:shadow-lg transition-all disabled:opacity-60';
const btnGold = 'flex items-center justify-center gap-2 bg-[var(--gold)] text-[#0F172A] font-extrabold rounded-2xl px-5 py-3 hover:brightness-105 hover:-translate-y-0.5 hover:shadow-lg transition-all disabled:opacity-60';
const btnGhost = 'flex items-center justify-center gap-2 bg-white border border-[var(--line)] font-extrabold rounded-2xl px-5 py-3 hover:border-slate-400 transition-all disabled:opacity-60';
const smallBtn = 'flex items-center gap-1.5 font-extrabold rounded-lg px-3 py-2 text-xs transition-all disabled:opacity-50 hover:-translate-y-0.5 hover:shadow whitespace-nowrap';
const inputCls = 'w-full border border-[var(--line)] rounded-xl px-3.5 py-2.5 font-semibold outline-none focus:border-[var(--teal)] bg-white min-w-0';
const labelCls = 'block text-sm font-extrabold text-[var(--muted)] mb-1.5';
const th = 'px-4 py-3 font-extrabold text-start whitespace-nowrap';
const td = 'px-4 py-3 font-semibold';

function Kpi({ icon: Icon, label, value, sub, tone = 'teal' }: {
  icon: React.ElementType; label: string; value: string; sub?: string; tone?: string;
}) {
  const bg = tone === 'gold' ? 'linear-gradient(135deg,#E3C078,#C9973F)'
    : tone === 'navy' ? 'linear-gradient(135deg,#155E7A,#082F49)'
    : tone === 'purple' ? 'linear-gradient(135deg,#A78BFA,#7C3AED)'
    : tone === 'rose' ? 'linear-gradient(135deg,#FB7185,#E11D48)'
    : 'linear-gradient(135deg,#14A3A8,#0E7C86)';
  return (
    <div className={`${card} p-4 sm:p-5`}>
      <div className="flex items-center gap-2.5">
        <span className="inline-flex w-9 h-9 rounded-xl items-center justify-center shadow shrink-0" style={{ background: bg }}>
          <Icon className="w-5 h-5 text-white" />
        </span>
        <span className="text-[var(--muted)] text-sm font-extrabold [overflow-wrap:anywhere]">{label}</span>
      </div>
      <div className="mt-2.5 text-[clamp(1.2rem,3vw,1.8rem)] font-black leading-tight [overflow-wrap:anywhere]">{value}</div>
      {sub && <div className="mt-1 text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">{sub}</div>}
    </div>
  );
}

function featureBreakdown(logs: Rec<UsageLogValue>[]) {
  return USAGE_FEATURES.map((f) => {
    const mine = logs.filter((r) => r.value.feature === f.id);
    return {
      ...f,
      count: mine.length,
      revenue: mine.reduce((a, r) => a + (Number(r.value.amount) || 0), 0),
    };
  });
}

function BreakdownTable({ logs, pricing }: { logs: Rec<UsageLogValue>[]; pricing: UsagePricing }) {
  const rows = featureBreakdown(logs);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm min-w-[560px]">
        <thead><tr className="bg-[var(--navy)] text-white">
          <th className={th}>الميزة</th><th className={th}>سعر الاستخدام الحالي</th>
          <th className={th}>عدد مرات الاستخدام</th><th className={th}>الإجمالي المحسوب</th>
        </tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-[var(--line)] hover:bg-slate-50">
              <td className={`${td} font-black [overflow-wrap:anywhere]`}>{r.label}</td>
              <td className={`${td} num`}>{fmtMoney(pricing.prices[r.id])} جنيه</td>
              <td className={`${td} num font-black`}>{fmtMoney(r.count)}</td>
              <td className={`${td} num font-black text-[var(--teal)]`}>{fmtMoney(r.revenue)} جنيه</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LogTable({ logs, showUser = false }: { logs: Rec<UsageLogValue>[]; showUser?: boolean }) {
  const [limit, setLimit] = useState(25);
  const shown = logs.slice(0, limit);
  return (
    <>
      <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
        <table className="w-full text-sm" style={{ minWidth: showUser ? 860 : 680 }}>
          <thead className="sticky top-0 z-10"><tr className="bg-[var(--teal)] text-white">
            <th className={th}>التاريخ والوقت</th>
            {showUser && <th className={th}>المستخدم</th>}
            <th className={th}>الميزة</th><th className={th}>المبلغ</th><th className={th}>إجمالي المستحق بعدها</th>
          </tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="border-t border-[var(--line)] hover:bg-slate-50">
                <td className={`${td} num whitespace-nowrap`}>{fmtDT(r.value.at || r.created_at)}</td>
                {showUser && (
                  <td className={`${td} min-w-[150px]`}>
                    <span className="font-black [overflow-wrap:anywhere]">{r.value.name || '—'}</span>
                    <span className="block text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]" dir="ltr">@{r.value.username}</span>
                  </td>
                )}
                <td className={`${td} font-black [overflow-wrap:anywhere]`}>{r.value.featureLabel || usageLabel(r.value.feature)}</td>
                <td className={`${td} num font-black`}>{fmtMoney(Number(r.value.amount) || 0)} جنيه</td>
                <td className={`${td} num font-black text-[var(--navy)]`}>{fmtMoney(Number(r.value.totalDueAfter) || 0)} جنيه</td>
              </tr>
            ))}
            {!shown.length && (
              <tr><td colSpan={showUser ? 5 : 4} className="px-5 py-8 text-center font-bold text-[var(--muted)]">
                لا توجد عمليات استخدام محسوبة بعد.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
      {logs.length > limit && (
        <div className="px-5 py-3.5 border-t border-[var(--line)]">
          <button onClick={() => setLimit((n) => n + 50)} className={`${smallBtn} border border-[var(--line)] bg-white px-4 py-2.5 text-sm`}>
            عرض المزيد ({fmtMoney(logs.length - limit)} عملية متبقية)
          </button>
        </div>
      )}
    </>
  );
}

const PAY_LABEL: Record<string, string> = {
  pending: 'قيد اعتماد الأدمن', approved: 'معتمد — اتخصم من المستحق', rejected: 'مرفوض',
};
function PayBadge({ status }: { status: string }) {
  const cls = status === 'approved' ? 'bg-[var(--teal-soft)] text-[var(--teal)]'
    : status === 'rejected' ? 'bg-[var(--rose-soft)] text-[var(--rose)]'
    : 'bg-[var(--gold-soft)] text-[#8A6A2B]';
  return <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${cls}`}>{PAY_LABEL[status] || status}</span>;
}

/* ================= محفظة الاستخدام في حساب المستخدم ================= */
function UsageWallet({ user, instapayNumber }: { user: UsageUser; instapayNumber?: string }) {
  const [data, setData] = useState<UsageData | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState('');
  const number = instapayNumber || USAGE_INSTAPAY;
  const superAdmin = isSuperAdmin(user.username) || isSuperAdmin(user.email);

  async function reload() {
    try { setData(await loadUsageData()); setErr(''); }
    catch { setErr('تعذر تحميل محفظة الاستخدام الآن — جرّب «تحديث المحفظة».'); }
  }
  useEffect(() => { void reload(); }, [user.id, user.username]); // eslint-disable-line

  const myLogs = useMemo(
    () => (data ? data.logs.filter((r) => sameUser(r.value, user)) : []),
    [data, user.id, user.username], // eslint-disable-line
  );
  const myPayments = useMemo(
    () => (data ? data.payments.filter((r) => sameUser(r.value, user)) : []),
    [data, user.id, user.username], // eslint-disable-line
  );
  const due = data ? usageDueFor(data, user) : 0;
  const pendingTotal = myPayments
    .filter((r) => r.value.status === 'pending')
    .reduce((a, r) => a + (Number(r.value.amount) || 0), 0);
  const requestable = Math.max(0, Math.round((due - pendingTotal) * 100) / 100);
  const chargedTotal = myLogs.reduce((a, r) => a + (Number(r.value.amount) || 0), 0);
  const paidTotal = myPayments
    .filter((r) => r.value.status === 'approved')
    .reduce((a, r) => a + (Number(r.value.amount) || 0), 0);

  async function requestPayment() {
    if (requestable <= 0 || busy) return;
    setBusy(true); setErr(''); setMsg('');
    try {
      const value: UsagePaymentValue = {
        userId: user.id, username: user.username, name: user.name,
        email: user.email || (user.username.includes('@') ? user.username : ''),
        amount: requestable, method: 'instapay', instapayNumber: number,
        reference: reference.trim(), status: 'pending',
        requestedAt: new Date().toISOString(), decidedAt: '', decidedBy: '',
        note: 'سداد مستحق استخدام الميزات',
      };
      await api('records.create', { collection: 'usage_payments', value, idempotency_key: uid('usage-pay') });
      setReference('');
      await reload();
      setMsg(`تم إنشاء طلب سداد مستحق الاستخدام بقيمة ${fmtMoney(requestable)} جنيه بإنستاباي ${number} — الطلب ظاهر للأدمن دلوقتي، والمستحق هيتصفّر بعد اعتماده.`);
    } catch {
      setErr('تعذر إنشاء طلب السداد — لم يتم اعتبار أي مبلغ مدفوع. حاول تاني.');
    } finally { setBusy(false); }
  }

  return (
    <section className={`${card} overflow-hidden border-2 border-[var(--gold)]/50`}>
      <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
        <span className="inline-flex w-10 h-10 rounded-xl items-center justify-center shadow shrink-0"
          style={{ background: 'linear-gradient(135deg,#E3C078,#C9973F)' }}>
          <Wallet className="w-5 h-5 text-white" />
        </span>
        <h2 className="font-black text-lg">محفظة الاستخدام</h2>
        <span className="text-sm font-bold text-[var(--muted)]">كل ميزة تستخدمها بتتحسب بسعرها وتتزود على المستحق</span>
        <button onClick={() => void reload()} className={`${smallBtn} border border-[var(--line)] bg-white px-4 py-2.5 text-sm ms-auto`}>
          <RefreshCw className="w-4 h-4" /> تحديث المحفظة
        </button>
      </div>
      <div className="p-5 sm:p-6 space-y-6">
        {err && (
          <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-800 rounded-2xl px-4 py-3 font-semibold text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{err}</span>
          </div>
        )}
        {msg && (
          <div className="flex items-start gap-2.5 bg-[var(--teal-soft)] border border-[var(--teal)]/30 text-[var(--teal)] rounded-2xl px-4 py-3 font-semibold text-sm">
            <CheckCircle2 className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{msg}</span>
          </div>
        )}
        {superAdmin ? (
          <div className="flex items-start gap-3 bg-[var(--gold-soft)] border border-[var(--gold)]/40 rounded-2xl px-4 py-3.5 font-semibold text-sm text-[#8A6A2B]">
            <Crown className="w-5 h-5 shrink-0 mt-0.5" />
            <span className="[overflow-wrap:anywhere]">
              ده حساب السوبر أدمن <span dir="ltr">{SUPER_ADMIN_EMAIL}</span> — لا يتحسب عليه أي مبلغ استخدام، والمستحق دايما صفر.
            </span>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Kpi icon={Wallet} label="إجمالي مستحق الاستخدام" value={`${fmtMoney(due)} جنيه`} tone="gold"
                sub={pendingTotal > 0 ? `منه ${fmtMoney(pendingTotal)} جنيه طلب سداد قيد الاعتماد` : 'المبلغ المطلوب سداده'} />
              <Kpi icon={ListChecks} label="عدد مرات الاستخدام" value={fmtMoney(myLogs.length)} tone="navy" />
              <Kpi icon={Receipt} label="إجمالي المحسوب من أول استخدام" value={`${fmtMoney(chargedTotal)} جنيه`} />
              <Kpi icon={CheckCircle2} label="إجمالي المسدد المعتمد" value={`${fmtMoney(paidTotal)} جنيه`} tone="purple" />
            </div>
            {data && !data.pricing.enabled && (
              <div className="flex items-start gap-2.5 bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3 font-semibold text-sm text-slate-600">
                <Pause className="w-5 h-5 shrink-0" />
                <span>المحاسبة بالاستخدام موقوفة حاليا من الإدارة — استخدامك دلوقتي مش بيتحسب عليه مبلغ، والمستحق السابق زي ما هو.</span>
              </div>
            )}

            <div className={`${card} overflow-hidden`}>
              <h3 className="px-5 py-4 font-black border-b border-[var(--line)]">تفصيل كل ميزة — كم مرة وبكام</h3>
              {data
                ? <BreakdownTable logs={myLogs} pricing={data.pricing} />
                : <p className="px-5 py-6 font-bold text-[var(--muted)]">بنحمّل المحفظة…</p>}
            </div>

            <div className="rounded-[18px] border-2 border-[var(--purple)]/30 bg-[var(--purple-soft)]/50 p-5">
              <h3 className="font-black flex items-center gap-2.5">
                <Smartphone className="w-6 h-6 text-[var(--purple)]" /> سداد المستحق بإنستاباي
              </h3>
              <div className="mt-3 grid sm:grid-cols-2 gap-3">
                <div className="bg-white rounded-2xl px-4 py-3.5 border border-[var(--line)]">
                  <div className="text-xs font-extrabold text-[var(--muted)]">رقم التحويل</div>
                  <div className="mt-1 text-2xl font-black num" dir="ltr">{number}</div>
                </div>
                <div className="bg-white rounded-2xl px-4 py-3.5 border border-[var(--line)]">
                  <div className="text-xs font-extrabold text-[var(--muted)]">المبلغ المطلوب تحويله</div>
                  <div className="mt-1 text-2xl font-black num">{fmtMoney(requestable)} جنيه</div>
                </div>
              </div>
              <label className="block mt-4">
                <span className={labelCls}>رقم / مرجع تحويل إنستاباي (اختياري — بيساعد الأدمن يطابق التحويل)</span>
                <input value={reference} onChange={(e) => setReference(e.target.value)} className={inputCls}
                  placeholder="مرجع عملية التحويل…" />
              </label>
              <button disabled={busy || requestable <= 0} onClick={() => void requestPayment()}
                className="mt-4 flex w-full items-center justify-center gap-2.5 bg-[var(--purple)] text-white font-extrabold rounded-2xl px-6 py-4 text-lg hover:brightness-110 hover:-translate-y-0.5 hover:shadow-xl transition-all disabled:opacity-60">
                <Smartphone className="w-6 h-6 shrink-0" />
                {busy ? 'بننشئ طلب السداد…'
                  : requestable > 0
                    ? `سداد المستحق بإنستاباي ${number} — ${fmtMoney(requestable)} جنيه`
                    : due > 0
                      ? 'طلب السداد قيد اعتماد الأدمن'
                      : 'لا يوجد مستحق استخدام للسداد'}
              </button>
              <p className="mt-3 text-sm font-semibold text-[var(--muted)] leading-6">
                حوّل المبلغ على الرقم ده الأول، وبعدين دوس الزر عشان يتنشئ طلب دفع يظهر للأدمن للاعتماد — المستحق بيتصفّر بعد الاعتماد، وأي استخدام جديد بعد الطلب بيتحسب لوحده.
              </p>
            </div>

            {myPayments.length > 0 && (
              <div className={`${card} overflow-hidden`}>
                <h3 className="px-5 py-4 font-black border-b border-[var(--line)]">طلبات سداد المستحق</h3>
                <ul className="divide-y divide-[var(--line)]">
                  {myPayments.map((r) => (
                    <li key={r.id} className="px-5 py-3.5 flex flex-wrap items-center gap-3 text-sm">
                      <span className="font-black num">{fmtMoney(Number(r.value.amount) || 0)} جنيه</span>
                      <span className="font-bold text-[var(--muted)] num">{fmtDT(r.value.requestedAt)}</span>
                      {r.value.reference && <span className="font-semibold [overflow-wrap:anywhere]">مرجع: {r.value.reference}</span>}
                      <span className="ms-auto"><PayBadge status={r.value.status} /></span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        <div className={`${card} overflow-hidden`}>
          <h3 className="px-5 py-4 font-black border-b border-[var(--line)]">
            سجل عمليات الاستخدام ({fmtMoney(myLogs.length)})
          </h3>
          <LogTable logs={myLogs} />
        </div>
      </div>
    </section>
  );
}

/* ================= إيرادات الاستخدام وأسعار الميزات عند الأدمن ================= */
function UsageAdmin() {
  const [data, setData] = useState<UsageData | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [priceText, setPriceText] = useState<Record<UsageFeatureId, string>>(
    () => Object.fromEntries(USAGE_FEATURES.map((f) => [f.id, String(f.defaultPrice)])) as Record<UsageFeatureId, string>,
  );
  const [q, setQ] = useState('');

  async function reload() {
    try {
      const d = await loadUsageData();
      setData(d);
      setEnabled(d.pricing.enabled);
      setPriceText(Object.fromEntries(
        USAGE_FEATURES.map((f) => [f.id, String(d.pricing.prices[f.id])]),
      ) as Record<UsageFeatureId, string>);
      setErr('');
    } catch { setErr('تعذر تحميل بيانات المحاسبة بالاستخدام الآن — جرّب «تحديث».'); }
  }
  useEffect(() => { void reload(); }, []); // eslint-disable-line

  const logs = data?.logs || [];
  const payments = data?.payments || [];
  const totalRevenue = logs.reduce((a, r) => a + (Number(r.value.amount) || 0), 0);
  const collected = payments
    .filter((r) => r.value.status === 'approved')
    .reduce((a, r) => a + (Number(r.value.amount) || 0), 0);
  const pending = payments.filter((r) => r.value.status === 'pending');
  const pendingTotal = pending.reduce((a, r) => a + (Number(r.value.amount) || 0), 0);
  const breakdown = featureBreakdown(logs);
  const mostUsed = [...breakdown].sort((a, b) => b.count - a.count)[0];
  const mostRevenue = [...breakdown].sort((a, b) => b.revenue - a.revenue)[0];
  const shownLogs = q.trim()
    ? logs.filter((r) => [r.value.name, r.value.username, r.value.featureLabel, usageLabel(r.value.feature)]
      .join(' ').toLowerCase().includes(q.trim().toLowerCase()))
    : logs;

  async function savePricing() {
    const prices = {} as Record<UsageFeatureId, number>;
    for (const f of USAGE_FEATURES) {
      const p = Number(priceText[f.id]);
      if (!isFinite(p) || p < 0) { setErr(`سعر «${f.label}» لازم يكون رقم صفر أو أكبر.`); return; }
      prices[f.id] = Math.round(p * 100) / 100;
    }
    setBusy(true); setErr(''); setMsg('');
    try {
      const value: UsagePricing = {
        enabled, prices, updatedAt: new Date().toISOString(), updatedBy: SUPER_ADMIN_EMAIL,
      };
      if (data?.pricingRec) {
        await api('records.replace', { collection: 'usage_pricing', id: data.pricingRec.id, value });
      } else {
        await api('records.create', { collection: 'usage_pricing', value, idempotency_key: uid('usage-pricing') });
      }
      await reload();
      setMsg(enabled
        ? 'تم حفظ أسعار استخدام الميزات — أي استخدام جديد هيتحسب بالأسعار دي فورا.'
        : 'تم إيقاف المحاسبة بالاستخدام وحفظ الأسعار — الاستخدام الجديد مش هيتحسب لحد ما تفعّلها تاني.');
    } catch { setErr('تعذر حفظ أسعار الاستخدام — لم يتغير أي سعر. حاول تاني.'); }
    finally { setBusy(false); }
  }

  async function decide(rec: Rec<UsagePaymentValue>, status: 'approved' | 'rejected') {
    setBusy(true); setErr(''); setMsg('');
    try {
      await api('records.replace', {
        collection: 'usage_payments', id: rec.id,
        value: { ...rec.value, status, decidedAt: new Date().toISOString(), decidedBy: SUPER_ADMIN_EMAIL },
      });
      await reload();
      setMsg(status === 'approved'
        ? `تم اعتماد سداد ${fmtMoney(Number(rec.value.amount) || 0)} جنيه من ${rec.value.name} — اتخصم من مستحقه.`
        : `تم رفض طلب سداد ${rec.value.name} — المستحق زي ما هو.`);
    } catch { setErr('تعذر تنفيذ القرار — حاول تاني.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="space-y-6">
      <div className={`${card} p-5 sm:p-6 border-2 border-[var(--gold)]/60`}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex w-11 h-11 rounded-2xl items-center justify-center shadow shrink-0"
            style={{ background: 'linear-gradient(135deg,#E3C078,#C9973F)' }}>
            <Banknote className="w-6 h-6 text-white" />
          </span>
          <div className="min-w-0">
            <h2 className="font-black text-xl">إيرادات الاستخدام — منفصلة عن الاشتراكات</h2>
            <p className="text-sm font-semibold text-[var(--muted)]">
              كل استخدام فعلي لميزة بيتحسب بسعرها على المستخدم ويتزود هنا. السوبر أدمن {SUPER_ADMIN_EMAIL} لا يتحسب عليه أي مبلغ، والأدوات المقفولة بالباقة لا تتحسب لأنها لا تُستخدم.
            </p>
          </div>
          <button onClick={() => void reload()} className={`${smallBtn} border border-[var(--line)] bg-white px-4 py-2.5 text-sm ms-auto`}>
            <RefreshCw className="w-4 h-4" /> تحديث
          </button>
        </div>
        {err && (
          <div className="mt-4 flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-800 rounded-2xl px-4 py-3 font-semibold text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{err}</span>
          </div>
        )}
        {msg && (
          <div className="mt-4 flex items-start gap-2.5 bg-[var(--teal-soft)] border border-[var(--teal)]/30 text-[var(--teal)] rounded-2xl px-4 py-3 font-semibold text-sm">
            <CheckCircle2 className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{msg}</span>
          </div>
        )}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi icon={Banknote} label="إجمالي إيرادات الاستخدام المحسوبة" value={`${fmtMoney(totalRevenue)} جنيه`} tone="gold" />
          <Kpi icon={CheckCircle2} label="المحصّل فعليا (سداد معتمد)" value={`${fmtMoney(collected)} جنيه`}
            sub={`المستحق القائم: ${fmtMoney(Math.max(0, totalRevenue - collected))} جنيه`} />
          <Kpi icon={ListChecks} label="عدد عمليات الاستخدام" value={fmtMoney(logs.length)} tone="navy"
            sub={pending.length ? `${fmtMoney(pending.length)} طلب سداد قيد الاعتماد (${fmtMoney(pendingTotal)} جنيه)` : 'لا طلبات سداد معلقة'} />
          <Kpi icon={Clock} label="طلبات سداد قيد الاعتماد" value={fmtMoney(pending.length)} tone="rose"
            sub={`${fmtMoney(pendingTotal)} جنيه منتظرة قرارك`} />
          <Kpi icon={Trophy} label="أكثر ميزة استخداما" value={mostUsed && mostUsed.count ? mostUsed.label : '—'}
            sub={mostUsed && mostUsed.count ? `${fmtMoney(mostUsed.count)} مرة · ${fmtMoney(mostUsed.revenue)} جنيه` : 'لا استخدام بعد'} tone="purple" />
          <Kpi icon={CircleDollarSign} label="أكثر ميزة إيرادا" value={mostRevenue && mostRevenue.revenue ? mostRevenue.label : '—'}
            sub={mostRevenue && mostRevenue.revenue ? `${fmtMoney(mostRevenue.revenue)} جنيه · ${fmtMoney(mostRevenue.count)} مرة` : 'لا إيراد بعد'} tone="gold" />
        </div>
      </div>

      <div className={`${card} p-5 sm:p-6 border-2 border-[var(--teal)]/40`}>
        <h3 className="font-black text-lg flex items-center gap-2.5">
          <Settings className="w-6 h-6 text-[var(--teal)]" /> أسعار استخدام الميزات وتفعيل المحاسبة
        </h3>
        <label className="mt-4 flex flex-wrap items-center gap-3 cursor-pointer font-extrabold">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)}
            className="w-6 h-6 accent-[#0E7C86] shrink-0" />
          <span className="flex items-center gap-2">
            {enabled ? <Play className="w-5 h-5 text-[var(--teal)]" /> : <Pause className="w-5 h-5 text-[var(--rose)]" />}
            {enabled ? 'المحاسبة بالاستخدام مفعّلة — كل استخدام بيتحسب' : 'المحاسبة بالاستخدام موقوفة — الاستخدام الجديد مش بيتحسب'}
          </span>
        </label>
        <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {USAGE_FEATURES.map((f) => (
            <label key={f.id} className="block">
              <span className={labelCls}>{f.label} (جنيه / مرة)</span>
              <input type="number" min="0" step="0.5" dir="ltr" value={priceText[f.id]}
                onChange={(e) => setPriceText({ ...priceText, [f.id]: e.target.value })}
                className={`${inputCls} text-left`} />
            </label>
          ))}
        </div>
        <button disabled={busy} onClick={() => void savePricing()} className={`${btnGold} mt-5`}>
          <Save className="w-5 h-5" /> {busy ? 'بنحفظ…' : 'حفظ أسعار الاستخدام'}
        </button>
        {data?.pricing.updatedAt && (
          <p className="mt-3 text-xs font-bold text-[var(--muted)]">
            آخر تعديل: {fmtDT(data.pricing.updatedAt)}{data.pricing.updatedBy ? ` — ${data.pricing.updatedBy}` : ''}
          </p>
        )}
      </div>

      <div className={`${card} overflow-hidden`}>
        <h3 className="px-5 py-4 font-black border-b border-[var(--line)]">تفصيل إيرادات الاستخدام حسب الميزة</h3>
        {data
          ? <BreakdownTable logs={logs} pricing={data.pricing} />
          : <p className="px-5 py-6 font-bold text-[var(--muted)]">بنحمّل بيانات الاستخدام…</p>}
      </div>

      <div className={`${card} overflow-hidden border-2 border-[var(--purple)]/30`}>
        <h3 className="px-5 py-4 font-black border-b border-[var(--line)] flex items-center gap-2.5">
          <Smartphone className="w-6 h-6 text-[var(--purple)]" />
          طلبات سداد مستحق الاستخدام بإنستاباي {USAGE_INSTAPAY} ({fmtMoney(pending.length)} قيد الاعتماد)
        </h3>
        {!payments.length
          ? <p className="px-5 py-8 font-bold text-[var(--muted)]">لا توجد طلبات سداد مستحق استخدام بعد.</p>
          : (
            <ul className="divide-y divide-[var(--line)]">
              {payments.map((r) => (
                <li key={r.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-black [overflow-wrap:anywhere]">
                        {r.value.name} — {fmtMoney(Number(r.value.amount) || 0)} جنيه
                      </div>
                      <div className="text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">
                        <span dir="ltr">@{r.value.username}</span> · إنستاباي {r.value.instapayNumber || USAGE_INSTAPAY}
                        {' · '}مرجع: {r.value.reference || '—'} · {fmtDT(r.value.requestedAt)}
                        {r.value.decidedAt ? ` · القرار: ${fmtDT(r.value.decidedAt)}` : ''}
                      </div>
                    </div>
                    <PayBadge status={r.value.status} />
                  </div>
                  {r.value.status === 'pending' && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button disabled={busy} onClick={() => void decide(r, 'approved')}
                        className={`${smallBtn} bg-[var(--teal)] text-white px-4 py-2.5 text-sm`}>
                        <CheckCircle2 className="w-4 h-4" /> اعتماد السداد وتصفير المستحق
                      </button>
                      <button disabled={busy} onClick={() => void decide(r, 'rejected')}
                        className={`${smallBtn} bg-[var(--rose)] text-white px-4 py-2.5 text-sm`}>
                        <Ban className="w-4 h-4" /> رفض الطلب
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
          <h3 className="font-black">كل عمليات الاستخدام المحسوبة ({fmtMoney(shownLogs.length)})</h3>
          <span className="relative ms-auto w-full sm:w-72">
            <Search className="w-5 h-5 absolute start-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالمستخدم أو الميزة…"
              className={`${inputCls} ps-10`} />
          </span>
        </div>
        <LogTable logs={shownLogs} showUser />
      </div>
    </section>
  );
}

return { SUPER_ADMIN_EMAIL, USAGE_INSTAPAY, USAGE_FEATURES, usageLabel, DEFAULT_USAGE_PRICING, isSuperAdmin, fmtMoney, usageDueFor, UsageWallet, UsageAdmin };
})();
const { UsageWallet, UsageAdmin } = __UB;
const ManagementSystem = (() => {
/* ================= نظام إدارة المستخدمين والاشتراكات والمدفوعات =================
   قاعدة بيانات واحدة عبر سجلات التطبيق المشتركة:
   subscribers (Users) · mgmt_plans (Plans) · mgmt_subscriptions (Subscriptions)
   mgmt_payments (Orders+Payments+Refunds) · mgmt_admins (Admins+Roles+Permissions)
   mgmt_notifications (Notifications) · activity_log (ActivityLogs) · mgmt_settings (Settings)
   لا تُحفظ كلمات سر: بيئة النشر مشتركة وبدون حسابات محمية. */

interface Rec<T> { id: string; value: T; created_at: string; updated_at: string }
interface UserV {
  name: string; username: string; mobile: string; accountName?: string; email?: string; memberNo?: string;
  plan: string; amount: number; status: string; transferRef?: string;
  startDate: string; endDate: string; paidTotal?: number; createdAt: string; updatedAt: string;
  [k: string]: unknown;
}
interface PlanV {
  name: string; months: number; days: number; price: number; oldPrice: number;
  features: string; services: string; limits: string; active: boolean; featured: boolean; archived?: boolean;
  createdAt: string; updatedAt: string;
}
interface SubV {
  userId: string; userName: string; username: string; memberNo: string; planId: string; planName: string;
  amount: number; days: number; startDate: string; endDate: string; status: string; method: string;
  note: string; createdAt: string; updatedAt: string;
}
interface PayV {
  orderNo: string; userId: string; userName: string; username: string; email: string; phone: string;
  planId: string; planName: string; days: number; baseAmount: number; discount: number; amount: number;
  currency: string; method: string; status: string; reference: string; fee: number;
  refundOf: string; refundAmount: number; type: string; createdAt: string; confirmedAt: string; note: string;
}
interface AdminV {
  name: string; email: string; phone: string; username: string; role: string; status: string;
  permissions: string[]; createdAt: string; updatedAt: string;
}
interface NotifV { userId: string; userName: string; audience: string; type: string; title: string; body: string; read: boolean; createdAt: string }
interface ActV { at: string; actor: string; username: string; name: string; action: string; details: string; amount: number; plan: string }
interface ReqV {
  username: string; name: string; mobile: string; accountName: string; plan: string; amount: number;
  transferRef: string; status: string; requestedAt: string; decidedAt: string; rejectReason: string;
  startDate: string; endDate: string;
}
interface SettingsV {
  siteName: string; email: string; phone: string; currency: string; timezone: string;
  alertDays: number; renewalPolicy: string; suspendPolicy: string; refundPolicy: string;
  gateway: string; feePercent: number; instapayNumber: string; instapayUrl: string;
  methods: string[]; notifyEmail: boolean; notifyPhone: boolean; twoFactor: boolean;
  passwordPolicy: string; sessionMinutes: number; loginAttempts: number; updatedAt: string;
}

const SUPER_EMAIL = 'accordixsupport@gmail.com';
const DEFAULT_INSTAPAY = '01203488137';
const DEFAULT_INSTAPAY_URL = 'https://ipn.eg/S/michealmofeed/instapay/73dX8i';
const PLAN_FEATURES = 'تحليل شيتات إكسل واكتشاف الأعمدة تلقائيا\nداشبورد مبيعات ومناديب وتحصيل\nملف شخص لكل عميل أو مندوب\nPivot Table بقوالب جاهزة\nتقارير PDF وExcel وإيميل\nحفظ المشاريع والرجوع لها';
const DEFAULT_PLANS: PlanV[] = [
  { name: 'الباقة الشهرية', months: 1, days: 30, price: 50, oldPrice: 60, features: PLAN_FEATURES, services: 'كل أدوات التحليل والداشبورد والبيفوت والتقارير', limits: 'مستخدم واحد · مشاريع محفوظة حسب حد التخزين', active: true, featured: false, createdAt: '', updatedAt: '' },
  { name: 'باقة 3 أشهر', months: 3, days: 90, price: 135, oldPrice: 150, features: PLAN_FEATURES, services: 'كل أدوات التحليل والداشبورد والبيفوت والتقارير', limits: 'مستخدم واحد · مشاريع محفوظة حسب حد التخزين', active: true, featured: false, createdAt: '', updatedAt: '' },
  { name: 'باقة 6 أشهر', months: 6, days: 180, price: 240, oldPrice: 300, features: PLAN_FEATURES, services: 'كل أدوات التحليل والداشبورد والبيفوت والتقارير', limits: 'مستخدم واحد · مشاريع محفوظة حسب حد التخزين', active: true, featured: false, createdAt: '', updatedAt: '' },
  { name: 'الباقة السنوية', months: 12, days: 365, price: 300, oldPrice: 600, features: PLAN_FEATURES, services: 'كل أدوات التحليل والداشبورد والبيفوت والتقارير', limits: 'مستخدم واحد · مشاريع محفوظة حسب حد التخزين', active: true, featured: true, createdAt: '', updatedAt: '' },
];
const PERMISSIONS: { id: string; label: string }[] = [
  { id: 'users.view', label: 'مشاهدة المستخدمين' }, { id: 'users.edit', label: 'تعديل بيانات المستخدمين' },
  { id: 'subs.add', label: 'إضافة اشتراكات' }, { id: 'subs.renew', label: 'تجديد الاشتراكات' },
  { id: 'payments.view', label: 'مشاهدة المدفوعات' }, { id: 'revenue.view', label: 'مشاهدة الإيرادات' },
  { id: 'reports.export', label: 'تصدير التقارير' }, { id: 'plans.edit', label: 'تعديل الباقات' },
  { id: 'admins.manage', label: 'إدارة المسؤولين' }, { id: 'settings.edit', label: 'تعديل الإعدادات' },
];
const ROLE_PRESETS: Record<string, string[]> = {
  'مسؤول المستخدمين': ['users.view', 'users.edit'],
  'مسؤول الاشتراكات': ['users.view', 'subs.add', 'subs.renew'],
  'مسؤول المدفوعات': ['payments.view', 'revenue.view'],
  'مسؤول التقارير': ['payments.view', 'revenue.view', 'reports.export'],
  'مسؤول الإعدادات': ['settings.edit', 'plans.edit'],
  'مسؤول كامل الصلاحيات': PERMISSIONS.map((p) => p.id),
};
const METHOD_LABEL: Record<string, string> = {
  instapay: 'إنستاباي InstaPay', card: 'بطاقة بنكية', wallet: 'محفظة إلكترونية', cash: 'نقدي / تحويل يدوي', admin: 'إضافة إدارية',
};
const PAY_STATUS: Record<string, string> = {
  success: 'ناجح', failed: 'فاشل', pending: 'معلق / في انتظار التأكيد', cancelled: 'ملغي',
  refunded_full: 'مسترد بالكامل', refunded_partial: 'مسترد جزئيا',
};
const SUB_STATUS: Record<string, string> = {
  active: 'نشط', expired: 'منتهي', near: 'قارب على الانتهاء', waiting: 'في انتظار الدفع', suspended: 'موقوف', cancelled: 'ملغي',
};
const USER_STATUS: Record<string, string> = {
  active: 'نشط', pending: 'قيد المراجعة', suspended: 'موقوف', disabled: 'معطّل', rejected: 'مرفوض', expired: 'منتهي',
};
const PIE = ['#0E7C86', '#C9973F', '#082F49', '#7C3AED', '#E11D48', '#14A3A8'];

const fmt = (n: number) => (isFinite(n) ? Math.round(n).toLocaleString('en-US') : '—');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const addDays = (isoDate: string, days: number) => {
  const d = new Date(`${isoDate || todayISO()}T00:00:00`); d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const daysLeft = (end: string) => {
  if (!end) return null;
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${end}T00:00:00`).getTime() - t.getTime()) / 86400000);
};
const fmtDT = (s: string) => {
  if (!s) return '—';
  const d = new Date(s); if (isNaN(d.getTime())) return s;
  return `${d.toLocaleDateString('en-GB')} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};
const uid = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
const escXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function api(action: string, args: Record<string, unknown>) {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action, args }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return json.data;
}
const listRecs = async <T,>(collection: string): Promise<Rec<T>[]> =>
  ((await api('records.list', { collection }))?.records || []) as Rec<T>[];
const createRec = async <T,>(collection: string, value: T): Promise<Rec<T>> =>
  (await api('records.create', { collection, value, idempotency_key: uid('mgmt') })) as Rec<T>;
const replaceRec = async <T,>(collection: string, id: string, value: T): Promise<Rec<T>> =>
  (await api('records.replace', { collection, id, value })) as Rec<T>;
const deleteRec = async (collection: string, id: string): Promise<boolean> =>
  !!(await api('records.delete', { collection, id }));

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function downloadExcel(title: string, headers: string[], rows: (string | number)[][]) {
  const cell = (c: string | number) => typeof c === 'number'
    ? `<Cell ss:StyleID="num"><Data ss:Type="Number">${c}</Data></Cell>`
    : `<Cell><Data ss:Type="String">${escXml(String(c ?? ''))}</Data></Cell>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<?mso-application progid="Excel.Sheet"?>\n<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">`
    + `<Styles><Style ss:ID="title"><Font ss:Bold="1" ss:Size="14" ss:Color="#082F49"/></Style>`
    + `<Style ss:ID="h"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#082F49" ss:Pattern="Solid"/></Style>`
    + `<Style ss:ID="num"><NumberFormat ss:Format="#,##0"/></Style></Styles>`
    + `<Worksheet ss:Name="${escXml(title.slice(0, 28))}"><Table>`
    + headers.map(() => '<Column ss:Width="170"/>').join('')
    + `<Row><Cell ss:StyleID="title" ss:MergeAcross="${Math.max(0, headers.length - 1)}"><Data ss:Type="String">${escXml(title)} — ترتيبك | TARTEEBK</Data></Cell></Row><Row/>`
    + `<Row>${headers.map((h) => `<Cell ss:StyleID="h"><Data ss:Type="String">${escXml(h)}</Data></Cell>`).join('')}</Row>`
    + rows.map((r) => `<Row>${r.map(cell).join('')}</Row>`).join('\n')
    + `</Table></Worksheet></Workbook>`;
  downloadBlob(new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' }), 'tarteebk-management.xls');
}
async function downloadPdf(title: string, lines: string[], file = 'tarteebk-report.pdf') {
  const W = 1240, H = 1754;
  const pages: HTMLCanvasElement[] = [];
  let ctx: CanvasRenderingContext2D; let y = 0;
  const newPage = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#082F49'; ctx.fillRect(0, 0, W, 120);
    ctx.fillStyle = '#C9973F'; ctx.fillRect(0, 120, W, 8);
    ctx.direction = 'rtl'; ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF'; ctx.font = '800 40px Cairo, sans-serif';
    ctx.fillText('ترتيبك | TARTEEBK', W - 70, 62);
    ctx.font = '700 32px Cairo, sans-serif'; ctx.fillText(title, W - 70, 104);
    y = 200; pages.push(c);
  };
  newPage();
  ctx!.fillStyle = '#1E293B'; ctx!.font = '600 29px Cairo, sans-serif';
  for (const line of lines) {
    const words = line.split(/\s+/); let cur = '';
    const wrapped: string[] = [];
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (ctx!.measureText(t).width > W - 140 && cur) { wrapped.push(cur); cur = w; } else cur = t;
    }
    if (cur) wrapped.push(cur);
    for (const wline of wrapped.length ? wrapped : ['']) {
      if (y > H - 90) { newPage(); ctx!.fillStyle = '#1E293B'; ctx!.font = '600 29px Cairo, sans-serif'; }
      ctx!.fillText(wline, W - 70, y); y += 46;
    }
  }
  const images: Uint8Array[] = [];
  for (const c of pages) {
    const jpeg = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/jpeg', 0.9));
    images.push(new Uint8Array(await jpeg.arrayBuffer()));
  }
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const offsets: number[] = []; let len = 0;
  const push = (u: Uint8Array) => { parts.push(u); len += u.length; };
  const obj = (n: number, body: string) => { offsets[n] = len; push(enc.encode(`${n} 0 obj\n${body}\nendobj\n`)); };
  push(enc.encode('%PDF-1.4\n'));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${images.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${images.length} >>`);
  images.forEach((img, i) => {
    const p = 3 + i * 3;
    obj(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im ${p + 1} 0 R >> >> /Contents ${p + 2} 0 R >>`);
    offsets[p + 1] = len;
    push(enc.encode(`${p + 1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`));
    push(img); push(enc.encode('\nendstream\nendobj\n'));
    const stream = 'q 595 0 0 842 0 0 cm /Im Do Q';
    obj(p + 2, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  const total = 2 + images.length * 3; const xrefAt = len;
  let xref = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= total; i++) xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  push(enc.encode(`${xref}trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`));
  downloadBlob(new Blob(parts as BlobPart[], { type: 'application/pdf' }), file);
}

const card = 'bg-[var(--surface)] border border-[var(--line)] rounded-[18px]';
const btnTeal = 'flex items-center justify-center gap-2 bg-[var(--teal)] text-white font-extrabold rounded-2xl px-5 py-3 hover:bg-[#0B5F58] hover:-translate-y-0.5 hover:shadow-lg transition-all disabled:opacity-60';
const btnGold = 'flex items-center justify-center gap-2 bg-[var(--gold)] text-[#0F172A] font-extrabold rounded-2xl px-5 py-3 hover:brightness-105 hover:-translate-y-0.5 hover:shadow-lg transition-all disabled:opacity-60';
const btnNavy = 'flex items-center justify-center gap-2 bg-[var(--navy)] text-white font-extrabold rounded-2xl px-5 py-3 hover:bg-slate-800 hover:-translate-y-0.5 hover:shadow-lg transition-all disabled:opacity-60';
const btnGhost = 'flex items-center justify-center gap-2 bg-white border border-[var(--line)] font-extrabold rounded-2xl px-5 py-3 hover:border-slate-400 transition-all disabled:opacity-60';
const btnDanger = 'flex items-center justify-center gap-2 bg-[var(--rose)] text-white font-extrabold rounded-2xl px-5 py-3 hover:brightness-110 transition-all disabled:opacity-60';
const smallBtn = 'flex items-center gap-1.5 font-extrabold rounded-lg px-2.5 py-1.5 text-xs transition-all disabled:opacity-50 hover:-translate-y-0.5 hover:shadow whitespace-nowrap';
const inputCls = 'w-full border border-[var(--line)] rounded-xl px-3.5 py-2.5 font-semibold outline-none focus:border-[var(--teal)] bg-white min-w-0';
const labelCls = 'block text-sm font-extrabold text-[var(--muted)] mb-1.5';

function Kpi({ icon: Icon, label, value, sub, tone = 'teal' }: { icon: React.ElementType; label: string; value: string; sub?: string; tone?: string }) {
  const bg = tone === 'gold' ? 'linear-gradient(135deg,#E3C078,#C9973F)' : tone === 'navy' ? 'linear-gradient(135deg,#155E7A,#082F49)'
    : tone === 'purple' ? 'linear-gradient(135deg,#A78BFA,#7C3AED)' : tone === 'rose' ? 'linear-gradient(135deg,#FB7185,#E11D48)'
    : 'linear-gradient(135deg,#14A3A8,#0E7C86)';
  return (
    <div className={`${card} p-4 sm:p-5`}>
      <div className="flex items-center gap-2.5">
        <span className="inline-flex w-9 h-9 rounded-xl items-center justify-center shadow shrink-0" style={{ background: bg }}><Icon className="w-5 h-5 text-white" /></span>
        <span className="text-[var(--muted)] text-sm font-extrabold [overflow-wrap:anywhere]">{label}</span>
      </div>
      <div className="mt-2.5 text-[clamp(1.2rem,3vw,1.8rem)] font-black leading-tight [overflow-wrap:anywhere]">{value}</div>
      {sub && <div className="mt-1 text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">{sub}</div>}
    </div>
  );
}
function Badge({ text, kind }: { text: string; kind: string }) {
  const cls = /نشط|ناجح|مفعّل/.test(text) ? 'bg-[var(--teal-soft)] text-[var(--teal)]'
    : /معلق|انتظار|مراجعة|قارب/.test(text) ? 'bg-[var(--gold-soft)] text-[#8A6A2B]'
    : /موقوف/.test(text) ? 'bg-orange-50 text-orange-700'
    : /ملغي|فاشل|مرفوض|معطّل|مسترد/.test(text) ? 'bg-[var(--rose-soft)] text-[var(--rose)]'
    : 'bg-slate-100 text-slate-600';
  void kind;
  return <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${cls}`}>{text}</span>;
}
function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 px-5 py-3.5 border-t border-[var(--line)]">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className={`${smallBtn} border border-[var(--line)] bg-white`}>السابق</button>
      <span className="text-sm font-extrabold">صفحة {fmt(page)} من {fmt(pages)}</span>
      <button disabled={page >= pages} onClick={() => onPage(page + 1)} className={`${smallBtn} border border-[var(--line)] bg-white`}>التالي</button>
    </div>
  );
}
function usePaged<T>(rows: T[], size = 8) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const safe = Math.min(page, pages);
  return { page: safe, pages, setPage, slice: rows.slice((safe - 1) * size, safe * size) };
}

type Tab = 'dashboard' | 'plans' | 'checkout' | 'account' | 'users' | 'subs' | 'payments' | 'super' | 'admins' | 'notifs' | 'logs' | 'settings';
const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
  { id: 'plans', label: 'الأسعار والباقات', icon: Package },
  { id: 'checkout', label: 'الدفع وتأكيد الاشتراك', icon: CreditCard },
  { id: 'account', label: 'حساب المستخدم', icon: User },
  { id: 'users', label: 'إدارة المستخدمين', icon: Users },
  { id: 'subs', label: 'الاشتراكات والمشتركون', icon: BadgeCheck },
  { id: 'payments', label: 'المدفوعات والإيرادات', icon: Wallet },
  { id: 'super', label: 'السوبر أدمن', icon: Crown },
  { id: 'admins', label: 'المسؤولون والصلاحيات', icon: ShieldCheck },
  { id: 'notifs', label: 'الإشعارات', icon: Bell },
  { id: 'logs', label: 'سجل العمليات', icon: History },
  { id: 'settings', label: 'إعدادات النظام', icon: Settings },
];

function ManagementSystem({ currentSubId, onDataChanged, upgradeMonths }: {
  currentSubId: string | null; onDataChanged: () => void; upgradeMonths?: number;
}) {
  void upgradeMonths;
  const [tab, setTab] = useState<Tab>('dashboard');
  const [users, setUsers] = useState<Rec<UserV>[]>([]);
  const [planRecs, setPlanRecs] = useState<Rec<PlanV>[]>([]);
  const [subs, setSubs] = useState<Rec<SubV>[]>([]);
  const [pays, setPays] = useState<Rec<PayV>[]>([]);
  const [admins, setAdmins] = useState<Rec<AdminV>[]>([]);
  const [notifs, setNotifs] = useState<Rec<NotifV>[]>([]);
  const [logs, setLogs] = useState<Rec<ActV>[]>([]);
  const [reqs, setReqs] = useState<Rec<ReqV>[]>([]);
  const [settingsRec, setSettingsRec] = useState<Rec<SettingsV> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ title: string; body: string; run: () => Promise<void> } | null>(null);
  const [detail, setDetail] = useState<{ title: string; lines: string[] } | null>(null);

  const settings: SettingsV = settingsRec?.value || {
    siteName: 'ترتيبك | TARTEEBK', email: SUPER_EMAIL, phone: DEFAULT_INSTAPAY, currency: 'جنيه مصري',
    timezone: 'Africa/Cairo', alertDays: 7, renewalPolicy: 'لا تجديد تلقائي — التجديد بعد تأكيد الدفع أو موافقة إدارية مسجلة.',
    suspendPolicy: 'إيقاف الاشتراك يوقف الاستفادة مع الاحتفاظ بالبيانات والسجل.',
    refundPolicy: 'الاسترداد يرتبط بعملية الدفع الأصلية ويُسجل كعملية مستقلة.',
    gateway: 'إنستاباي يدوي + تجهيز بوابة دفع مصرية (بطاقات ومحافظ)', feePercent: 2.5,
    instapayNumber: DEFAULT_INSTAPAY, instapayUrl: DEFAULT_INSTAPAY_URL,
    methods: ['instapay', 'card', 'wallet'], notifyEmail: true, notifyPhone: false, twoFactor: false,
    passwordPolicy: 'لا تُحفظ كلمات سر في النسخة المشتركة.', sessionMinutes: 120, loginAttempts: 5, updatedAt: '',
  };
  const plans: (PlanV & { recId: string })[] = planRecs.length
    ? planRecs.map((r) => ({ ...r.value, recId: r.id })).sort((a, b) => a.months - b.months)
    : DEFAULT_PLANS.map((p, i) => ({ ...p, recId: `default-${i}` }));
  const activePlans = plans.filter((p) => p.active && !p.archived);

  async function reload() {
    setLoading(true);
    const results = await Promise.allSettled([
      listRecs<UserV>('subscribers'), listRecs<PlanV>('mgmt_plans'), listRecs<SubV>('mgmt_subscriptions'),
      listRecs<PayV>('mgmt_payments'), listRecs<AdminV>('mgmt_admins'), listRecs<NotifV>('mgmt_notifications'),
      listRecs<ActV>('activity_log'), listRecs<ReqV>('sub_requests'), listRecs<SettingsV>('mgmt_settings'),
    ]);
    const get = <T,>(i: number): Rec<T>[] => (results[i].status === 'fulfilled' ? (results[i] as PromiseFulfilledResult<Rec<T>[]>).value : []);
    setUsers(get(0)); setPlanRecs(get(1)); setSubs(get(2)); setPays(get(3)); setAdmins(get(4));
    setNotifs(get(5)); setLogs(get(6)); setReqs(get(7));
    const st = get<SettingsV>(8); setSettingsRec(st[0] || null);
    setLoadErr(results.some((r) => r.status === 'rejected')
      ? 'تعذر تحميل بعض البيانات المحفوظة الآن — المعروض هو ما وصل، والباقات الافتراضية ظاهرة. جرّب «تحديث البيانات».' : '');
    setLoading(false);
  }
  useEffect(() => { void reload(); }, []); // eslint-disable-line

  async function log(action: string, details: string, name = 'إدارة النظام', username = SUPER_EMAIL, amount = 0, plan = '') {
    try {
      await createRec<ActV>('activity_log', { at: new Date().toISOString(), actor: SUPER_EMAIL, username, name, action, details, amount, plan });
    } catch { /* السجل مساعد */ }
  }
  async function notify(userId: string, userName: string, audience: string, type: string, title: string, body: string) {
    try { await createRec<NotifV>('mgmt_notifications', { userId, userName, audience, type, title, body, read: false, createdAt: new Date().toISOString() }); }
    catch { /* الإشعار مساعد */ }
  }
  async function run(fn: () => Promise<string>) {
    setBusy(true); setErr(''); setMsg('');
    try { const m = await fn(); await reload(); onDataChanged(); setMsg(m); }
    catch (e) { setErr(e instanceof Error && e.message !== 'unavailable' ? e.message : 'تعذر الحفظ — تأكد من الاتصال وحاول تاني. لم يتم اعتبار العملية ناجحة.'); }
    finally { setBusy(false); }
  }

  /* ===== اشتراكات ومدفوعات موحدة (جديد + سجلات قديمة) ===== */
  const memberNoOf = (u: Rec<UserV>, idx: number) => u.value.memberNo || `TBK-${String(idx + 1).padStart(4, '0')}`;
  const userById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const subEff = (s: SubV): string => {
    if (s.status === 'active') {
      const d = daysLeft(s.endDate);
      if (d !== null && d < 0) return 'expired';
      if (d !== null && d <= settings.alertDays) return 'near';
    }
    return s.status;
  };
  const allSubs = useMemo(() => {
    const rows: (SubV & { recId: string; legacy: boolean; eff: string })[] = subs.map((r) => ({ ...r.value, recId: r.id, legacy: false, eff: subEff(r.value) }));
    const covered = new Set(subs.map((r) => r.value.userId));
    users.forEach((u, i) => {
      if (covered.has(u.id)) return;
      const st = u.value.status === 'pending' ? 'waiting' : u.value.status === 'suspended' ? 'suspended'
        : u.value.status === 'active' ? 'active' : 'cancelled';
      const v: SubV = {
        userId: u.id, userName: u.value.name, username: u.value.username, memberNo: memberNoOf(u, i),
        planId: u.value.plan, planName: u.value.plan === 'yearly' ? 'الباقة السنوية' : 'الباقة الشهرية',
        amount: u.value.amount || 0, days: u.value.plan === 'yearly' ? 365 : 30,
        startDate: u.value.startDate || '', endDate: u.value.endDate || '', status: st,
        method: 'instapay', note: 'سجل اشتراك سابق من نظام الطلبات', createdAt: u.value.createdAt || u.created_at, updatedAt: u.value.updatedAt || u.updated_at,
      };
      rows.push({ ...v, recId: `legacy-${u.id}`, legacy: true, eff: subEff(v) });
    });
    return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [subs, users, settings.alertDays]); // eslint-disable-line
  const allPays = useMemo(() => {
    const rows: (PayV & { recId: string; legacy: boolean })[] = pays.map((r) => ({ ...r.value, recId: r.id, legacy: false }));
    reqs.forEach((r) => {
      const u = users.find((x) => x.value.username.toLowerCase() === r.value.username.toLowerCase());
      rows.push({
        orderNo: `REQ-${r.id.slice(0, 8)}`, userId: u?.id || '', userName: r.value.name, username: r.value.username,
        email: r.value.username.includes('@') ? r.value.username : '', phone: r.value.mobile,
        planId: r.value.plan, planName: r.value.plan === 'yearly' ? 'الباقة السنوية' : 'الباقة الشهرية',
        days: r.value.plan === 'yearly' ? 365 : 30, baseAmount: r.value.amount, discount: 0, amount: r.value.amount,
        currency: 'جنيه مصري', method: 'instapay',
        status: r.value.status === 'approved' ? 'success' : r.value.status === 'rejected' ? 'failed' : 'pending',
        reference: r.value.transferRef || '', fee: 0, refundOf: '', refundAmount: 0, type: 'payment',
        createdAt: r.value.requestedAt, confirmedAt: r.value.decidedAt || '', note: r.value.rejectReason || 'طلب تفعيل سابق',
        recId: `legacy-${r.id}`, legacy: true,
      });
    });
    return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [pays, reqs, users]);

  const successPays = allPays.filter((p) => p.type !== 'refund' && ['success', 'refunded_full', 'refunded_partial'].includes(p.status));
  const refundTotal = allPays.filter((p) => p.type === 'refund').reduce((a, p) => a + p.amount, 0)
    + successPays.reduce((a, p) => a + (p.refundAmount || 0), 0) * 0; // الاسترداد محسوب من سجلاته المرتبطة فقط
  const gross = successPays.reduce((a, p) => a + p.amount, 0);
  const fees = successPays.reduce((a, p) => a + (p.fee || 0), 0);
  const net = gross - refundTotal - fees;
  const inPeriod = (iso: string, kind: 'day' | 'month' | 'year') => {
    if (!iso) return false;
    const d = new Date(iso); const now = new Date();
    if (kind === 'day') return d.toDateString() === now.toDateString();
    if (kind === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    return d.getFullYear() === now.getFullYear();
  };
  const revenueIn = (kind: 'day' | 'month' | 'year') =>
    successPays.filter((p) => inPeriod(p.confirmedAt || p.createdAt, kind)).reduce((a, p) => a + p.amount, 0)
    - allPays.filter((p) => p.type === 'refund' && inPeriod(p.createdAt, kind)).reduce((a, p) => a + p.amount, 0);

  /* ===== الدفع والتفعيل ===== */
  const [coUser, setCoUser] = useState('');
  const [coPlan, setCoPlan] = useState('');
  const [coMethod, setCoMethod] = useState('instapay');
  const [coRef, setCoRef] = useState('');
  const [verify, setVerify] = useState<Record<string, { ref: string; amount: string }>>({});
  useEffect(() => { if (currentSubId && !coUser) setCoUser(currentSubId); }, [currentSubId]); // eslint-disable-line
  const coUserRec = users.find((u) => u.id === coUser) || null;
  const coPlanObj = activePlans.find((p) => p.recId === coPlan) || activePlans.find((p) => p.featured) || activePlans[0] || null;

  async function createOrder() {
    if (!coUserRec) { setErr('اختر المستخدم أولا — أو أنشئ حسابه من «إدارة المستخدمين».'); return; }
    if (!coPlanObj) { setErr('لا توجد باقة نشطة — فعّل باقة من «الأسعار والباقات».'); return; }
    if (coMethod === 'instapay' && !coRef.trim()) { setErr('اكتب رقم / مرجع تحويل إنستاباي — هو إثبات الدفع اللي هيتأكد قبل التفعيل.'); return; }
    const ref = coRef.trim();
    if (ref && allPays.some((p) => p.reference && p.reference.trim().toLowerCase() === ref.toLowerCase() && ['pending', 'success', 'refunded_full', 'refunded_partial'].includes(p.status))) {
      setErr(`مرجع التحويل «${ref}» مسجل قبل كده في عملية أخرى — ممنوع تسجيل نفس الدفع مرتين.`); return;
    }
    const orderNo = `ORD-${Date.now().toString().slice(-8)}`;
    await run(async () => {
      const idx = users.findIndex((u) => u.id === coUserRec.id);
      await createRec<PayV>('mgmt_payments', {
        orderNo, userId: coUserRec.id, userName: coUserRec.value.name, username: coUserRec.value.username,
        email: coUserRec.value.email || (coUserRec.value.username.includes('@') ? coUserRec.value.username : ''),
        phone: coUserRec.value.mobile, planId: coPlanObj.recId, planName: coPlanObj.name, days: coPlanObj.days,
        baseAmount: coPlanObj.oldPrice || coPlanObj.price,
        discount: Math.max(0, (coPlanObj.oldPrice || coPlanObj.price) - coPlanObj.price),
        amount: coPlanObj.price, currency: settings.currency, method: coMethod, status: 'pending',
        reference: ref, fee: 0, refundOf: '', refundAmount: 0, type: 'payment',
        createdAt: new Date().toISOString(), confirmedAt: '', note: `عضوية ${memberNoOf(coUserRec, idx)}`,
      });
      await notify(coUserRec.id, coUserRec.value.name, 'user', 'payment_pending', 'تم إنشاء طلب دفع',
        `طلب ${orderNo} لباقة ${coPlanObj.name} بقيمة ${fmt(coPlanObj.price)} ${settings.currency} — في انتظار تأكيد المرجع والمبلغ قبل التفعيل.`);
      await notify('', 'إدارة النظام', 'admin', 'payment_pending', 'طلب دفع جديد في انتظار التأكيد',
        `${coUserRec.value.name} — ${coPlanObj.name} — ${fmt(coPlanObj.price)} ${settings.currency} — مرجع: ${ref || '—'}`);
      await log('order_create', `إنشاء طلب دفع ${orderNo} — ${coUserRec.value.name} — ${coPlanObj.name}`, coUserRec.value.name, coUserRec.value.username, coPlanObj.price, coPlanObj.name);
      setCoRef('');
      return `تم إنشاء طلب الدفع ${orderNo} بحالة «معلق». الاشتراك لن يُفعّل إلا بعد تأكيد المرجع والمبلغ من قائمة التأكيد تحت أو من «المدفوعات والإيرادات».`;
    });
  }

  async function confirmPayment(p: PayV & { recId: string; legacy: boolean }) {
    if (p.legacy) { setErr('دي عملية من نظام الطلبات السابق — تأكيدها بيتم من إدارة النظام والمشتركين.'); return; }
    const v = verify[p.recId] || { ref: p.reference, amount: String(p.amount) };
    if (p.reference && v.ref.trim().toLowerCase() !== p.reference.trim().toLowerCase()) {
      setErr('مرجع التحويل المدخل لا يطابق مرجع الطلب — لم يتم التفعيل.'); return;
    }
    if (Number(v.amount) !== p.amount) {
      setErr(`المبلغ المدخل (${v.amount || '—'}) لا يساوي مبلغ الطلب (${fmt(p.amount)}) — لم يتم التفعيل.`); return;
    }
    if (allPays.some((x) => x.recId !== p.recId && x.reference && p.reference && x.reference.trim().toLowerCase() === p.reference.trim().toLowerCase() && x.status === 'success')) {
      setErr('المرجع ده مؤكد قبل كده في عملية ناجحة — ممنوع التكرار.'); return;
    }
    await run(async () => {
      const fee = p.method === 'card' || p.method === 'wallet' ? Math.round(p.amount * settings.feePercent) / 100 : 0;
      const now = new Date().toISOString();
      await replaceRec<PayV>('mgmt_payments', p.recId, { ...stripPay(p), status: 'success', fee, confirmedAt: now });
      const existing = allSubs.find((s) => s.userId === p.userId && s.eff === 'active' || s.userId === p.userId && s.eff === 'near');
      const start = existing && existing.endDate >= todayISO() ? addDays(existing.endDate, 1) : todayISO();
      const end = addDays(start, p.days - 1);
      const u = userById.get(p.userId);
      const idx = users.findIndex((x) => x.id === p.userId);
      await createRec<SubV>('mgmt_subscriptions', {
        userId: p.userId, userName: p.userName, username: p.username,
        memberNo: u ? memberNoOf(u, idx) : '', planId: p.planId, planName: p.planName,
        amount: p.amount, days: p.days, startDate: start, endDate: end, status: 'active',
        method: p.method, note: `مفعّل بعد تأكيد دفع ${p.orderNo} — مرجع ${p.reference || '—'}`,
        createdAt: now, updatedAt: now,
      });
      if (u) {
        await replaceRec<UserV>('subscribers', u.id, {
          ...u.value, status: 'active', amount: p.amount,
          plan: p.days >= 300 ? 'yearly' : 'monthly', startDate: start, endDate: end,
          paidTotal: (u.value.paidTotal || 0) + p.amount, updatedAt: now,
        });
      }
      await notify(p.userId, p.userName, 'user', 'subscription_active', 'تم تفعيل اشتراكك بنجاح',
        `${p.planName} من ${start} إلى ${end} — تم استلام دفعتك ${fmt(p.amount)} ${settings.currency}.`);
      await notify('', 'إدارة النظام', 'admin', 'payment_success', 'تم استلام وتأكيد دفعة',
        `${p.userName} — ${p.planName} — ${fmt(p.amount)} ${settings.currency} — طلب ${p.orderNo}`);
      await log('payment_confirm', `تأكيد دفع وتفعيل اشتراك — طلب ${p.orderNo} — ${p.userName} — ${start} ← ${end}`, p.userName, p.username, p.amount, p.planName);
      return `تم تأكيد الدفع وتفعيل اشتراك ${p.userName} في ${p.planName} من ${start} إلى ${end}. العملية ظاهرة دلوقتي في المدفوعات والمشتركين والإيرادات.`;
    });
  }
  const stripPay = (p: PayV & { recId?: string; legacy?: boolean }): PayV => {
    const { recId: _r, legacy: _l, ...rest } = p; void _r; void _l; return rest;
  };
  async function setPayStatus(p: PayV & { recId: string; legacy: boolean }, status: string) {
    if (p.legacy) { setErr('عملية سابقة — حالتها تدار من نظام الطلبات.'); return; }
    await run(async () => {
      await replaceRec<PayV>('mgmt_payments', p.recId, { ...stripPay(p), status });
      await notify(p.userId, p.userName, 'user', `payment_${status}`, `حالة دفعتك: ${PAY_STATUS[status]}`,
        `طلب ${p.orderNo} — ${p.planName} — ${fmt(p.amount)} ${settings.currency}`);
      await log(`payment_${status}`, `تغيير حالة دفع ${p.orderNo} إلى ${PAY_STATUS[status]} — ${p.userName}`, p.userName, p.username, p.amount, p.planName);
      return `تم تحديث حالة العملية ${p.orderNo} إلى «${PAY_STATUS[status]}».`;
    });
  }
  const [refundTarget, setRefundTarget] = useState<(PayV & { recId: string; legacy: boolean }) | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  async function doRefund() {
    if (!refundTarget) return;
    const amt = Number(refundAmount);
    const already = allPays.filter((p) => p.type === 'refund' && p.refundOf === refundTarget.orderNo).reduce((a, p) => a + p.amount, 0);
    if (!amt || amt <= 0 || amt > refundTarget.amount - already) {
      setErr(`اكتب مبلغ استرداد صحيح لا يتجاوز المتبقي القابل للاسترداد (${fmt(refundTarget.amount - already)}).`); return;
    }
    const p = refundTarget;
    await run(async () => {
      const now = new Date().toISOString();
      await createRec<PayV>('mgmt_payments', {
        ...stripPay(p), orderNo: `REF-${Date.now().toString().slice(-8)}`, amount: amt, baseAmount: amt, discount: 0,
        status: 'success', type: 'refund', refundOf: p.orderNo, refundAmount: 0, fee: 0,
        createdAt: now, confirmedAt: now, note: `استرداد مرتبط بالعملية الأصلية ${p.orderNo}`,
      });
      const totalRefunded = already + amt;
      await replaceRec<PayV>('mgmt_payments', p.recId, {
        ...stripPay(p), refundAmount: totalRefunded,
        status: totalRefunded >= p.amount ? 'refunded_full' : 'refunded_partial',
      });
      await notify(p.userId, p.userName, 'user', 'refund', 'تم تسجيل استرداد',
        `استرداد ${fmt(amt)} ${settings.currency} مرتبط بطلب ${p.orderNo}.`);
      await notify('', 'إدارة النظام', 'admin', 'refund', 'طلب / عملية استرداد',
        `${p.userName} — ${fmt(amt)} ${settings.currency} — أصلية ${p.orderNo}`);
      await log('refund', `استرداد ${fmt(amt)} مرتبط بالعملية ${p.orderNo} — ${p.userName}`, p.userName, p.username, amt, p.planName);
      setRefundTarget(null); setRefundAmount('');
      return `تم تسجيل استرداد ${fmt(amt)} ${settings.currency} وربطه بالعملية الأصلية ${p.orderNo}.`;
    });
  }

  /* ===== المستخدمون ===== */
  const [userForm, setUserForm] = useState({ name: '', email: '', username: '', mobile: '', plan: 'monthly', agree: false });
  const [editUser, setEditUser] = useState<Rec<UserV> | null>(null);
  async function createUser() {
    const name = userForm.name.trim(); const email = userForm.email.trim().toLowerCase();
    const username = (userForm.username.trim() || email).toLowerCase();
    const mobile = userForm.mobile.replace(/[^\d+]/g, '');
    if (!name || !email || !mobile) { setErr('املأ الاسم بالكامل والبريد الإلكتروني ورقم الهاتف.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr('اكتب بريدا إلكترونيا صحيحا.'); return; }
    if (mobile.replace(/\D/g, '').length < 10) { setErr('اكتب رقم هاتف صحيح (10 أرقام على الأقل).'); return; }
    if (!userForm.agree) { setErr('لازم الموافقة على الشروط والأحكام لإنشاء الحساب.'); return; }
    if (users.some((u) => u.value.username.toLowerCase() === username || (u.value.email || '').toLowerCase() === email)) {
      setErr('فيه حساب مسجل بنفس البريد / اسم المستخدم — ممنوع التكرار.'); return;
    }
    await run(async () => {
      const now = new Date().toISOString();
      const memberNo = `TBK-${String(users.length + 1).padStart(4, '0')}`;
      const rec = await createRec<UserV>('subscribers', {
        name, username, email, memberNo, mobile, accountName: name, plan: userForm.plan,
        amount: userForm.plan === 'yearly' ? 300 : 50, status: 'pending', transferRef: '',
        startDate: '', endDate: '', paidTotal: 0, createdAt: now, updatedAt: now,
      });
      await notify(rec.id, name, 'user', 'register', 'تم إنشاء حسابك بنجاح', `رقم عضويتك ${memberNo} — اختر باقة وادفع لتفعيل الاشتراك.`);
      await notify('', 'إدارة النظام', 'admin', 'register', 'تسجيل مستخدم جديد', `${name} — ${email} — عضوية ${memberNo}`);
      await log('user_create', `إنشاء حساب ${name} — عضوية ${memberNo}`, name, username);
      setUserForm({ name: '', email: '', username: '', mobile: '', plan: 'monthly', agree: false });
      setCoUser(rec.id); setTab('checkout');
      return `تم إنشاء حساب ${name} برقم عضوية ${memberNo}. الخطوة التالية: اختيار الباقة والدفع من صفحة الدفع المفتوحة دلوقتي.`;
    });
  }
  async function patchUser(u: Rec<UserV>, patch: Partial<UserV>, action: string, details: string) {
    await run(async () => {
      await replaceRec<UserV>('subscribers', u.id, { ...u.value, ...patch, updatedAt: new Date().toISOString() });
      await log(action, details, u.value.name, u.value.username);
      return details;
    });
  }

  /* ===== الباقات ===== */
  const emptyPlan: PlanV = { name: '', months: 1, days: 30, price: 50, oldPrice: 0, features: PLAN_FEATURES, services: '', limits: '', active: true, featured: false, createdAt: '', updatedAt: '' };
  const [planForm, setPlanForm] = useState<PlanV>(emptyPlan);
  const [planEditId, setPlanEditId] = useState<string | null>(null);
  async function savePlan() {
    if (!planForm.name.trim() || planForm.price <= 0 || planForm.days <= 0) { setErr('اكتب اسم الباقة وسعرا ومدة صحيحين.'); return; }
    await run(async () => {
      const now = new Date().toISOString();
      const value: PlanV = { ...planForm, name: planForm.name.trim(), updatedAt: now, createdAt: planForm.createdAt || now };
      if (planEditId && !planEditId.startsWith('default-')) {
        await replaceRec<PlanV>('mgmt_plans', planEditId, value);
      } else if (planEditId?.startsWith('default-')) {
        // أول تعديل على الافتراضي: نحفظ كل الباقات الحالية عشان لا تختفي الباقية
        for (const p of plans) {
          const { recId, ...rest } = p;
          await createRec<PlanV>('mgmt_plans', recId === planEditId ? value : { ...rest, createdAt: rest.createdAt || now, updatedAt: now });
        }
      } else {
        if (!planRecs.length) {
          for (const p of DEFAULT_PLANS) await createRec<PlanV>('mgmt_plans', { ...p, createdAt: now, updatedAt: now });
        }
        await createRec<PlanV>('mgmt_plans', value);
      }
      await log('plan_save', `حفظ باقة «${value.name}» بسعر ${fmt(value.price)} لمدة ${fmt(value.days)} يوم`, 'إدارة النظام', SUPER_EMAIL, value.price, value.name);
      setPlanForm(emptyPlan); setPlanEditId(null);
      return `تم حفظ باقة «${value.name}». الأسعار القديمة في الاشتراكات والمدفوعات السابقة لم تتغير لأنها محفوظة كنسخة تاريخية.`;
    });
  }
  async function planAction(p: PlanV & { recId: string }, kind: 'toggle' | 'archive' | 'delete') {
    const used = allSubs.some((s) => s.planId === p.recId) || allPays.some((x) => x.planId === p.recId);
    if (kind === 'delete' && used) { setErr('الباقة مرتبطة باشتراكات / معاملات قائمة — تم منع الحذف، استخدم الأرشفة.'); return; }
    await run(async () => {
      const now = new Date().toISOString();
      if (p.recId.startsWith('default-')) {
        for (const x of plans) {
          const { recId, ...rest } = x;
          const v = recId === p.recId
            ? { ...rest, active: kind === 'toggle' ? !rest.active : false, archived: kind !== 'toggle', updatedAt: now, createdAt: now }
            : { ...rest, createdAt: now, updatedAt: now };
          if (!(kind === 'delete' && recId === p.recId)) await createRec<PlanV>('mgmt_plans', v);
        }
      } else if (kind === 'delete') {
        await deleteRec('mgmt_plans', p.recId);
      } else {
        const { recId, ...rest } = p; void recId;
        await replaceRec<PlanV>('mgmt_plans', p.recId, {
          ...rest, active: kind === 'toggle' ? !rest.active : false,
          archived: kind === 'archive' ? true : rest.archived, updatedAt: now,
        });
      }
      await log(`plan_${kind}`, `${kind === 'toggle' ? 'إيقاف / تفعيل' : kind === 'archive' ? 'أرشفة' : 'حذف'} باقة «${p.name}»`);
      return kind === 'toggle' ? `تم ${p.active ? 'إيقاف' : 'تفعيل'} باقة «${p.name}».`
        : kind === 'archive' ? `تمت أرشفة باقة «${p.name}» مع الاحتفاظ بسجلها التاريخي.` : `تم حذف باقة «${p.name}».`;
    });
  }

  /* ===== الاشتراكات: إجراءات ===== */
  const [subModal, setSubModal] = useState<{ kind: 'extend' | 'change' | 'note' | 'manual'; sub?: SubV & { recId: string; legacy: boolean }; days: string; planId: string; note: string; userId: string } | null>(null);
  async function materialize(s: SubV & { recId: string; legacy: boolean }): Promise<string> {
    if (!s.legacy) return s.recId;
    const { recId, legacy, eff, ...rest } = s as SubV & { recId: string; legacy: boolean; eff: string };
    void recId; void legacy; void eff;
    const rec = await createRec<SubV>('mgmt_subscriptions', { ...rest, updatedAt: new Date().toISOString() });
    return rec.id;
  }
  async function subAction(s: SubV & { recId: string; legacy: boolean; eff: string }, kind: 'suspend' | 'cancel' | 'reactivate') {
    await run(async () => {
      const now = new Date().toISOString();
      const id = await materialize(s);
      const status = kind === 'suspend' ? 'suspended' : kind === 'cancel' ? 'cancelled' : 'active';
      const { recId, legacy, eff, ...rest } = s; void recId; void legacy; void eff;
      await replaceRec<SubV>('mgmt_subscriptions', id, { ...rest, status, updatedAt: now });
      const u = userById.get(s.userId);
      if (u) await replaceRec<UserV>('subscribers', u.id, {
        ...u.value, status: kind === 'suspend' ? 'suspended' : kind === 'cancel' ? 'disabled' : 'active', updatedAt: now,
      });
      await notify(s.userId, s.userName, 'user', `sub_${kind}`, `حالة اشتراكك: ${SUB_STATUS[status]}`, `${s.planName} — ${s.startDate} ← ${s.endDate}`);
      await log(`sub_${kind}`, `${SUB_STATUS[status]} اشتراك ${s.userName} — ${s.planName}`, s.userName, s.username, s.amount, s.planName);
      return `تم تحديث اشتراك ${s.userName} إلى «${SUB_STATUS[status]}» وتسجيل التغيير.`;
    });
  }
  async function submitSubModal() {
    if (!subModal) return;
    const m = subModal;
    await run(async () => {
      const now = new Date().toISOString();
      if (m.kind === 'manual') {
        const u = users.find((x) => x.id === m.userId);
        const p = plans.find((x) => x.recId === m.planId) || activePlans[0];
        if (!u || !p) throw new Error('اختر المستخدم والباقة.');
        const start = todayISO(); const end = addDays(start, p.days - 1);
        await createRec<SubV>('mgmt_subscriptions', {
          userId: u.id, userName: u.value.name, username: u.value.username,
          memberNo: memberNoOf(u, users.findIndex((x) => x.id === u.id)), planId: p.recId, planName: p.name,
          amount: p.price, days: p.days, startDate: start, endDate: end, status: 'active', method: 'admin',
          note: m.note || 'اشتراك إداري يدوي بموافقة مسجلة', createdAt: now, updatedAt: now,
        });
        await replaceRec<UserV>('subscribers', u.id, { ...u.value, status: 'active', amount: p.price, plan: p.days >= 300 ? 'yearly' : 'monthly', startDate: start, endDate: end, updatedAt: now });
        await notify(u.id, u.value.name, 'user', 'subscription_active', 'تم تفعيل اشتراكك إداريا', `${p.name} من ${start} إلى ${end}.`);
        await log('sub_manual', `إضافة اشتراك إداري — ${u.value.name} — ${p.name}`, u.value.name, u.value.username, p.price, p.name);
        setSubModal(null);
        return `تمت إضافة اشتراك إداري لـ${u.value.name} في ${p.name} حتى ${end}.`;
      }
      const s = m.sub!;
      const id = await materialize(s);
      const { recId, legacy, eff, ...rest } = s as SubV & { recId: string; legacy: boolean; eff: string };
      void recId; void legacy; void eff;
      if (m.kind === 'extend') {
        const days = Number(m.days);
        if (!days || days <= 0) throw new Error('اكتب عدد أيام تمديد صحيح.');
        const base = s.endDate && s.endDate >= todayISO() ? s.endDate : todayISO();
        const end = addDays(base, days);
        await replaceRec<SubV>('mgmt_subscriptions', id, { ...rest, endDate: end, status: 'active', updatedAt: now, note: `${rest.note} · تمديد ${days} يوم`.trim() });
        const u = userById.get(s.userId);
        if (u) await replaceRec<UserV>('subscribers', u.id, { ...u.value, status: 'active', endDate: end, updatedAt: now });
        await notify(s.userId, s.userName, 'user', 'renewed', 'تم تمديد / تجديد اشتراكك', `${s.planName} حتى ${end}.`);
        await log('sub_extend', `تمديد اشتراك ${s.userName} ${days} يوم حتى ${end}`, s.userName, s.username, s.amount, s.planName);
        setSubModal(null);
        return `تم تمديد اشتراك ${s.userName} حتى ${end}.`;
      }
      if (m.kind === 'change') {
        const p = plans.find((x) => x.recId === m.planId);
        if (!p) throw new Error('اختر الباقة الجديدة.');
        const end = addDays(todayISO(), p.days - 1);
        await replaceRec<SubV>('mgmt_subscriptions', id, {
          ...rest, planId: p.recId, planName: p.name, amount: p.price, days: p.days,
          startDate: todayISO(), endDate: end, status: 'active', updatedAt: now,
          note: `${rest.note} · تغيير باقة من ${s.planName}`.trim(),
        });
        const u = userById.get(s.userId);
        if (u) await replaceRec<UserV>('subscribers', u.id, { ...u.value, status: 'active', amount: p.price, plan: p.days >= 300 ? 'yearly' : 'monthly', startDate: todayISO(), endDate: end, updatedAt: now });
        await notify(s.userId, s.userName, 'user', 'plan_changed', 'تم تغيير باقتك', `باقتك الآن ${p.name} حتى ${end}.`);
        await log('sub_change_plan', `تغيير باقة ${s.userName} من ${s.planName} إلى ${p.name}`, s.userName, s.username, p.price, p.name);
        setSubModal(null);
        return `تم تغيير باقة ${s.userName} إلى ${p.name} حتى ${end}.`;
      }
      await replaceRec<SubV>('mgmt_subscriptions', id, { ...rest, note: m.note, updatedAt: now });
      await log('sub_note', `ملاحظة إدارية على اشتراك ${s.userName}: ${m.note}`, s.userName, s.username, s.amount, s.planName);
      setSubModal(null);
      return 'تم حفظ الملاحظة الإدارية على الاشتراك.';
    });
  }

  /* ===== المسؤولون والإعدادات والإشعارات ===== */
  const [adminForm, setAdminForm] = useState<AdminV>({ name: '', email: '', phone: '', username: '', role: 'مسؤول المستخدمين', status: 'active', permissions: ROLE_PRESETS['مسؤول المستخدمين'], createdAt: '', updatedAt: '' });
  const [adminEditId, setAdminEditId] = useState<string | null>(null);
  async function saveAdmin() {
    if (!adminForm.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminForm.email.trim())) { setErr('اكتب اسم المسؤول وبريدا صحيحا.'); return; }
    if (adminForm.email.trim().toLowerCase() === SUPER_EMAIL) { setErr('ده بريد السوبر أدمن — لا يُنشأ ولا يُعدّل من إدارة المسؤولين الفرعيين.'); return; }
    if (admins.some((a) => a.id !== adminEditId && a.value.email.toLowerCase() === adminForm.email.trim().toLowerCase())) {
      setErr('فيه مسؤول بنفس البريد.'); return;
    }
    await run(async () => {
      const now = new Date().toISOString();
      const value: AdminV = { ...adminForm, name: adminForm.name.trim(), email: adminForm.email.trim().toLowerCase(), username: adminForm.username.trim() || adminForm.email.trim().toLowerCase(), updatedAt: now, createdAt: adminForm.createdAt || now };
      if (adminEditId) await replaceRec<AdminV>('mgmt_admins', adminEditId, value);
      else await createRec<AdminV>('mgmt_admins', value);
      await log('admin_save', `${adminEditId ? 'تعديل' : 'إضافة'} مسؤول ${value.name} — ${value.role} — صلاحيات: ${value.permissions.join('، ')}`, value.name, value.username);
      setAdminForm({ name: '', email: '', phone: '', username: '', role: 'مسؤول المستخدمين', status: 'active', permissions: ROLE_PRESETS['مسؤول المستخدمين'], createdAt: '', updatedAt: '' });
      setAdminEditId(null);
      return `تم حفظ المسؤول ${value.name} بدور «${value.role}». لا تُحفظ كلمات سر في النسخة المشتركة، فالدعوة تكون بمشاركة رابط التطبيق.`;
    });
  }
  const [settingsForm, setSettingsForm] = useState<SettingsV | null>(null);
  useEffect(() => { if (!settingsForm && !loading) setSettingsForm(settings); }, [loading]); // eslint-disable-line
  async function saveSettings() {
    if (!settingsForm) return;
    await run(async () => {
      const value = { ...settingsForm, updatedAt: new Date().toISOString() };
      if (settingsRec) await replaceRec<SettingsV>('mgmt_settings', settingsRec.id, value);
      else await createRec<SettingsV>('mgmt_settings', value);
      await log('settings_update', `تعديل إعدادات النظام — العملة ${value.currency} — تنبيه قبل ${value.alertDays} يوم — بوابة: ${value.gateway}`);
      return 'تم حفظ إعدادات النظام وتطبيقها على الباقات والدفع والإشعارات.';
    });
  }
  const [notifyForm, setNotifyForm] = useState({ userId: '', title: '', body: '' });
  async function sendNotification() {
    if (!notifyForm.title.trim() || !notifyForm.body.trim()) { setErr('اكتب عنوان الإشعار ونصه.'); return; }
    await run(async () => {
      const u = users.find((x) => x.id === notifyForm.userId);
      await createRec<NotifV>('mgmt_notifications', {
        userId: u?.id || '', userName: u?.value.name || 'كل المستخدمين', audience: u ? 'user' : 'all',
        type: 'admin_message', title: notifyForm.title.trim(), body: notifyForm.body.trim(),
        read: false, createdAt: new Date().toISOString(),
      });
      await log('notification_send', `إرسال إشعار داخل الموقع إلى ${u?.value.name || 'كل المستخدمين'}: ${notifyForm.title.trim()}`, u?.value.name || 'الكل', u?.value.username || '');
      setNotifyForm({ userId: '', title: '', body: '' });
      return 'تم إرسال الإشعار داخل الموقع وحفظه في سجل الإشعارات.';
    });
  }
  async function expiryAlerts() {
    const near = allSubs.filter((s) => s.eff === 'near' || s.eff === 'expired');
    if (!near.length) { setMsg('لا توجد اشتراكات قاربت على الانتهاء أو انتهت حاليا.'); return; }
    await run(async () => {
      for (const s of near) {
        await notify(s.userId, s.userName, 'user', s.eff === 'expired' ? 'expired' : 'near_expiry',
          s.eff === 'expired' ? 'انتهى اشتراكك' : 'اقترب موعد انتهاء اشتراكك',
          `${s.planName} — ينتهي في ${s.endDate || '—'} — جدّد من صفحة الدفع.`);
        await notify('', 'إدارة النظام', 'admin', s.eff === 'expired' ? 'expired' : 'near_expiry',
          s.eff === 'expired' ? 'اشتراك انتهى' : 'اشتراك اقترب من الانتهاء', `${s.userName} — ${s.planName} — ${s.endDate || '—'}`);
      }
      await log('expiry_alerts', `إرسال تنبيهات انتهاء لـ${near.length} اشتراك`);
      return `تم إرسال تنبيهات داخل الموقع لـ${fmt(near.length)} اشتراك قارب على الانتهاء أو انتهى.`;
    });
  }

  /* ===== فلاتر الجداول ===== */
  const [qUsers, setQUsers] = useState(''); const [fUserStatus, setFUserStatus] = useState(''); const [fUserPlan, setFUserPlan] = useState(''); const [fUserFrom, setFUserFrom] = useState('');
  const [qSubs, setQSubs] = useState(''); const [fSubStatus, setFSubStatus] = useState('');
  const [qPays, setQPays] = useState(''); const [fPayStatus, setFPayStatus] = useState(''); const [fPayPlan, setFPayPlan] = useState(''); const [fPayMethod, setFPayMethod] = useState('');
  const [payFrom, setPayFrom] = useState(''); const [payTo, setPayTo] = useState(''); const [payPeriod, setPayPeriod] = useState('');
  const [qLogs, setQLogs] = useState(''); const [fLogAction, setFLogAction] = useState('');
  const [accountUserId, setAccountUserId] = useState('');
  useEffect(() => { if (currentSubId && !accountUserId) setAccountUserId(currentSubId); }, [currentSubId]); // eslint-disable-line

  const filteredUsers = users.filter((u) => {
    const q = qUsers.trim().toLowerCase();
    if (q && !`${u.value.name} ${u.value.username} ${u.value.email || ''} ${u.value.mobile} ${u.value.memberNo || ''}`.toLowerCase().includes(q)) return false;
    if (fUserStatus && u.value.status !== fUserStatus) return false;
    if (fUserPlan && u.value.plan !== fUserPlan) return false;
    if (fUserFrom && (u.value.createdAt || u.created_at).slice(0, 10) < fUserFrom) return false;
    return true;
  });
  const filteredSubs = allSubs.filter((s) => {
    const q = qSubs.trim().toLowerCase();
    if (q && !`${s.userName} ${s.username} ${s.memberNo} ${s.planName}`.toLowerCase().includes(q)) return false;
    if (fSubStatus && s.eff !== fSubStatus) return false;
    return true;
  });
  const periodStart = (kind: string) => {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    if (kind === 'day') return d.getTime();
    if (kind === 'week') { d.setDate(d.getDate() - 6); return d.getTime(); }
    if (kind === 'month') return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    if (kind === 'year') return new Date(d.getFullYear(), 0, 1).getTime();
    return null;
  };
  const filteredPays = allPays.filter((p) => {
    const q = qPays.trim().toLowerCase();
    if (q && !`${p.orderNo} ${p.userName} ${p.username} ${p.email} ${p.phone} ${p.planName} ${p.reference}`.toLowerCase().includes(q)) return false;
    if (fPayStatus && p.status !== fPayStatus) return false;
    if (fPayPlan && p.planName !== fPayPlan) return false;
    if (fPayMethod && p.method !== fPayMethod) return false;
    const t = new Date(p.confirmedAt || p.createdAt).getTime();
    const ps = periodStart(payPeriod);
    if (ps !== null && t < ps) return false;
    if (payFrom && t < new Date(`${payFrom}T00:00:00`).getTime()) return false;
    if (payTo && t > new Date(`${payTo}T23:59:59`).getTime()) return false;
    return true;
  });
  const filteredLogs = logs.filter((l) => {
    const q = qLogs.trim().toLowerCase();
    if (fLogAction && l.value.action !== fLogAction) return false;
    if (q && !`${l.value.name} ${l.value.username} ${l.value.actor} ${l.value.action} ${l.value.details}`.toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) => String(b.value.at).localeCompare(String(a.value.at)));
  const usersPaged = usePaged(filteredUsers);
  const subsPaged = usePaged(filteredSubs);
  const paysPaged = usePaged(filteredPays);
  const logsPaged = usePaged(filteredLogs, 10);
  const notifsPaged = usePaged([...notifs].sort((a, b) => String(b.value.createdAt).localeCompare(String(a.value.createdAt))), 10);

  const accountUser = users.find((u) => u.id === accountUserId) || users[0] || null;
  const accountSubs = accountUser ? allSubs.filter((s) => s.userId === accountUser.id) : [];
  const accountPays = accountUser ? allPays.filter((p) => p.userId === accountUser.id || p.username.toLowerCase() === accountUser.value.username.toLowerCase()) : [];
  const accountNotifs = accountUser ? notifs.filter((n) => n.value.userId === accountUser.id || n.value.audience === 'all') : [];

  const monthKeys = useMemo(() => {
    const out: string[] = []; const d = new Date();
    for (let i = 5; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`); }
    return out;
  }, []);
  const revenueChart = monthKeys.map((m) => ({
    name: m,
    الإيرادات: successPays.filter((p) => (p.confirmedAt || p.createdAt).slice(0, 7) === m).reduce((a, p) => a + p.amount, 0)
      - allPays.filter((p) => p.type === 'refund' && p.createdAt.slice(0, 7) === m).reduce((a, p) => a + p.amount, 0),
    مشتركون_جدد: users.filter((u) => (u.value.createdAt || u.created_at).slice(0, 7) === m).length,
  }));
  const planChart = plans.map((p) => ({ name: p.name, value: allSubs.filter((s) => s.planName === p.name).length })).filter((x) => x.value > 0);
  const methodChart = Object.keys(METHOD_LABEL).map((m) => ({
    name: METHOD_LABEL[m], value: successPays.filter((p) => p.method === m).length,
  })).filter((x) => x.value > 0);
  const statusChart = [
    { name: 'نشطة', value: allSubs.filter((s) => s.eff === 'active' || s.eff === 'near').length },
    { name: 'منتهية', value: allSubs.filter((s) => s.eff === 'expired').length },
    { name: 'معلقة', value: allSubs.filter((s) => s.eff === 'waiting').length },
    { name: 'موقوفة / ملغاة', value: allSubs.filter((s) => s.eff === 'suspended' || s.eff === 'cancelled').length },
  ];

  const pendingPays = allPays.filter((p) => p.status === 'pending' && !p.legacy);
  const unread = notifs.filter((n) => !n.value.read).length;

  const th = 'px-4 py-3.5 font-extrabold text-start whitespace-nowrap';
  const td = 'px-4 py-3 font-semibold align-top';

  return (
    <div className="mt-6 space-y-6" dir="rtl">
      <section className="rounded-[20px] overflow-hidden border border-[var(--line)] shadow-lg">
        <div className="px-5 sm:px-7 py-5" style={{ background: 'linear-gradient(120deg,#082F49 0%,#0B4A5E 55%,#0E7C86 100%)' }}>
          <div className="flex flex-wrap items-center gap-4 text-white">
            <span className="inline-flex w-14 h-14 rounded-2xl bg-[var(--gold)] items-center justify-center shadow-lg shrink-0"><Database className="w-8 h-8 text-[#0F172A]" /></span>
            <div className="min-w-0 flex-1">
              <div className="font-black text-xl sm:text-2xl">نظام إدارة المستخدمين والاشتراكات والمدفوعات</div>
              <div className="mt-1 text-sm font-bold text-white/85 leading-6">
                كل الصفحات مترابطة بقاعدة بيانات واحدة: مستخدمون وباقات واشتراكات وطلبات ومدفوعات واستردادات ومسؤولون وصلاحيات وإشعارات وسجل عمليات وإعدادات.
                البيانات محدثة حتى {fmtDT(new Date().toISOString())}.
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs font-black">
                <span className="bg-[var(--gold)] text-[#0F172A] rounded-lg px-3 py-1.5">طلبات دفع معلقة: {fmt(pendingPays.length)}</span>
                <span className="bg-white/15 rounded-lg px-3 py-1.5 flex items-center gap-1.5"><Bell className="w-3.5 h-3.5" /> إشعارات غير مقروءة: {fmt(unread)}</span>
                <span className="bg-white/15 rounded-lg px-3 py-1.5">صافي الإيرادات: {fmt(net)} {settings.currency}</span>
              </div>
            </div>
            <button onClick={() => void reload()} disabled={loading} className={btnGold}>
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} /> تحديث البيانات
            </button>
          </div>
        </div>
        <div className="bg-[var(--gold-soft)] px-5 py-3 text-sm font-bold text-[#8A6A2B] leading-6">
          تنبيه: النسخة دي مشتركة وبدون كلمات سر محمية أو بوابة دفع حقيقية — أي حد معاه رابط التطبيق يقدر يشوف البيانات ويديرها،
          فلا تُحفظ كلمات سر، والدفع بإنستاباي لا يُفعّل الاشتراك إلا بعد تأكيد المرجع والمبلغ داخل النظام.
        </div>
      </section>

      {loadErr && <div className="flex items-start gap-3 bg-[var(--gold-soft)] border border-[var(--gold)]/50 text-[#8A6A2B] rounded-[18px] px-4 py-3 font-bold text-sm"><AlertTriangle className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{loadErr}</span></div>}
      {err && <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-800 rounded-[18px] px-4 py-3 font-bold text-sm"><AlertTriangle className="w-5 h-5 shrink-0" /><span className="flex-1 [overflow-wrap:anywhere]">{err}</span><button onClick={() => setErr('')} aria-label="إغلاق"><X className="w-5 h-5" /></button></div>}
      {msg && <div className="flex items-start gap-3 bg-[var(--teal-soft)] border border-[var(--teal)]/30 text-[var(--teal)] rounded-[18px] px-4 py-3 font-bold text-sm"><CheckCircle2 className="w-5 h-5 shrink-0" /><span className="flex-1 [overflow-wrap:anywhere]">{msg}</span><button onClick={() => setMsg('')} aria-label="إغلاق"><X className="w-5 h-5" /></button></div>}
      {loading && <div className="flex items-center gap-3 font-extrabold text-[var(--teal)]"><RefreshCw className="w-6 h-6 animate-spin" /> بنحمّل بيانات النظام…</div>}

      <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="صفحات نظام الإدارة">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 rounded-2xl px-4 py-3 font-extrabold text-sm whitespace-nowrap transition-all ${tab === t.id ? 'bg-[var(--navy)] text-white shadow-lg' : 'bg-white border border-[var(--line)] hover:border-[var(--teal)]'}`}>
            <t.icon className="w-5 h-5 shrink-0" /> {t.label}
            {t.id === 'notifs' && unread > 0 && <span className="bg-[var(--rose)] text-white text-xs font-black rounded-full px-2 py-0.5">{fmt(unread)}</span>}
            {t.id === 'checkout' && pendingPays.length > 0 && <span className="bg-[var(--gold)] text-[#0F172A] text-xs font-black rounded-full px-2 py-0.5">{fmt(pendingPays.length)}</span>}
          </button>
        ))}
      </nav>

      {/* ================= لوحة التحكم ================= */}
      {tab === 'dashboard' && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi icon={Users} label="إجمالي المستخدمين" value={fmt(users.length)} sub={`جدد اليوم ${fmt(users.filter((u) => inPeriod(u.value.createdAt || u.created_at, 'day')).length)} · الشهر ${fmt(users.filter((u) => inPeriod(u.value.createdAt || u.created_at, 'month')).length)}`} tone="navy" />
            <Kpi icon={BadgeCheck} label="الاشتراكات النشطة" value={fmt(allSubs.filter((s) => s.eff === 'active' || s.eff === 'near').length)} sub={`إجمالي الاشتراكات ${fmt(allSubs.length)}`} />
            <Kpi icon={Clock} label="تنتهي قريبا / منتهية" value={`${fmt(allSubs.filter((s) => s.eff === 'near').length)} / ${fmt(allSubs.filter((s) => s.eff === 'expired').length)}`} sub={`تنبيه قبل ${fmt(settings.alertDays)} يوم`} tone="gold" />
            <Kpi icon={Wallet} label="إجمالي الإيرادات الصافية" value={`${fmt(net)} ج`} sub={`اليوم ${fmt(revenueIn('day'))} · الشهر ${fmt(revenueIn('month'))}`} tone="purple" />
          </section>
          <div className="grid lg:grid-cols-2 gap-6">
            <section className={`${card} p-5`}>
              <h2 className="font-black text-lg flex items-center gap-2.5"><BarChart3 className="w-6 h-6 text-[var(--teal)]" /> الإيرادات الشهرية والمشتركون الجدد (آخر 6 أشهر)</h2>
              <div className="mt-4 h-72" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueChart}>
                    <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fontSize: 12, fontWeight: 700 }} />
                    <YAxis tick={{ fontSize: 12 }} /><Tooltip /><Legend wrapperStyle={{ fontFamily: 'Cairo', fontWeight: 700 }} />
                    <Bar dataKey="الإيرادات" fill="#0E7C86" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="مشتركون_جدد" fill="#C9973F" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
            <section className={`${card} p-5`}>
              <h2 className="font-black text-lg flex items-center gap-2.5"><BadgeCheck className="w-6 h-6 text-[var(--gold)]" /> الاشتراكات حسب الحالة</h2>
              <div className="mt-4 h-72" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusChart}>
                    <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fontSize: 12, fontWeight: 700 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} /><Tooltip />
                    <Bar dataKey="value" name="اشتراكات" radius={[6, 6, 0, 0]}>
                      {statusChart.map((_, i) => <RCell key={i} fill={PIE[i % PIE.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
            <section className={`${card} p-5`}>
              <h2 className="font-black text-lg">أكثر الباقات اشتراكا</h2>
              {planChart.length ? (
                <div className="mt-4 h-64" dir="ltr"><ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={planChart} dataKey="value" nameKey="name" outerRadius={90} label>
                    {planChart.map((_, i) => <RCell key={i} fill={PIE[i % PIE.length]} />)}
                  </Pie><Tooltip /><Legend wrapperStyle={{ fontFamily: 'Cairo', fontWeight: 700 }} /></PieChart>
                </ResponsiveContainer></div>
              ) : <p className="mt-4 font-bold text-[var(--muted)]">لا توجد اشتراكات بعد.</p>}
            </section>
            <section className={`${card} p-5`}>
              <h2 className="font-black text-lg">طرق الدفع المستخدمة (الناجحة)</h2>
              {methodChart.length ? (
                <div className="mt-4 h-64" dir="ltr"><ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={methodChart} dataKey="value" nameKey="name" outerRadius={90} label>
                    {methodChart.map((_, i) => <RCell key={i} fill={PIE[(i + 2) % PIE.length]} />)}
                  </Pie><Tooltip /><Legend wrapperStyle={{ fontFamily: 'Cairo', fontWeight: 700 }} /></PieChart>
                </ResponsiveContainer></div>
              ) : <p className="mt-4 font-bold text-[var(--muted)]">لا توجد مدفوعات ناجحة بعد.</p>}
            </section>
          </div>
          <div className="grid lg:grid-cols-2 gap-6">
            <section className={`${card} p-5`}>
              <h2 className="font-black text-lg">أحدث المستخدمين</h2>
              <ul className="mt-3 space-y-2">
                {[...users].sort((a, b) => String(b.value.createdAt || b.created_at).localeCompare(String(a.value.createdAt || a.created_at))).slice(0, 5).map((u) => (
                  <li key={u.id} className="flex flex-wrap gap-2 items-center bg-slate-50 rounded-xl px-4 py-2.5 text-sm font-bold">
                    <span className="font-black [overflow-wrap:anywhere] flex-1">{u.value.name}</span>
                    <span className="[overflow-wrap:anywhere]" dir="ltr">{u.value.username}</span>
                    <Badge text={USER_STATUS[u.value.status] || u.value.status} kind="user" />
                  </li>
                ))}
                {!users.length && <li className="font-bold text-[var(--muted)]">لا يوجد مستخدمون بعد — أنشئ أول حساب من «إدارة المستخدمين».</li>}
              </ul>
            </section>
            <section className={`${card} p-5`}>
              <h2 className="font-black text-lg">أحدث المدفوعات والاشتراكات المفعّلة</h2>
              <ul className="mt-3 space-y-2">
                {allPays.slice(0, 5).map((p) => (
                  <li key={p.recId} className="flex flex-wrap gap-2 items-center bg-slate-50 rounded-xl px-4 py-2.5 text-sm font-bold">
                    <span className="font-black [overflow-wrap:anywhere] flex-1">{p.userName} — {p.planName}</span>
                    <span className="num">{fmt(p.amount)} ج</span>
                    <Badge text={PAY_STATUS[p.status] || p.status} kind="pay" />
                  </li>
                ))}
                {!allPays.length && <li className="font-bold text-[var(--muted)]">لا توجد مدفوعات بعد.</li>}
              </ul>
              <h3 className="mt-5 font-black">أحدث تعديلات المسؤولين</h3>
              <ul className="mt-2 space-y-2 text-sm font-semibold">
                {filteredLogs.slice(0, 4).map((l) => (
                  <li key={l.id} className="[overflow-wrap:anywhere]"><span className="num text-[var(--muted)]">{fmtDT(l.value.at)}</span> — {l.value.details}</li>
                ))}
                {!filteredLogs.length && <li className="font-bold text-[var(--muted)]">لا توجد عمليات مسجلة بعد.</li>}
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* ================= الباقات ================= */}
      {tab === 'plans' && (
        <div className="space-y-6">
          <section className="grid md:grid-cols-2 xl:grid-cols-4 gap-5">
            {plans.map((p) => (
              <div key={p.recId} className={`${card} p-6 relative ${p.featured && p.active ? 'border-2 border-[var(--gold)] shadow-xl' : ''} ${!p.active || p.archived ? 'opacity-60' : ''}`}>
                {p.featured && p.active && <span className="absolute -top-3.5 start-6 bg-[var(--gold)] text-[#0F172A] text-xs font-black rounded-full px-3.5 py-1.5 flex items-center gap-1.5"><Crown className="w-3.5 h-3.5" /> الأكثر تميزا / الأوفر</span>}
                <div className="flex items-center gap-3">
                  <span className="inline-flex w-12 h-12 rounded-2xl items-center justify-center shadow" style={{ background: p.featured ? 'linear-gradient(135deg,#E3C078,#C9973F)' : 'linear-gradient(135deg,#14A3A8,#0E7C86)' }}>
                    {p.months >= 12 ? <Crown className="w-6 h-6 text-white" /> : <CalendarDays className="w-6 h-6 text-white" />}
                  </span>
                  <div className="min-w-0">
                    <div className="font-black text-lg [overflow-wrap:anywhere]">{p.name}</div>
                    <div className="text-xs font-bold text-[var(--muted)]">{p.months === 1 ? 'شهري' : p.months === 12 ? 'سنوي' : `كل ${fmt(p.months)} أشهر`} · {fmt(p.days)} يوم{p.archived ? ' · مؤرشفة' : p.active ? '' : ' · موقوفة'}</div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-end gap-2">
                  <span className="text-4xl font-black num">{fmt(p.price)}</span>
                  <span className="font-extrabold text-[var(--muted)] pb-1">{settings.currency}</span>
                  {p.oldPrice > p.price && <>
                    <span className="font-bold text-[var(--muted)] line-through num pb-1">{fmt(p.oldPrice)}</span>
                    <span className="bg-[var(--rose-soft)] text-[var(--rose)] text-xs font-black rounded-lg px-2 py-1">خصم {fmt(Math.round((1 - p.price / p.oldPrice) * 100))}٪</span>
                  </>}
                </div>
                <ul className="mt-4 space-y-2">
                  {p.features.split('\n').filter(Boolean).map((f) => (
                    <li key={f} className="flex gap-2 font-semibold text-sm leading-6"><CheckCircle2 className="w-5 h-5 text-[var(--teal)] shrink-0" /><span className="[overflow-wrap:anywhere]">{f}</span></li>
                  ))}
                </ul>
                {p.services && <p className="mt-3 text-sm font-bold text-slate-600 [overflow-wrap:anywhere]">الخدمات: {p.services}</p>}
                {p.limits && <p className="mt-1 text-sm font-bold text-[var(--muted)] [overflow-wrap:anywhere]">الحدود: {p.limits}</p>}
                <button disabled={!p.active || !!p.archived} onClick={() => { setCoPlan(p.recId); setTab('checkout'); }} className={`${p.featured ? btnGold : btnTeal} mt-5 w-full`}>
                  <BadgeCheck className="w-5 h-5" /> اشترك الآن
                </button>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button onClick={() => { const { recId, ...rest } = p; setPlanForm(rest); setPlanEditId(recId); }} className={`${smallBtn} bg-[var(--navy)] text-white`}><Pencil className="w-3.5 h-3.5" /> تعديل</button>
                  <button disabled={busy} onClick={() => void planAction(p, 'toggle')} className={`${smallBtn} bg-orange-500 text-white`}>{p.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />} {p.active ? 'إيقاف مؤقت' : 'تفعيل'}</button>
                  <button disabled={busy} onClick={() => setConfirm({ title: 'أرشفة الباقة؟', body: `هتتأرشف «${p.name}» وتختفي من الاشتراك الجديد مع بقاء سجلها التاريخي.`, run: async () => { await planAction(p, 'archive'); } })} className={`${smallBtn} bg-slate-600 text-white`}><Archive className="w-3.5 h-3.5" /> أرشفة</button>
                  <button disabled={busy} onClick={() => setConfirm({ title: 'حذف الباقة؟', body: `حذف «${p.name}» نهائيا — ممنوع لو مرتبطة باشتراكات أو معاملات.`, run: async () => { await planAction(p, 'delete'); } })} className={`${smallBtn} border border-[var(--rose)]/50 text-[var(--rose)]`}><Trash2 className="w-3.5 h-3.5" /> حذف</button>
                </div>
              </div>
            ))}
          </section>

          <section className={`${card} overflow-hidden`}>
            <h2 className="px-5 py-4 font-black text-lg border-b border-[var(--line)]">مقارنة الباقات</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[720px]">
                <thead><tr className="bg-[var(--navy)] text-white">
                  <th className={th}>الباقة</th><th className={th}>المدة</th><th className={th}>قبل الخصم</th><th className={th}>بعد الخصم</th>
                  <th className={th}>التكلفة الشهرية</th><th className={th}>المشتركون</th><th className={th}>الحالة</th>
                </tr></thead>
                <tbody>
                  {plans.map((p) => (
                    <tr key={p.recId} className="border-t border-[var(--line)]">
                      <td className={`${td} font-black`}>{p.name}{p.featured ? ' ⭐' : ''}</td>
                      <td className={td}>{fmt(p.days)} يوم</td>
                      <td className={`${td} num`}>{p.oldPrice ? `${fmt(p.oldPrice)} ج` : '—'}</td>
                      <td className={`${td} font-black num`}>{fmt(p.price)} ج</td>
                      <td className={`${td} num`}>{fmt(p.price / Math.max(1, p.months))} ج / شهر</td>
                      <td className={`${td} num`}>{fmt(allSubs.filter((s) => s.planName === p.name).length)}</td>
                      <td className={td}><Badge text={p.archived ? 'مؤرشفة' : p.active ? 'نشط' : 'موقوف'} kind="plan" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={`${card} p-5 sm:p-6 border-2 border-[var(--gold)]/50`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><Package className="w-6 h-6 text-[var(--gold)]" /> {planEditId ? 'تعديل باقة' : 'إضافة باقة جديدة'} (إدارة الباقات)</h2>
            <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <label className="block"><span className={labelCls}>اسم الباقة *</span>
                <input value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} className={inputCls} /></label>
              <label className="block"><span className={labelCls}>المدة بالأشهر</span>
                <select value={planForm.months} onChange={(e) => { const m = Number(e.target.value); setPlanForm({ ...planForm, months: m, days: m === 12 ? 365 : m * 30 }); }} className={inputCls}>
                  <option value={1}>شهري</option><option value={3}>كل 3 أشهر</option><option value={6}>كل 6 أشهر</option><option value={12}>سنوي</option>
                </select></label>
              <label className="block"><span className={labelCls}>المدة بالأيام (قابلة للتعديل)</span>
                <input type="number" value={planForm.days} onChange={(e) => setPlanForm({ ...planForm, days: Number(e.target.value) })} className={inputCls} dir="ltr" /></label>
              <label className="block"><span className={labelCls}>السعر بعد الخصم (جنيه) *</span>
                <input type="number" value={planForm.price} onChange={(e) => setPlanForm({ ...planForm, price: Number(e.target.value) })} className={inputCls} dir="ltr" /></label>
              <label className="block"><span className={labelCls}>السعر قبل الخصم (جنيه)</span>
                <input type="number" value={planForm.oldPrice} onChange={(e) => setPlanForm({ ...planForm, oldPrice: Number(e.target.value) })} className={inputCls} dir="ltr" /></label>
              <label className="block"><span className={labelCls}>حدود الاستخدام</span>
                <input value={planForm.limits} onChange={(e) => setPlanForm({ ...planForm, limits: e.target.value })} className={inputCls} placeholder="مستخدم واحد…" /></label>
              <label className="block sm:col-span-2"><span className={labelCls}>المميزات (كل ميزة في سطر)</span>
                <textarea value={planForm.features} onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })} rows={4} className={`${inputCls} resize-y`} /></label>
              <label className="block"><span className={labelCls}>الخدمات المتاحة</span>
                <textarea value={planForm.services} onChange={(e) => setPlanForm({ ...planForm, services: e.target.value })} rows={4} className={`${inputCls} resize-y`} /></label>
            </div>
            <div className="mt-4 flex flex-wrap gap-5 font-extrabold text-sm">
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={planForm.active} onChange={(e) => setPlanForm({ ...planForm, active: e.target.checked })} className="w-5 h-5 accent-[#0E7C86]" /> باقة نشطة</label>
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={planForm.featured} onChange={(e) => setPlanForm({ ...planForm, featured: e.target.checked })} className="w-5 h-5 accent-[#C9973F]" /> الأكثر تميزا</label>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button disabled={busy} onClick={() => void savePlan()} className={btnGold}><Save className="w-5 h-5" /> {planEditId ? 'حفظ تعديل الباقة' : 'إضافة الباقة'}</button>
              {planEditId && <button onClick={() => { setPlanForm(emptyPlan); setPlanEditId(null); }} className={btnGhost}>إلغاء التعديل</button>}
            </div>
          </section>
        </div>
      )}

      {/* ================= الدفع ================= */}
      {tab === 'checkout' && (
        <div className="space-y-6">
          <section className={`${card} p-5 sm:p-6 border-2 border-[var(--teal)]/40`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><CreditCard className="w-6 h-6 text-[var(--teal)]" /> إنشاء طلب اشتراك ودفع</h2>
            <div className="mt-4 grid sm:grid-cols-2 gap-3.5">
              <label className="block"><span className={labelCls}>المستخدم *</span>
                <select value={coUser} onChange={(e) => setCoUser(e.target.value)} className={inputCls}>
                  <option value="">اختر المستخدم…</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.value.name} — {u.value.username}</option>)}
                </select></label>
              <label className="block"><span className={labelCls}>الباقة *</span>
                <select value={coPlanObj?.recId || ''} onChange={(e) => setCoPlan(e.target.value)} className={inputCls}>
                  {activePlans.map((p) => <option key={p.recId} value={p.recId}>{p.name} — {fmt(p.price)} ج / {fmt(p.days)} يوم</option>)}
                </select></label>
              <label className="block"><span className={labelCls}>وسيلة الدفع</span>
                <select value={coMethod} onChange={(e) => setCoMethod(e.target.value)} className={inputCls}>
                  {settings.methods.map((m) => <option key={m} value={m}>{METHOD_LABEL[m] || m}</option>)}
                  <option value="cash">{METHOD_LABEL.cash}</option>
                </select></label>
              <label className="block"><span className={labelCls}>رقم / مرجع التحويل {coMethod === 'instapay' ? '*' : ''}</span>
                <input value={coRef} onChange={(e) => setCoRef(e.target.value)} className={inputCls} placeholder="مرجع عملية الدفع…" /></label>
            </div>
            {coPlanObj && (
              <dl className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3.5 text-sm">
                {[
                  ['اسم المستخدم', coUserRec?.value.name || '—'], ['الباقة المختارة', coPlanObj.name],
                  ['مدة الاشتراك', `${fmt(coPlanObj.days)} يوم`], ['العملة', settings.currency],
                  ['السعر الأساسي', `${fmt(coPlanObj.oldPrice || coPlanObj.price)} ج`],
                  ['قيمة الخصم', `${fmt(Math.max(0, (coPlanObj.oldPrice || coPlanObj.price) - coPlanObj.price))} ج`],
                  ['المبلغ النهائي', `${fmt(coPlanObj.price)} ج`], ['رقم الطلب', 'يُنشأ عند التأكيد'],
                ].map(([k, v]) => (
                  <div key={k} className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3">
                    <dt className="font-extrabold text-[var(--muted)]">{k}</dt>
                    <dd className="mt-1 font-black [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="mt-5 grid sm:grid-cols-2 gap-3">
              <div className="bg-[var(--purple-soft)] rounded-2xl px-4 py-3.5">
                <div className="text-xs font-extrabold text-[var(--muted)] flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> رقم إنستاباي للتحويل</div>
                <div className="mt-1 text-2xl font-black num" dir="ltr">{settings.instapayNumber}</div>
              </div>
              <a href={settings.instapayUrl} target="_blank" rel="noopener"
                className="flex items-center justify-center gap-2.5 bg-[var(--purple)] text-white font-extrabold rounded-2xl px-5 py-3.5 hover:brightness-110 transition-all">
                <Smartphone className="w-5 h-5" /> رابط تحويل إنستاباي المباشر
              </a>
            </div>
            <p className="mt-3 text-sm font-semibold text-[var(--muted)] leading-7">
              البطاقات والمحافظ مهيأة للربط ببوابة دفع مصرية من الإعدادات، لكن لا توجد بوابة حقيقية أو Webhook في النسخة المشتركة —
              عشان كده الطلب بيتنشأ «معلق» ولا يُفعّل الاشتراك إلا بعد تأكيد المرجع والمبلغ في قائمة التأكيد تحت.
            </p>
            <button disabled={busy} onClick={() => void createOrder()} className={`${btnTeal} mt-5 text-lg px-8 py-4`}>
              <Receipt className="w-6 h-6" /> تأكيد الاشتراك وإنشاء طلب الدفع
            </button>
            {!users.length && <p className="mt-3 font-bold text-[var(--muted)]">لا يوجد مستخدمون بعد — أنشئ حسابا من «إدارة المستخدمين» ثم ارجع هنا.</p>}
          </section>

          <section className={`${card} overflow-hidden`}>
            <h2 className="px-5 py-4 font-black text-lg border-b border-[var(--line)] flex items-center gap-2.5">
              <ShieldCheck className="w-6 h-6 text-[var(--gold)]" /> تأكيد المدفوعات المعلقة ({fmt(pendingPays.length)})
            </h2>
            {!pendingPays.length ? <p className="px-5 py-8 font-bold text-[var(--muted)]">لا توجد طلبات دفع معلقة.</p> : (
              <ul className="divide-y divide-[var(--line)]">
                {pendingPays.map((p) => {
                  const v = verify[p.recId] || { ref: '', amount: '' };
                  return (
                    <li key={p.recId} className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-black [overflow-wrap:anywhere]">{p.userName} — {p.planName} · {fmt(p.amount)} {settings.currency}</div>
                          <div className="text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">
                            طلب {p.orderNo} · {METHOD_LABEL[p.method] || p.method} · مرجع الطلب: {p.reference || '—'} · {fmtDT(p.createdAt)}
                          </div>
                        </div>
                        <Badge text={PAY_STATUS[p.status]} kind="pay" />
                      </div>
                      <div className="mt-3 grid sm:grid-cols-2 gap-3">
                        <label className="block"><span className={labelCls}>أعد إدخال مرجع التحويل للتأكيد</span>
                          <input value={v.ref} onChange={(e) => setVerify({ ...verify, [p.recId]: { ...v, ref: e.target.value } })} className={inputCls} placeholder={p.reference || 'المرجع'} /></label>
                        <label className="block"><span className={labelCls}>أعد إدخال المبلغ المستلم</span>
                          <input type="number" value={v.amount} onChange={(e) => setVerify({ ...verify, [p.recId]: { ...v, amount: e.target.value } })} className={inputCls} dir="ltr" placeholder={String(p.amount)} /></label>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button disabled={busy} onClick={() => void confirmPayment(p)} className={`${smallBtn} bg-[var(--teal)] text-white px-4 py-2.5 text-sm`}><CheckCircle2 className="w-4 h-4" /> تأكيد الدفع وتفعيل الاشتراك</button>
                        <button disabled={busy} onClick={() => setConfirm({ title: 'اعتبار الدفع فاشلا؟', body: `طلب ${p.orderNo} هيبقى «فاشل» ولن يُفعّل اشتراك.`, run: async () => { await setPayStatus(p, 'failed'); } })} className={`${smallBtn} bg-[var(--rose)] text-white px-4 py-2.5 text-sm`}><Ban className="w-4 h-4" /> فاشل</button>
                        <button disabled={busy} onClick={() => setConfirm({ title: 'إلغاء طلب الدفع؟', body: `طلب ${p.orderNo} هيبقى «ملغي».`, run: async () => { await setPayStatus(p, 'cancelled'); } })} className={`${smallBtn} border border-[var(--line)] bg-white px-4 py-2.5 text-sm`}>إلغاء الطلب</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* ================= حساب المستخدم ================= */}
      {tab === 'account' && (
        <div className="space-y-6">
          <section className={`${card} p-5`}>
            <label className="block max-w-xl"><span className={labelCls}>اختر المستخدم لعرض حسابه</span>
              <select value={accountUser?.id || ''} onChange={(e) => setAccountUserId(e.target.value)} className={inputCls}>
                {users.map((u) => <option key={u.id} value={u.id}>{u.value.name} — {u.value.username}</option>)}
              </select></label>
            {!accountUser && <p className="mt-4 font-bold text-[var(--muted)]">لا يوجد مستخدمون بعد.</p>}
          </section>
          {accountUser && (() => {
            const idx = users.findIndex((u) => u.id === accountUser.id);
            const cur = accountSubs.find((s) => s.eff === 'active' || s.eff === 'near') || accountSubs[0];
            const planObj = plans.find((p) => p.name === cur?.planName);
            return (
              <>
                <section className="rounded-[20px] overflow-hidden border border-[var(--line)] shadow">
                  <div className="px-5 sm:px-7 py-6 flex flex-wrap items-center gap-5" style={{ background: 'linear-gradient(120deg,#082F49,#0E7C86)' }}>
                    <span className="w-20 h-20 rounded-full bg-[var(--gold)] text-[#0F172A] flex items-center justify-center text-3xl font-black shadow-lg shrink-0">
                      {(accountUser.value.name || '؟').trim().charAt(0)}
                    </span>
                    <div className="text-white min-w-0">
                      <div className="font-black text-2xl [overflow-wrap:anywhere]">{accountUser.value.name}</div>
                      <div className="mt-1 font-bold text-white/85 [overflow-wrap:anywhere]">
                        عضوية {memberNoOf(accountUser, idx)} · <span dir="ltr">{accountUser.value.username}</span> · {accountUser.value.mobile}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge text={USER_STATUS[accountUser.value.status] || accountUser.value.status} kind="user" />
                        <span className="bg-white/15 text-white text-xs font-black rounded-lg px-2.5 py-1">تاريخ التسجيل: {(accountUser.value.createdAt || accountUser.created_at).slice(0, 10)}</span>
                      </div>
                    </div>
                  </div>
                </section>
                <div className="grid lg:grid-cols-2 gap-6">
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg">البيانات الشخصية</h2>
                    <dl className="mt-4 grid sm:grid-cols-2 gap-3 text-sm">
                      {[['رقم العضوية', memberNoOf(accountUser, idx)], ['الاسم بالكامل', accountUser.value.name],
                        ['البريد الإلكتروني', accountUser.value.email || (accountUser.value.username.includes('@') ? accountUser.value.username : '—')],
                        ['رقم الهاتف', accountUser.value.mobile], ['اسم المستخدم', accountUser.value.username],
                        ['تاريخ التسجيل', fmtDT(accountUser.value.createdAt || accountUser.created_at)],
                      ].map(([k, v]) => (
                        <div key={k} className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3">
                          <dt className="font-extrabold text-[var(--muted)]">{k}</dt>
                          <dd className="mt-1 font-black [overflow-wrap:anywhere]">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <button onClick={() => setEditUser(accountUser)} className={btnNavy}><Pencil className="w-5 h-5" /> تعديل البيانات</button>
                      <button disabled={busy} onClick={() => void run(async () => {
                        await log('password_reset_request', `طلب إعادة تعيين كلمة سر — ${accountUser.value.name}`, accountUser.value.name, accountUser.value.username);
                        await notify(accountUser.id, accountUser.value.name, 'user', 'password_reset', 'طلب إعادة تعيين كلمة السر', 'تم تسجيل طلبك — تواصل مع الإدارة. لا تُحفظ كلمات سر في النسخة المشتركة.');
                        return 'تم تسجيل طلب إعادة تعيين كلمة السر في السجل والإشعارات. لا توجد كلمة سر محفوظة يمكن تغييرها في النسخة المشتركة.';
                      })} className={btnGhost}><KeyRound className="w-5 h-5" /> تغيير / إعادة تعيين كلمة السر</button>
                    </div>
                  </section>
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg">اشتراكي الحالي</h2>
                    {cur ? (
                      <>
                        <dl className="mt-4 grid sm:grid-cols-2 gap-3 text-sm">
                          {[['الباقة الحالية', cur.planName], ['سعر الاشتراك', `${fmt(cur.amount)} ${settings.currency}`],
                            ['تاريخ البداية', cur.startDate || '—'], ['تاريخ الانتهاء', cur.endDate || '—'],
                            ['الأيام المتبقية', daysLeft(cur.endDate) === null ? '—' : `${fmt(Math.max(0, daysLeft(cur.endDate)!))} يوم`],
                            ['الحالة', SUB_STATUS[cur.eff] || cur.eff],
                          ].map(([k, v]) => (
                            <div key={k} className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3">
                              <dt className="font-extrabold text-[var(--muted)]">{k}</dt>
                              <dd className="mt-1 font-black [overflow-wrap:anywhere]">{v}</dd>
                            </div>
                          ))}
                        </dl>
                        {planObj && <ul className="mt-4 space-y-1.5">
                          {planObj.features.split('\n').filter(Boolean).slice(0, 4).map((f) => (
                            <li key={f} className="flex gap-2 text-sm font-semibold"><CheckCircle2 className="w-4 h-4 text-[var(--teal)] shrink-0 mt-0.5" /><span className="[overflow-wrap:anywhere]">{f}</span></li>
                          ))}
                        </ul>}
                      </>
                    ) : <p className="mt-4 font-bold text-[var(--muted)]">لا يوجد اشتراك بعد.</p>}
                    <div className="mt-5 flex flex-wrap gap-2.5">
                      <button onClick={() => { setCoUser(accountUser.id); setTab('checkout'); }} className={btnTeal}><RefreshCw className="w-5 h-5" /> تجديد الاشتراك</button>
                      <button onClick={() => { setCoUser(accountUser.id); const y = activePlans.find((p) => p.months === 12); if (y) setCoPlan(y.recId); setTab('checkout'); }} className={btnGold}><Crown className="w-5 h-5" /> ترقية للسنوية</button>
                    </div>
                  </section>
                </div>
                <UsageWallet
                  user={{
                    id: accountUser.id, name: accountUser.value.name,
                    username: accountUser.value.username, email: accountUser.value.email || '',
                  }}
                  instapayNumber={settings.instapayNumber} />
                <section className={`${card} overflow-hidden`}>
                  <h2 className="px-5 py-4 font-black text-lg border-b border-[var(--line)]">سجل الاشتراكات</h2>
                  <div className="overflow-x-auto"><table className="w-full text-sm min-w-[720px]">
                    <thead><tr className="bg-[var(--navy)] text-white"><th className={th}>رقم الاشتراك</th><th className={th}>الباقة</th><th className={th}>البداية</th><th className={th}>الانتهاء</th><th className={th}>القيمة</th><th className={th}>الحالة</th></tr></thead>
                    <tbody>{accountSubs.map((s) => (
                      <tr key={s.recId} className="border-t border-[var(--line)]">
                        <td className={`${td} num`}>{s.recId.slice(0, 10)}</td><td className={`${td} font-black`}>{s.planName}</td>
                        <td className={`${td} num`}>{s.startDate || '—'}</td><td className={`${td} num`}>{s.endDate || '—'}</td>
                        <td className={`${td} num font-black`}>{fmt(s.amount)} ج</td><td className={td}><Badge text={SUB_STATUS[s.eff] || s.eff} kind="sub" /></td>
                      </tr>))}
                      {!accountSubs.length && <tr><td colSpan={6} className="px-5 py-8 text-center font-bold text-[var(--muted)]">لا توجد اشتراكات.</td></tr>}
                    </tbody></table></div>
                </section>
                <section className={`${card} overflow-hidden`}>
                  <h2 className="px-5 py-4 font-black text-lg border-b border-[var(--line)]">سجل المدفوعات</h2>
                  <div className="overflow-x-auto"><table className="w-full text-sm min-w-[860px]">
                    <thead><tr className="bg-[var(--teal)] text-white"><th className={th}>رقم العملية / الطلب</th><th className={th}>المبلغ</th><th className={th}>التاريخ</th><th className={th}>الوسيلة</th><th className={th}>الباقة</th><th className={th}>الحالة</th><th className={th}>المرجع</th><th className={th}>إيصال</th></tr></thead>
                    <tbody>{accountPays.map((p) => (
                      <tr key={p.recId} className="border-t border-[var(--line)]">
                        <td className={`${td} num`}>{p.orderNo}</td><td className={`${td} num font-black`}>{fmt(p.amount)} ج</td>
                        <td className={`${td} num`}>{fmtDT(p.confirmedAt || p.createdAt)}</td>
                        <td className={td}>{METHOD_LABEL[p.method] || p.method}</td><td className={td}>{p.planName}</td>
                        <td className={td}><Badge text={p.type === 'refund' ? 'استرداد' : PAY_STATUS[p.status] || p.status} kind="pay" /></td>
                        <td className={`${td} [overflow-wrap:anywhere]`}>{p.reference || '—'}</td>
                        <td className={td}><button onClick={() => void downloadPdf('إيصال دفع', [
                          `رقم الطلب: ${p.orderNo}`, `المستخدم: ${p.userName} (${p.username})`, `الباقة: ${p.planName}`,
                          `المبلغ: ${fmt(p.amount)} ${settings.currency}`, `الخصم: ${fmt(p.discount)}`, `الوسيلة: ${METHOD_LABEL[p.method] || p.method}`,
                          `الحالة: ${PAY_STATUS[p.status] || p.status}`, `مرجع الدفع: ${p.reference || '—'}`,
                          `التاريخ: ${fmtDT(p.confirmedAt || p.createdAt)}`,
                        ], 'tarteebk-receipt.pdf')} className={`${smallBtn} bg-[var(--navy)] text-white`}><Download className="w-3.5 h-3.5" /> تحميل إيصال</button></td>
                      </tr>))}
                      {!accountPays.length && <tr><td colSpan={8} className="px-5 py-8 text-center font-bold text-[var(--muted)]">لا توجد مدفوعات.</td></tr>}
                    </tbody></table></div>
                </section>
                <section className={`${card} p-5`}>
                  <h2 className="font-black text-lg flex items-center gap-2.5"><Bell className="w-6 h-6 text-[var(--gold)]" /> إشعاراتي</h2>
                  <ul className="mt-3 space-y-2">
                    {accountNotifs.slice(0, 8).map((n) => (
                      <li key={n.id} className="bg-slate-50 rounded-xl px-4 py-3 text-sm">
                        <span className="font-black [overflow-wrap:anywhere]">{n.value.title}</span>
                        <span className="block font-semibold text-slate-600 [overflow-wrap:anywhere]">{n.value.body}</span>
                        <span className="text-xs font-bold text-[var(--muted)] num">{fmtDT(n.value.createdAt)}</span>
                      </li>
                    ))}
                    {!accountNotifs.length && <li className="font-bold text-[var(--muted)]">لا توجد إشعارات.</li>}
                  </ul>
                </section>
              </>
            );
          })()}
        </div>
      )}

      {/* ================= المستخدمون ================= */}
      {tab === 'users' && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Kpi icon={Users} label="إجمالي المستخدمين" value={fmt(users.length)} tone="navy" />
            <Kpi icon={UserCheck} label="جدد اليوم" value={fmt(users.filter((u) => inPeriod(u.value.createdAt || u.created_at, 'day')).length)} />
            <Kpi icon={CalendarDays} label="جدد هذا الشهر" value={fmt(users.filter((u) => inPeriod(u.value.createdAt || u.created_at, 'month')).length)} tone="gold" />
            <Kpi icon={BadgeCheck} label="النشطون" value={fmt(users.filter((u) => u.value.status === 'active').length)} tone="purple" />
            <Kpi icon={UserX} label="الحسابات الموقوفة" value={fmt(users.filter((u) => u.value.status === 'suspended' || u.value.status === 'disabled').length)} tone="rose" />
          </section>

          <section className={`${card} p-5 sm:p-6 border-2 border-[var(--gold)]/50`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><UserCheck className="w-6 h-6 text-[var(--gold)]" /> إنشاء حساب جديد</h2>
            <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <label className="block"><span className={labelCls}>الاسم بالكامل *</span>
                <input value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} className={inputCls} /></label>
              <label className="block"><span className={labelCls}>البريد الإلكتروني *</span>
                <input value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} className={inputCls} dir="ltr" placeholder="name@example.com" /></label>
              <label className="block"><span className={labelCls}>اسم المستخدم (اختياري)</span>
                <input value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} className={inputCls} dir="ltr" /></label>
              <label className="block"><span className={labelCls}>رقم الهاتف *</span>
                <input value={userForm.mobile} onChange={(e) => setUserForm({ ...userForm, mobile: e.target.value })} className={inputCls} dir="ltr" inputMode="tel" /></label>
              <label className="block"><span className={labelCls}>الباقة المبدئية</span>
                <select value={userForm.plan} onChange={(e) => setUserForm({ ...userForm, plan: e.target.value })} className={inputCls}>
                  <option value="monthly">شهرية — 50 ج</option><option value="yearly">سنوية — 300 ج</option>
                </select></label>
              <label className="flex items-center gap-2.5 font-extrabold text-sm cursor-pointer pt-7">
                <input type="checkbox" checked={userForm.agree} onChange={(e) => setUserForm({ ...userForm, agree: e.target.checked })} className="w-5 h-5 accent-[#0E7C86] shrink-0" />
                أوافق على الشروط والأحكام
              </label>
            </div>
            <p className="mt-3 text-sm font-semibold text-[var(--muted)]">رقم العضوية وتاريخ التسجيل بيتولدوا تلقائيا. لا تُحفظ كلمات سر في النسخة المشتركة.</p>
            <button disabled={busy} onClick={() => void createUser()} className={`${btnGold} mt-4`}><UserCheck className="w-5 h-5" /> إنشاء الحساب والانتقال للدفع</button>
          </section>

          <section className={`${card} overflow-hidden`}>
            <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
              <h2 className="font-black text-lg">جدول المستخدمين ({fmt(filteredUsers.length)})</h2>
              <button onClick={() => downloadExcel('المستخدمون', ['العضوية', 'الاسم', 'البريد / اليوزر', 'الهاتف', 'التسجيل', 'الباقة', 'حالة الاشتراك', 'الانتهاء', 'حالة الحساب'],
                filteredUsers.map((u) => [u.value.memberNo || '', u.value.name, u.value.email || u.value.username, u.value.mobile,
                  (u.value.createdAt || u.created_at).slice(0, 10), u.value.plan === 'yearly' ? 'سنوية' : 'شهرية',
                  USER_STATUS[u.value.status] || u.value.status, u.value.endDate || '', USER_STATUS[u.value.status] || u.value.status]))}
                className={`${smallBtn} bg-[var(--teal)] text-white px-4 py-2.5 text-sm ms-auto`}><Download className="w-4 h-4" /> تصدير Excel</button>
            </div>
            <div className="px-5 py-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 border-b border-[var(--line)]">
              <label className="block"><span className={labelCls}>بحث بالاسم / البريد / الهاتف / العضوية</span>
                <span className="relative block"><Search className="w-5 h-5 absolute start-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                  <input value={qUsers} onChange={(e) => setQUsers(e.target.value)} className={`${inputCls} ps-10`} placeholder="ابحث…" /></span></label>
              <label className="block"><span className={labelCls}>حالة الحساب / الاشتراك</span>
                <select value={fUserStatus} onChange={(e) => setFUserStatus(e.target.value)} className={inputCls}>
                  <option value="">الكل</option>{Object.entries(USER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></label>
              <label className="block"><span className={labelCls}>نوع الباقة</span>
                <select value={fUserPlan} onChange={(e) => setFUserPlan(e.target.value)} className={inputCls}>
                  <option value="">الكل</option><option value="monthly">شهرية</option><option value="yearly">سنوية</option>
                </select></label>
              <label className="block"><span className={labelCls}>مسجل من تاريخ</span>
                <input type="date" value={fUserFrom} onChange={(e) => setFUserFrom(e.target.value)} className={inputCls} /></label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[1180px]">
                <thead><tr className="bg-[var(--navy)] text-white">
                  <th className={th}>رقم المستخدم</th><th className={th}>الاسم</th><th className={th}>البريد الإلكتروني</th><th className={th}>الهاتف</th>
                  <th className={th}>تاريخ التسجيل</th><th className={th}>نوع الاشتراك</th><th className={th}>حالة الاشتراك</th>
                  <th className={th}>انتهاء الاشتراك</th><th className={th}>حالة الحساب</th><th className={th}>الإجراءات</th>
                </tr></thead>
                <tbody>
                  {usersPaged.slice.map((u) => {
                    const idx = users.findIndex((x) => x.id === u.id);
                    const s = allSubs.find((x) => x.userId === u.id && (x.eff === 'active' || x.eff === 'near')) || allSubs.find((x) => x.userId === u.id);
                    return (
                      <tr key={u.id} className="border-t border-[var(--line)] hover:bg-slate-50">
                        <td className={`${td} num font-black`}>{memberNoOf(u, idx)}</td>
                        <td className={`${td} font-black [overflow-wrap:anywhere] min-w-[140px]`}>{u.value.name}<span className="block text-xs text-[var(--muted)]" dir="ltr">@{u.value.username}</span></td>
                        <td className={`${td} [overflow-wrap:anywhere]`} dir="ltr">{u.value.email || (u.value.username.includes('@') ? u.value.username : '—')}</td>
                        <td className={`${td} num`} dir="ltr">{u.value.mobile}</td>
                        <td className={`${td} num`}>{(u.value.createdAt || u.created_at).slice(0, 10)}</td>
                        <td className={td}>{s?.planName || (u.value.plan === 'yearly' ? 'الباقة السنوية' : 'الباقة الشهرية')}</td>
                        <td className={td}><Badge text={s ? SUB_STATUS[s.eff] || s.eff : '—'} kind="sub" /></td>
                        <td className={`${td} num`}>{s?.endDate || u.value.endDate || '—'}</td>
                        <td className={td}><Badge text={USER_STATUS[u.value.status] || u.value.status} kind="user" /></td>
                        <td className={td}>
                          <div className="flex flex-wrap gap-1.5 min-w-[330px]">
                            <button onClick={() => { setAccountUserId(u.id); setTab('account'); }} className={`${smallBtn} bg-[var(--navy)] text-white`}><Eye className="w-3.5 h-3.5" /> مشاهدة</button>
                            <button onClick={() => setEditUser(u)} className={`${smallBtn} bg-slate-600 text-white`}><Pencil className="w-3.5 h-3.5" /> تعديل</button>
                            {u.value.status !== 'suspended'
                              ? <button disabled={busy} onClick={() => void patchUser(u, { status: 'suspended' }, 'user_suspend', `إيقاف حساب ${u.value.name}`)} className={`${smallBtn} bg-orange-500 text-white`}><Pause className="w-3.5 h-3.5" /> إيقاف</button>
                              : <button disabled={busy} onClick={() => void patchUser(u, { status: 'active' }, 'user_activate', `إعادة تفعيل حساب ${u.value.name}`)} className={`${smallBtn} bg-emerald-600 text-white`}><Play className="w-3.5 h-3.5" /> تفعيل</button>}
                            <button onClick={() => { setCoUser(u.id); setTab('checkout'); }} className={`${smallBtn} bg-[var(--teal)] text-white`}><CalendarPlus className="w-3.5 h-3.5" /> اشتراك / دفع</button>
                            <button onClick={() => { setNotifyForm({ userId: u.id, title: '', body: '' }); setTab('notifs'); }} className={`${smallBtn} bg-[var(--gold)] text-[#0F172A]`}><Send className="w-3.5 h-3.5" /> إشعار</button>
                            <button disabled={busy} onClick={() => void run(async () => {
                              await log('password_reset_request', `إعادة تعيين كلمة سر (طلب مسجل) — ${u.value.name}`, u.value.name, u.value.username);
                              await notify(u.id, u.value.name, 'user', 'password_reset', 'تم تسجيل إعادة تعيين كلمة السر', 'تواصل مع الإدارة لإتمامها — لا تُحفظ كلمات سر في النسخة المشتركة.');
                              return `تم تسجيل إعادة تعيين كلمة سر ${u.value.name} في السجل وإشعاره.`;
                            })} className={`${smallBtn} bg-[var(--purple)] text-white`}><KeyRound className="w-3.5 h-3.5" /> باسورد</button>
                            <button disabled={busy} onClick={() => setConfirm({
                              title: 'حذف الحساب؟', body: `حذف حساب ${u.value.name} نهائيا من المستخدمين. اشتراكاته ومدفوعاته التاريخية هتفضل في السجلات.`,
                              run: async () => { await run(async () => { await deleteRec('subscribers', u.id); await log('user_delete', `حذف حساب ${u.value.name}`, u.value.name, u.value.username); return `تم حذف حساب ${u.value.name}.`; }); },
                            })} className={`${smallBtn} border border-[var(--rose)]/50 text-[var(--rose)]`}><Trash2 className="w-3.5 h-3.5" /> حذف</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!filteredUsers.length && <tr><td colSpan={10} className="px-5 py-10 text-center font-bold text-[var(--muted)]">لا يوجد مستخدمون مطابقون.</td></tr>}
                </tbody>
              </table>
            </div>
            <Pager page={usersPaged.page} pages={usersPaged.pages} onPage={usersPaged.setPage} />
          </section>
        </div>
      )}

      {/* ================= الاشتراكات ================= */}
      {tab === 'subs' && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <Kpi icon={ListChecks} label="إجمالي الاشتراكات" value={fmt(allSubs.length)} tone="navy" />
            <Kpi icon={BadgeCheck} label="النشطة" value={fmt(allSubs.filter((s) => s.eff === 'active').length)} />
            <Kpi icon={Clock} label="قاربت على الانتهاء" value={fmt(allSubs.filter((s) => s.eff === 'near').length)} tone="gold" />
            <Kpi icon={UserX} label="المنتهية" value={fmt(allSubs.filter((s) => s.eff === 'expired').length)} tone="rose" />
            <Kpi icon={Receipt} label="في انتظار الدفع" value={fmt(allSubs.filter((s) => s.eff === 'waiting').length)} tone="purple" />
            <Kpi icon={Ban} label="الملغاة / الموقوفة" value={fmt(allSubs.filter((s) => s.eff === 'cancelled' || s.eff === 'suspended').length)} />
          </section>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => setSubModal({ kind: 'manual', days: '30', planId: activePlans[0]?.recId || '', note: '', userId: users[0]?.id || '' })} className={btnTeal}><Plus className="w-5 h-5" /> إضافة اشتراك يدوي / إداري</button>
            <button disabled={busy} onClick={() => void expiryAlerts()} className={btnGold}><Bell className="w-5 h-5" /> إرسال تنبيهات قرب الانتهاء والانتهاء</button>
            <button onClick={() => downloadExcel('الاشتراكات', ['الرقم', 'المستخدم', 'العضوية', 'الباقة', 'القيمة', 'البداية', 'النهاية', 'المتبقي', 'الحالة', 'طريقة الدفع'],
              filteredSubs.map((s) => [s.recId.slice(0, 10), s.userName, s.memberNo, s.planName, s.amount, s.startDate, s.endDate,
                daysLeft(s.endDate) ?? '', SUB_STATUS[s.eff] || s.eff, METHOD_LABEL[s.method] || s.method]))} className={btnGhost}>
              <Download className="w-5 h-5" /> تصدير Excel</button>
          </div>
          <section className={`${card} overflow-hidden`}>
            <div className="px-5 py-4 grid sm:grid-cols-2 gap-3 border-b border-[var(--line)]">
              <label className="block"><span className={labelCls}>بحث بالمستخدم / العضوية / الباقة</span>
                <input value={qSubs} onChange={(e) => setQSubs(e.target.value)} className={inputCls} placeholder="ابحث…" /></label>
              <label className="block"><span className={labelCls}>حالة الاشتراك</span>
                <select value={fSubStatus} onChange={(e) => setFSubStatus(e.target.value)} className={inputCls}>
                  <option value="">الكل</option>{Object.entries(SUB_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[1240px]">
                <thead><tr className="bg-[var(--navy)] text-white">
                  <th className={th}>رقم الاشتراك</th><th className={th}>المستخدم</th><th className={th}>العضوية</th><th className={th}>الباقة</th>
                  <th className={th}>القيمة</th><th className={th}>البداية</th><th className={th}>النهاية</th><th className={th}>المتبقي</th>
                  <th className={th}>الحالة</th><th className={th}>طريقة الدفع</th><th className={th}>الإجراءات</th>
                </tr></thead>
                <tbody>
                  {subsPaged.slice.map((s) => (
                    <tr key={s.recId} className="border-t border-[var(--line)] hover:bg-slate-50">
                      <td className={`${td} num`}>{s.recId.slice(0, 10)}</td>
                      <td className={`${td} font-black [overflow-wrap:anywhere] min-w-[140px]`}>{s.userName}<span className="block text-xs text-[var(--muted)]" dir="ltr">@{s.username}</span></td>
                      <td className={`${td} num`}>{s.memberNo || '—'}</td>
                      <td className={td}>{s.planName}</td>
                      <td className={`${td} num font-black`}>{fmt(s.amount)} ج</td>
                      <td className={`${td} num`}>{s.startDate || '—'}</td>
                      <td className={`${td} num`}>{s.endDate || '—'}</td>
                      <td className={`${td} num`}>{daysLeft(s.endDate) === null ? '—' : `${fmt(daysLeft(s.endDate)!)} يوم`}</td>
                      <td className={td}><Badge text={SUB_STATUS[s.eff] || s.eff} kind="sub" /></td>
                      <td className={td}>{METHOD_LABEL[s.method] || s.method}</td>
                      <td className={td}><div className="flex flex-wrap gap-1.5 min-w-[360px]">
                        <button onClick={() => setDetail({ title: `تفاصيل اشتراك ${s.userName}`, lines: [
                          `رقم الاشتراك: ${s.recId}`, `العضوية: ${s.memberNo || '—'}`, `الباقة: ${s.planName} — ${fmt(s.amount)} ${settings.currency}`,
                          `الفترة: ${s.startDate || '—'} ← ${s.endDate || '—'} (${fmt(s.days)} يوم)`,
                          `الحالة: ${SUB_STATUS[s.eff] || s.eff}`, `طريقة الدفع: ${METHOD_LABEL[s.method] || s.method}`,
                          `ملاحظة: ${s.note || '—'}`, `أُنشئ: ${fmtDT(s.createdAt)} · آخر تحديث: ${fmtDT(s.updatedAt)}`,
                        ] })} className={`${smallBtn} bg-[var(--navy)] text-white`}><Eye className="w-3.5 h-3.5" /> تفاصيل</button>
                        <button onClick={() => { setCoUser(s.userId); setTab('checkout'); }} className={`${smallBtn} bg-[var(--teal)] text-white`}><RefreshCw className="w-3.5 h-3.5" /> تجديد بدفع</button>
                        <button onClick={() => setSubModal({ kind: 'extend', sub: s, days: '30', planId: '', note: '', userId: s.userId })} className={`${smallBtn} bg-[var(--gold)] text-[#0F172A]`}><CalendarPlus className="w-3.5 h-3.5" /> تمديد</button>
                        <button onClick={() => setSubModal({ kind: 'change', sub: s, days: '', planId: activePlans[0]?.recId || '', note: '', userId: s.userId })} className={`${smallBtn} bg-[var(--purple)] text-white`}>تغيير باقة</button>
                        {s.eff !== 'suspended' && <button disabled={busy} onClick={() => void subAction(s, 'suspend')} className={`${smallBtn} bg-orange-500 text-white`}><Pause className="w-3.5 h-3.5" /> إيقاف</button>}
                        {(s.eff === 'suspended' || s.eff === 'cancelled') && <button disabled={busy} onClick={() => void subAction(s, 'reactivate')} className={`${smallBtn} bg-emerald-600 text-white`}><Play className="w-3.5 h-3.5" /> إعادة تفعيل</button>}
                        {s.eff !== 'cancelled' && <button disabled={busy} onClick={() => setConfirm({ title: 'إلغاء الاشتراك؟', body: `إلغاء اشتراك ${s.userName} في ${s.planName} مع بقاء سجله التاريخي.`, run: async () => { await subAction(s, 'cancel'); } })} className={`${smallBtn} bg-[var(--rose)] text-white`}><Ban className="w-3.5 h-3.5" /> إلغاء</button>}
                        <button onClick={() => setSubModal({ kind: 'note', sub: s, days: '', planId: '', note: s.note || '', userId: s.userId })} className={`${smallBtn} border border-[var(--line)] bg-white`}><FileText className="w-3.5 h-3.5" /> ملاحظة</button>
                      </div></td>
                    </tr>
                  ))}
                  {!filteredSubs.length && <tr><td colSpan={11} className="px-5 py-10 text-center font-bold text-[var(--muted)]">لا توجد اشتراكات مطابقة.</td></tr>}
                </tbody>
              </table>
            </div>
            <Pager page={subsPaged.page} pages={subsPaged.pages} onPage={subsPaged.setPage} />
          </section>
        </div>
      )}

      {/* ================= المدفوعات والإيرادات ================= */}
      {tab === 'payments' && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi icon={Wallet} label="إجمالي المدفوعات الناجحة (مبيعات)" value={`${fmt(gross)} ج`} sub={`صافي بعد الاسترداد والرسوم: ${fmt(net)} ج`} tone="navy" />
            <Kpi icon={CalendarDays} label="إيرادات اليوم / الشهر" value={`${fmt(revenueIn('day'))} / ${fmt(revenueIn('month'))}`} sub={`السنة: ${fmt(revenueIn('year'))} ج`} />
            <Kpi icon={CheckCircle2} label="عمليات ناجحة / فاشلة / معلقة" value={`${fmt(successPays.length)} / ${fmt(allPays.filter((p) => p.status === 'failed').length)} / ${fmt(allPays.filter((p) => p.status === 'pending').length)}`} sub="الفاشل والمعلق لا يُحسب إيرادا" tone="gold" />
            <Kpi icon={CircleDollarSign} label="المسترد / رسوم البوابة" value={`${fmt(refundTotal)} / ${fmt(fees)}`} sub={`رسوم تقديرية ${settings.feePercent}٪ للبطاقات والمحافظ`} tone="rose" />
          </section>
          <section className={`${card} p-5`}>
            <h2 className="font-black text-lg">فصل الحسابات</h2>
            <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
              {[['إجمالي المبيعات', gross], ['المبالغ المستردة', -refundTotal], ['رسوم بوابة الدفع', -fees], ['صافي الإيرادات', net]].map(([k, v]) => (
                <div key={String(k)} className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3">
                  <div className="font-extrabold text-[var(--muted)]">{k}</div>
                  <div className="mt-1 text-xl font-black num">{fmt(Number(v))} ج</div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {[['day', 'اليوم'], ['week', 'الأسبوع'], ['month', 'الشهر'], ['year', 'السنة'], ['', 'كل الفترة']].map(([k, label]) => (
                <button key={label} onClick={() => setPayPeriod(k)}
                  className={`${smallBtn} px-4 py-2.5 text-sm ${payPeriod === k ? 'bg-[var(--navy)] text-white' : 'border border-[var(--line)] bg-white'}`}>{label}</button>
              ))}
              <span className="text-sm font-extrabold self-center">إجمالي المعروض الناجح: {fmt(filteredPays.filter((p) => p.type !== 'refund' && ['success', 'refunded_full', 'refunded_partial'].includes(p.status)).reduce((a, p) => a + p.amount, 0))} ج</span>
            </div>
          </section>
          <UsageAdmin />
          <section className={`${card} overflow-hidden`}>
            <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
              <h2 className="font-black text-lg">جدول مدفوعات الاشتراكات ({fmt(filteredPays.length)})</h2>
              <span className="ms-auto flex flex-wrap gap-2">
                <button onClick={() => downloadExcel('المدفوعات والإيرادات', ['العملية', 'الطلب', 'المستخدم', 'البريد', 'الهاتف', 'الباقة', 'المبلغ', 'الخصم', 'العملة', 'الوسيلة', 'التاريخ', 'الحالة', 'المرجع'],
                  filteredPays.map((p) => [p.recId.slice(0, 10), p.orderNo, p.userName, p.email, p.phone, p.planName, p.amount, p.discount, p.currency,
                    METHOD_LABEL[p.method] || p.method, fmtDT(p.confirmedAt || p.createdAt), p.type === 'refund' ? 'استرداد' : PAY_STATUS[p.status] || p.status, p.reference]))}
                  className={`${smallBtn} bg-[var(--teal)] text-white px-4 py-2.5 text-sm`}><Download className="w-4 h-4" /> تصدير Excel</button>
                <button onClick={() => void downloadPdf('تقرير المدفوعات والإيرادات', [
                  `إجمالي المبيعات: ${fmt(gross)} ج · المسترد: ${fmt(refundTotal)} ج · الرسوم: ${fmt(fees)} ج · الصافي: ${fmt(net)} ج`,
                  `إيرادات اليوم ${fmt(revenueIn('day'))} · الشهر ${fmt(revenueIn('month'))} · السنة ${fmt(revenueIn('year'))}`,
                  ...filteredPays.slice(0, 60).map((p) => `${p.orderNo} — ${p.userName} — ${p.planName} — ${fmt(p.amount)} ج — ${METHOD_LABEL[p.method] || p.method} — ${p.type === 'refund' ? 'استرداد' : PAY_STATUS[p.status] || p.status} — مرجع ${p.reference || '—'} — ${fmtDT(p.confirmedAt || p.createdAt)}`),
                ], 'tarteebk-payments.pdf')} className={`${smallBtn} bg-[var(--navy)] text-white px-4 py-2.5 text-sm`}><FileText className="w-4 h-4" /> تقرير PDF</button>
              </span>
            </div>
            <div className="px-5 py-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3 border-b border-[var(--line)]">
              <label className="block"><span className={labelCls}>بحث برقم العملية / المستخدم / البريد / الهاتف / المرجع</span>
                <input value={qPays} onChange={(e) => setQPays(e.target.value)} className={inputCls} placeholder="ابحث…" /></label>
              <label className="block"><span className={labelCls}>حالة الدفع</span>
                <select value={fPayStatus} onChange={(e) => setFPayStatus(e.target.value)} className={inputCls}>
                  <option value="">الكل</option>{Object.entries(PAY_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></label>
              <label className="block"><span className={labelCls}>الباقة</span>
                <select value={fPayPlan} onChange={(e) => setFPayPlan(e.target.value)} className={inputCls}>
                  <option value="">الكل</option>{[...new Set(allPays.map((p) => p.planName))].map((n) => <option key={n} value={n}>{n}</option>)}
                </select></label>
              <label className="block"><span className={labelCls}>وسيلة الدفع</span>
                <select value={fPayMethod} onChange={(e) => setFPayMethod(e.target.value)} className={inputCls}>
                  <option value="">الكل</option>{Object.entries(METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></label>
              <label className="block"><span className={labelCls}>فترة مخصصة — من</span>
                <input type="date" value={payFrom} onChange={(e) => setPayFrom(e.target.value)} className={inputCls} /></label>
              <label className="block"><span className={labelCls}>إلى</span>
                <input type="date" value={payTo} onChange={(e) => setPayTo(e.target.value)} className={inputCls} /></label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[1320px]">
                <thead><tr className="bg-[var(--navy)] text-white">
                  <th className={th}>رقم العملية</th><th className={th}>رقم الطلب</th><th className={th}>المستخدم</th><th className={th}>البريد</th>
                  <th className={th}>الهاتف</th><th className={th}>الباقة</th><th className={th}>المبلغ</th><th className={th}>الخصم</th>
                  <th className={th}>العملة</th><th className={th}>الوسيلة</th><th className={th}>تاريخ الدفع</th><th className={th}>الحالة</th>
                  <th className={th}>مرجع البوابة</th><th className={th}>إجراءات</th>
                </tr></thead>
                <tbody>
                  {paysPaged.slice.map((p) => (
                    <tr key={p.recId} className="border-t border-[var(--line)] hover:bg-slate-50">
                      <td className={`${td} num`}>{p.recId.slice(0, 10)}</td>
                      <td className={`${td} num font-black`}>{p.orderNo}</td>
                      <td className={`${td} font-black [overflow-wrap:anywhere] min-w-[130px]`}>{p.userName}</td>
                      <td className={`${td} [overflow-wrap:anywhere]`} dir="ltr">{p.email || '—'}</td>
                      <td className={`${td} num`} dir="ltr">{p.phone || '—'}</td>
                      <td className={td}>{p.planName}</td>
                      <td className={`${td} num font-black`}>{fmt(p.amount)} ج</td>
                      <td className={`${td} num`}>{fmt(p.discount)} ج</td>
                      <td className={td}>{p.currency}</td>
                      <td className={td}>{METHOD_LABEL[p.method] || p.method}</td>
                      <td className={`${td} num whitespace-nowrap`}>{fmtDT(p.confirmedAt || p.createdAt)}</td>
                      <td className={td}><Badge text={p.type === 'refund' ? `استرداد من ${p.refundOf}` : PAY_STATUS[p.status] || p.status} kind="pay" /></td>
                      <td className={`${td} [overflow-wrap:anywhere]`}>{p.reference || '—'}</td>
                      <td className={td}><div className="flex flex-wrap gap-1.5 min-w-[220px]">
                        <button onClick={() => setDetail({ title: `تفاصيل عملية ${p.orderNo}`, lines: [
                          `المستخدم: ${p.userName} (${p.username})`, `البريد: ${p.email || '—'} · الهاتف: ${p.phone || '—'}`,
                          `الاشتراك: ${p.planName} — ${fmt(p.days)} يوم`, `الأساسي: ${fmt(p.baseAmount)} · الخصم: ${fmt(p.discount)} · المدفوع: ${fmt(p.amount)} ${p.currency}`,
                          `رسوم البوابة: ${fmt(p.fee)} · المسترد من العملية: ${fmt(p.refundAmount || 0)}`,
                          `الوسيلة: ${METHOD_LABEL[p.method] || p.method} · المرجع: ${p.reference || '—'}`,
                          `إنشاء الطلب: ${fmtDT(p.createdAt)} · تأكيد الدفع: ${fmtDT(p.confirmedAt)}`,
                          `الحالة: ${p.type === 'refund' ? `استرداد مرتبط بـ${p.refundOf}` : PAY_STATUS[p.status] || p.status}`,
                          `ملاحظة: ${p.note || '—'}`,
                        ] })} className={`${smallBtn} bg-[var(--navy)] text-white`}><Eye className="w-3.5 h-3.5" /> تفاصيل</button>
                        {p.status === 'pending' && !p.legacy && <button onClick={() => setTab('checkout')} className={`${smallBtn} bg-[var(--teal)] text-white`}><ShieldCheck className="w-3.5 h-3.5" /> تأكيد</button>}
                        {['success', 'refunded_partial'].includes(p.status) && p.type !== 'refund' && !p.legacy && (
                          <button onClick={() => { setRefundTarget(p); setRefundAmount(String(p.amount - allPays.filter((x) => x.type === 'refund' && x.refundOf === p.orderNo).reduce((a, x) => a + x.amount, 0))); }}
                            className={`${smallBtn} bg-[var(--rose)] text-white`}><CircleDollarSign className="w-3.5 h-3.5" /> استرداد</button>
                        )}
                      </div></td>
                    </tr>
                  ))}
                  {!filteredPays.length && <tr><td colSpan={14} className="px-5 py-10 text-center font-bold text-[var(--muted)]">لا توجد مدفوعات مطابقة.</td></tr>}
                </tbody>
              </table>
            </div>
            <Pager page={paysPaged.page} pages={paysPaged.pages} onPage={paysPaged.setPage} />
          </section>
        </div>
      )}

      {/* ================= السوبر أدمن ================= */}
      {tab === 'super' && (
        <div className="space-y-6">
          <section className="rounded-[20px] overflow-hidden border border-[var(--line)] shadow">
            <div className="px-5 sm:px-7 py-6 flex flex-wrap items-center gap-5" style={{ background: 'linear-gradient(120deg,#082F49,#0B4A5E 55%,#C9973F)' }}>
              <span className="w-20 h-20 rounded-full bg-white text-[var(--navy)] flex items-center justify-center shadow-lg shrink-0"><Crown className="w-10 h-10" /></span>
              <div className="text-white min-w-0">
                <div className="font-black text-2xl">المسؤول الرسمي — Super Admin</div>
                <div className="mt-1 font-bold text-white/90 [overflow-wrap:anywhere]" dir="ltr">{SUPER_EMAIL}</div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs font-black">
                  <span className="bg-white/20 rounded-lg px-3 py-1.5">صلاحيات كاملة</span>
                  <span className="bg-white/20 rounded-lg px-3 py-1.5">لا يُنشأ من التسجيل العادي</span>
                  <span className="bg-white/20 rounded-lg px-3 py-1.5">الفرعيون لا يغيّرونه ولا يحذفونه</span>
                </div>
              </div>
            </div>
          </section>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi icon={Users} label="كل المستخدمين" value={fmt(users.length)} tone="navy" />
            <Kpi icon={BadgeCheck} label="اشتراكات نشطة" value={fmt(allSubs.filter((s) => s.eff === 'active' || s.eff === 'near').length)} />
            <Kpi icon={Wallet} label="صافي الإيرادات" value={`${fmt(net)} ج`} tone="gold" />
            <Kpi icon={ShieldCheck} label="مسؤولون فرعيون" value={fmt(admins.length)} tone="purple" />
          </section>
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg">صلاحيات السوبر أدمن</h2>
            <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {['مشاهدة جميع بيانات الموقع', 'إدارة جميع المستخدمين', 'إدارة جميع الاشتراكات', 'مشاهدة جميع المدفوعات',
                'مشاهدة إجمالي الإيرادات', 'إضافة وتعديل وحذف الباقات', 'إدارة المسؤولين وصلاحياتهم', 'التحكم في إعدادات النظام',
                'مشاهدة سجل العمليات', 'إيقاف أو تفعيل الحسابات', 'التقارير المالية', 'إعدادات بوابة الدفع بدون مفاتيح سرية في الواجهة',
                'إدارة الإشعارات', 'النسخ الاحتياطي'].map((x) => (
                <span key={x} className="flex items-center gap-2 bg-slate-50 border border-[var(--line)] rounded-xl px-3.5 py-2.5 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-[var(--teal)] shrink-0" /><span className="[overflow-wrap:anywhere]">{x}</span>
                </span>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button onClick={() => setTab('users')} className={btnNavy}><Users className="w-5 h-5" /> المستخدمون</button>
              <button onClick={() => setTab('subs')} className={btnTeal}><BadgeCheck className="w-5 h-5" /> الاشتراكات</button>
              <button onClick={() => setTab('payments')} className={btnGold}><Wallet className="w-5 h-5" /> المدفوعات والإيرادات</button>
              <button onClick={() => setTab('admins')} className={btnGhost}><ShieldCheck className="w-5 h-5" /> المسؤولون والصلاحيات</button>
              <button onClick={() => setTab('settings')} className={btnGhost}><Settings className="w-5 h-5" /> الإعدادات وبوابة الدفع</button>
              <button onClick={() => setTab('logs')} className={btnGhost}><History className="w-5 h-5" /> سجل العمليات</button>
            </div>
          </section>
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><Database className="w-6 h-6 text-[var(--teal)]" /> النسخ الاحتياطي والأمان</h2>
            <p className="mt-2 text-sm font-semibold text-[var(--muted)] leading-7">
              المصادقة الثنائية: {settings.twoFactor ? 'مفعّلة في الإعدادات' : 'غير مفعّلة'} · محاولات الدخول والعمليات الحساسة مسجلة في سجل العمليات
              ({fmt(logs.filter((l) => /login|password|admin|settings|refund/.test(l.value.action)).length)} عملية حساسة).
              لا توجد مفاتيح سرية لبوابة الدفع في الواجهة، ولا تُحفظ كلمات سر.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button onClick={() => downloadBlob(new Blob([JSON.stringify({
                exportedAt: new Date().toISOString(), users, plans: planRecs, subscriptions: subs,
                payments: pays, admins, notifications: notifs, activity: logs, requests: reqs, settings: settingsRec,
              }, null, 2)], { type: 'application/json' }), 'tarteebk-backup.json')} className={btnTeal}>
                <Download className="w-5 h-5" /> تنزيل نسخة احتياطية JSON
              </button>
              <button disabled={busy} onClick={() => void run(async () => {
                await log('password_reset_request', 'طلب تغيير كلمة سر السوبر أدمن (مسجل)', 'السوبر أدمن', SUPER_EMAIL);
                return 'تم تسجيل طلب تغيير كلمة سر السوبر أدمن. لا توجد كلمة سر محفوظة في النسخة المشتركة يمكن تغييرها من الواجهة.';
              })} className={btnGhost}><KeyRound className="w-5 h-5" /> تغيير كلمة السر</button>
            </div>
          </section>
        </div>
      )}

      {/* ================= المسؤولون ================= */}
      {tab === 'admins' && (
        <div className="space-y-6">
          <section className={`${card} p-5 sm:p-6 border-2 border-[var(--purple)]/30`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><ShieldCheck className="w-6 h-6 text-[var(--purple)]" /> {adminEditId ? 'تعديل مسؤول' : 'إضافة مسؤول'}</h2>
            <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <label className="block"><span className={labelCls}>الاسم *</span>
                <input value={adminForm.name} onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })} className={inputCls} /></label>
              <label className="block"><span className={labelCls}>البريد الإلكتروني *</span>
                <input value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} className={inputCls} dir="ltr" /></label>
              <label className="block"><span className={labelCls}>رقم الهاتف</span>
                <input value={adminForm.phone} onChange={(e) => setAdminForm({ ...adminForm, phone: e.target.value })} className={inputCls} dir="ltr" /></label>
              <label className="block"><span className={labelCls}>اسم المستخدم</span>
                <input value={adminForm.username} onChange={(e) => setAdminForm({ ...adminForm, username: e.target.value })} className={inputCls} dir="ltr" /></label>
              <label className="block"><span className={labelCls}>نوع المسؤول</span>
                <select value={adminForm.role} onChange={(e) => setAdminForm({ ...adminForm, role: e.target.value, permissions: ROLE_PRESETS[e.target.value] || [] })} className={inputCls}>
                  {Object.keys(ROLE_PRESETS).map((r) => <option key={r} value={r}>{r}</option>)}
                </select></label>
              <label className="block"><span className={labelCls}>حالة الحساب</span>
                <select value={adminForm.status} onChange={(e) => setAdminForm({ ...adminForm, status: e.target.value })} className={inputCls}>
                  <option value="active">نشط</option><option value="suspended">موقوف</option>
                </select></label>
            </div>
            <div className="mt-4">
              <div className="text-sm font-extrabold text-[var(--muted)] mb-2">الصلاحيات التفصيلية</div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {PERMISSIONS.map((p) => (
                  <label key={p.id} className="flex items-center gap-2.5 bg-slate-50 border border-[var(--line)] rounded-xl px-3.5 py-2.5 font-bold text-sm cursor-pointer">
                    <input type="checkbox" checked={adminForm.permissions.includes(p.id)}
                      onChange={(e) => setAdminForm({ ...adminForm, permissions: e.target.checked ? [...adminForm.permissions, p.id] : adminForm.permissions.filter((x) => x !== p.id) })}
                      className="w-5 h-5 accent-[#7C3AED] shrink-0" />
                    <span className="[overflow-wrap:anywhere]">{p.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <p className="mt-3 text-sm font-semibold text-[var(--muted)]">لا كلمة سر أولية محفوظة في النسخة المشتركة — الدعوة بمشاركة رابط التطبيق، والصلاحيات محفوظة ومسجلة هنا.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button disabled={busy} onClick={() => void saveAdmin()} className={btnNavy}><Save className="w-5 h-5" /> {adminEditId ? 'حفظ تعديل المسؤول' : 'إضافة المسؤول'}</button>
              {adminEditId && <button onClick={() => { setAdminEditId(null); setAdminForm({ name: '', email: '', phone: '', username: '', role: 'مسؤول المستخدمين', status: 'active', permissions: ROLE_PRESETS['مسؤول المستخدمين'], createdAt: '', updatedAt: '' }); }} className={btnGhost}>إلغاء</button>}
            </div>
          </section>
          <section className={`${card} overflow-hidden`}>
            <h2 className="px-5 py-4 font-black text-lg border-b border-[var(--line)]">المسؤولون ({fmt(admins.length + 1)} شامل السوبر أدمن)</h2>
            <div className="overflow-x-auto"><table className="w-full text-sm min-w-[980px]">
              <thead><tr className="bg-[var(--purple)] text-white">
                <th className={th}>المسؤول</th><th className={th}>البريد / اليوزر</th><th className={th}>الهاتف</th>
                <th className={th}>النوع</th><th className={th}>الصلاحيات</th><th className={th}>الحالة</th><th className={th}>إجراءات</th>
              </tr></thead>
              <tbody>
                <tr className="border-t border-[var(--line)] bg-[var(--gold-soft)]">
                  <td className={`${td} font-black`}><Crown className="w-4 h-4 inline text-[var(--gold)]" /> السوبر أدمن</td>
                  <td className={`${td} [overflow-wrap:anywhere]`} dir="ltr">{SUPER_EMAIL}</td>
                  <td className={`${td} num`} dir="ltr">{settings.phone}</td>
                  <td className={td}>مسؤول أعلى</td>
                  <td className={td}>كل الصلاحيات</td>
                  <td className={td}><Badge text="نشط" kind="admin" /></td>
                  <td className={td}><span className="text-xs font-bold text-[var(--muted)]">لا يُعدّل ولا يُحذف من هنا</span></td>
                </tr>
                {admins.map((a) => (
                  <tr key={a.id} className="border-t border-[var(--line)]">
                    <td className={`${td} font-black [overflow-wrap:anywhere]`}>{a.value.name}</td>
                    <td className={`${td} [overflow-wrap:anywhere]`} dir="ltr">{a.value.email}<span className="block text-xs text-[var(--muted)]">@{a.value.username}</span></td>
                    <td className={`${td} num`} dir="ltr">{a.value.phone || '—'}</td>
                    <td className={td}>{a.value.role}</td>
                    <td className={`${td} [overflow-wrap:anywhere] min-w-[220px]`}>{a.value.permissions.map((id) => PERMISSIONS.find((p) => p.id === id)?.label || id).join('، ') || 'بدون صلاحيات'}</td>
                    <td className={td}><Badge text={a.value.status === 'active' ? 'نشط' : 'موقوف'} kind="admin" /></td>
                    <td className={td}><div className="flex flex-wrap gap-1.5">
                      <button onClick={() => { setAdminForm(a.value); setAdminEditId(a.id); }} className={`${smallBtn} bg-[var(--navy)] text-white`}><Pencil className="w-3.5 h-3.5" /> تعديل وصلاحيات</button>
                      <button disabled={busy} onClick={() => setConfirm({
                        title: 'حذف المسؤول؟', body: `حذف ${a.value.name} من المسؤولين الفرعيين.`,
                        run: async () => { await run(async () => { await deleteRec('mgmt_admins', a.id); await log('admin_delete', `حذف مسؤول ${a.value.name}`, a.value.name, a.value.username); return `تم حذف المسؤول ${a.value.name}.`; }); },
                      })} className={`${smallBtn} border border-[var(--rose)]/50 text-[var(--rose)]`}><Trash2 className="w-3.5 h-3.5" /> حذف</button>
                    </div></td>
                  </tr>
                ))}
              </tbody></table></div>
          </section>
        </div>
      )}

      {/* ================= الإشعارات ================= */}
      {tab === 'notifs' && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi icon={Bell} label="كل الإشعارات" value={fmt(notifs.length)} tone="navy" />
            <Kpi icon={Mail} label="غير المقروءة" value={fmt(unread)} tone="rose" />
            <Kpi icon={User} label="إشعارات مستخدمين" value={fmt(notifs.filter((n) => n.value.audience === 'user' || n.value.audience === 'all').length)} />
            <Kpi icon={ShieldCheck} label="إشعارات إدارة" value={fmt(notifs.filter((n) => n.value.audience === 'admin').length)} tone="gold" />
          </section>
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><Send className="w-6 h-6 text-[var(--teal)]" /> إرسال إشعار داخل الموقع</h2>
            <div className="mt-4 grid sm:grid-cols-2 gap-3.5">
              <label className="block"><span className={labelCls}>المستلم</span>
                <select value={notifyForm.userId} onChange={(e) => setNotifyForm({ ...notifyForm, userId: e.target.value })} className={inputCls}>
                  <option value="">كل المستخدمين</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.value.name} — {u.value.username}</option>)}
                </select></label>
              <label className="block"><span className={labelCls}>العنوان *</span>
                <input value={notifyForm.title} onChange={(e) => setNotifyForm({ ...notifyForm, title: e.target.value })} className={inputCls} /></label>
              <label className="block sm:col-span-2"><span className={labelCls}>النص *</span>
                <textarea value={notifyForm.body} onChange={(e) => setNotifyForm({ ...notifyForm, body: e.target.value })} rows={3} className={`${inputCls} resize-y`} /></label>
            </div>
            <p className="mt-3 text-sm font-semibold text-[var(--muted)]">
              الإشعارات التلقائية شغالة عند: التسجيل، إنشاء طلب دفع، تأكيد الدفع، تفعيل / تجديد الاشتراك، قرب الانتهاء، الانتهاء، الاسترداد، وتحديث الحساب.
              الربط بالبريد ({settings.notifyEmail ? 'مفعّل في الإعدادات' : 'موقوف'}) والهاتف ({settings.notifyPhone ? 'مفعّل' : 'موقوف'}) مهيأ من الإعدادات بدون إرسال خارجي فعلي.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button disabled={busy} onClick={() => void sendNotification()} className={btnTeal}><Send className="w-5 h-5" /> إرسال الإشعار</button>
              <button disabled={busy} onClick={() => void expiryAlerts()} className={btnGold}><Bell className="w-5 h-5" /> تنبيهات الانتهاء الآن</button>
            </div>
          </section>
          <section className={`${card} overflow-hidden`}>
            <h2 className="px-5 py-4 font-black text-lg border-b border-[var(--line)]">سجل الإشعارات</h2>
            <ul className="divide-y divide-[var(--line)]">
              {notifsPaged.slice.map((n) => (
                <li key={n.id} className={`px-5 py-3.5 flex flex-wrap items-start gap-3 ${n.value.read ? '' : 'bg-[var(--teal-soft)]/40'}`}>
                  <Bell className={`w-5 h-5 shrink-0 mt-0.5 ${n.value.read ? 'text-[var(--muted)]' : 'text-[var(--teal)]'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="font-black [overflow-wrap:anywhere]">{n.value.title}
                      <span className="ms-2 text-xs font-extrabold text-[var(--muted)]">{n.value.audience === 'admin' ? 'للإدارة' : `إلى ${n.value.userName}`}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-600 [overflow-wrap:anywhere]">{n.value.body}</div>
                    <div className="text-xs font-bold text-[var(--muted)] num">{fmtDT(n.value.createdAt)} · {n.value.type}</div>
                  </div>
                  {!n.value.read && (
                    <button disabled={busy} onClick={() => void run(async () => {
                      await replaceRec<NotifV>('mgmt_notifications', n.id, { ...n.value, read: true });
                      return 'تم تعليم الإشعار كمقروء.';
                    })} className={`${smallBtn} bg-[var(--teal)] text-white`}>تعليم كمقروء</button>
                  )}
                  <button disabled={busy} onClick={() => setConfirm({
                    title: 'حذف الإشعار؟', body: n.value.title,
                    run: async () => { await run(async () => { await deleteRec('mgmt_notifications', n.id); return 'تم حذف الإشعار.'; }); },
                  })} className={`${smallBtn} border border-[var(--rose)]/50 text-[var(--rose)]`}><Trash2 className="w-3.5 h-3.5" /> حذف</button>
                </li>
              ))}
              {!notifs.length && <li className="px-5 py-10 text-center font-bold text-[var(--muted)]">لا توجد إشعارات بعد.</li>}
            </ul>
            <Pager page={notifsPaged.page} pages={notifsPaged.pages} onPage={notifsPaged.setPage} />
          </section>
        </div>
      )}

      {/* ================= سجل العمليات ================= */}
      {tab === 'logs' && (
        <section className={`${card} overflow-hidden`}>
          <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
            <h2 className="font-black text-lg flex items-center gap-2.5"><History className="w-6 h-6 text-[var(--purple)]" /> سجل العمليات Activity Logs ({fmt(filteredLogs.length)})</h2>
            <button onClick={() => downloadExcel('سجل العمليات', ['التاريخ والوقت', 'المنفذ', 'نوع الحساب', 'العملية', 'البيانات المعدلة', 'المبلغ', 'النتيجة'],
              filteredLogs.map((l) => [fmtDT(l.value.at), l.value.actor, l.value.username === SUPER_EMAIL ? 'سوبر أدمن' : 'مستخدم / مسؤول',
                l.value.action, l.value.details, l.value.amount || '', 'مسجلة']))}
              className={`${smallBtn} bg-[var(--teal)] text-white px-4 py-2.5 text-sm ms-auto`}><Download className="w-4 h-4" /> تصدير Excel</button>
          </div>
          <p className="px-5 pt-3 text-sm font-semibold text-[var(--muted)]">السجل للمراجعة فقط — لا حذف ولا تعديل من الواجهة. عنوان IP غير متاح في بيئة النشر المشتركة.</p>
          <div className="px-5 py-4 grid sm:grid-cols-2 gap-3">
            <label className="block"><span className={labelCls}>بحث</span>
              <input value={qLogs} onChange={(e) => setQLogs(e.target.value)} className={inputCls} placeholder="اسم / عملية / تفاصيل…" /></label>
            <label className="block"><span className={labelCls}>نوع العملية</span>
              <select value={fLogAction} onChange={(e) => setFLogAction(e.target.value)} className={inputCls}>
                <option value="">الكل</option>
                {[...new Set(logs.map((l) => l.value.action))].sort().map((a) => <option key={a} value={a}>{a}</option>)}
              </select></label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[1080px]">
              <thead><tr className="bg-[var(--purple)] text-white">
                <th className={th}>التاريخ والوقت</th><th className={th}>منفذ العملية</th><th className={th}>نوع الحساب</th>
                <th className={th}>نوع العملية</th><th className={th}>البيانات المعدلة</th><th className={th}>المبلغ</th><th className={th}>النتيجة</th>
              </tr></thead>
              <tbody>
                {logsPaged.slice.map((l) => (
                  <tr key={l.id} className="border-t border-[var(--line)] hover:bg-slate-50">
                    <td className={`${td} num whitespace-nowrap`}>{fmtDT(l.value.at)}</td>
                    <td className={`${td} [overflow-wrap:anywhere] min-w-[160px]`}><span className="font-black">{l.value.name || '—'}</span>
                      <span className="block text-xs text-[var(--muted)]" dir="ltr">{l.value.actor}</span></td>
                    <td className={td}>{l.value.actor === SUPER_EMAIL ? 'سوبر أدمن' : 'مستخدم / مسؤول'}</td>
                    <td className={td}><span className="inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold bg-[var(--purple-soft)] text-[var(--purple)] whitespace-nowrap">{l.value.action}</span></td>
                    <td className={`${td} [overflow-wrap:anywhere] min-w-[300px]`}>{l.value.details}</td>
                    <td className={`${td} num font-black`}>{l.value.amount ? `${fmt(l.value.amount)} ج` : '—'}</td>
                    <td className={td}><Badge text="نشط" kind="log" /></td>
                  </tr>
                ))}
                {!filteredLogs.length && <tr><td colSpan={7} className="px-5 py-10 text-center font-bold text-[var(--muted)]">لا توجد عمليات مطابقة.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager page={logsPaged.page} pages={logsPaged.pages} onPage={logsPaged.setPage} />
        </section>
      )}

      {/* ================= الإعدادات ================= */}
      {tab === 'settings' && settingsForm && (
        <div className="space-y-6">
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><Globe className="w-6 h-6 text-[var(--teal)]" /> الإعدادات العامة</h2>
            <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {([
                ['siteName', 'اسم الموقع'], ['email', 'البريد الرسمي'], ['phone', 'رقم الهاتف'],
                ['currency', 'العملة الافتراضية'], ['timezone', 'المنطقة الزمنية'],
              ] as [keyof SettingsV, string][]).map(([k, label]) => (
                <label key={k} className="block"><span className={labelCls}>{label}</span>
                  <input value={String(settingsForm[k])} onChange={(e) => setSettingsForm({ ...settingsForm, [k]: e.target.value })} className={inputCls} /></label>
              ))}
              <div className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3">
                <div className="font-extrabold text-[var(--muted)] text-sm">شعار الموقع</div>
                <div className="mt-1 font-black">شعار ترتيبك الرسمي مستخدم في كل الصفحات والتقارير</div>
              </div>
            </div>
          </section>
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><BadgeCheck className="w-6 h-6 text-[var(--gold)]" /> إعدادات الاشتراكات</h2>
            <div className="mt-4 grid sm:grid-cols-2 gap-3.5">
              <label className="block"><span className={labelCls}>التنبيه قبل انتهاء الاشتراك (أيام)</span>
                <input type="number" value={settingsForm.alertDays} onChange={(e) => setSettingsForm({ ...settingsForm, alertDays: Number(e.target.value) })} className={inputCls} dir="ltr" /></label>
              <div className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3 text-sm font-bold">
                المدد الافتراضية: {plans.map((p) => `${p.name} ${fmt(p.days)} يوم`).join(' · ')} — تُعدّل من «الأسعار والباقات».
              </div>
              {([['renewalPolicy', 'سياسة التجديد'], ['suspendPolicy', 'سياسة إيقاف الاشتراك'], ['refundPolicy', 'سياسة الاسترداد']] as [keyof SettingsV, string][]).map(([k, label]) => (
                <label key={k} className="block"><span className={labelCls}>{label}</span>
                  <textarea value={String(settingsForm[k])} onChange={(e) => setSettingsForm({ ...settingsForm, [k]: e.target.value })} rows={2} className={`${inputCls} resize-y`} /></label>
              ))}
            </div>
          </section>
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><Landmark className="w-6 h-6 text-[var(--purple)]" /> إعدادات الدفع وبوابة الدفع</h2>
            <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <label className="block"><span className={labelCls}>بوابة الدفع المستخدمة / المهيأة</span>
                <input value={settingsForm.gateway} onChange={(e) => setSettingsForm({ ...settingsForm, gateway: e.target.value })} className={inputCls} /></label>
              <label className="block"><span className={labelCls}>رقم إنستاباي</span>
                <input value={settingsForm.instapayNumber} onChange={(e) => setSettingsForm({ ...settingsForm, instapayNumber: e.target.value })} className={inputCls} dir="ltr" /></label>
              <label className="block"><span className={labelCls}>رابط إنستاباي</span>
                <input value={settingsForm.instapayUrl} onChange={(e) => setSettingsForm({ ...settingsForm, instapayUrl: e.target.value })} className={inputCls} dir="ltr" /></label>
              <label className="block"><span className={labelCls}>رسوم البوابة التقديرية ٪ (بطاقات ومحافظ)</span>
                <input type="number" step="0.1" value={settingsForm.feePercent} onChange={(e) => setSettingsForm({ ...settingsForm, feePercent: Number(e.target.value) })} className={inputCls} dir="ltr" /></label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {Object.entries(METHOD_LABEL).filter(([k]) => k !== 'admin').map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 bg-slate-50 border border-[var(--line)] rounded-xl px-3.5 py-2.5 font-bold text-sm cursor-pointer">
                  <input type="checkbox" checked={settingsForm.methods.includes(k)}
                    onChange={(e) => setSettingsForm({ ...settingsForm, methods: e.target.checked ? [...settingsForm.methods, k] : settingsForm.methods.filter((x) => x !== k) })}
                    className="w-5 h-5 accent-[#7C3AED]" /> {label}
                </label>
              ))}
            </div>
            <p className="mt-3 text-sm font-semibold text-[var(--muted)]">بيانات الربط السرية لا تُدخل ولا تُعرض في الواجهة.</p>
          </section>
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><ShieldCheck className="w-6 h-6 text-[var(--rose)]" /> الأمان والإشعارات والنسخ الاحتياطي</h2>
            <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <label className="block"><span className={labelCls}>سياسة كلمات المرور</span>
                <input value={settingsForm.passwordPolicy} onChange={(e) => setSettingsForm({ ...settingsForm, passwordPolicy: e.target.value })} className={inputCls} /></label>
              <label className="block"><span className={labelCls}>مدة الجلسة (دقيقة)</span>
                <input type="number" value={settingsForm.sessionMinutes} onChange={(e) => setSettingsForm({ ...settingsForm, sessionMinutes: Number(e.target.value) })} className={inputCls} dir="ltr" /></label>
              <label className="block"><span className={labelCls}>عدد محاولات تسجيل الدخول</span>
                <input type="number" value={settingsForm.loginAttempts} onChange={(e) => setSettingsForm({ ...settingsForm, loginAttempts: Number(e.target.value) })} className={inputCls} dir="ltr" /></label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {([['twoFactor', 'المصادقة الثنائية'], ['notifyEmail', 'إشعارات البريد'], ['notifyPhone', 'إشعارات الهاتف']] as [keyof SettingsV, string][]).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 bg-slate-50 border border-[var(--line)] rounded-xl px-3.5 py-2.5 font-bold text-sm cursor-pointer">
                  <input type="checkbox" checked={!!settingsForm[k]} onChange={(e) => setSettingsForm({ ...settingsForm, [k]: e.target.checked })} className="w-5 h-5 accent-[#0E7C86]" /> {label}
                </label>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button disabled={busy} onClick={() => void saveSettings()} className={btnGold}><Save className="w-5 h-5" /> حفظ كل الإعدادات</button>
              <button onClick={() => downloadBlob(new Blob([JSON.stringify({
                exportedAt: new Date().toISOString(), users, plans: planRecs, subscriptions: subs,
                payments: pays, admins, notifications: notifs, activity: logs, requests: reqs, settings: settingsRec,
              }, null, 2)], { type: 'application/json' }), 'tarteebk-backup.json')} className={btnGhost}>
                <Database className="w-5 h-5" /> نسخة احتياطية JSON
              </button>
            </div>
            {settingsRec && <p className="mt-3 text-sm font-bold text-[var(--muted)]">آخر حفظ للإعدادات: {fmtDT(settingsRec.value.updatedAt)}</p>}
          </section>
        </div>
      )}

      {/* ================= نوافذ ================= */}
      {confirm && (
        <div className="fixed inset-0 overflow-y-auto bg-black/55 z-50 pt-[max(1rem,var(--safe-area-inset-top))] pb-6">
          <div className="min-h-full flex items-center justify-center px-4">
            <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-md p-6 border-t-8 border-[var(--rose)]">
              <h2 className="font-black text-xl">{confirm.title}</h2>
              <p className="mt-2 font-semibold text-[var(--muted)] leading-7 [overflow-wrap:anywhere]">{confirm.body}</p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button disabled={busy} onClick={() => { const r = confirm.run; setConfirm(null); void r(); }} className={`${btnDanger} flex-1`}>تأكيد</button>
                <button onClick={() => setConfirm(null)} className={btnGhost}>إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {detail && (
        <div className="fixed inset-0 overflow-y-auto bg-black/55 z-50 pt-[max(1rem,var(--safe-area-inset-top))] pb-6">
          <div className="min-h-full flex items-center justify-center px-4">
            <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-lg p-6 border-t-8 border-[var(--teal)]">
              <h2 className="font-black text-xl [overflow-wrap:anywhere]">{detail.title}</h2>
              <ul className="mt-4 space-y-2">
                {detail.lines.map((l, i) => <li key={i} className="bg-slate-50 border border-[var(--line)] rounded-xl px-4 py-2.5 font-semibold text-sm [overflow-wrap:anywhere]">{l}</li>)}
              </ul>
              <button onClick={() => setDetail(null)} className={`${btnTeal} mt-5 w-full`}>إغلاق</button>
            </div>
          </div>
        </div>
      )}
      {editUser && (
        <div className="fixed inset-0 overflow-y-auto bg-black/55 z-50 pt-[max(1rem,var(--safe-area-inset-top))] pb-6">
          <div className="min-h-full flex items-center justify-center px-4">
            <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-lg p-6 border-t-8 border-[var(--navy)]">
              <h2 className="font-black text-xl">تعديل بيانات {editUser.value.name}</h2>
              <div className="mt-4 grid sm:grid-cols-2 gap-3.5">
                <label className="block"><span className={labelCls}>الاسم بالكامل</span>
                  <input value={editUser.value.name} onChange={(e) => setEditUser({ ...editUser, value: { ...editUser.value, name: e.target.value } })} className={inputCls} /></label>
                <label className="block"><span className={labelCls}>البريد الإلكتروني</span>
                  <input value={editUser.value.email || ''} onChange={(e) => setEditUser({ ...editUser, value: { ...editUser.value, email: e.target.value } })} className={inputCls} dir="ltr" /></label>
                <label className="block"><span className={labelCls}>رقم الهاتف</span>
                  <input value={editUser.value.mobile} onChange={(e) => setEditUser({ ...editUser, value: { ...editUser.value, mobile: e.target.value } })} className={inputCls} dir="ltr" /></label>
                <label className="block"><span className={labelCls}>حالة الحساب</span>
                  <select value={editUser.value.status} onChange={(e) => setEditUser({ ...editUser, value: { ...editUser.value, status: e.target.value } })} className={inputCls}>
                    {Object.entries(USER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select></label>
              </div>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button disabled={busy} onClick={() => {
                  const u = editUser;
                  if (!u.value.name.trim() || u.value.mobile.replace(/\D/g, '').length < 10) { setErr('اكتب اسما ورقم هاتف صحيحين.'); return; }
                  setEditUser(null);
                  void run(async () => {
                    await replaceRec<UserV>('subscribers', u.id, { ...u.value, updatedAt: new Date().toISOString() });
                    await notify(u.id, u.value.name, 'user', 'account_updated', 'تم تحديث بيانات حسابك', 'تم تعديل بياناتك الشخصية من إدارة النظام.');
                    await log('user_edit', `تعديل بيانات ${u.value.name}`, u.value.name, u.value.username);
                    return `تم حفظ تعديلات ${u.value.name} وإشعاره.`;
                  });
                }} className={`${btnTeal} flex-1`}><Save className="w-5 h-5" /> حفظ التعديلات</button>
                <button onClick={() => setEditUser(null)} className={btnGhost}>إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {subModal && (
        <div className="fixed inset-0 overflow-y-auto bg-black/55 z-50 pt-[max(1rem,var(--safe-area-inset-top))] pb-6">
          <div className="min-h-full flex items-center justify-center px-4">
            <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-lg p-6 border-t-8 border-[var(--gold)]">
              <h2 className="font-black text-xl">
                {subModal.kind === 'manual' ? 'إضافة اشتراك يدوي / إداري'
                  : subModal.kind === 'extend' ? `تمديد اشتراك ${subModal.sub?.userName}`
                  : subModal.kind === 'change' ? `تغيير باقة ${subModal.sub?.userName}` : `ملاحظة إدارية — ${subModal.sub?.userName}`}
              </h2>
              <div className="mt-4 space-y-3.5">
                {subModal.kind === 'manual' && <>
                  <label className="block"><span className={labelCls}>المستخدم</span>
                    <select value={subModal.userId} onChange={(e) => setSubModal({ ...subModal, userId: e.target.value })} className={inputCls}>
                      {users.map((u) => <option key={u.id} value={u.id}>{u.value.name} — {u.value.username}</option>)}
                    </select></label>
                  <label className="block"><span className={labelCls}>الباقة</span>
                    <select value={subModal.planId} onChange={(e) => setSubModal({ ...subModal, planId: e.target.value })} className={inputCls}>
                      {activePlans.map((p) => <option key={p.recId} value={p.recId}>{p.name} — {fmt(p.price)} ج</option>)}
                    </select></label>
                </>}
                {subModal.kind === 'extend' && (
                  <label className="block"><span className={labelCls}>عدد أيام التمديد</span>
                    <input type="number" value={subModal.days} onChange={(e) => setSubModal({ ...subModal, days: e.target.value })} className={inputCls} dir="ltr" /></label>
                )}
                {subModal.kind === 'change' && (
                  <label className="block"><span className={labelCls}>الباقة الجديدة (تبدأ من اليوم)</span>
                    <select value={subModal.planId} onChange={(e) => setSubModal({ ...subModal, planId: e.target.value })} className={inputCls}>
                      {activePlans.map((p) => <option key={p.recId} value={p.recId}>{p.name} — {fmt(p.price)} ج / {fmt(p.days)} يوم</option>)}
                    </select></label>
                )}
                {(subModal.kind === 'note' || subModal.kind === 'manual') && (
                  <label className="block"><span className={labelCls}>ملاحظة إدارية</span>
                    <textarea value={subModal.note} onChange={(e) => setSubModal({ ...subModal, note: e.target.value })} rows={3} className={`${inputCls} resize-y`} /></label>
                )}
              </div>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button disabled={busy} onClick={() => void submitSubModal()} className={`${btnGold} flex-1`}><Save className="w-5 h-5" /> تأكيد وحفظ</button>
                <button onClick={() => setSubModal(null)} className={btnGhost}>إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {refundTarget && (
        <div className="fixed inset-0 overflow-y-auto bg-black/55 z-50 pt-[max(1rem,var(--safe-area-inset-top))] pb-6">
          <div className="min-h-full flex items-center justify-center px-4">
            <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-md p-6 border-t-8 border-[var(--rose)]">
              <h2 className="font-black text-xl">استرداد — طلب {refundTarget.orderNo}</h2>
              <p className="mt-2 font-semibold text-[var(--muted)] [overflow-wrap:anywhere]">
                {refundTarget.userName} — {refundTarget.planName} — أصل العملية {fmt(refundTarget.amount)} {settings.currency}.
                الاسترداد هيتسجل كعملية مرتبطة بالأصلية.
              </p>
              <label className="block mt-4"><span className={labelCls}>مبلغ الاسترداد (كلي أو جزئي)</span>
                <input type="number" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} className={inputCls} dir="ltr" /></label>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button disabled={busy} onClick={() => void doRefund()} className={`${btnDanger} flex-1`}>تأكيد الاسترداد</button>
                <button onClick={() => setRefundTarget(null)} className={btnGhost}>إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center gap-2 text-sm font-bold text-[var(--muted)]">
        <Banknote className="w-5 h-5" /> الدورة الكاملة: إنشاء حساب ← اختيار باقة ← إنشاء طلب دفع ← تأكيد المرجع والمبلغ ← تفعيل الاشتراك ← ظهوره في المدفوعات والمشتركين والإيرادات.
      </div>
    </div>
  );
}

return ManagementSystem;
})();
/* أدوات النظام المرتبطة بباقة الاشتراك — تُعرّف هنا لأن مكوّنات التصدير قبل قسم الاشتراكات */
type FeatureId = 'upload' | 'dashboard' | 'dataTable' | 'excelExport' | 'personFile' | 'pivot' | 'pdfExport' | 'managerReport' | 'emailExport' | 'prioritySupport';
type GateFn = (f: FeatureId) => boolean;
/* أنواع التقارير الأربعة اللي بيختار منها مشترك باقة «نوعين تقارير» نوعين فقط */
type ReportId = 'dashboard' | 'personFile' | 'pivot' | 'managerReport';
const REPORT_IDS: ReportId[] = ['dashboard', 'personFile', 'pivot', 'managerReport'];
const REPORT_LABEL_AR: Record<ReportId, string> = {
  dashboard: 'داشبورد', personFile: 'ملف الشخص', pivot: 'Pivot Table', managerReport: 'تقرير المدير والمناديب',
};
const REPORT_LABEL_EN: Record<ReportId, string> = {
  dashboard: 'Dashboard', personFile: 'Person file', pivot: 'Pivot Table', managerReport: 'Manager & reps report',
};
/* السوبر أدمن — كل حاجة مفتوحة دائما */
const SUPER_ADMIN_EMAIL = 'accordixsupport@gmail.com';
const isSuperAdmin = (u?: string | null) => !!u && u.trim().toLowerCase() === SUPER_ADMIN_EMAIL;

/* الشعار الرسمي لترتيبك — شفاف، يُعرض كما هو بدون أي خلفية أو غطاء */
function BrandLogo({ className = 'w-36' }: { className?: string }) {
  return <img src={logoUrl} alt="ترتيبك | TARTEEBK" className={`${className} h-auto object-contain shrink-0`} />;
}
/* اسم المستخدم الحالي — يظهر في ترويسة تقارير الإكسل والـPDF */
let REPORT_USER = '';

/* ================= types ================= */
type Cell = string | number | null;
interface SheetData { name: string; headers: string[]; rows: Cell[][] }
type ColType = 'numeric' | 'date' | 'text' | 'currency' | 'percent';
interface ColInfo {
  index: number; name: string; type: ColType; empty: number; unique: number;
  nums: number[]; sum: number; avg: number; max: number; min: number;
}
type SheetKind = 'sales' | 'collections' | 'expenses' | 'inventory' | 'salaries' | 'debts' | 'generic';
type Tone = 'navy' | 'teal' | 'gold' | 'purple' | 'rose';
interface Picks { date: number; value: number; category: number; person: number }
interface SalesCols {
  rep: number; region: number; client: number; product: number; date: number;
  qty: number; sales: number; collected: number; remaining: number; target: number; status: number;
}
interface RepStat {
  name: string; region: string; sales: number; collected: number; remaining: number;
  target: number; targetPct: number; clients: number; ops: number; avgInvoice: number; collectionRate: number;
}
interface AlertItem { sev: 'high' | 'medium' | 'low'; text: string }
interface ProjectValue {
  name: string; kind: SheetKind; headers: string[]; rows: Cell[][]; picks: Picks;
  createdAt: string; updatedAt: string; pivots?: PivotConfig[];
}
interface ProjectRecord { id: string; value: ProjectValue; created_at: string; updated_at: string }
interface CompStats {
  aLabel: string; bLabel: string; aCount: number; bCount: number;
  aTotal: number; bTotal: number; aAvg: number; bAvg: number; emptyA: boolean; emptyB: boolean;
}
interface ReportData {
  title: string; summary: string[]; kpis: { label: string; value: string }[];
  bars: { label: string; value: number }[]; sections: { heading: string; lines: string[] }[];
  emailBody: string;
}

const TYPE_LABEL: Record<ColType, string> = { numeric: 'رقمي', date: 'تاريخ', text: 'نصي / تصنيفي', currency: 'عملة', percent: 'نسبة' };
const PIE_COLORS = ['#0E7C86', '#C9973F', '#082F49', '#14A3A8', '#7C3AED', '#D9B36C', '#94A3B8', '#E11D48'];
const KIND_META: Record<SheetKind, { label: string; icon: React.ElementType; tone: Tone; desc: string }> = {
  sales: { label: 'مبيعات مناديب', icon: Users, tone: 'navy', desc: 'صفحة مدير مبيعات لكل المناديب + تفاصيل كل مندوب' },
  collections: { label: 'تحصيل وبنك', icon: Landmark, tone: 'teal', desc: 'المحصل والمتبقي ونسبة التحصيل حسب البنك' },
  expenses: { label: 'مصروفات', icon: Receipt, tone: 'gold', desc: 'توزيع المصروفات حسب القسم والوقت' },
  inventory: { label: 'مخزون', icon: Package, tone: 'purple', desc: 'قيمة المخزون وتنبيهات الأصناف تحت الحد' },
  salaries: { label: 'رواتب', icon: Briefcase, tone: 'teal', desc: 'إجمالي الرواتب وتوزيعها حسب القسم' },
  debts: { label: 'ديون عملاء', icon: HandCoins, tone: 'rose', desc: 'المتبقي والمتأخر وأكبر العملاء مديونية' },
  generic: { label: 'عام', icon: Database, tone: 'navy', desc: 'تحليل عام لأي نوع بيانات' },
};
const SEV_ORDER: Record<AlertItem['sev'], number> = { high: 0, medium: 1, low: 2 };

/* ================= helpers ================= */
const fmt = (n: number) => {
  if (!isFinite(n)) return '—';
  const abs = Math.abs(n);
  const d = abs !== 0 && abs < 10 && !Number.isInteger(n) ? 2 : abs < 1000 && !Number.isInteger(n) ? 1 : 0;
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
};
const cellText = (c: Cell) => (c === null || c === undefined ? '' : String(c));
const pct = (n: number) => `${Math.round(n)}٪`;
const chg = (a: number, b: number) => (a === 0 ? (b === 0 ? 0 : 100) : ((b - a) / Math.abs(a)) * 100);
const chgText = (a: number, b: number) => {
  if (a === 0 && b === 0) return '—';
  if (a === 0) return 'جديد';
  const v = chg(a, b);
  return `${v > 0 ? '+' : ''}${Math.round(v)}٪`;
};

function parseNum(c: Cell): number | null {
  if (typeof c === 'number') return isFinite(c) ? c : null;
  if (c === null) return null;
  let s = String(c).trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/٫/g, '.').replace(/[٬,]/g, '').replace(/٪|%/g, '');
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
  if (/-$/.test(s)) { neg = true; s = s.slice(0, -1).trim(); }
  s = s.replace(/^(EGP|SAR|AED|KWD|USD|EUR|\$|€|£|ج\.م|ر\.س|دينار|درهم|جنيه|جنيهات|ريال)\s*/i, '')
    .replace(/\s*(EGP|SAR|AED|KWD|USD|EUR|\$|€|£|ج\.م|ر\.س|دينار|درهم|جنيه|جنيهات|ريال)$/i, '').trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return isFinite(n) ? (neg ? -Math.abs(n) : n) : null;
}

function parseDateVal(c: Cell): { ts: number; label: string } | null {
  if (c === null || typeof c === 'number') return null;
  const s = String(c).trim();
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) { const d = new Date(+m[1], +m[2] - 1, +m[3]); return { ts: d.getTime(), label: iso(d) }; }
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) { const d = new Date(+m[3], +m[2] - 1, +m[1]); return { ts: d.getTime(), label: iso(d) }; }
  return null;
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function analyze(sheet: SheetData): ColInfo[] {
  return sheet.headers.map((name, index) => {
    const vals = sheet.rows.map((r) => r[index] ?? null);
    const nonEmpty = vals.filter((v) => v !== null && String(v).trim() !== '');
    const nums = nonEmpty.map(parseNum).filter((n): n is number => n !== null);
    const dates = nonEmpty.map(parseDateVal).filter(Boolean);
    const n = nonEmpty.length;
    const curHits = nonEmpty.filter((v) => /جنيه|ج\.م|ر\.س|دينار|درهم|EGP|SAR|AED|USD|\$/i.test(String(v))).length;
    const pctHits = nonEmpty.filter((v) => /%|٪/.test(String(v))).length;
    const nameL = name.toLowerCase();
    const nameCur = /جنيه|ج\.م|ر\.س|دينار|درهم|عملة|egp|sar|aed|usd|\$/.test(nameL);
    const namePct = /نسبة|٪|%|percent|rate/.test(nameL);
    let type: ColType = 'text';
    if (n && dates.length / n >= 0.7) type = 'date';
    else if (n && nums.length / n >= 0.7) {
      if (nameCur || curHits / n >= 0.3) type = 'currency';
      else if (namePct || pctHits / n >= 0.3) type = 'percent';
      else type = 'numeric';
    }
    const sum = nums.reduce((a, b) => a + b, 0);
    return {
      index, name, type,
      empty: vals.length - n,
      unique: new Set(nonEmpty.map((v) => String(v).trim())).size,
      nums, sum,
      avg: nums.length ? sum / nums.length : 0,
      max: nums.length ? Math.max(...nums) : 0,
      min: nums.length ? Math.min(...nums) : 0,
    };
  });
}

function pickMainNumeric(cols: ColInfo[]): ColInfo | null {
  const nums = cols.filter((c) => c.type === 'numeric' || c.type === 'currency' || c.type === 'percent');
  if (!nums.length) return null;
  const score = (c: ColInfo) => {
    const n = c.name.toLowerCase();
    let s = 0;
    if (/إجمالي|اجمالي|total|المبلغ|قيمة|amount|revenue|مبيعات|sales/.test(n)) s += 100;
    if (/سعر|price|تكلفة|cost/.test(n)) s += 30;
    if (/كمية|quantity|qty|عدد|count|id|كود|رقم/.test(n)) s -= 40;
    s += Math.min(20, Math.log10(Math.abs(c.sum) + 1) * 2);
    return s;
  };
  return [...nums].sort((a, b) => score(b) - score(a))[0];
}
function pickCategorical(cols: ColInfo[], prefer: RegExp, excludeIdx = -1): ColInfo | null {
  const cats = cols.filter((c) => c.type === 'text' && c.index !== excludeIdx && c.unique >= 2);
  if (!cats.length) return null;
  const score = (c: ColInfo) => {
    let s = 0;
    if (prefer.test(c.name.toLowerCase())) s += 100;
    if (c.unique >= 2 && c.unique <= 12) s += 30;
    else if (c.unique <= 30) s += 10;
    else s -= c.unique;
    return s;
  };
  return [...cats].sort((a, b) => score(b) - score(a))[0];
}

function detectKind(sheet: SheetData): SheetKind {
  const h = sheet.headers.map((x) => x.toLowerCase()).join(' | ');
  const has = (re: RegExp) => re.test(h);
  const scores: [SheetKind, number][] = [
    ['sales', (has(/مندوب|rep|بائع/) ? 2 : 0) + (has(/مبيعات|قيمة البيع|sales/) ? 2 : 0) + (has(/هدف|target/) ? 1 : 0)],
    ['collections', (has(/محصل|تحصيل|collected/) ? 2 : 0) + (has(/بنك|bank/) ? 1 : 0) + (has(/متبقي|مستحق/) ? 1 : 0)],
    ['expenses', (has(/مصروف|expense/) ? 3 : 0) + (has(/قسم|فئة|بيان/) ? 1 : 0)],
    ['inventory', (has(/مخزون|inventory/) ? 3 : 0) + (has(/حد أدنى|minimum/) ? 2 : 0) + (has(/كمية|quantity/) ? 1 : 0)],
    ['salaries', (has(/راتب|مرتب|salary/) ? 3 : 0) + (has(/موظف|قسم/) ? 1 : 0)],
    ['debts', (has(/دين|debt/) ? 2 : 0) + (has(/مستحق|متبقي/) ? 1 : 0) + (has(/عميل|client/) ? 1 : 0)],
  ];
  scores.sort((a, b) => b[1] - a[1]);
  return scores[0][1] >= 2 ? scores[0][0] : 'generic';
}

const PERSON_RE = /عميل|مندوب|شخص|اسم|مستفيد|مورد|موظف|rep|client|customer|name|person|supplier|vendor|beneficiary/i;
function suggestPicks(sheet: SheetData, cols: ColInfo[]): Picks {
  const date = cols.find((c) => c.type === 'date')?.index ?? -1;
  const value = pickMainNumeric(cols)?.index ?? -1;
  const category = pickCategorical(cols, /منتج|product|منطقة|region|عميل|customer|فئة|category|قسم|نوع|type|حالة|status|بنك|bank/, value)?.index ?? -1;
  const personCol = cols.find((c) => c.type === 'text' && PERSON_RE.test(c.name)) || cols.find((c) => PERSON_RE.test(c.name));
  const person = personCol?.index ?? -1;
  void sheet;
  return { date, value, category, person };
}

function findCol(heads: string[], used: Set<number>, re: RegExp): number {
  for (let i = 0; i < heads.length; i++) if (!used.has(i) && re.test(heads[i].toLowerCase())) { used.add(i); return i; }
  return -1;
}
function detectSalesCols(sheet: SheetData): SalesCols {
  const heads = sheet.headers;
  const used = new Set<number>();
  const rep = findCol(heads, used, /مندوب|rep|sales\s?person|بائع|موظف/);
  const target = findCol(heads, used, /هدف|target/);
  const collected = findCol(heads, used, /محصل|collected|مدفوع|paid|تحصيل/);
  const remaining = findCol(heads, used, /متبقي|remaining|balance|مستحق/);
  const sales = findCol(heads, used, /قيمة البيع|مبيعات|بيع|sales|إجمالي|اجمالي|amount|total|المبلغ/);
  const region = findCol(heads, used, /منطقة|region|محافظة/);
  const client = findCol(heads, used, /عميل|customer|client/);
  const product = findCol(heads, used, /منتج|product|صنف/);
  const date = findCol(heads, used, /تاريخ|date/);
  const qty = findCol(heads, used, /كمية|quantity|qty|عدد/);
  const status = findCol(heads, used, /حالة|status/);
  return { rep, region, client, product, date, qty, sales, collected, remaining, target, status };
}

function aggregateBy(rows: { r: Cell[] }[], col: number, valCol: number, top?: number) {
  if (col < 0) return [] as { name: string; value: number }[];
  const map = new Map<string, number>();
  rows.forEach(({ r }) => {
    const k = cellText(r[col]).trim();
    if (!k) return;
    map.set(k, (map.get(k) || 0) + (valCol >= 0 ? parseNum(r[valCol]) || 0 : 1));
  });
  const arr = [...map.entries()].map(([name, value]) => ({ name, value: Math.round(value) })).sort((a, b) => b.value - a.value);
  return top ? arr.slice(0, top) : arr;
}

function rowDescriptor(r: Cell[], preferIdx = -1): string {
  const parts: string[] = [];
  if (preferIdx >= 0 && cellText(r[preferIdx]).trim()) parts.push(cellText(r[preferIdx]).trim());
  for (let i = 0; i < r.length && parts.length < 2; i++) {
    if (i === preferIdx) continue;
    const t = cellText(r[i]).trim();
    if (t && parseNum(r[i]) === null) parts.push(t);
  }
  return parts.join(' — ') || 'صف بدون وصف';
}

function distinctMonths(rows: Cell[][], dateIdx: number): string[] {
  if (dateIdx < 0) return [];
  const s = new Set<string>();
  rows.forEach((r) => { const d = parseDateVal(r[dateIdx]); if (d) s.add(d.label.slice(0, 7)); });
  return [...s].sort();
}

function computeComp(baseRows: { r: Cell[] }[], dateIdx: number, valIdx: number, months: string[], aKey: string, bKey: string): CompStats {
  const valOf = (r: Cell[]) => (valIdx >= 0 ? parseNum(r[valIdx]) || 0 : 1);
  const stat = (list: { r: Cell[] }[]) => {
    const total = list.reduce((a, x) => a + valOf(x.r), 0);
    return { count: list.length, total, avg: list.length ? total / list.length : 0 };
  };
  if (months.length >= 2 && dateIdx >= 0) {
    const inM = (r: Cell[], key: string) => { const d = parseDateVal(r[dateIdx]); return !!d && d.label.slice(0, 7) === key; };
    const A = stat(baseRows.filter(({ r }) => inM(r, aKey)));
    const B = stat(baseRows.filter(({ r }) => inM(r, bKey)));
    return {
      aLabel: aKey, bLabel: bKey,
      aCount: A.count, bCount: B.count, aTotal: Math.round(A.total), bTotal: Math.round(B.total),
      aAvg: A.avg, bAvg: B.avg, emptyA: A.count === 0, emptyB: B.count === 0,
    };
  }
  const half = Math.ceil(baseRows.length / 2);
  const A = stat(baseRows.slice(0, half));
  const B = stat(baseRows.slice(half));
  return {
    aLabel: 'النصف الأول من البيانات', bLabel: 'النصف الثاني من البيانات',
    aCount: A.count, bCount: B.count, aTotal: Math.round(A.total), bTotal: Math.round(B.total),
    aAvg: A.avg, bAvg: B.avg, emptyA: A.count === 0, emptyB: B.count === 0,
  };
}

/* ================= paste parsing ================= */
function parseCSV(text: string): string[][] {
  const firstLine = text.split(/\r?\n/)[0] || '';
  const delim = [';', '\t', ','].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); cur = ''; rows.push(row); row = [];
    } else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

function gridToSheet(name: string, grid: Cell[][]): SheetData {
  const cleaned = grid.filter((r) => r.some((c) => c !== null && String(c).trim() !== ''));
  if (!cleaned.length) return { name, headers: [], rows: [] };
  const width = Math.max(...cleaned.map((r) => r.length));
  const seen = new Map<string, number>();
  const headers = Array.from({ length: width }, (_, i) => {
    let h = cellText(cleaned[0][i]).trim() || `عمود ${i + 1}`;
    const n = (seen.get(h) || 0) + 1; seen.set(h, n);
    if (n > 1) h = `${h} (${n})`;
    return h;
  });
  const rows = cleaned.slice(1).map((r) => Array.from({ length: width }, (_, i) => {
    const v = r[i] ?? null;
    return typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v;
  }));
  return { name, headers, rows };
}

/* ================= رفع وقراءة ملفات إكسل داخل المتصفح =================
   قارئ فعلي بدون أي مكتبة خارجية:
   - xlsx: فك ZIP + قراءة XML (شيتات، نصوص مشتركة، تنسيقات تواريخ/نسب، خلايا مدمجة، معادلات بقيمها المحفوظة)
   - xls: حاوية OLE/CFB + سجلات BIFF8 (SST مع CONTINUE، أرقام RK، معادلات، تنسيقات)
   - csv/tsv + ملفات xls المزيفة (HTML / SpreadsheetML / نص مفصول) تُكتشف من المحتوى لا الامتداد */
type ProgressFn = (pct: number, label: string) => void;
interface RawSheet { name: string; grid: Cell[][]; hidden?: boolean }
interface ParsedSheetInfo {
  name: string; sheet: SheetData | null; kind: SheetKind;
  skippedRows: number; converted: number; hidden?: boolean; warnings: string[];
}
interface ParsedFile { fileName: string; sheets: ParsedSheetInfo[]; warnings: string[]; totalRows: number }
class UploadError extends Error {
  reason: string; fix: string;
  constructor(title: string, reason: string, fix: string) { super(title); this.reason = reason; this.fix = fix; }
}
const yieldUI = () => new Promise<void>((r) => setTimeout(r, 0));
const MAX_FILE_BYTES = 30 * 1024 * 1024;
const MAX_ROWS = 250000;
const MAX_COLS = 256;

const MONTH_NAME_MAP: Record<string, number> = {
  يناير: 1, فبراير: 2, مارس: 3, أبريل: 4, ابريل: 4, مايو: 5, يونيو: 6, يوليو: 7,
  أغسطس: 8, اغسطس: 8, سبتمبر: 9, أكتوبر: 10, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};
function validISODate(y: number, m: number, d: number): string | null {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
function parseDateText(s: string): string | null {
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?$/);
  if (m) return validISODate(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/);
  if (m) {
    let d = +m[1], mo = +m[2];
    let y = +m[3];
    if (y < 100) y += y <= 29 ? 2000 : 1900;
    if (mo > 12 && d <= 12) { const tmp = d; d = mo; mo = tmp; }
    return validISODate(y, mo, d);
  }
  m = s.match(/^(\d{1,2})[\s-]+([A-Za-z\u0600-\u06FF]+)[\s,-]+(\d{4})$/);
  if (m && MONTH_NAME_MAP[m[2].toLowerCase()]) return validISODate(+m[3], MONTH_NAME_MAP[m[2].toLowerCase()], +m[1]);
  m = s.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m && MONTH_NAME_MAP[m[1].toLowerCase()]) return validISODate(+m[3], MONTH_NAME_MAP[m[1].toLowerCase()], +m[2]);
  return null;
}
function parseNumericText(raw: string): number | null {
  let s = raw.trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/٫/g, '.').replace(/٬/g, ',');
  let neg = false;
  let hadUnit = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
  if (/%|٪/.test(s)) { hadUnit = true; s = s.replace(/%|٪/g, '').trim(); }
  const curRe = /^(EGP|SAR|AED|KWD|QAR|USD|EUR|GBP|\$|€|£|ج\.م|ر\.س|د\.ك|دينار|درهم|جنيه|جنيهات|ريال)\s*/i;
  const curReEnd = /\s*(EGP|SAR|AED|KWD|QAR|USD|EUR|GBP|\$|€|£|ج\.م|ر\.س|د\.ك|دينار|درهم|جنيه|جنيهات|ريال)$/i;
  if (curRe.test(s) || curReEnd.test(s)) { hadUnit = true; s = s.replace(curRe, '').replace(curReEnd, '').trim(); }
  if (/-$/.test(s)) { neg = true; s = s.slice(0, -1).trim(); }
  /* فواصل آلاف: فاصلة أو مسافة بين مجموعات أرقام */
  s = s.replace(/(\d)[,'](?=\d{3}(\D|$))/g, '$1').replace(/(\d)\s(?=\d{3}(\D|$))/g, '$1');
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(s)) return null;
  const core = s.replace(/^[+-]/, '');
  if (!hadUnit && /^0\d+$/.test(core)) return null; /* كود يبدأ بصفر — يفضل نصا */
  if (core.replace(/\D/g, '').length > 15) return null; /* رقم طويل (موبايل/كود) */
  const n = Number(s);
  return isFinite(n) ? (neg ? -Math.abs(n) : n) : null;
}
function convertTextCell(raw: string): Cell {
  const s = raw.replace(/ /g, ' ').trim().replace(/\s+/g, ' ');
  if (!s) return null;
  if (/^true$/i.test(s)) return 'نعم';
  if (/^false$/i.test(s)) return 'لا';
  if (/^#(DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A|NULL!)$/i.test(s)) return null;
  const d = parseDateText(s);
  if (d) return d;
  const n = parseNumericText(s);
  if (n !== null) return n;
  return s;
}
function serialToISO(v: number, date1904: boolean): string | null {
  if (!isFinite(v) || v < 0) return null;
  const days = Math.floor(v);
  const frac = v - days;
  if (days === 0) {
    const mins = Math.round(frac * 24 * 60);
    return `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  }
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : days >= 61 ? Date.UTC(1899, 11, 30) : Date.UTC(1899, 11, 31);
  const dt = new Date(epoch + days * 86400000);
  return validISODate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}
const DATE_FMT_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 57]);
function isDateFormat(id: number, code?: string): boolean {
  if (DATE_FMT_IDS.has(id)) return true;
  if (!code) return false;
  const c = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').toLowerCase();
  if (/yyyy|yy/.test(c)) return true;
  if (/(^|[^a-z])d{1,4}([^a-z]|$)/.test(c) && /m/.test(c)) return true;
  if (/mmm/.test(c)) return true;
  if (/h{1,2}:m{1,2}/.test(c) || /m{1,2}:s{1,2}/.test(c)) return true;
  return false;
}
function isPercentFormat(id: number, code?: string): boolean {
  return id === 9 || id === 10 || (!!code && code.includes('%'));
}
function styledNumber(v: number, fmtId: number, formats: Map<number, string>, date1904: boolean): Cell {
  const code = formats.get(fmtId);
  if (isDateFormat(fmtId, code)) return serialToISO(v, date1904) ?? v;
  if (isPercentFormat(fmtId, code)) return Math.round(v * 100 * 1e6) / 1e6;
  return v;
}

/* ----- اكتشاف صف العناوين وتنضيف الشيت ----- */
const HEADER_KEYWORD_RE = /اسم|عميل|مندوب|موظف|تاريخ|مبلغ|قيمة|منتج|صنف|قسم|حالة|كمية|سعر|راتب|بنك|منطقة|محصل|متبقي|هدف|بيان|فئة|مورد|فاتورة|name|date|amount|total|price|qty|quantity|status|client|customer|product|region|salary|bank|type/i;
function detectHeaderRow(rows: Cell[][]): number {
  const width = Math.max(...rows.map((r) => r.length), 0);
  let best = -1;
  let bestScore = -Infinity;
  const limit = Math.min(15, rows.length);
  for (let i = 0; i < limit; i++) {
    const cells = rows[i];
    const nonEmpty = cells.filter((c) => c !== null && String(c).trim() !== '');
    if (!nonEmpty.length) continue;
    let textCells = 0, numericCells = 0, keywords = 0;
    const uniques = new Set<string>();
    nonEmpty.forEach((c) => {
      if (typeof c === 'number') { numericCells++; return; }
      const s = String(c).trim();
      uniques.add(s.toLowerCase());
      if (parseNumericText(s) !== null || parseDateText(s)) numericCells++;
      else { textCells++; if (HEADER_KEYWORD_RE.test(s)) keywords++; }
    });
    if (width === 1 && !keywords) continue;
    const next = rows.slice(i + 1, i + 21);
    const avgNextWidth = next.length
      ? next.reduce((a, r) => a + r.filter((c) => c !== null && String(c).trim() !== '').length, 0) / next.length
      : 0;
    const nextHasValues = next.some((r) => r.some((c) => typeof c === 'number' || (typeof c === 'string' && (parseNumericText(c) !== null || !!parseDateText(c.trim())))));
    let score = textCells * 3 + uniques.size * 1.5 - numericCells * 4 + keywords * 3;
    if (nonEmpty.length >= 2) score += 2;
    if (nonEmpty.length === 1 && width > 2) score -= 12; /* عنوان مدمج فوق الجدول */
    score -= Math.abs(nonEmpty.length - avgNextWidth) * 0.6;
    if (nextHasValues) score += 3;
    if (!next.length) score -= 6;
    score -= i * 0.3;
    if (score > bestScore) { bestScore = score; best = i; }
  }
  return bestScore >= 2 ? best : -1;
}

async function normalizeRawSheet(raw: RawSheet, onProgress?: ProgressFn): Promise<ParsedSheetInfo> {
  const warnings: string[] = [];
  let grid = raw.grid.filter((r) => r.some((c) => c !== null && String(c).trim() !== ''));
  if (!grid.length) {
    return { name: raw.name, sheet: null, kind: 'generic', skippedRows: 0, converted: 0, hidden: raw.hidden, warnings };
  }
  if (grid.length > MAX_ROWS) {
    throw new UploadError('الملف ضخم جدا',
      `شيت «${raw.name}» فيه أكثر من ${fmt(MAX_ROWS)} صف، وده أكبر من اللي يقدر المتصفح يحلله بأمان.`,
      'قسّم الملف على أكثر من ملف، أو احذف الصفوف القديمة، ثم ارفع كل جزء لوحده.');
  }
  /* حذف الأعمدة الفاضية بالكامل */
  const maxCol = Math.max(...grid.map((r) => r.length));
  const keepCols: number[] = [];
  for (let c = 0; c < maxCol; c++) {
    if (grid.some((r) => r[c] !== null && r[c] !== undefined && String(r[c]).trim() !== '')) keepCols.push(c);
  }
  if (keepCols.length > MAX_COLS) {
    warnings.push(`شيت «${raw.name}» فيه ${fmt(keepCols.length)} عمود — تم أخذ أول ${fmt(MAX_COLS)} عمود فقط.`);
    keepCols.length = MAX_COLS;
  }
  grid = grid.map((r) => keepCols.map((c) => r[c] ?? null));

  const headerIdx = detectHeaderRow(grid);
  const skippedRows = headerIdx > 0 ? headerIdx : 0;
  const width = grid[0].length;
  const seenNames = new Map<string, number>();
  const headers = Array.from({ length: width }, (_, i) => {
    let h = headerIdx >= 0 ? cellText(grid[headerIdx][i]).replace(/\s+/g, ' ').trim() : '';
    if (!h) h = `عمود ${i + 1}`;
    const n = (seenNames.get(h) || 0) + 1;
    seenNames.set(h, n);
    return n > 1 ? `${h} (${n})` : h;
  });
  const dataRaw = headerIdx >= 0 ? grid.slice(headerIdx + 1) : grid;
  const rows: Cell[][] = [];
  let converted = 0;
  for (let i = 0; i < dataRaw.length; i++) {
    const r = dataRaw[i];
    const out: Cell[] = new Array(width);
    let any = false;
    for (let j = 0; j < width; j++) {
      const c = r[j] ?? null;
      if (typeof c === 'string') {
        const v = convertTextCell(c);
        if (v !== c.trim()) converted++;
        out[j] = v;
      } else out[j] = c;
      if (out[j] !== null && String(out[j]).trim() !== '') any = true;
    }
    if (any) rows.push(out);
    if (onProgress && i > 0 && i % 4000 === 0) {
      onProgress(70 + Math.round((i / dataRaw.length) * 25), `بننضف ونحوّل بيانات «${raw.name}»… ${fmt(i)} صف`);
      await yieldUI();
    }
  }
  if (!rows.length) {
    return { name: raw.name, sheet: null, kind: 'generic', skippedRows, converted, hidden: raw.hidden, warnings };
  }
  const sheet: SheetData = { name: raw.name, headers, rows };
  return { name: raw.name, sheet, kind: detectKind(sheet), skippedRows, converted, hidden: raw.hidden, warnings };
}

function mergeParsedSheets(parsed: ParsedFile): SheetData | null {
  const infos = parsed.sheets.filter((s) => s.sheet);
  if (!infos.length) return null;
  if (infos.length === 1) return infos[0].sheet;
  const headers: string[] = ['الشيت'];
  infos.forEach((info) => info.sheet!.headers.forEach((h) => { if (!headers.includes(h)) headers.push(h); }));
  const rows: Cell[][] = [];
  infos.forEach((info) => {
    const idx = info.sheet!.headers.map((h) => headers.indexOf(h));
    info.sheet!.rows.forEach((r) => {
      const out: Cell[] = new Array(headers.length).fill(null);
      out[0] = info.name;
      idx.forEach((target, j) => { out[target] = r[j] ?? null; });
      rows.push(out);
    });
  });
  return { name: `${parsed.fileName.replace(/\.[^.]+$/, '')} — كل الشيتات`, headers, rows };
}

/* ----- ZIP (لملفات xlsx) ----- */
interface ZipEntry { name: string; method: number; compSize: number; size: number; localOffset: number; encrypted: boolean }
function readZipDirectory(buf: ArrayBuffer): Map<string, ZipEntry> {
  const dv = new DataView(buf);
  const bytes = new Uint8Array(buf);
  let eocd = -1;
  const scanFrom = Math.max(0, buf.byteLength - 65557);
  for (let i = buf.byteLength - 22; i >= scanFrom; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) {
    throw new UploadError('الملف تالف أو مش ملف إكسل حقيقي',
      'مش لاقيين بنية ملف xlsx السليمة جواه — غالبا الملف تالف أو اتسمى بامتداد غلط.',
      'افتح الملف في إكسل، واحفظه من جديد بصيغة Excel Workbook (.xlsx)، ثم ارفعه تاني.');
  }
  let count = dv.getUint16(eocd + 10, true);
  let cdOffset = dv.getUint32(eocd + 16, true);
  if (count === 0xffff || cdOffset === 0xffffffff) {
    /* ZIP64 */
    for (let i = eocd - 20; i >= Math.max(0, eocd - 200); i--) {
      if (dv.getUint32(i, true) === 0x07064b50) {
        const z64 = Number(dv.getBigUint64(i + 8, true));
        if (dv.getUint32(z64, true) === 0x06064b50) {
          count = Number(dv.getBigUint64(z64 + 32, true));
          cdOffset = Number(dv.getBigUint64(z64 + 48, true));
        }
        break;
      }
    }
  }
  const entries = new Map<string, ZipEntry>();
  let p = cdOffset;
  for (let i = 0; i < count && p + 46 <= buf.byteLength; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    let compSize = dv.getUint32(p + 20, true);
    let size = dv.getUint32(p + 24, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    let localOffset = dv.getUint32(p + 42, true);
    const nameBytes = bytes.subarray(p + 46, p + 46 + nameLen);
    const name = new TextDecoder('utf-8').decode(nameBytes);
    if (size === 0xffffffff || compSize === 0xffffffff || localOffset === 0xffffffff) {
      let ep = p + 46 + nameLen;
      const extraEnd = ep + extraLen;
      while (ep + 4 <= extraEnd) {
        const tag = dv.getUint16(ep, true);
        const len = dv.getUint16(ep + 2, true);
        if (tag === 0x0001) {
          let q = ep + 4;
          if (size === 0xffffffff) { size = Number(dv.getBigUint64(q, true)); q += 8; }
          if (compSize === 0xffffffff) { compSize = Number(dv.getBigUint64(q, true)); q += 8; }
          if (localOffset === 0xffffffff) { localOffset = Number(dv.getBigUint64(q, true)); }
        }
        ep += 4 + len;
      }
    }
    entries.set(name.replace(/\\/g, '/'), { name, method, compSize, size, localOffset, encrypted: (flags & 1) === 1 });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}
async function unzipEntry(buf: ArrayBuffer, entry: ZipEntry): Promise<Uint8Array> {
  if (entry.encrypted) {
    throw new UploadError('الملف محمي بكلمة سر',
      'ملف الإكسل ده مشفر أو محمي بكلمة سر، فمش هنقدر نقرأ بياناته.',
      'افتحه في إكسل، شيل الحماية أو احفظ نسخة بدون كلمة سر، ثم ارفع النسخة الجديدة.');
  }
  const dv = new DataView(buf);
  const p = entry.localOffset;
  if (p + 30 > buf.byteLength || dv.getUint32(p, true) !== 0x04034b50) {
    throw new UploadError('الملف تالف', 'جزء من بنية الملف الداخلية مش سليم.', 'احفظ الملف من جديد من إكسل بصيغة xlsx وارفعه تاني.');
  }
  const nameLen = dv.getUint16(p + 26, true);
  const extraLen = dv.getUint16(p + 28, true);
  const start = p + 30 + nameLen + extraLen;
  const comp = new Uint8Array(buf, start, Math.min(entry.compSize, buf.byteLength - start));
  if (entry.method === 0) return comp.slice();
  if (entry.method !== 8) {
    throw new UploadError('صيغة ضغط غير مدعومة', 'الملف مضغوط بطريقة غير معتادة.', 'احفظه من إكسل بصيغة xlsx عادية وارفعه تاني.');
  }
  const DS = (window as unknown as { DecompressionStream?: typeof DecompressionStream }).DecompressionStream;
  if (!DS) {
    throw new UploadError('المتصفح قديم',
      'المتصفح ده مش بيدعم فك ضغط ملفات xlsx.',
      'حدّث المتصفح، أو احفظ الملف من إكسل بصيغة CSV وارفعه.');
  }
  try {
    const stream = new Blob([comp as BlobPart]).stream().pipeThrough(new DS('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    throw new UploadError('الملف تالف', 'تعذر فك ضغط محتوى الملف — غالبا التحميل أو النسخ ما كملش.', 'انسخ الملف من جديد أو احفظه من إكسل بصيغة xlsx وارفعه تاني.');
  }
}

/* ----- XML helpers ----- */
function parseXmlBytes(bytes: Uint8Array): Document {
  const text = new TextDecoder('utf-8').decode(bytes).replace(/^﻿/, '');
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length) {
    throw new UploadError('الملف تالف', 'محتوى الملف الداخلي مش سليم.', 'احفظ الملف من جديد من إكسل بصيغة xlsx وارفعه تاني.');
  }
  return doc;
}
const xmlEls = (root: Document | Element, local: string): Element[] =>
  Array.from(root.getElementsByTagNameNS('*', local));
function richText(el: Element): string {
  let out = '';
  xmlEls(el, 't').forEach((t) => {
    let node: Element | null = t.parentElement;
    let phonetic = false;
    while (node && node !== el) { if (node.localName === 'rPh') { phonetic = true; break; } node = node.parentElement; }
    if (!phonetic) out += t.textContent || '';
  });
  return out;
}
function colLettersToIndex(ref: string): number {
  const m = ref.match(/^([A-Z]+)/i);
  if (!m) return -1;
  let n = 0;
  for (const ch of m[1].toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
function fillMerges(grid: Cell[][], merges: { r1: number; c1: number; r2: number; c2: number }[]) {
  merges.forEach(({ r1, c1, r2, c2 }) => {
    const v = grid[r1]?.[c1] ?? null;
    if (v === null || String(v).trim() === '') return;
    if ((r2 - r1 + 1) * (c2 - c1 + 1) > 20000) return;
    for (let r = r1; r <= r2; r++) {
      if (!grid[r]) grid[r] = [];
      for (let c = c1; c <= c2; c++) {
        if (grid[r][c] === null || grid[r][c] === undefined || String(grid[r][c]).trim() === '') grid[r][c] = v;
      }
    }
  });
}

/* ----- xlsx ----- */
async function parseXlsx(buf: ArrayBuffer, onProgress: ProgressFn): Promise<RawSheet[]> {
  const entries = readZipDirectory(buf);
  const get = async (path: string) => {
    const e = entries.get(path);
    return e ? unzipEntry(buf, e) : null;
  };
  if (!entries.has('xl/workbook.xml')) {
    if (entries.has('content.xml') || entries.has('META-INF/manifest.xml')) {
      throw new UploadError('دي صيغة ODS مش إكسل',
        'الملف ده بصيغة LibreOffice/OpenOffice (.ods) حتى لو امتداده مختلف.',
        'افتحه في إكسل أو LibreOffice واحفظه بصيغة Excel (.xlsx) أو CSV، ثم ارفعه تاني.');
    }
    throw new UploadError('مش ملف إكسل xlsx سليم',
      'الملف مضغوط لكن مش جواه شيتات إكسل.',
      'تأكد إنك اخترت ملف الإكسل الصح، أو احفظه من جديد بصيغة xlsx.');
  }
  onProgress(25, 'بنقرأ بنية ملف الإكسل…');
  const wbDoc = parseXmlBytes((await get('xl/workbook.xml'))!);
  const date1904 = xmlEls(wbDoc, 'workbookPr').some((el) => /^(1|true)$/i.test(el.getAttribute('date1904') || ''));
  const rels = new Map<string, string>();
  const relsBytes = await get('xl/_rels/workbook.xml.rels');
  if (relsBytes) {
    xmlEls(parseXmlBytes(relsBytes), 'Relationship').forEach((el) => {
      const id = el.getAttribute('Id') || '';
      let target = (el.getAttribute('Target') || '').replace(/\\/g, '/');
      if (target.startsWith('/')) target = target.slice(1);
      else if (!target.startsWith('xl/')) target = `xl/${target}`;
      target = target.replace(/xl\/[^/]+\/\.\.\//g, 'xl/');
      rels.set(id, target);
    });
  }
  const sheetDefs = xmlEls(wbDoc, 'sheet').map((el, i) => {
    const rid = el.getAttribute('r:id') || el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || '';
    return {
      name: el.getAttribute('name') || `شيت ${i + 1}`,
      path: rels.get(rid) || `xl/worksheets/sheet${i + 1}.xml`,
      hidden: (el.getAttribute('state') || 'visible') !== 'visible',
    };
  }).filter((s) => entries.has(s.path));
  if (!sheetDefs.length) {
    throw new UploadError('الملف فاضي', 'مش لاقيين أي شيت بيانات جوة الملف.', 'تأكد إن الملف فيه شيت فيه بيانات، واحفظه وارفعه تاني.');
  }
  onProgress(35, 'بنقرأ النصوص والتنسيقات…');
  let shared: string[] = [];
  const sharedBytes = await get('xl/sharedStrings.xml');
  if (sharedBytes) shared = xmlEls(parseXmlBytes(sharedBytes), 'si').map((si) => richText(si));

  const formats = new Map<number, string>();
  const xfFmtIds: number[] = [];
  const stylesBytes = await get('xl/styles.xml');
  if (stylesBytes) {
    const stDoc = parseXmlBytes(stylesBytes);
    xmlEls(stDoc, 'numFmt').forEach((el) => {
      formats.set(Number(el.getAttribute('numFmtId')), el.getAttribute('formatCode') || '');
    });
    const cellXfs = xmlEls(stDoc, 'cellXfs')[0];
    if (cellXfs) {
      Array.from(cellXfs.children).forEach((xf) => xfFmtIds.push(Number(xf.getAttribute('numFmtId') || 0)));
    }
  }

  const rawSheets: RawSheet[] = [];
  for (let si = 0; si < sheetDefs.length; si++) {
    const def = sheetDefs[si];
    onProgress(40 + Math.round((si / sheetDefs.length) * 25), `بنقرأ شيت «${def.name}» (${si + 1} من ${sheetDefs.length})…`);
    await yieldUI();
    const doc = parseXmlBytes((await get(def.path))!);
    const grid: Cell[][] = [];
    let maxRow = -1;
    const rowEls = xmlEls(doc, 'row');
    for (let ri = 0; ri < rowEls.length; ri++) {
      const rowEl = rowEls[ri];
      const rAttr = Number(rowEl.getAttribute('r'));
      const rIdx = rAttr > 0 ? rAttr - 1 : ri;
      if (rIdx > MAX_ROWS) {
        throw new UploadError('الملف ضخم جدا', `شيت «${def.name}» فيه صفوف أكثر من ${fmt(MAX_ROWS)}.`, 'قسّم البيانات على أكثر من ملف وارفع كل جزء لوحده.');
      }
      if (!grid[rIdx]) grid[rIdx] = [];
      let nextCol = 0;
      Array.from(rowEl.children).forEach((c) => {
        if (c.localName !== 'c') return;
        const ref = c.getAttribute('r') || '';
        let col = colLettersToIndex(ref);
        if (col < 0) col = nextCol;
        nextCol = col + 1;
        if (col > 1023) return;
        const t = c.getAttribute('t') || 'n';
        const styleIdx = Number(c.getAttribute('s') || -1);
        const fmtId = styleIdx >= 0 ? xfFmtIds[styleIdx] ?? 0 : 0;
        const vEl = Array.from(c.children).find((x) => x.localName === 'v');
        const vText = vEl ? vEl.textContent || '' : '';
        let value: Cell = null;
        if (t === 's') {
          const idx = parseInt(vText, 10);
          value = Number.isFinite(idx) ? shared[idx] ?? null : null;
        } else if (t === 'inlineStr') {
          const isEl = Array.from(c.children).find((x) => x.localName === 'is');
          value = isEl ? richText(isEl) : null;
        } else if (t === 'str') {
          value = vText === '' ? null : vText;
        } else if (t === 'b') {
          value = vText === '1' || /^true$/i.test(vText) ? 'نعم' : 'لا';
        } else if (t === 'e') {
          value = null;
        } else if (vText !== '') {
          const n = Number(vText);
          value = isFinite(n) ? styledNumber(n, fmtId, formats, date1904) : vText;
        }
        grid[rIdx][col] = value;
        if (rIdx > maxRow) maxRow = rIdx;
      });
      if (ri > 0 && ri % 4000 === 0) {
        onProgress(40 + Math.round(((si + ri / Math.max(1, rowEls.length)) / sheetDefs.length) * 25),
          `بنقرأ شيت «${def.name}»… ${fmt(ri)} صف`);
        await yieldUI();
      }
    }
    const merges: { r1: number; c1: number; r2: number; c2: number }[] = [];
    xmlEls(doc, 'mergeCell').forEach((el) => {
      const ref = el.getAttribute('ref') || '';
      const m = ref.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i);
      if (m) merges.push({ c1: colLettersToIndex(m[1]), r1: +m[2] - 1, c2: colLettersToIndex(m[3]), r2: +m[4] - 1 });
    });
    fillMerges(grid, merges);
    const dense: Cell[][] = [];
    for (let r = 0; r <= maxRow; r++) dense.push(grid[r] || []);
    rawSheets.push({ name: def.name, grid: dense, hidden: def.hidden });
  }
  return rawSheets;
}

/* ----- xls: حاوية OLE/CFB ----- */
function readCfbStream(buf: ArrayBuffer, wanted: string[]): Uint8Array {
  const dv = new DataView(buf);
  const bytes = new Uint8Array(buf);
  const sectorSize = 1 << dv.getUint16(30, true);
  const miniSize = 1 << dv.getUint16(32, true);
  const firstDir = dv.getUint32(48, true);
  const miniCutoff = dv.getUint32(56, true);
  const firstMiniFat = dv.getUint32(60, true);
  const firstDifat = dv.getUint32(68, true);
  const sectorAt = (sid: number) => 512 + sid * sectorSize;
  const fatSectors: number[] = [];
  for (let i = 0; i < 109; i++) {
    const sid = dv.getUint32(76 + i * 4, true);
    if (sid < 0xfffffffa) fatSectors.push(sid);
  }
  let difat = firstDifat;
  let guard = 0;
  while (difat < 0xfffffffa && guard++ < 10000) {
    const base = sectorAt(difat);
    const per = sectorSize / 4 - 1;
    for (let i = 0; i < per; i++) {
      const sid = dv.getUint32(base + i * 4, true);
      if (sid < 0xfffffffa) fatSectors.push(sid);
    }
    difat = dv.getUint32(base + per * 4, true);
  }
  const fat: number[] = [];
  fatSectors.forEach((sid) => {
    const base = sectorAt(sid);
    for (let i = 0; i < sectorSize / 4; i++) fat.push(dv.getUint32(base + i * 4, true));
  });
  const chainBytes = (start: number, table: number[], unit: number, container?: Uint8Array): Uint8Array => {
    const parts: Uint8Array[] = [];
    let sid = start;
    let steps = 0;
    while (sid < 0xfffffffa && steps++ < 2000000) {
      if (container) parts.push(container.subarray(sid * unit, sid * unit + unit));
      else parts.push(bytes.subarray(sectorAt(sid), sectorAt(sid) + unit));
      sid = table[sid];
      if (sid === undefined) break;
    }
    const total = parts.reduce((a, p) => a + p.length, 0);
    const out = new Uint8Array(total);
    let off = 0;
    parts.forEach((p) => { out.set(p, off); off += p.length; });
    return out;
  };
  const dirBytes = chainBytes(firstDir, fat, sectorSize);
  const ddv = new DataView(dirBytes.buffer, dirBytes.byteOffset, dirBytes.byteLength);
  interface DirEntry { name: string; type: number; start: number; size: number }
  const dirEntries: DirEntry[] = [];
  for (let off = 0; off + 128 <= dirBytes.length; off += 128) {
    const nameLen = ddv.getUint16(off + 64, true);
    if (nameLen < 2) continue;
    const name = new TextDecoder('utf-16le').decode(dirBytes.subarray(off, off + nameLen - 2));
    dirEntries.push({
      name, type: dirBytes[off + 66],
      start: ddv.getUint32(off + 116, true),
      size: Number(ddv.getBigUint64(off + 120, true)),
    });
  }
  if (dirEntries.some((e) => /encryptioninfo/i.test(e.name))) {
    throw new UploadError('الملف محمي بكلمة سر',
      'ملف الإكسل ده مشفر أو محمي بكلمة سر.',
      'افتحه في إكسل، شيل الحماية أو احفظ نسخة بدون كلمة سر بصيغة xlsx، ثم ارفعها.');
  }
  const entry = dirEntries.find((e) => wanted.some((w) => e.name.toLowerCase() === w.toLowerCase()));
  if (!entry) {
    throw new UploadError('مش ملف إكسل xls سليم',
      'الملف بصيغة قديمة لكن مش جواه بيانات إكسل.',
      'افتحه في إكسل واحفظه بصيغة Excel Workbook (.xlsx) ثم ارفعه تاني.');
  }
  if (entry.size >= miniCutoff) return chainBytes(entry.start, fat, sectorSize).subarray(0, entry.size);
  const root = dirEntries.find((e) => e.type === 5);
  const miniContainer = root ? chainBytes(root.start, fat, sectorSize).subarray(0, root.size) : new Uint8Array(0);
  const miniFatBytes = chainBytes(firstMiniFat, fat, sectorSize);
  const miniFat: number[] = [];
  const mdv = new DataView(miniFatBytes.buffer, miniFatBytes.byteOffset, miniFatBytes.byteLength);
  for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) miniFat.push(mdv.getUint32(i, true));
  return chainBytes(entry.start, miniFat, miniSize, miniContainer).subarray(0, entry.size);
}

/* ----- xls: سجلات BIFF ----- */
class SegmentReader {
  segs: Uint8Array[]; seg = 0; pos = 0;
  constructor(segs: Uint8Array[]) { this.segs = segs; }
  private advance(): boolean {
    while (this.seg < this.segs.length && this.pos >= this.segs[this.seg].length) { this.seg++; this.pos = 0; }
    return this.seg < this.segs.length;
  }
  byte(): number {
    if (!this.advance()) throw new Error('eof');
    return this.segs[this.seg][this.pos++];
  }
  bytes(n: number): Uint8Array {
    const out = new Uint8Array(n);
    let done = 0;
    while (done < n) {
      if (!this.advance()) throw new Error('eof');
      const take = Math.min(n - done, this.segs[this.seg].length - this.pos);
      out.set(this.segs[this.seg].subarray(this.pos, this.pos + take), done);
      this.pos += take; done += take;
    }
    return out;
  }
  u16(): number { const b = this.bytes(2); return b[0] | (b[1] << 8); }
  u32(): number { const b = this.bytes(4); return (b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24)) >>> 0; }
  skip(n: number) { this.bytes(n); }
  chars(count: number, wide: boolean): string {
    let out = '';
    let left = count;
    let isWide = wide;
    while (left > 0) {
      if (this.seg >= this.segs.length) throw new Error('eof');
      if (this.pos >= this.segs[this.seg].length) {
        this.seg++; this.pos = 0;
        if (this.seg >= this.segs.length) throw new Error('eof');
        const flag = this.segs[this.seg][this.pos++];
        isWide = (flag & 1) === 1;
        continue;
      }
      const unit = isWide ? 2 : 1;
      const avail = Math.floor((this.segs[this.seg].length - this.pos) / unit);
      if (avail === 0) { this.pos = this.segs[this.seg].length; continue; }
      const take = Math.min(left, avail);
      const slice = this.segs[this.seg].subarray(this.pos, this.pos + take * unit);
      out += isWide ? new TextDecoder('utf-16le').decode(slice) : Array.from(slice, (b) => String.fromCharCode(b)).join('');
      this.pos += take * unit;
      left -= take;
    }
    return out;
  }
}
function biffString(data: Uint8Array, offset: number, biff8: boolean, cchBytes: 1 | 2): { text: string; next: number } {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let p = offset;
  const cch = cchBytes === 1 ? data[p++] : dv.getUint16(p, true);
  if (cchBytes === 2) p += 2;
  if (!biff8) {
    let text = '';
    for (let i = 0; i < cch && p < data.length; i++) text += String.fromCharCode(data[p++]);
    return { text, next: p };
  }
  const flags = data[p++] || 0;
  const rich = flags & 0x08 ? dv.getUint16(p, true) : 0;
  if (flags & 0x08) p += 2;
  const phon = flags & 0x04 ? dv.getUint32(p, true) : 0;
  if (flags & 0x04) p += 4;
  const wide = (flags & 1) === 1;
  const byteLen = cch * (wide ? 2 : 1);
  const slice = data.subarray(p, Math.min(data.length, p + byteLen));
  const text = wide ? new TextDecoder('utf-16le').decode(slice) : Array.from(slice, (b) => String.fromCharCode(b)).join('');
  p += byteLen + rich * 4 + phon;
  return { text, next: p };
}
function decodeRK(rk: number): number {
  const div100 = (rk & 1) === 1;
  const isInt = (rk & 2) === 2;
  let v: number;
  if (isInt) v = rk >> 2;
  else {
    const buf = new ArrayBuffer(8);
    const dv = new DataView(buf);
    dv.setUint32(4, rk & 0xfffffffc, true);
    v = dv.getFloat64(0, true);
  }
  return div100 ? v / 100 : v;
}
async function parseXls(buf: ArrayBuffer, onProgress: ProgressFn): Promise<RawSheet[]> {
  onProgress(25, 'بنقرأ ملف إكسل القديم (xls)…');
  const wb = readCfbStream(buf, ['Workbook', 'Book']);
  const dv = new DataView(wb.buffer, wb.byteOffset, wb.byteLength);
  interface BiffRecord { type: number; data: Uint8Array; offset: number }
  const records: BiffRecord[] = [];
  for (let p = 0; p + 4 <= wb.length;) {
    const type = dv.getUint16(p, true);
    const len = dv.getUint16(p + 2, true);
    records.push({ type, data: wb.subarray(p + 4, Math.min(wb.length, p + 4 + len)), offset: p });
    p += 4 + len;
    if (len === 0 && type === 0) break;
  }
  if (!records.length || records[0].type !== 0x0809) {
    throw new UploadError('مش ملف إكسل xls سليم', 'بنية الملف الداخلية مش بنية إكسل.', 'احفظ الملف من إكسل بصيغة xlsx وارفعه تاني.');
  }
  const biff8 = dv.getUint16(records[0].offset + 4, true) >= 0x0600;
  let date1904 = false;
  const formats = new Map<number, string>();
  const xfFmtIds: number[] = [];
  const bounds: { name: string; offset: number; hidden: boolean; sheetType: number }[] = [];
  let sst: string[] = [];
  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const rd = new DataView(rec.data.buffer, rec.data.byteOffset, rec.data.byteLength);
    if (rec.type === 0x0022 && rec.data.length >= 2) date1904 = rd.getUint16(0, true) === 1;
    else if (rec.type === 0x041e && rec.data.length >= 3) {
      formats.set(rd.getUint16(0, true), biffString(rec.data, 2, biff8, 2).text);
    } else if (rec.type === 0x00e0 && rec.data.length >= 4) {
      xfFmtIds.push(rd.getUint16(2, true));
    } else if (rec.type === 0x0085 && rec.data.length >= 8) {
      const offset = rd.getUint32(0, true);
      const state = rec.data[4];
      const sheetType = rec.data[5];
      const name = biffString(rec.data, 6, biff8, 1).text;
      bounds.push({ name: name || `شيت ${bounds.length + 1}`, offset, hidden: state !== 0, sheetType });
    } else if (rec.type === 0x00fc) {
      const segs = [rec.data];
      let j = i + 1;
      while (j < records.length && records[j].type === 0x003c) { segs.push(records[j].data); j++; }
      try {
        const reader = new SegmentReader(segs);
        reader.u32();
        const unique = reader.u32();
        const out: string[] = [];
        for (let k = 0; k < unique; k++) {
          const cch = reader.u16();
          const flags = reader.byte();
          const rich = flags & 0x08 ? reader.u16() : 0;
          const phon = flags & 0x04 ? reader.u32() : 0;
          out.push(reader.chars(cch, (flags & 1) === 1));
          if (rich) reader.skip(rich * 4);
          if (phon) reader.skip(phon);
        }
        sst = out;
      } catch { sst = []; }
      i = j - 1;
    }
  }
  const sheetBounds = bounds.filter((b) => b.sheetType === 0);
  if (!sheetBounds.length) {
    throw new UploadError('الملف فاضي', 'مش لاقيين أي شيت بيانات جوة الملف.', 'تأكد إن الملف فيه بيانات، واحفظه بصيغة xlsx وارفعه تاني.');
  }
  const rawSheets: RawSheet[] = [];
  for (let si = 0; si < sheetBounds.length; si++) {
    const bound = sheetBounds[si];
    onProgress(40 + Math.round((si / sheetBounds.length) * 25), `بنقرأ شيت «${bound.name}»…`);
    await yieldUI();
    const grid: Cell[][] = [];
    let maxRow = -1;
    const merges: { r1: number; c1: number; r2: number; c2: number }[] = [];
    let pendingString: { r: number; c: number } | null = null;
    const setCell = (r: number, c: number, v: Cell) => {
      if (r > MAX_ROWS) throw new UploadError('الملف ضخم جدا', `شيت «${bound.name}» فيه صفوف أكثر من ${fmt(MAX_ROWS)}.`, 'قسّم البيانات على أكثر من ملف.');
      if (c > 1023) return;
      if (!grid[r]) grid[r] = [];
      grid[r][c] = v;
      if (r > maxRow) maxRow = r;
    };
    let count = 0;
    for (let p = bound.offset; p + 4 <= wb.length;) {
      const type = dv.getUint16(p, true);
      const len = dv.getUint16(p + 2, true);
      const data = wb.subarray(p + 4, Math.min(wb.length, p + 4 + len));
      const rd = new DataView(data.buffer, data.byteOffset, data.byteLength);
      p += 4 + len;
      if (type === 0x000a) break; /* EOF الشيت */
      count++;
      if (count % 20000 === 0) await yieldUI();
      try {
        if (type === 0x0203 && data.length >= 14) {
          const fmtId = xfFmtIds[rd.getUint16(4, true)] ?? 0;
          setCell(rd.getUint16(0, true), rd.getUint16(2, true), styledNumber(rd.getFloat64(6, true), fmtId, formats, date1904));
        } else if (type === 0x027e && data.length >= 10) {
          const fmtId = xfFmtIds[rd.getUint16(4, true)] ?? 0;
          setCell(rd.getUint16(0, true), rd.getUint16(2, true), styledNumber(decodeRK(rd.getInt32(6, true)), fmtId, formats, date1904));
        } else if (type === 0x00bd && data.length >= 6) {
          const r = rd.getUint16(0, true);
          const cFirst = rd.getUint16(2, true);
          const cLast = rd.getUint16(data.length - 2, true);
          for (let c = cFirst; c <= cLast; c++) {
            const off = 4 + (c - cFirst) * 6;
            if (off + 6 > data.length - 2) break;
            const fmtId = xfFmtIds[rd.getUint16(off, true)] ?? 0;
            setCell(r, c, styledNumber(decodeRK(rd.getInt32(off + 2, true)), fmtId, formats, date1904));
          }
        } else if (type === 0x00fd && data.length >= 10) {
          setCell(rd.getUint16(0, true), rd.getUint16(2, true), sst[rd.getUint32(6, true)] ?? null);
        } else if (type === 0x0204 && data.length >= 8) {
          setCell(rd.getUint16(0, true), rd.getUint16(2, true), biffString(data, 6, biff8, 2).text);
        } else if (type === 0x0205 && data.length >= 8) {
          setCell(rd.getUint16(0, true), rd.getUint16(2, true), data[7] ? null : data[6] ? 'نعم' : 'لا');
        } else if (type === 0x0006 && data.length >= 14) {
          const r = rd.getUint16(0, true);
          const c = rd.getUint16(2, true);
          if (data[12] === 0xff && data[13] === 0xff) {
            const kindByte = data[6];
            if (kindByte === 0) pendingString = { r, c };
            else if (kindByte === 1) setCell(r, c, data[8] ? 'نعم' : 'لا');
            else setCell(r, c, null);
          } else {
            const fmtId = xfFmtIds[rd.getUint16(4, true)] ?? 0;
            setCell(r, c, styledNumber(rd.getFloat64(6, true), fmtId, formats, date1904));
          }
        } else if (type === 0x0207 && pendingString) {
          setCell(pendingString.r, pendingString.c, biffString(data, 0, biff8, 2).text);
          pendingString = null;
        } else if (type === 0x00e5 && data.length >= 2) {
          const n = rd.getUint16(0, true);
          for (let k = 0; k < n; k++) {
            const off = 2 + k * 8;
            if (off + 8 > data.length) break;
            merges.push({ r1: rd.getUint16(off, true), r2: rd.getUint16(off + 2, true), c1: rd.getUint16(off + 4, true), c2: rd.getUint16(off + 6, true) });
          }
        }
      } catch (e) {
        if (e instanceof UploadError) throw e;
        /* سجل تالف واحد لا يوقف قراءة باقي الشيت */
      }
    }
    fillMerges(grid, merges);
    const dense: Cell[][] = [];
    for (let r = 0; r <= maxRow; r++) dense.push(grid[r] || []);
    rawSheets.push({ name: bound.name, grid: dense, hidden: bound.hidden });
  }
  return rawSheets;
}

/* ----- نصوص: csv/tsv وملفات xls المزيفة ----- */
function decodeTextBytes(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, '');
  } catch {
    try { return new TextDecoder('windows-1256').decode(bytes); }
    catch { return new TextDecoder('utf-8').decode(bytes); }
  }
}
function parseDelimited(text: string, forcedDelim?: string): Cell[][] {
  let body = text.replace(/^﻿/, '');
  let delim = forcedDelim || '';
  const sepMatch = body.match(/^sep=(.)\r?\n/i);
  if (sepMatch) { delim = sepMatch[1]; body = body.slice(sepMatch[0].length); }
  if (!delim) {
    const lines = body.split(/\r?\n/).filter((l) => l.trim()).slice(0, 10);
    let bestScore = -1;
    ['\t', ';', ',', '|'].forEach((cand) => {
      const counts = lines.map((l) => {
        let n = 0, inQ = false;
        for (const ch of l) { if (ch === '"') inQ = !inQ; else if (ch === cand && !inQ) n++; }
        return n;
      });
      const total = counts.reduce((a, b) => a + b, 0);
      const consistent = counts.filter((n) => n > 0).length;
      const score = total > 0 ? consistent * 100 + total : -1;
      if (score > bestScore) { bestScore = score; delim = cand; }
    });
    if (!delim) delim = ',';
  }
  const rows: Cell[][] = [];
  let row: string[] = [], cur = '', inQ = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (inQ) {
      if (ch === '"') { if (body[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += ch;
    } else if (ch === '"' && cur === '') inQ = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && body[i + 1] === '\n') i++;
      row.push(cur); cur = ''; rows.push(row); row = [];
    } else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
function parseSpreadsheetML(text: string): RawSheet[] {
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length) {
    throw new UploadError('الملف تالف', 'محتوى الملف مش سليم.', 'احفظ الملف من إكسل بصيغة xlsx أو CSV وارفعه تاني.');
  }
  const sheets: RawSheet[] = [];
  xmlEls(doc, 'Worksheet').forEach((ws, wi) => {
    const name = ws.getAttribute('ss:Name') || ws.getAttribute('Name') || `شيت ${wi + 1}`;
    const grid: Cell[][] = [];
    let rIdx = 0;
    xmlEls(ws, 'Row').forEach((rowEl) => {
      const idxAttr = Number(rowEl.getAttribute('ss:Index') || rowEl.getAttribute('Index'));
      if (idxAttr > 0) rIdx = idxAttr - 1;
      const row: Cell[] = [];
      let cIdx = 0;
      Array.from(rowEl.children).filter((c) => c.localName === 'Cell').forEach((cell) => {
        const cAttr = Number(cell.getAttribute('ss:Index') || cell.getAttribute('Index'));
        if (cAttr > 0) cIdx = cAttr - 1;
        const dataEl = Array.from(cell.children).find((x) => x.localName === 'Data');
        const type = dataEl?.getAttribute('ss:Type') || dataEl?.getAttribute('Type') || 'String';
        const raw = dataEl ? dataEl.textContent || '' : '';
        let value: Cell = raw === '' ? null : raw;
        if (type === 'Number' && raw !== '') { const n = Number(raw); value = isFinite(n) ? n : raw; }
        else if (type === 'DateTime' && raw) value = raw.slice(0, 10);
        else if (type === 'Boolean') value = raw === '1' || /^true$/i.test(raw) ? 'نعم' : 'لا';
        row[cIdx] = value;
        const mergeAcross = Number(cell.getAttribute('ss:MergeAcross') || cell.getAttribute('MergeAcross') || 0);
        for (let k = 1; k <= mergeAcross; k++) row[cIdx + k] = value;
        cIdx += 1 + mergeAcross;
      });
      grid[rIdx] = row;
      rIdx++;
    });
    sheets.push({ name, grid });
  });
  return sheets;
}
function parseHtmlTables(text: string): RawSheet[] {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const tables = Array.from(doc.querySelectorAll('table'));
  return tables.map((table, ti) => {
    const caption = table.querySelector('caption')?.textContent?.trim();
    const grid: Cell[][] = Array.from(table.querySelectorAll('tr')).map((tr) =>
      Array.from(tr.querySelectorAll('th,td')).map((td) => (td.textContent || '').replace(/\s+/g, ' ').trim() || null));
    return { name: caption || `جدول ${ti + 1}`, grid };
  });
}

async function parseUploadedFile(file: File, onProgress: ProgressFn): Promise<ParsedFile> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (file.size === 0) {
    throw new UploadError('الملف فاضي', 'حجم الملف صفر — مفيش أي بيانات جواه.', 'تأكد إنك اخترت الملف الصح اللي فيه البيانات، وارفعه تاني.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new UploadError('الملف ضخم جدا',
      `حجم الملف ${(file.size / 1024 / 1024).toFixed(1)} ميجا، والحد الأقصى للرفع ${MAX_FILE_BYTES / 1024 / 1024} ميجا.`,
      'احذف الشيتات أو الصفوف غير المهمة، أو احفظه بصيغة CSV (أخف بكتير)، أو قسّمه على أكثر من ملف.');
  }
  onProgress(5, `بنقرأ «${file.name}»…`);
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 8));
  const isZip = head[0] === 0x50 && head[1] === 0x4b && (head[2] === 0x03 || head[2] === 0x05 || head[2] === 0x07);
  const isOle = head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0;
  onProgress(15, 'بنتعرف على صيغة الملف…');
  await yieldUI();

  let rawSheets: RawSheet[];
  if (isZip) rawSheets = await parseXlsx(buf, onProgress);
  else if (isOle) rawSheets = await parseXls(buf, onProgress);
  else {
    const bytes = new Uint8Array(buf);
    const sample = bytes.subarray(0, Math.min(2048, bytes.length));
    const binaryish = sample.filter((b) => b === 0 || (b < 9) || (b > 13 && b < 32)).length > sample.length * 0.1
      && !(bytes[0] === 0xff && bytes[1] === 0xfe) && !(bytes[0] === 0xfe && bytes[1] === 0xff);
    if (binaryish) {
      throw new UploadError('صيغة الملف غير مدعومة',
        `الملف ده مش إكسل ولا CSV — الامتداد «.${ext || '؟'}» مش من الصيغ المدعومة.`,
        'الصيغ المدعومة: xlsx وxls وcsv وtsv. افتح الملف في إكسل واحفظه بواحدة منهم ثم ارفعه.');
    }
    onProgress(30, 'بنقرأ الملف النصي…');
    const text = decodeTextBytes(bytes);
    const trimmed = text.trimStart();
    if (trimmed.startsWith('<') && /office:spreadsheet|<Workbook[\s>]/i.test(trimmed.slice(0, 4000))) {
      rawSheets = parseSpreadsheetML(text);
    } else if (trimmed.startsWith('<') && /<table[\s>]/i.test(text)) {
      rawSheets = parseHtmlTables(text);
      if (!rawSheets.length) {
        throw new UploadError('مش لاقيين جدول في الملف', 'الملف ده صفحة HTML من غير جداول بيانات.', 'احفظ البيانات من إكسل بصيغة xlsx أو CSV وارفعها.');
      }
    } else if (trimmed.startsWith('<')) {
      throw new UploadError('صيغة الملف غير مدعومة', 'الملف ده مش جدول بيانات.', 'الصيغ المدعومة: xlsx وxls وcsv وtsv — احفظه بواحدة منهم وارفعه.');
    } else {
      const grid = parseDelimited(text, ext === 'tsv' ? '\t' : undefined);
      rawSheets = [{ name: file.name.replace(/\.[^.]+$/, '') || 'البيانات', grid }];
    }
  }

  onProgress(68, 'بنكتشف صف العناوين وننضف البيانات…');
  await yieldUI();
  const sheets: ParsedSheetInfo[] = [];
  for (const raw of rawSheets) sheets.push(await normalizeRawSheet(raw, onProgress));
  const withData = sheets.filter((s) => s.sheet);
  if (!withData.length) {
    throw new UploadError('الملف فاضي',
      `قرينا الملف لكن مش لاقيين أي صفوف بيانات${sheets.length ? ` (الشيتات: ${sheets.map((s) => s.name).join('، ')})` : ''}.`,
      'تأكد إن الشيت فيه عناوين وصفوف بيانات تحتها، واحفظ الملف وارفعه تاني.');
  }
  const totalRows = withData.reduce((a, s) => a + (s.sheet?.rows.length || 0), 0);
  const warnings: string[] = [];
  sheets.forEach((s) => warnings.push(...s.warnings));
  const skipped = withData.reduce((a, s) => a + s.skippedRows, 0);
  if (skipped) warnings.push(`تم تخطي ${fmt(skipped)} صف عنوان/فراغات قبل صف العناوين الرئيسي تلقائيا.`);
  const converted = withData.reduce((a, s) => a + s.converted, 0);
  if (converted) warnings.push(`تم تحويل ${fmt(converted)} قيمة مكتوبة كنص (أرقام/تواريخ/عملات/نسب) لقيم حقيقية يقدر النظام يحسبها.`);
  const emptyNames = sheets.filter((s) => !s.sheet).map((s) => s.name);
  if (emptyNames.length) warnings.push(`شيتات فاضية تم تجاهلها: ${emptyNames.join('، ')}.`);
  if (file.size > 10 * 1024 * 1024 || totalRows > 30000) {
    warnings.push(`تنبيه: ده ملف ضخم (${fmt(totalRows)} صف) — التحليل شغال لكن ممكن يكون أبطأ، وحفظه كمشروع غالبا هيتجاوز حد الحفظ (16KB)، فاستخدمه للتحليل والتصدير مباشرة.`);
  }
  onProgress(100, 'خلصنا قراءة الملف');
  return { fileName: file.name, sheets, warnings, totalRows };
}

/* ================= records API (مشاريع ترتيبك) ================= */
async function listProjects(): Promise<ProjectRecord[]> {
  const res = await fetch("actions", {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.list', args: { collection: 'projects' } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return ((json.data && json.data.records) || []) as ProjectRecord[];
}
async function createProjectRecord(value: ProjectValue, key: string): Promise<ProjectRecord> {
  const res = await fetch("actions", {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.create', args: { collection: 'projects', value, idempotency_key: key } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return json.data as ProjectRecord;
}
async function replaceProjectRecord(id: string, value: ProjectValue): Promise<ProjectRecord> {
  const res = await fetch("actions", {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.replace', args: { collection: 'projects', id, value } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return json.data as ProjectRecord;
}
async function deleteProjectRecord(id: string): Promise<boolean> {
  const res = await fetch("actions", {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.delete', args: { collection: 'projects', id } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return !!json.data;
}

/* ================= downloads ================= */
function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const escXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function cleanedRows(sheet: SheetData): Cell[][] {
  const seen = new Set<string>();
  return sheet.rows.filter((r) => {
    if (r.every((c) => c === null || String(c).trim() === '')) return false;
    const key = r.map(cellText).join('');
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}
function downloadCSV(sheet: SheetData) {
  const q = (c: Cell) => { const s = cellText(c); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = [sheet.headers.map(q).join(','), ...cleanedRows(sheet).map((r) => r.map(q).join(','))];
  downloadBlob(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'tarteebk-data.csv');
}

function downloadExcelFormatted(title: string, sheet: SheetData, summaryLines: string[]) {
  const widths = sheet.headers.map((h) => Math.min(280, Math.max(90, h.length * 9 + 40)));
  const cellXml = (c: Cell, style?: string) => {
    const n = parseNum(c);
    if (n !== null && typeof c !== 'string') return `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="Number">${n}</Data></Cell>`;
    if (n !== null && /^-?\d+(\.\d+)?$/.test(String(c).trim())) return `<Cell ss:StyleID="num"><Data ss:Type="Number">${n}</Data></Cell>`;
    return `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="String">${escXml(cellText(c))}</Data></Cell>`;
  };
  const headRow = `<Row>${sheet.headers.map((h) => `<Cell ss:StyleID="h"><Data ss:Type="String">${escXml(h)}</Data></Cell>`).join('')}</Row>`;
  const dataRows = cleanedRows(sheet).map((r) => `<Row>${r.map((c) => cellXml(c)).join('')}</Row>`).join('\n');
  const merge = Math.max(0, sheet.headers.length - 1);
  const summaryRows = summaryLines.map((l) => `<Row><Cell ss:MergeAcross="3"><Data ss:Type="String">${escXml(l)}</Data></Cell></Row>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles>
<Style ss:ID="title"><Font ss:Bold="1" ss:Size="14" ss:Color="#0F172A"/></Style>
<Style ss:ID="sub"><Font ss:Color="#64748B"/></Style>
<Style ss:ID="h"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0F172A" ss:Pattern="Solid"/></Style>
<Style ss:ID="num"><NumberFormat ss:Format="#,##0"/></Style>
<Style ss:ID="b"><Font ss:Bold="1"/></Style>
</Styles>
<Worksheet ss:Name="البيانات"><Table>
${widths.map((w) => `<Column ss:Width="${w}"/>`).join('')}
<Row><Cell ss:StyleID="title" ss:MergeAcross="${merge}"><Data ss:Type="String">${escXml(title)}</Data></Cell></Row>
<Row><Cell ss:StyleID="sub" ss:MergeAcross="${merge}"><Data ss:Type="String">ترتيبك | TARTEEBK — اتولّد من ترتيبك — ${new Date().toLocaleDateString('en-GB')}</Data></Cell></Row>
<Row/>
${headRow}
${dataRows}
</Table></Worksheet>
<Worksheet ss:Name="ملخص"><Table>
<Column ss:Width="900"/>
<Row><Cell ss:StyleID="title" ss:MergeAcross="3"><Data ss:Type="String">${escXml(title)}</Data></Cell></Row>
<Row/>
${summaryRows}
</Table></Worksheet>
</Workbook>`;
  downloadBlob(new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' }), 'tarteebk-report.xls');
}

function wrapCanvasLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

async function downloadReportPDF(data: ReportData) {
  const W = 1240, H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#F2F8F8'; ctx.fillRect(0, 0, W, 280);
  ctx.fillStyle = '#C9973F'; ctx.fillRect(0, 280, W, 8);
  /* الشعار الرسمي الشفاف كما هو في رأس التقرير */
  try {
    const logoImg = new Image();
    await new Promise<void>((res, rej) => { logoImg.onload = () => res(); logoImg.onerror = () => rej(new Error('logo')); logoImg.src = logoUrl; });
    const lh = 250;
    const lw = (lh * logoImg.naturalWidth) / Math.max(1, logoImg.naturalHeight);
    ctx.drawImage(logoImg, W - 45 - lw, 15, lw, lh);
  } catch { /* النص البديل أسفل يكفي عند تعذر تحميل الشعار */ }
  ctx.direction = 'rtl'; ctx.textAlign = 'right';
  ctx.fillStyle = '#082F49'; ctx.font = '800 46px Cairo, sans-serif';
  ctx.fillText('ترتيبك | TARTEEBK', W - 300, 100);
  ctx.fillStyle = '#0E7C86'; ctx.font = '700 34px Cairo, sans-serif';
  wrapCanvasLines(ctx, data.title, 720).slice(0, 2).forEach((line, i) => ctx.fillText(line, W - 300, 165 + i * 48));
  ctx.fillStyle = '#64748B'; ctx.font = '500 26px Cairo, sans-serif';
  ctx.fillText(new Date().toLocaleDateString('en-GB'), W - 300, 262);
  ctx.textAlign = 'right';

  let y = 375;
  const heading = (t: string) => {
    y += 30; ctx.fillStyle = '#0F766E'; ctx.font = '800 38px Cairo, sans-serif';
    ctx.fillText(t, W - 70, y); y += 56;
  };
  const body = (t: string, bold = false) => {
    ctx.fillStyle = bold ? '#0F172A' : '#1E293B'; ctx.font = `${bold ? '700' : '500'} 30px Cairo, sans-serif`;
    for (const line of wrapCanvasLines(ctx, t, W - 140)) { ctx.fillText(line, W - 70, y); y += 48; }
  };

  heading('ملخص تنفيذي');
  data.summary.forEach((s) => body(s));
  heading('المؤشرات الرئيسية');
  data.kpis.forEach((k) => body(`${k.label}: ${k.value}`, true));

  if (data.bars.length) {
    heading('أعلى التصنيفات');
    const maxV = Math.max(...data.bars.map((b) => b.value), 1);
    for (const b of data.bars.slice(0, 8)) {
      ctx.fillStyle = '#1E293B'; ctx.font = '700 28px Cairo, sans-serif';
      ctx.fillText(b.label, W - 70, y);
      y += 12;
      const bw = Math.max(8, ((W - 240) * b.value) / maxV);
      ctx.fillStyle = '#0F766E'; ctx.fillRect(W - 70 - bw, y, bw, 26);
      ctx.fillStyle = '#0F172A'; ctx.font = '800 26px Cairo, sans-serif';
      ctx.fillText(fmt(b.value), W - 70 - bw - 14, y + 24);
      y += 52;
      if (y > H - 140) break;
    }
  }
  for (const sec of data.sections) {
    heading(sec.heading);
    sec.lines.forEach((l) => body(l));
    if (y > H - 140) break;
  }
  ctx.fillStyle = '#94A3B8'; ctx.font = '500 26px Cairo, sans-serif';
  ctx.fillText('اتولّد تلقائيا من ترتيبك | TARTEEBK', W - 70, H - 55);

  const jpeg = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.92));
  const img = new Uint8Array(await jpeg.arrayBuffer());
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let len = 0;
  const push = (u: Uint8Array) => { parts.push(u); len += u.length; };
  const obj = (n: number, body: string | Uint8Array) => {
    offsets[n] = len;
    push(enc.encode(`${n} 0 obj\n`));
    push(typeof body === 'string' ? enc.encode(body) : body);
    push(enc.encode('\nendobj\n'));
  };
  push(enc.encode('%PDF-1.4\n'));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>');
  offsets[4] = len;
  push(enc.encode(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`));
  push(img);
  push(enc.encode('\nendstream\nendobj\n'));
  const content = 'q 595 0 0 842 0 0 cm /Im Do Q';
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xrefAt = len;
  let xref = 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i++) xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  push(enc.encode(`${xref}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`));
  downloadBlob(new Blob(parts as BlobPart[], { type: 'application/pdf' }), 'tarteebk-report.pdf');
}

/* ================= templates (بيانات تجريبية) ================= */
type DemoRow = [string, string, string, string, string, number, number, number, number, string];
const DEMO_SALES_ROWS: DemoRow[] = [
  ['أحمد الشريف', 'القاهرة', 'شركة النور', 'لابتوب Pro 14', '2025-01-06', 5, 210000, 210000, 900000, 'مكتمل'],
  ['أحمد الشريف', 'القاهرة', 'أسواق الخير', 'شاشة 27 بوصة', '2025-01-13', 12, 102000, 102000, 900000, 'مكتمل'],
  ['أحمد الشريف', 'القاهرة', 'صيدليات النيل', 'طابعة ليزر', '2025-01-20', 8, 100000, 60000, 900000, 'جزئي'],
  ['أحمد الشريف', 'القاهرة', 'شركة النور', 'سيرفر مكتبي', '2025-01-27', 2, 290000, 290000, 900000, 'مكتمل'],
  ['أحمد الشريف', 'القاهرة', 'مكتبة المعرفة', 'لابتوب Pro 14', '2025-02-10', 4, 168000, 168000, 900000, 'مكتمل'],
  ['أحمد الشريف', 'القاهرة', 'أسواق الخير', 'كرسي مكتب', '2025-02-17', 20, 84000, 84000, 900000, 'مكتمل'],
  ['محمد عبد الله', 'الجيزة', 'مؤسسة الأفق', 'شاشة 27 بوصة', '2025-01-07', 10, 85000, 85000, 700000, 'مكتمل'],
  ['محمد عبد الله', 'الجيزة', 'عيادات الشفاء', 'لابتوب Pro 14', '2025-01-14', 3, 126000, 126000, 700000, 'مكتمل'],
  ['محمد عبد الله', 'الجيزة', 'شركة الريادة', 'طابعة ليزر', '2025-01-21', 6, 75000, 45000, 700000, 'جزئي'],
  ['محمد عبد الله', 'الجيزة', 'مؤسسة الأفق', 'سيرفر مكتبي', '2025-01-28', 1, 145000, 145000, 700000, 'مكتمل'],
  ['محمد عبد الله', 'الجيزة', 'مجموعة السلام', 'كرسي مكتب', '2025-02-11', 30, 126000, 126000, 700000, 'مكتمل'],
  ['محمد عبد الله', 'الجيزة', 'عيادات الشفاء', 'شاشة 27 بوصة', '2025-02-18', 14, 119000, 119000, 700000, 'مكتمل'],
  ['سارة محمود', 'الإسكندرية', 'مجموعة السلام', 'لابتوب Pro 14', '2025-01-08', 6, 252000, 252000, 800000, 'مكتمل'],
  ['سارة محمود', 'الإسكندرية', 'شركة النور', 'شاشة 27 بوصة', '2025-01-15', 10, 85000, 25000, 800000, 'متأخر'],
  ['سارة محمود', 'الإسكندرية', 'مكتبة المعرفة', 'طابعة ليزر', '2025-01-22', 5, 62500, 62500, 800000, 'مكتمل'],
  ['سارة محمود', 'الإسكندرية', 'صيدليات النيل', 'كرسي مكتب', '2025-01-29', 18, 75600, 75600, 800000, 'مكتمل'],
  ['سارة محمود', 'الإسكندرية', 'مجموعة السلام', 'سيرفر مكتبي', '2025-02-12', 1, 145000, 70000, 800000, 'متأخر'],
  ['سارة محمود', 'الإسكندرية', 'أسواق الخير', 'لابتوب Pro 14', '2025-02-19', 2, 84000, 84000, 800000, 'مكتمل'],
  ['خالد المنصوري', 'المنصورة', 'مكتبة المعرفة', 'طابعة ليزر', '2025-01-09', 4, 50000, 50000, 600000, 'مكتمل'],
  ['خالد المنصوري', 'المنصورة', 'عيادات الشفاء', 'كرسي مكتب', '2025-01-16', 15, 63000, 63000, 600000, 'مكتمل'],
  ['خالد المنصوري', 'المنصورة', 'شركة الريادة', 'شاشة 27 بوصة', '2025-01-23', 9, 76500, 76500, 600000, 'مكتمل'],
  ['خالد المنصوري', 'المنصورة', 'مكتبة المعرفة', 'لابتوب Pro 14', '2025-01-30', 3, 126000, 80000, 600000, 'جزئي'],
  ['خالد المنصوري', 'المنصورة', 'أسواق الخير', 'طابعة ليزر', '2025-02-13', 7, 87500, 87500, 600000, 'مكتمل'],
  ['خالد المنصوري', 'المنصورة', 'عيادات الشفاء', 'سيرفر مكتبي', '2025-02-20', 1, 145000, 145000, 600000, 'مكتمل'],
  ['منى حسان', 'أسيوط', 'صيدليات النيل', 'كرسي مكتب', '2025-01-10', 12, 50400, 50400, 500000, 'مكتمل'],
  ['منى حسان', 'أسيوط', 'أسواق الخير', 'شاشة 27 بوصة', '2025-01-17', 8, 68000, 68000, 500000, 'مكتمل'],
  ['منى حسان', 'أسيوط', 'شركة النور', 'طابعة ليزر', '2025-01-24', 6, 75000, 30000, 500000, 'متأخر'],
  ['منى حسان', 'أسيوط', 'صيدليات النيل', 'لابتوب Pro 14', '2025-01-31', 2, 84000, 84000, 500000, 'مكتمل'],
  ['منى حسان', 'أسيوط', 'مكتبة المعرفة', 'كرسي مكتب', '2025-02-14', 10, 42000, 42000, 500000, 'مكتمل'],
  ['منى حسان', 'أسيوط', 'أسواق الخير', 'شاشة 27 بوصة', '2025-02-21', 11, 93500, 93500, 500000, 'مكتمل'],
  ['عمر فاروق', 'طنطا', 'شركة الريادة', 'لابتوب Pro 14', '2025-01-11', 4, 168000, 168000, 650000, 'مكتمل'],
  ['عمر فاروق', 'طنطا', 'مجموعة السلام', 'شاشة 27 بوصة', '2025-01-18', 13, 110500, 110500, 650000, 'مكتمل'],
  ['عمر فاروق', 'طنطا', 'مؤسسة الأفق', 'كرسي مكتب', '2025-01-25', 22, 92400, 92400, 650000, 'مكتمل'],
  ['عمر فاروق', 'طنطا', 'شركة الريادة', 'طابعة ليزر', '2025-02-01', 5, 62500, 10000, 650000, 'متأخر'],
  ['عمر فاروق', 'طنطا', 'عيادات الشفاء', 'لابتوب Pro 14', '2025-02-15', 3, 126000, 126000, 650000, 'مكتمل'],
  ['عمر فاروق', 'طنطا', 'مؤسسة الأفق', 'سيرفر مكتبي', '2025-02-22', 1, 145000, 145000, 650000, 'مكتمل'],
];
const DEMO_SALES: SheetData = gridToSheet('عمليات المناديب', [
  ['المندوب', 'المنطقة', 'العميل', 'المنتج', 'التاريخ', 'الكمية', 'قيمة البيع', 'المحصل', 'المتبقي', 'الهدف الشهري', 'الحالة'],
  ...DEMO_SALES_ROWS.map(([rep, region, client, product, date, qty, sales, collected, target, status]) =>
    [rep, region, client, product, date, qty, sales, collected, sales - collected, target, status]),
]);

const DEMO_COLLECTIONS: SheetData = gridToSheet('التحصيل والبنك', [
  ['العميل', 'المندوب', 'البنك', 'المبلغ المحصل', 'المتبقي', 'التاريخ', 'الحالة'],
  ['شركة النور', 'أحمد الشريف', 'CIB', 210000, 0, '2025-01-06', 'محصل'],
  ['أسواق الخير', 'أحمد الشريف', 'QNB', 102000, 0, '2025-01-13', 'محصل'],
  ['صيدليات النيل', 'أحمد الشريف', 'البنك الأهلي', 60000, 40000, '2025-01-20', 'جزئي'],
  ['مؤسسة الأفق', 'محمد عبد الله', 'بنك مصر', 145000, 0, '2025-01-07', 'محصل'],
  ['عيادات الشفاء', 'محمد عبد الله', 'CIB', 126000, 0, '2025-01-14', 'محصل'],
  ['شركة الريادة', 'محمد عبد الله', 'البنك الأهلي', 45000, 30000, '2025-01-21', 'جزئي'],
  ['مجموعة السلام', 'سارة محمود', 'QNB', 252000, 0, '2025-01-08', 'محصل'],
  ['شركة النور', 'سارة محمود', 'CIB', 25000, 60000, '2025-01-15', 'متأخر'],
  ['مكتبة المعرفة', 'سارة محمود', 'بنك مصر', 62500, 0, '2025-01-22', 'محصل'],
  ['صيدليات النيل', 'سارة محمود', 'البنك الأهلي', 75600, 0, '2025-01-29', 'محصل'],
  ['مكتبة المعرفة', 'خالد المنصوري', 'CIB', 50000, 0, '2025-01-09', 'محصل'],
  ['عيادات الشفاء', 'خالد المنصوري', 'QNB', 63000, 0, '2025-01-16', 'محصل'],
  ['شركة الريادة', 'خالد المنصوري', 'البنك الأهلي', 76500, 0, '2025-01-23', 'محصل'],
  ['مكتبة المعرفة', 'خالد المنصوري', 'بنك مصر', 80000, 46000, '2025-01-30', 'جزئي'],
  ['صيدليات النيل', 'منى حسان', 'CIB', 50400, 0, '2025-01-10', 'محصل'],
  ['أسواق الخير', 'منى حسان', 'QNB', 68000, 0, '2025-01-17', 'محصل'],
  ['شركة النور', 'منى حسان', 'البنك الأهلي', 30000, 45000, '2025-01-24', 'متأخر'],
  ['شركة الريادة', 'عمر فاروق', 'بنك مصر', 168000, 0, '2025-01-11', 'محصل'],
  ['مجموعة السلام', 'عمر فاروق', 'CIB', 110500, 0, '2025-01-18', 'محصل'],
  ['مؤسسة الأفق', 'عمر فاروق', 'QNB', 92400, 0, '2025-01-25', 'محصل'],
  ['شركة الريادة', 'عمر فاروق', 'البنك الأهلي', 10000, 52500, '2025-02-01', 'متأخر'],
  ['شركة النور', 'أحمد الشريف', 'CIB', 290000, 0, '2025-01-27', 'محصل'],
]);

const DEMO_EXPENSES: SheetData = gridToSheet('مصروفات شهر', [
  ['البيان', 'القسم', 'المبلغ', 'التاريخ', 'طريقة الدفع'],
  ['إيجار المقر الرئيسي', 'إيجارات', 45000, '2025-01-02', 'تحويل بنكي'],
  ['إيجار مخزن الجيزة', 'إيجارات', 18000, '2025-01-03', 'تحويل بنكي'],
  ['فاتورة كهرباء يناير', 'مرافق', 6400, '2025-01-05', 'كاش'],
  ['فاتورة مياه وإنترنت', 'مرافق', 3200, '2025-01-06', 'تحويل بنكي'],
  ['حملة إعلانية ممولة', 'تسويق', 25000, '2025-01-08', 'بطاقة'],
  ['تصميم هوية بصرية', 'تسويق', 12000, '2025-01-12', 'تحويل بنكي'],
  ['صيانة التكييفات', 'صيانة', 8500, '2025-01-10', 'كاش'],
  ['قطع غيار أجهزة', 'صيانة', 14700, '2025-01-15', 'بطاقة'],
  ['مشتريات مكتبية', 'مشتريات', 9800, '2025-01-07', 'بطاقة'],
  ['أحبار وورق طباعة', 'مشتريات', 4300, '2025-01-18', 'كاش'],
  ['وقود سيارات التوزيع', 'نقل', 15600, '2025-01-09', 'بطاقة'],
  ['صيانة سيارة التوزيع', 'نقل', 11200, '2025-01-20', 'تحويل بنكي'],
  ['ضيافة اجتماعات', 'ضيافة', 5600, '2025-01-14', 'كاش'],
  ['اشتراكات برمجية', 'تقنية', 8900, '2025-01-04', 'بطاقة'],
  ['استضافة وسيرفرات', 'تقنية', 13400, '2025-01-16', 'بطاقة'],
  ['إيجار المقر الرئيسي', 'إيجارات', 45000, '2025-02-02', 'تحويل بنكي'],
  ['حملة إعلانية ممولة', 'تسويق', 31000, '2025-02-08', 'بطاقة'],
  ['فاتورة كهرباء فبراير', 'مرافق', 7100, '2025-02-05', 'كاش'],
  ['مشتريات مكتبية', 'مشتريات', 12400, '2025-02-10', 'بطاقة'],
  ['وقود سيارات التوزيع', 'نقل', 14200, '2025-02-09', 'بطاقة'],
  ['صيانة التكييفات', 'صيانة', 6700, '2025-02-14', 'كاش'],
  ['اشتراكات برمجية', 'تقنية', 8900, '2025-02-04', 'بطاقة'],
]);

const DEMO_INVENTORY: SheetData = gridToSheet('مخزون المستودع', [
  ['الصنف', 'الفئة', 'الكمية', 'سعر الوحدة', 'الحد الأدنى', 'المورد'],
  ['لابتوب Pro 14', 'أجهزة', 42, 42000, 15, 'تك نولوجي'],
  ['شاشة 27 بوصة', 'أجهزة', 8, 8500, 20, 'تك نولوجي'],
  ['طابعة ليزر', 'أجهزة', 25, 12500, 10, 'الخليج للتوريدات'],
  ['سيرفر مكتبي', 'أجهزة', 3, 145000, 2, 'تك نولوجي'],
  ['كرسي مكتب', 'أثاث', 60, 4200, 25, 'الأثاث الحديث'],
  ['مكتب عمل', 'أثاث', 12, 6800, 10, 'الأثاث الحديث'],
  ['ورق A4 كرتونة', 'مستلزمات', 120, 950, 50, 'الخليج للتوريدات'],
  ['أحبار طابعة', 'مستلزمات', 18, 1100, 30, 'الخليج للتوريدات'],
  ['كيبورد لاسلكي', 'إكسسوارات', 85, 750, 40, 'تك نولوجي'],
  ['ماوس لاسلكي', 'إكسسوارات', 9, 450, 40, 'تك نولوجي'],
  ['سماعة مكتبية', 'إكسسوارات', 33, 620, 20, 'الصوتيات'],
  ['هارد 1 تيرا', 'أجهزة', 27, 3400, 15, 'تك نولوجي'],
  ['راوتر شبكات', 'شبكات', 6, 2100, 8, 'الشبكات المتقدمة'],
  ['سويتش 24 منفذ', 'شبكات', 4, 4800, 5, 'الشبكات المتقدمة'],
  ['كابلات شبكة رول', 'شبكات', 14, 2600, 10, 'الشبكات المتقدمة'],
  ['مكتبة ملفات', 'أثاث', 22, 1900, 12, 'الأثاث الحديث'],
]);

const DEMO_SALARIES: SheetData = gridToSheet('رواتب الموظفين', [
  ['الموظف', 'القسم', 'المسمى الوظيفي', 'الراتب الأساسي', 'المكافأة', 'تاريخ التعيين'],
  ['أحمد الشريف', 'المبيعات', 'مدير مبيعات', 28000, 12000, '2021-03-01'],
  ['محمد عبد الله', 'المبيعات', 'مندوب أول', 16000, 6000, '2022-01-10'],
  ['سارة محمود', 'المبيعات', 'مندوب أول', 16500, 5500, '2022-06-15'],
  ['خالد المنصوري', 'المبيعات', 'مندوب', 14000, 4000, '2023-02-01'],
  ['منى حسان', 'المبيعات', 'مندوب', 13500, 3500, '2023-05-20'],
  ['عمر فاروق', 'المبيعات', 'مندوب', 14500, 4500, '2022-11-05'],
  ['هبة سامي', 'المحاسبة', 'محاسب أول', 18000, 3000, '2020-08-01'],
  ['كريم عادل', 'المحاسبة', 'محاسب', 13000, 2000, '2023-01-15'],
  ['نورهان وليد', 'المخازن', 'أمين مخزن', 11000, 1500, '2022-04-01'],
  ['يوسف حمدي', 'المخازن', 'عامل مخزن', 8500, 1000, '2023-09-01'],
  ['دينا مصطفى', 'التسويق', 'أخصائية تسويق', 15000, 2500, '2022-07-01'],
  ['طارق زيدان', 'تقنية المعلومات', 'مهندس دعم', 20000, 3500, '2021-10-01'],
  ['ريم فؤاد', 'الموارد البشرية', 'أخصائية موارد بشرية', 15500, 2800, '2021-05-01'],
  ['سامح نبيل', 'الإدارة', 'مساعد إداري', 12000, 1800, '2023-03-01'],
]);

const DEMO_DEBTS: SheetData = gridToSheet('ديون العملاء', [
  ['العميل', 'رقم الفاتورة', 'المبلغ', 'المدفوع', 'المتبقي', 'تاريخ الاستحقاق', 'الحالة'],
  ['شركة النور', 'INV-501', 210000, 210000, 0, '2025-01-20', 'مسدد'],
  ['أسواق الخير', 'INV-502', 102000, 102000, 0, '2025-01-25', 'مسدد'],
  ['صيدليات النيل', 'INV-503', 100000, 60000, 40000, '2025-02-05', 'جزئي'],
  ['مؤسسة الأفق', 'INV-504', 145000, 145000, 0, '2025-01-28', 'مسدد'],
  ['مكتبة المعرفة', 'INV-505', 168000, 80000, 88000, '2025-02-10', 'جزئي'],
  ['مجموعة السلام', 'INV-506', 252000, 252000, 0, '2025-01-22', 'مسدد'],
  ['شركة الريادة', 'INV-507', 75000, 0, 75000, '2025-02-01', 'متأخر'],
  ['عيادات الشفاء', 'INV-508', 126000, 126000, 0, '2025-02-02', 'مسدد'],
  ['شركة النور', 'INV-509', 290000, 290000, 0, '2025-02-15', 'مسدد'],
  ['أسواق الخير', 'INV-510', 84000, 42000, 42000, '2025-02-20', 'جزئي'],
  ['صيدليات النيل', 'INV-511', 50400, 50400, 0, '2025-01-30', 'مسدد'],
  ['مؤسسة الأفق', 'INV-512', 119000, 0, 119000, '2025-02-08', 'متأخر'],
  ['مجموعة السلام', 'INV-513', 145000, 70000, 75000, '2025-02-18', 'جزئي'],
  ['مكتبة المعرفة', 'INV-514', 87500, 87500, 0, '2025-02-12', 'مسدد'],
  ['شركة الريادة', 'INV-515', 62500, 10000, 52500, '2025-02-05', 'متأخر'],
  ['عيادات الشفاء', 'INV-516', 93500, 93500, 0, '2025-02-25', 'مسدد'],
  ['أسواق الخير', 'INV-517', 93500, 93500, 0, '2025-02-22', 'مسدد'],
  ['شركة النور', 'INV-518', 168000, 168000, 0, '2025-02-28', 'مسدد'],
]);

interface TemplateDef { id: string; name: string; kind: SheetKind; desc: string; build: () => SheetData }
const TEMPLATES: TemplateDef[] = [
  { id: 'sales', name: 'مبيعات مناديب', kind: 'sales', desc: '6 مناديب و36 عملية — صفحة مدير مبيعات وتفاصيل كل مندوب', build: () => DEMO_SALES },
  { id: 'collections', name: 'تحصيل وبنك', kind: 'collections', desc: 'المحصل والمتبقي وحالة كل عملية حسب البنك', build: () => DEMO_COLLECTIONS },
  { id: 'expenses', name: 'مصروفات شهر', kind: 'expenses', desc: 'مصروفات شهرين موزعة على الأقسام وطرق الدفع', build: () => DEMO_EXPENSES },
  { id: 'inventory', name: 'مخزون', kind: 'inventory', desc: 'أصناف وكميات وأسعار مع تنبيه ما تحت الحد الأدنى', build: () => DEMO_INVENTORY },
  { id: 'salaries', name: 'رواتب', kind: 'salaries', desc: 'رواتب ومكافآت موظفين موزعة على الأقسام', build: () => DEMO_SALARIES },
  { id: 'debts', name: 'ديون عملاء', kind: 'debts', desc: 'فواتير ومدفوع ومتبقي وحالات التأخر', build: () => DEMO_DEBTS },
];

/* ================= generic analysis ================= */
interface GFilter { category: string; q: string; from: string; to: string }
interface GenericData {
  valueCol: ColInfo | null; dateCol: ColInfo | null; catCol: ColInfo | null;
  valIdx: number; dateIdx: number; catIdx: number;
  rows: { r: Cell[]; i: number }[]; baseRows: { r: Cell[] }[];
  total: number; avg: number; max: number; min: number; count: number;
  bar: { name: string; value: number }[]; donut: { name: string; value: number }[];
  timeline: { label: string; total: number; count: number }[];
  top10: { i: number; label: string; value: number }[];
  insights: string[]; alerts: AlertItem[];
  dupSet: Set<number>; dupCount: number;
  months: string[]; comp: CompStats; catOptions: string[];
  changePct: number | null;
}
function buildTimeline(rows: { r: Cell[] }[], dateIdx: number, valIdx: number) {
  if (dateIdx >= 0) {
    const map = new Map<string, { ts: number; total: number; count: number }>();
    rows.forEach(({ r }) => {
      const d = parseDateVal(r[dateIdx]);
      const v = valIdx >= 0 ? parseNum(r[valIdx]) || 0 : 1;
      if (!d) return;
      const cur = map.get(d.label) || { ts: d.ts, total: 0, count: 0 };
      cur.total += v; cur.count += 1; map.set(d.label, cur);
    });
    return [...map.entries()].sort((a, b) => a[1].ts - b[1].ts).map(([label, v]) => ({ label, total: Math.round(v.total), count: v.count }));
  }
  const step = Math.max(1, Math.ceil(rows.length / 40));
  const out: { label: string; total: number; count: number }[] = [];
  for (let i = 0; i < rows.length; i += step) {
    let total = 0, count = 0;
    for (let j = i; j < Math.min(i + step, rows.length); j++) { total += valIdx >= 0 ? parseNum(rows[j].r[valIdx]) || 0 : 1; count += 1; }
    out.push({ label: step === 1 ? `${i + 1}` : `${i + 1}–${Math.min(i + step, rows.length)}`, total: Math.round(total), count });
  }
  return out;
}

function computeGeneric(sheet: SheetData, cols: ColInfo[], picks: Picks, f: GFilter, periodA: string, periodB: string): GenericData {
  const valueCol = picks.value >= 0 ? cols[picks.value] : pickMainNumeric(cols);
  const dateCol = picks.date >= 0 ? cols[picks.date] : cols.find((c) => c.type === 'date') || null;
  const catCol = picks.category >= 0 ? cols[picks.category] : pickCategorical(cols, /منتج|product|منطقة|region|عميل|customer|فئة|category|قسم|نوع|type|حالة|status|بنك|bank/, valueCol?.index ?? -1);
  const valIdx = valueCol ? valueCol.index : -1;
  const dateIdx = dateCol ? dateCol.index : -1;
  const catIdx = catCol ? catCol.index : -1;
  const q = f.q.trim().toLowerCase();
  const indexed = sheet.rows.map((r, i) => ({ r, i }));
  const baseRows = indexed.filter(({ r }) => {
    if (f.category && catIdx >= 0 && cellText(r[catIdx]) !== f.category) return false;
    if (q && !r.some((c) => cellText(c).toLowerCase().includes(q))) return false;
    return true;
  });
  const fromTs = f.from ? new Date(`${f.from}T00:00:00`).getTime() : null;
  const toTs = f.to ? new Date(`${f.to}T23:59:59`).getTime() : null;
  const rows = (fromTs !== null || toTs !== null) && dateIdx >= 0 ? baseRows.filter(({ r }) => {
    const d = parseDateVal(r[dateIdx]);
    if (!d) return false;
    if (fromTs !== null && d.ts < fromTs) return false;
    if (toTs !== null && d.ts > toTs) return false;
    return true;
  }) : baseRows;

  const valOf = (r: Cell[]) => (valIdx >= 0 ? parseNum(r[valIdx]) || 0 : 1);
  const nums = rows.map(({ r }) => valOf(r));
  const total = nums.reduce((a, b) => a + b, 0);
  const max = nums.length ? Math.max(...nums) : 0;
  const min = nums.length ? Math.min(...nums) : 0;
  const avg = nums.length ? total / nums.length : 0;

  const bar = aggregateBy(rows, catIdx, valIdx, 10);
  const donut = aggregateBy(rows, catIdx, valIdx, 8);
  const timeline = buildTimeline(rows, dateIdx, valIdx);
  const top10 = [...rows].sort((a, b) => valOf(b.r) - valOf(a.r)).slice(0, 10)
    .map(({ r, i }) => ({ i, label: rowDescriptor(r, catIdx), value: Math.round(valOf(r)) }));

  const seen = new Map<string, number>();
  const dupSet = new Set<number>();
  sheet.rows.forEach((r, i) => {
    const k = r.map(cellText).join('');
    if (seen.has(k)) dupSet.add(i); else seen.set(k, i);
  });
  const dupCount = dupSet.size;

  const sd = nums.length > 1 ? Math.sqrt(nums.reduce((a, n) => a + (n - avg) ** 2, 0) / nums.length) : 0;
  const outliers = sd > 0 && valIdx >= 0 ? rows.filter(({ r }) => Math.abs(valOf(r) - avg) > 2 * sd).slice(0, 5) : [];
  const missingValRows = valIdx >= 0 ? rows.filter(({ r }) => cellText(r[valIdx]).trim() === '').length : 0;
  const missingByCol = cols.map((c) => ({ c, empty: rows.filter(({ r }) => cellText(r[c.index]).trim() === '').length }));
  const missingTotal = missingByCol.reduce((a, m) => a + m.empty, 0);
  const worstMissing = [...missingByCol].sort((a, b) => b.empty - a.empty)[0];

  /* growth / decline per category between halves */
  let growth: { name: string; pctChange: number } | null = null;
  let decline: { name: string; pctChange: number } | null = null;
  if (catIdx >= 0 && rows.length >= 4) {
    const ordered = dateIdx >= 0
      ? [...rows].sort((a, b) => ((parseDateVal(a.r[dateIdx])?.ts ?? 0) - (parseDateVal(b.r[dateIdx])?.ts ?? 0)))
      : rows;
    const half = Math.ceil(ordered.length / 2);
    const sumBy = (list: { r: Cell[] }[]) => {
      const m = new Map<string, number>();
      list.forEach(({ r }) => { const k = cellText(r[catIdx]).trim(); if (k) m.set(k, (m.get(k) || 0) + valOf(r)); });
      return m;
    };
    const A = sumBy(ordered.slice(0, half)), B = sumBy(ordered.slice(half));
    const minBase = Math.max(1, total * 0.02);
    const changes: { name: string; pctChange: number }[] = [];
    new Set([...A.keys(), ...B.keys()]).forEach((k) => {
      const a = A.get(k) || 0, b = B.get(k) || 0;
      if (a >= minBase) changes.push({ name: k, pctChange: ((b - a) / a) * 100 });
    });
    if (changes.length) {
      growth = [...changes].sort((x, y) => y.pctChange - x.pctChange)[0];
      decline = [...changes].sort((x, y) => x.pctChange - y.pctChange)[0];
      if (growth && growth.pctChange <= 0) growth = null;
      if (decline && decline.pctChange >= 0) decline = null;
    }
  }

  const months = distinctMonths(sheet.rows, dateIdx);
  const comp = computeComp(baseRows, dateIdx, valIdx, months, periodA, periodB);
  const changePct = !comp.emptyA && !comp.emptyB ? chg(comp.aTotal, comp.bTotal) : null;

  const catOptions = catIdx >= 0
    ? [...new Set(sheet.rows.map((r) => cellText(r[catIdx]).trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'))
    : [];

  const insights: string[] = [];
  const alerts: AlertItem[] = [];
  const valName = valueCol ? `«${valueCol.name}»` : 'العدد';
  if (bar.length && total > 0) {
    const top = bar[0];
    insights.push(`أكبر تصنيف هو «${top.name}» بقيمة ${fmt(top.value)} — يعني ${pct((top.value / total) * 100)} من إجمالي ${valName}.`);
  }
  if (growth) insights.push(`أسرع نمو: «${growth.name}» زاد ${Math.round(growth.pctChange)}٪ بين النصف الأول والنصف الثاني.`);
  if (decline) insights.push(`تراجع ملحوظ: «${decline.name}» نزل ${Math.round(Math.abs(decline.pctChange))}٪ بين النصفين — يستحق مراجعة.`);
  if (outliers.length) {
    const o = outliers[0];
    insights.push(`فيه ${fmt(outliers.length)} قيمة شاذة أبرزها «${rowDescriptor(o.r, catIdx)}» بقيمة ${fmt(valOf(o.r))} مقابل متوسط ${fmt(avg)}.`);
    alerts.push({ sev: 'medium', text: `قيم شاذة: ${fmt(outliers.length)} صف خارج النطاق الطبيعي — أولها «${rowDescriptor(o.r, catIdx)}» (${fmt(valOf(o.r))}).` });
  }
  if (dupCount) {
    insights.push(`يوجد ${fmt(dupCount)} صف مكرر بالكامل — ملوّن بالأحمر في الجدول ويمكن حذفه بضغطة.`);
    alerts.push({ sev: 'high', text: `${fmt(dupCount)} صف مكرر بالكامل — احذفهم من زر «حذف المكرر» قبل الاعتماد على الأرقام.` });
  }
  if (missingValRows) {
    insights.push(`${fmt(missingValRows)} صف بدون قيمة في «${valueCol?.name}» — مش داخلين في الإجمالي.`);
    alerts.push({ sev: 'high', text: `${fmt(missingValRows)} صف قيمة «${valueCol?.name}» فيها فارغة — أكملها أو راجع مصدر البيانات.` });
  }
  if (missingTotal > 0 && worstMissing && worstMissing.empty > 0) {
    insights.push(`أكثر عمود فيه فراغات: «${worstMissing.c.name}» (${fmt(worstMissing.empty)} فارغ).`);
    if (!missingValRows) alerts.push({ sev: 'low', text: `فراغات في البيانات: «${worstMissing.c.name}» فيه ${fmt(worstMissing.empty)} قيمة ناقصة.` });
  }
  if (rows.length && valIdx >= 0) {
    const topRow = [...rows].sort((a, b) => valOf(b.r) - valOf(a.r))[0];
    insights.push(`أعلى عملية مفردة: «${rowDescriptor(topRow.r, catIdx)}» بقيمة ${fmt(valOf(topRow.r))}.`);
  }
  if (decline) alerts.push({ sev: 'medium', text: `تراجع «${decline.name}» بنسبة ${Math.round(Math.abs(decline.pctChange))}٪ بين النصفين.` });
  if (growth && growth.pctChange >= 50) alerts.push({ sev: 'low', text: `نمو قوي: «${growth.name}» زاد ${Math.round(growth.pctChange)}٪ — فرصة للتوسع فيه.` });
  alerts.sort((a, b) => SEV_ORDER[a.sev] - SEV_ORDER[b.sev]);

  return {
    valueCol, dateCol, catCol, valIdx, dateIdx, catIdx,
    rows, baseRows, total, avg, max, min, count: rows.length,
    bar, donut, timeline, top10, insights, alerts, dupSet, dupCount,
    months, comp, catOptions, changePct,
  };
}

/* ================= sales analysis ================= */
interface SFilter { rep: string; region: string; status: string; q: string; from: string; to: string }
interface SalesData {
  filteredRows: { r: Cell[]; i: number }[]; baseRows: { r: Cell[] }[];
  repStats: RepStat[]; totalSales: number; totalCollected: number; collectionRate: number;
  reps: number; best: RepStat | null; avgTarget: number;
  timeSeries: { label: string; total: number }[]; regionData: { name: string; value: number }[];
  insights: string[]; alerts: AlertItem[]; months: string[]; comp: CompStats; dupCount: number;
}
function computeSales(sheet: SheetData, sc: SalesCols, f: SFilter, periodA: string, periodB: string): SalesData {
  const q = f.q.trim().toLowerCase();
  const fromTs = f.from ? new Date(`${f.from}T00:00:00`).getTime() : null;
  const toTs = f.to ? new Date(`${f.to}T23:59:59`).getTime() : null;
  const indexed = sheet.rows.map((r, i) => ({ r, i }));
  const baseFilter = ({ r }: { r: Cell[] }) => {
    if (f.rep && cellText(r[sc.rep]) !== f.rep) return false;
    if (f.region && sc.region >= 0 && cellText(r[sc.region]) !== f.region) return false;
    if (f.status && sc.status >= 0 && cellText(r[sc.status]) !== f.status) return false;
    if (q) {
      const hay = [sc.rep, sc.client, sc.product, sc.region].filter((x) => x >= 0).map((x) => cellText(r[x]).toLowerCase()).join(' ');
      if (!hay.includes(q)) return false;
    }
    return true;
  };
  const baseRows = indexed.filter(baseFilter);
  const filteredRows = (fromTs !== null || toTs !== null) && sc.date >= 0 ? baseRows.filter(({ r }) => {
    const d = parseDateVal(r[sc.date]);
    if (!d) return false;
    if (fromTs !== null && d.ts < fromTs) return false;
    if (toTs !== null && d.ts > toTs) return false;
    return true;
  }) : baseRows;

  interface Acc { sales: number; collected: number; remaining: number; target: number; ops: number; regions: Map<string, number>; clientsSet: Set<string> }
  const map = new Map<string, Acc>();
  filteredRows.forEach(({ r }) => {
    const name = cellText(r[sc.rep]).trim() || 'بدون اسم';
    let s = map.get(name);
    if (!s) { s = { sales: 0, collected: 0, remaining: 0, target: 0, ops: 0, regions: new Map(), clientsSet: new Set() }; map.set(name, s); }
    const sales = parseNum(r[sc.sales]) || 0;
    const col = sc.collected >= 0 ? parseNum(r[sc.collected]) || 0 : 0;
    s.sales += sales; s.collected += col; s.ops += 1;
    s.remaining += sc.remaining >= 0 ? (parseNum(r[sc.remaining]) || 0) : (sales - col);
    if (sc.target >= 0) s.target = Math.max(s.target, parseNum(r[sc.target]) || 0);
    if (sc.region >= 0) { const rg = cellText(r[sc.region]).trim(); if (rg) s.regions.set(rg, (s.regions.get(rg) || 0) + 1); }
    if (sc.client >= 0) { const cl = cellText(r[sc.client]).trim(); if (cl) s.clientsSet.add(cl); }
  });
  const repStats: RepStat[] = [...map.entries()].map(([name, s]) => ({
    name,
    region: [...s.regions.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '—',
    sales: s.sales, collected: s.collected, remaining: s.remaining,
    target: s.target, targetPct: s.target > 0 ? (s.sales / s.target) * 100 : 0,
    clients: s.clientsSet.size, ops: s.ops,
    avgInvoice: s.ops ? s.sales / s.ops : 0,
    collectionRate: s.sales > 0 ? (s.collected / s.sales) * 100 : 0,
  })).sort((a, b) => b.sales - a.sales);

  const totalSales = repStats.reduce((a, s) => a + s.sales, 0);
  const totalCollected = repStats.reduce((a, s) => a + s.collected, 0);
  const withTarget = repStats.filter((s) => s.target > 0);
  const avgTarget = withTarget.length ? withTarget.reduce((a, s) => a + s.targetPct, 0) / withTarget.length : 0;

  let timeSeries: { label: string; total: number }[] = [];
  if (sc.date >= 0) {
    const m = new Map<string, { ts: number; total: number }>();
    filteredRows.forEach(({ r }) => {
      const d = parseDateVal(r[sc.date]);
      if (!d) return;
      const cur = m.get(d.label) || { ts: d.ts, total: 0 };
      cur.total += parseNum(r[sc.sales]) || 0; m.set(d.label, cur);
    });
    timeSeries = [...m.entries()].sort((a, b) => a[1].ts - b[1].ts).map(([label, v]) => ({ label, total: Math.round(v.total) }));
  }

  const regionData = aggregateBy(filteredRows, sc.region, sc.sales, 8);
  const months = distinctMonths(sheet.rows, sc.date);
  const comp = computeComp(baseRows, sc.date, sc.sales, months, periodA, periodB);

  const seen = new Set<string>(); let dupCount = 0;
  sheet.rows.forEach((r) => { const k = r.map(cellText).join(''); if (seen.has(k)) dupCount++; else seen.add(k); });

  const insights: string[] = [];
  const alerts: AlertItem[] = [];
  repStats.filter((s) => s.targetPct >= 100).forEach((s) => insights.push(`تجاوز الهدف: «${s.name}» حقق ${Math.round(s.targetPct)}٪ من هدفه الشهري.`));
  repStats.filter((s) => s.sales > 0 && s.collectionRate < 85).forEach((s) => {
    insights.push(`تأخر التحصيل: «${s.name}» محصل ${Math.round(s.collectionRate)}٪ فقط ومتبقي عليه ${fmt(s.remaining)}.`);
    alerts.push({ sev: 'high', text: `«${s.name}» نسبة تحصيله ${Math.round(s.collectionRate)}٪ ومتبقي عليه ${fmt(s.remaining)}.` });
  });
  const maxRem = [...repStats].sort((a, b) => b.remaining - a.remaining)[0];
  if (maxRem && maxRem.remaining > 0) insights.push(`أكبر متبقي: «${maxRem.name}» عليه ${fmt(maxRem.remaining)} لم يتحصل بعد.`);
  if (repStats[0]) insights.push(`أعلى مبيعات: «${repStats[0].name}» بقيمة ${fmt(repStats[0].sales)} من ${repStats[0].ops} عمليات.`);
  if (dupCount) alerts.push({ sev: 'high', text: `${fmt(dupCount)} صف مكرر بالكامل في الشيت — احذفهم من زر «حذف المكرر».` });
  const lateOps = filteredRows.filter(({ r }) => sc.status >= 0 && /متأخر/.test(cellText(r[sc.status]))).length;
  if (lateOps) alerts.push({ sev: 'medium', text: `${fmt(lateOps)} عملية حالتها «متأخر» في الفلاتر الحالية.` });
  alerts.sort((a, b) => SEV_ORDER[a.sev] - SEV_ORDER[b.sev]);

  return {
    filteredRows, baseRows, repStats, totalSales, totalCollected,
    collectionRate: totalSales > 0 ? (totalCollected / totalSales) * 100 : 0,
    reps: repStats.length, best: repStats[0] || null, avgTarget,
    timeSeries, regionData, insights, alerts, months, comp, dupCount,
  };
}

/* ================= small components ================= */
const TONE_BG: Record<Tone, string> = {
  navy: 'linear-gradient(135deg,#155E7A,#082F49)',
  teal: 'linear-gradient(135deg,#14A3A8,#0E7C86)',
  gold: 'linear-gradient(135deg,#E3C078,#C9973F)',
  purple: 'linear-gradient(135deg,#A78BFA,#7C3AED)',
  rose: 'linear-gradient(135deg,#FB7185,#E11D48)',
};
function IconBadge({ icon: Icon, tone = 'navy', size = 'md' }: { icon: React.ElementType; tone?: Tone; size?: 'sm' | 'md' | 'lg' }) {
  const cls = size === 'lg' ? 'w-14 h-14 rounded-2xl' : size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  const ic = size === 'lg' ? 'w-7 h-7' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  return (
    <span className={`inline-flex items-center justify-center shrink-0 shadow-md ${cls}`} style={{ background: TONE_BG[tone] }}>
      <Icon className={`${ic} text-white`} />
    </span>
  );
}

const btnPrimary = 'flex items-center justify-center gap-2.5 bg-[var(--navy)] text-white font-extrabold rounded-2xl px-6 py-3.5 text-base hover:bg-slate-800 hover:-translate-y-0.5 hover:shadow-xl transition-all disabled:opacity-60';
const btnTeal = 'flex items-center justify-center gap-2.5 bg-[var(--teal)] text-white font-extrabold rounded-2xl px-6 py-3.5 text-base hover:bg-[#0B5F58] hover:-translate-y-0.5 hover:shadow-xl transition-all disabled:opacity-60';
const btnGold = 'flex items-center justify-center gap-2.5 bg-[var(--gold)] text-[#0F172A] font-extrabold rounded-2xl px-6 py-3.5 text-base hover:brightness-105 hover:-translate-y-0.5 hover:shadow-xl transition-all disabled:opacity-60';
const btnOutline = 'flex items-center justify-center gap-2.5 bg-[var(--surface)] border-2 border-[var(--teal)] text-[var(--teal)] font-extrabold rounded-2xl px-6 py-3.5 text-base hover:bg-[var(--teal-soft)] hover:-translate-y-0.5 hover:shadow-lg transition-all disabled:opacity-60';
const btnGhost = 'flex items-center justify-center gap-2 bg-[var(--surface)] border border-[var(--line)] font-extrabold rounded-2xl px-5 py-3.5 text-base hover:border-slate-400 hover:-translate-y-0.5 transition-all disabled:opacity-60';
const card = 'bg-[var(--surface)] border border-[var(--line)] rounded-[18px]';

function Kpi({ icon: Icon, label, value, sub, tone = 'navy' }: { icon: React.ElementType; label: string; value: string; sub?: string; tone?: Tone }) {
  return (
    <div className={`${card} p-4 sm:p-5 border-t-4`} style={{ borderTopColor: tone === 'gold' ? 'var(--gold)' : tone === 'teal' ? 'var(--teal)' : tone === 'purple' ? 'var(--purple)' : tone === 'rose' ? 'var(--rose)' : 'var(--navy)' }}>
      <div className="flex items-center gap-2.5">
        <IconBadge icon={Icon} tone={tone} size="sm" />
        <span className="text-[var(--muted)] text-sm font-extrabold [overflow-wrap:anywhere]">{label}</span>
      </div>
      <div className="mt-2.5 text-[clamp(1.25rem,3.4vw,1.85rem)] font-black leading-tight [overflow-wrap:anywhere]">{value}</div>
      {sub && <div className="mt-1 text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">{sub}</div>}
    </div>
  );
}

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">{label}</span>
      <span className="relative block">
        <select value={value} onChange={(e) => onChange(e.target.value)}
          className="appearance-none w-full bg-white border border-[var(--line)] rounded-xl pl-9 pr-3.5 py-3 font-bold outline-none focus:border-[var(--teal)]">
          <option value="">الكل</option>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        <ChevronDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted)]" />
      </span>
    </label>
  );
}

function AlertsCard({ alerts }: { alerts: AlertItem[] }) {
  if (!alerts.length) return null;
  const sevMeta: Record<AlertItem['sev'], { label: string; cls: string; icon: React.ElementType }> = {
    high: { label: 'عالية', cls: 'bg-[var(--rose-soft)] text-[var(--rose)] border-[var(--rose)]/30', icon: AlertTriangle },
    medium: { label: 'متوسطة', cls: 'bg-[var(--gold-soft)] text-[#8A6A2B] border-[var(--gold)]/40', icon: Info },
    low: { label: 'منخفضة', cls: 'bg-slate-100 text-slate-600 border-slate-200', icon: Lightbulb },
  };
  return (
    <section className={`${card} p-5 sm:p-6`}>
      <h2 className="flex items-center gap-2.5 font-black text-lg">
        <IconBadge icon={ShieldCheck} tone="rose" size="sm" /> التنبيهات
        <span className="text-sm font-bold text-[var(--muted)]">مرتبة بالخطورة</span>
      </h2>
      <ul className="mt-4 space-y-2.5">
        {alerts.map((a, i) => {
          const m = sevMeta[a.sev];
          return (
            <li key={i} className={`flex items-start gap-3 border rounded-2xl px-4 py-3 font-semibold text-sm leading-6 ${m.cls}`}>
              <m.icon className="w-5 h-5 shrink-0 mt-0.5" />
              <span className="[overflow-wrap:anywhere]">{a.text}</span>
              <span className="mr-auto shrink-0 text-xs font-black opacity-80">{m.label}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function InsightsCard({ insights }: { insights: string[] }) {
  if (!insights.length) return null;
  return (
    <section className={`${card} p-5 sm:p-6`}>
      <h2 className="flex items-center gap-2.5 font-black text-lg"><IconBadge icon={Lightbulb} tone="gold" size="sm" /> رؤى ذكية</h2>
      <ul className="mt-4 space-y-3">
        {insights.map((s, i) => (
          <li key={i} className="flex gap-3 font-semibold leading-7 text-slate-700">
            <CheckCircle2 className="w-5 h-5 text-[var(--teal)] shrink-0 mt-1" />
            <span className="[overflow-wrap:anywhere]">{s}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ComparisonCard({ comp, months, a, b, onA, onB, valueLabel }: {
  comp: CompStats; months: string[]; a: string; b: string;
  onA: (v: string) => void; onB: (v: string) => void; valueLabel: string;
}) {
  const sel = (label: string, val: string, onChange: (v: string) => void) => (
    <label className="block flex-1 min-w-[160px]">
      <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">{label}</span>
      <span className="relative block">
        <select value={val} onChange={(e) => onChange(e.target.value)}
          className="appearance-none w-full bg-white border border-[var(--line)] rounded-xl pl-9 pr-3.5 py-3 font-bold outline-none focus:border-[var(--teal)]">
          {months.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <ChevronDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted)]" />
      </span>
    </label>
  );
  const rows: { label: string; av: string; bv: string; cv: string; good?: boolean }[] = [
    { label: `إجمالي ${valueLabel}`, av: fmt(comp.aTotal), bv: fmt(comp.bTotal), cv: chgText(comp.aTotal, comp.bTotal), good: comp.bTotal >= comp.aTotal },
    { label: 'عدد العمليات', av: fmt(comp.aCount), bv: fmt(comp.bCount), cv: chgText(comp.aCount, comp.bCount), good: comp.bCount >= comp.aCount },
    { label: 'المتوسط', av: fmt(comp.aAvg), bv: fmt(comp.bAvg), cv: chgText(comp.aAvg, comp.bAvg), good: comp.bAvg >= comp.aAvg },
  ];
  return (
    <section className={`${card} p-5 sm:p-6`}>
      <h2 className="flex items-center gap-2.5 font-black text-lg">
        <IconBadge icon={ArrowLeftRight} tone="purple" size="sm" /> مقارنة فترتين
      </h2>
      {months.length >= 2 ? (
        <div className="mt-4 flex flex-wrap gap-3">
          {sel('الفترة الأولى', a, onA)}
          {sel('الفترة الثانية', b, onB)}
        </div>
      ) : (
        <p className="mt-3 text-sm font-bold text-[var(--muted)]">مفيش شهور كافية في عمود التاريخ — المقارنة هنا بين نصفي البيانات بالترتيب.</p>
      )}
      {(comp.emptyA || comp.emptyB) ? (
        <div className="mt-4 flex items-start gap-3 bg-[var(--gold-soft)] border border-[var(--gold)]/40 rounded-2xl px-4 py-3 font-semibold text-sm text-[#8A6A2B]">
          <Info className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="[overflow-wrap:anywhere]">
            {comp.emptyA && comp.emptyB
              ? 'لا يوجد بيانات في أي من الفترتين بالفلاتر الحالية.'
              : comp.emptyA
                ? `لا يوجد بيانات في الفترة «${comp.aLabel}» بالفلاتر الحالية.`
                : `لا يوجد بيانات في الفترة «${comp.bLabel}» بالفلاتر الحالية.`}
          </span>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm min-w-[520px]">
            <thead>
              <tr className="bg-slate-50 text-[var(--muted)] text-right">
                <th className="px-4 py-3 font-extrabold">المؤشر</th>
                <th className="px-4 py-3 font-extrabold">{comp.aLabel}</th>
                <th className="px-4 py-3 font-extrabold">{comp.bLabel}</th>
                <th className="px-4 py-3 font-extrabold">التغير</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-t border-[var(--line)]">
                  <td className="px-4 py-3 font-extrabold">{r.label}</td>
                  <td className="px-4 py-3 font-bold">{r.av}</td>
                  <td className="px-4 py-3 font-bold">{r.bv}</td>
                  <td className={`px-4 py-3 font-black ${r.good ? 'text-[var(--teal)]' : 'text-[var(--rose)]'}`}>{r.cv}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function MiniBars({ data, tone = 'teal' }: { data: { name: string; value: number }[]; tone?: Tone }) {
  if (!data.length) return <p className="text-sm font-bold text-[var(--muted)]">لا توجد بيانات.</p>;
  const maxV = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="space-y-3">
      {data.map((d, i) => (
        <div key={`${d.name}-${i}`} className="flex items-center gap-3">
          <span className="w-32 sm:w-40 shrink-0 text-sm font-extrabold truncate [overflow-wrap:anywhere]">{d.name}</span>
          <span className="flex-1 h-4 bg-slate-100 rounded-full overflow-hidden">
            <span className="block h-full rounded-full" style={{ width: `${Math.max(2, (d.value / maxV) * 100)}%`, background: TONE_BG[tone] }} />
          </span>
          <span className="w-20 shrink-0 text-sm font-black text-left">{fmt(d.value)}</span>
        </div>
      ))}
    </div>
  );
}

/* ================= kind extras ================= */
function KindExtras({ kind, sheet, rows }: { kind: SheetKind; sheet: SheetData; rows: { r: Cell[] }[] }) {
  const heads = sheet.headers;
  const used = new Set<number>();
  const fc = (re: RegExp) => findCol(heads, used, re);
  const sum = (col: number) => (col >= 0 ? rows.reduce((a, { r }) => a + (parseNum(r[col]) || 0), 0) : 0);
  const count = (col: number, pred: (r: Cell[]) => boolean) => (col >= 0 ? rows.filter(({ r }) => pred(r)).length : 0);

  if (kind === 'collections') {
    const collected = fc(/محصل|collected|مدفوع|paid|تحصيل/);
    const remaining = fc(/متبقي|remaining|مستحق/);
    const bank = fc(/بنك|bank/);
    const status = fc(/حالة|status/);
    const client = fc(/عميل|client|customer/);
    const totalC = sum(collected), totalR = sum(remaining);
    const rate = totalC + totalR > 0 ? (totalC / (totalC + totalR)) * 100 : 0;
    const late = count(status, (r) => /متأخر/.test(cellText(r[status])));
    const byBank = aggregateBy(rows, bank, collected, 8);
    const topRemaining = remaining >= 0
      ? [...rows].sort((a, b) => (parseNum(b.r[remaining]) || 0) - (parseNum(a.r[remaining]) || 0)).filter(({ r }) => (parseNum(r[remaining]) || 0) > 0).slice(0, 8)
      : [];
    return (
      <div className="space-y-6">
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi icon={Wallet} label="إجمالي المحصل" value={fmt(totalC)} tone="teal" />
          <Kpi icon={AlertTriangle} label="إجمالي المتبقي" value={fmt(totalR)} tone="rose" />
          <Kpi icon={Percent} label="نسبة التحصيل" value={pct(rate)} tone="navy" />
          <Kpi icon={Flame} label="عمليات متأخرة" value={fmt(late)} tone="gold" />
        </section>
        <div className="grid lg:grid-cols-2 gap-6">
          {byBank.length > 0 && (
            <section className={`${card} p-5 sm:p-6`}>
              <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Landmark} tone="teal" size="sm" /> المحصل حسب البنك</h2>
              <div className="mt-5"><MiniBars data={byBank} tone="teal" /></div>
            </section>
          )}
          {topRemaining.length > 0 && (
            <section className={`${card} p-5 sm:p-6`}>
              <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={AlertTriangle} tone="rose" size="sm" /> أكبر المتبقيات — تستحق المتابعة</h2>
              <ul className="mt-4 space-y-2.5">
                {topRemaining.map(({ r }, i) => (
                  <li key={i} className="flex items-center gap-3 bg-[var(--rose-soft)] rounded-xl px-4 py-2.5 font-semibold text-sm">
                    <span className="font-extrabold [overflow-wrap:anywhere] flex-1">{client >= 0 ? cellText(r[client]) || 'بدون اسم' : rowDescriptor(r)}</span>
                    <span className="font-black text-[var(--rose)] shrink-0">{fmt(parseNum(r[remaining]) || 0)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    );
  }

  if (kind === 'expenses') {
    const amount = fc(/مبلغ|amount|قيمة|تكلفة/);
    const dept = fc(/قسم|فئة|category|department/);
    const date = fc(/تاريخ|date/);
    const total = sum(amount);
    const days = date >= 0 ? new Set(rows.map(({ r }) => parseDateVal(r[date])?.label).filter(Boolean)).size : 0;
    const biggest = amount >= 0 && rows.length ? [...rows].sort((a, b) => (parseNum(b.r[amount]) || 0) - (parseNum(a.r[amount]) || 0))[0] : null;
    const byDept = aggregateBy(rows, dept, amount, 8);
    return (
      <div className="space-y-6">
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi icon={Receipt} label="إجمالي المصروفات" value={fmt(total)} tone="gold" />
          <Kpi icon={CalendarDays} label="متوسط يومي" value={days ? fmt(total / days) : '—'} tone="navy" />
          <Kpi icon={Flame} label="أكبر مصروف مفرد" value={biggest && amount >= 0 ? fmt(parseNum(biggest.r[amount]) || 0) : '—'} sub={biggest ? rowDescriptor(biggest.r, dept) : undefined} tone="rose" />
          <Kpi icon={ListChecks} label="عدد العمليات" value={fmt(rows.length)} tone="teal" />
        </section>
        {byDept.length > 0 && (
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={BarChart3} tone="gold" size="sm" /> المصروفات حسب القسم</h2>
            <div className="mt-5"><MiniBars data={byDept} tone="gold" /></div>
          </section>
        )}
      </div>
    );
  }

  if (kind === 'inventory') {
    const qty = fc(/كمية|quantity|qty|رصيد/);
    const price = fc(/سعر|price|تكلفة/);
    const minQ = fc(/حد أدنى|minimum|min/);
    const cat = fc(/فئة|قسم|category/);
    const item = fc(/صنف|منتج|product|اسم/);
    const totalQty = sum(qty);
    const stockValue = qty >= 0 && price >= 0 ? rows.reduce((a, { r }) => a + (parseNum(r[qty]) || 0) * (parseNum(r[price]) || 0), 0) : 0;
    const low = qty >= 0 && minQ >= 0 ? rows.filter(({ r }) => (parseNum(r[qty]) ?? Infinity) < (parseNum(r[minQ]) ?? 0)) : [];
    const byCat = aggregateBy(rows, cat, qty, 8);
    return (
      <div className="space-y-6">
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi icon={Boxes} label="عدد الأصناف" value={fmt(rows.length)} tone="purple" />
          <Kpi icon={Layers} label="إجمالي الكمية" value={fmt(totalQty)} tone="navy" />
          <Kpi icon={CircleDollarSign} label="قيمة المخزون" value={fmt(stockValue)} tone="teal" />
          <Kpi icon={AlertTriangle} label="أصناف تحت الحد" value={fmt(low.length)} tone="rose" />
        </section>
        {low.length > 0 && (
          <section className={`${card} p-5 sm:p-6 border-[var(--rose)]/40`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={AlertTriangle} tone="rose" size="sm" /> أصناف تحتاج إعادة طلب فورا</h2>
            <ul className="mt-4 space-y-2.5">
              {low.map(({ r }, i) => (
                <li key={i} className="flex flex-wrap items-center gap-3 bg-[var(--rose-soft)] rounded-xl px-4 py-2.5 font-semibold text-sm">
                  <span className="font-extrabold [overflow-wrap:anywhere] flex-1">{item >= 0 ? cellText(r[item]) || rowDescriptor(r) : rowDescriptor(r)}</span>
                  <span className="font-bold text-[var(--muted)]">الكمية {fmt(parseNum(r[qty]) || 0)} · الحد {fmt(parseNum(r[minQ]) || 0)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {byCat.length > 0 && (
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={BarChart3} tone="purple" size="sm" /> الكمية حسب الفئة</h2>
            <div className="mt-5"><MiniBars data={byCat} tone="purple" /></div>
          </section>
        )}
      </div>
    );
  }

  if (kind === 'salaries') {
    const salary = fc(/راتب|مرتب|salary/);
    const bonus = fc(/مكافأة|bonus/);
    const dept = fc(/قسم|إدارة|department/);
    const name = fc(/موظف|اسم|name/);
    const total = sum(salary);
    const avg = rows.length ? total / rows.length : 0;
    const sorted = salary >= 0 ? [...rows].sort((a, b) => (parseNum(b.r[salary]) || 0) - (parseNum(a.r[salary]) || 0)) : [];
    const byDept = aggregateBy(rows, dept, salary, 8);
    return (
      <div className="space-y-6">
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi icon={Wallet} label="إجمالي الرواتب" value={fmt(total)} tone="teal" />
          <Kpi icon={Calculator} label="متوسط الراتب" value={fmt(avg)} tone="navy" />
          <Kpi icon={Crown} label="أعلى راتب" value={sorted.length && salary >= 0 ? fmt(parseNum(sorted[0].r[salary]) || 0) : '—'} sub={sorted.length && name >= 0 ? cellText(sorted[0].r[name]) : undefined} tone="gold" />
          <Kpi icon={Users} label="عدد الموظفين" value={fmt(rows.length)} tone="purple" />
        </section>
        <div className="grid lg:grid-cols-2 gap-6">
          {byDept.length > 0 && (
            <section className={`${card} p-5 sm:p-6`}>
              <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Building2} tone="teal" size="sm" /> الرواتب حسب القسم</h2>
              <div className="mt-5"><MiniBars data={byDept} tone="teal" /></div>
            </section>
          )}
          {sorted.length > 0 && (
            <section className={`${card} p-5 sm:p-6`}>
              <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Trophy} tone="gold" size="sm" /> أعلى الرواتب</h2>
              <ul className="mt-4 space-y-2.5">
                {sorted.slice(0, 6).map(({ r }, i) => (
                  <li key={i} className="flex items-center gap-3 bg-slate-50 rounded-xl px-4 py-2.5 font-semibold text-sm">
                    <span className="font-extrabold [overflow-wrap:anywhere] flex-1">{name >= 0 ? cellText(r[name]) || rowDescriptor(r) : rowDescriptor(r)}</span>
                    {bonus >= 0 && (parseNum(r[bonus]) || 0) > 0 && <span className="text-xs font-bold text-[var(--teal)]">مكافأة {fmt(parseNum(r[bonus]) || 0)}</span>}
                    <span className="font-black shrink-0">{fmt(parseNum(r[salary]) || 0)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    );
  }

  if (kind === 'debts') {
    const totalC = fc(/المبلغ|قيمة|total|amount/);
    const paid = fc(/المدفوع|paid|مسدد/);
    const remaining = fc(/المتبقي|remaining|مستحق/);
    const client = fc(/عميل|client|customer/);
    const due = fc(/استحقاق|due/);
    const status = fc(/حالة|status/);
    const total = sum(totalC), paidSum = sum(paid), remSum = sum(remaining);
    const rate = total > 0 ? (paidSum / total) * 100 : 0;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const overdue = rows.filter(({ r }) => {
      const rem = remaining >= 0 ? parseNum(r[remaining]) || 0 : 0;
      if (rem <= 0) return false;
      const st = status >= 0 ? cellText(r[status]) : '';
      const d = due >= 0 ? parseDateVal(r[due]) : null;
      return /متأخر/.test(st) || (!!d && d.ts < today.getTime());
    });
    const byClient = aggregateBy(rows, client, remaining >= 0 ? remaining : totalC, 8);
    return (
      <div className="space-y-6">
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi icon={HandCoins} label="إجمالي الديون" value={fmt(total)} tone="rose" />
          <Kpi icon={Wallet} label="المدفوع" value={fmt(paidSum)} tone="teal" />
          <Kpi icon={AlertTriangle} label="المتبقي" value={fmt(remSum)} tone="gold" />
          <Kpi icon={Percent} label="نسبة السداد" value={pct(rate)} tone="navy" />
        </section>
        {overdue.length > 0 && (
          <section className={`${card} p-5 sm:p-6 border-[var(--rose)]/40`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Flame} tone="rose" size="sm" /> ديون متأخرة — {fmt(overdue.length)} فاتورة</h2>
            <ul className="mt-4 space-y-2.5">
              {overdue.slice(0, 8).map(({ r }, i) => (
                <li key={i} className="flex flex-wrap items-center gap-3 bg-[var(--rose-soft)] rounded-xl px-4 py-2.5 font-semibold text-sm">
                  <span className="font-extrabold [overflow-wrap:anywhere] flex-1">{client >= 0 ? cellText(r[client]) || rowDescriptor(r) : rowDescriptor(r)}</span>
                  {due >= 0 && cellText(r[due]) && <span className="text-xs font-bold text-[var(--muted)]">استحقاق {cellText(r[due])}</span>}
                  <span className="font-black text-[var(--rose)] shrink-0">{fmt(remaining >= 0 ? parseNum(r[remaining]) || 0 : 0)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {byClient.length > 0 && (
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={BarChart3} tone="rose" size="sm" /> أكبر العملاء مديونية (المتبقي)</h2>
            <div className="mt-5"><MiniBars data={byClient} tone="rose" /></div>
          </section>
        )}
      </div>
    );
  }

  return null;
}

/* ================= input stage pieces ================= */
function FileUploadInput({ onOpen }: { onOpen: (sheet: SheetData, kind: SheetKind, note: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ pct: number; label: string } | null>(null);
  const [error, setError] = useState<{ title: string; reason: string; fix: string } | null>(null);
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [choice, setChoice] = useState<number | 'merge'>(0);

  async function handleFiles(files: FileList | File[] | null) {
    if (!files || !files.length || busy) return;
    const file = files[0];
    const extra = files.length - 1;
    setBusy(true); setError(null); setParsed(null); setDrag(false);
    setProgress({ pct: 2, label: `بنقرأ «${file.name}»…` });
    try {
      const res = await parseUploadedFile(file, (pct, label) => setProgress({ pct, label }));
      if (extra > 0) res.warnings.unshift(`اخترت ${fmt(files.length)} ملفات — تمت قراءة أول ملف فقط «${file.name}». ارفع كل ملف لوحده.`);
      setParsed(res);
      const first = res.sheets.findIndex((s) => s.sheet);
      setChoice(first >= 0 ? first : 0);
    } catch (e) {
      if (e instanceof UploadError) setError({ title: e.message, reason: e.reason, fix: e.fix });
      else setError({
        title: 'تعذر قراءة الملف',
        reason: 'حصلت مشكلة غير متوقعة أثناء القراءة — غالبا الملف تالف أو محمي.',
        fix: 'افتح الملف في إكسل واحفظه من جديد بصيغة xlsx أو CSV، ثم ارفعه تاني.',
      });
    } finally {
      setBusy(false); setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  const selectedSheet = useMemo<SheetData | null>(() => {
    if (!parsed) return null;
    if (choice === 'merge') return mergeParsedSheets(parsed);
    return parsed.sheets[choice]?.sheet || null;
  }, [parsed, choice]);
  const selectedKind = selectedSheet ? detectKind(selectedSheet) : 'generic';
  const usableSheets = parsed ? parsed.sheets.filter((s) => s.sheet).length : 0;

  function confirm() {
    if (!parsed || !selectedSheet) return;
    const where = choice === 'merge'
      ? `بعد دمج ${fmt(usableSheets)} شيتات`
      : `من شيت «${parsed.sheets[choice as number]?.name}»`;
    onOpen(selectedSheet, selectedKind,
      `تم رفع «${parsed.fileName}» بنجاح — ${fmt(selectedSheet.rows.length)} صف × ${fmt(selectedSheet.headers.length)} عمود ${where}. راجع خريطة الأعمدة ثم ابنِ لوحة التحليل.`);
  }

  return (
    <section className={`${card} p-5 sm:p-7 border-2 border-[var(--teal)]/40`}>
      <div className="flex items-center gap-3">
        <IconBadge icon={FileUp} tone="teal" size="lg" />
        <div>
          <h2 className="font-black text-xl">ارفع ملف إكسل من جهازك</h2>
          <p className="text-sm font-semibold text-[var(--muted)]">القراءة والتحليل بيتموا داخل متصفحك فورا — الداشبورد وملف الشخص والبيفوت والتقارير هيشتغلوا على بياناته.</p>
        </div>
      </div>

      <input ref={inputRef} type="file" className="hidden" aria-label="اختيار ملف إكسل"
        accept=".xlsx,.xls,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/tab-separated-values"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => void handleFiles(e.target.files)} />

      <div
        role="button" tabIndex={0}
        aria-label="منطقة رفع ملف إكسل — اضغط للاختيار أو اسحب الملف هنا"
        onClick={() => { if (!busy) inputRef.current?.click(); }}
        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !busy) { e.preventDefault(); inputRef.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); if (!busy) setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); void handleFiles(e.dataTransfer.files); }}
        className={`mt-5 rounded-[20px] border-[3px] border-dashed px-5 py-8 sm:py-10 text-center cursor-pointer transition-all ${
          drag ? 'border-[var(--teal)] bg-[var(--teal-soft)] scale-[1.01] shadow-xl'
            : 'border-slate-300 bg-slate-50 hover:border-[var(--teal)] hover:bg-[var(--teal-soft)]/50'}`}>
        <span className={`mx-auto flex w-16 h-16 items-center justify-center rounded-2xl shadow-md ${drag ? 'bg-[var(--teal)]' : 'bg-[var(--navy)]'}`}>
          <Upload className="w-8 h-8 text-white" />
        </span>
        <div className="mt-4 text-lg sm:text-xl font-black text-[var(--navy)]">
          {drag ? 'سيب الملف هنا وهنقراه فورا' : 'اسحب ملف الإكسل هنا وأفلته'}
        </div>
        <div className="mt-1.5 text-sm font-bold text-[var(--muted)]">أو</div>
        <span className="mt-3 inline-flex items-center gap-2.5 bg-[var(--teal)] text-white font-extrabold rounded-2xl px-7 py-3.5 text-base shadow-lg">
          <FolderOpen className="w-5 h-5" /> اختيار ملف من الجهاز
        </span>
        <div className="mt-4 flex flex-wrap justify-center gap-2" dir="ltr">
          {['.xlsx', '.xls', '.csv', '.tsv'].map((x) => (
            <span key={x} className="bg-white border border-[var(--line)] text-[var(--teal)] font-black text-sm rounded-lg px-3 py-1">{x}</span>
          ))}
        </div>
      </div>

      {busy && progress && (
        <div className="mt-5" role="status" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2.5 font-extrabold text-sm text-[var(--teal)]">
            <RefreshCw className="w-5 h-5 animate-spin shrink-0" />
            <span className="[overflow-wrap:anywhere]">{progress.label}</span>
            <span className="mr-auto num">{fmt(progress.pct)}٪</span>
          </div>
          <div className="mt-2.5 h-3.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-l from-[var(--teal)] to-[var(--gold)] transition-all duration-300"
              style={{ width: `${Math.max(3, Math.min(100, progress.pct))}%` }} />
          </div>
        </div>
      )}

      {error && !busy && (
        <div className="mt-5 bg-[var(--rose-soft)] border-2 border-[var(--rose)]/40 rounded-[18px] px-5 py-4">
          <div className="flex items-start gap-3">
            <FileWarning className="w-6 h-6 text-[var(--rose)] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="font-black text-[var(--rose)] [overflow-wrap:anywhere]">{error.title}</div>
              <p className="mt-1 text-sm font-semibold text-slate-700 leading-6 [overflow-wrap:anywhere]"><span className="font-extrabold">السبب:</span> {error.reason}</p>
              <p className="mt-1 text-sm font-semibold text-slate-700 leading-6 [overflow-wrap:anywhere]"><span className="font-extrabold">الحل:</span> {error.fix}</p>
            </div>
          </div>
          <button onClick={() => inputRef.current?.click()} className={`${btnTeal} mt-4`}>
            <Upload className="w-5 h-5" /> اختيار ملف آخر
          </button>
        </div>
      )}

      {parsed && !busy && (
        <div className="mt-5 border-2 border-[var(--teal)]/40 rounded-[18px] overflow-hidden">
          <div className="bg-[var(--teal-soft)] px-5 py-4 flex flex-wrap items-center gap-3">
            <FileCheck2 className="w-6 h-6 text-[var(--teal)] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-black text-[var(--teal)] [overflow-wrap:anywhere]">تمت قراءة «{parsed.fileName}» بنجاح</div>
              <div className="text-sm font-bold text-slate-600">
                {fmt(parsed.sheets.length)} شيت · {fmt(parsed.totalRows)} صف بيانات إجمالا — اختر شيت أو ادمج الكل، وراجع المعاينة قبل التحليل.
              </div>
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-sm font-extrabold text-[var(--muted)] mb-2.5">الشيتات اللي في الملف:</div>
            <div className="flex flex-wrap gap-2.5">
              {parsed.sheets.map((s, i) => (
                <button key={`${s.name}-${i}`} disabled={!s.sheet} onClick={() => setChoice(i)}
                  className={`rounded-2xl px-4 py-3 text-right transition-all border-2 ${
                    choice === i ? 'bg-[var(--navy)] text-white border-[var(--navy)] shadow-lg'
                      : s.sheet ? 'bg-white border-[var(--line)] hover:border-[var(--teal)]' : 'bg-slate-50 border-[var(--line)] opacity-50 cursor-not-allowed'}`}>
                  <span className="block font-black text-sm [overflow-wrap:anywhere]">
                    {s.name}{s.hidden ? ' (مخفي)' : ''}
                  </span>
                  <span className={`block text-xs font-bold mt-0.5 ${choice === i ? 'text-slate-300' : 'text-[var(--muted)]'}`}>
                    {s.sheet ? `${fmt(s.sheet.rows.length)} صف × ${fmt(s.sheet.headers.length)} عمود · ${KIND_META[s.kind].label}` : 'فارغ'}
                  </span>
                </button>
              ))}
              {usableSheets > 1 && (
                <button onClick={() => setChoice('merge')}
                  className={`rounded-2xl px-4 py-3 text-right transition-all border-2 ${
                    choice === 'merge' ? 'bg-[var(--purple)] text-white border-[var(--purple)] shadow-lg'
                      : 'bg-[var(--purple-soft)] border-[var(--purple)]/30 hover:border-[var(--purple)]'}`}>
                  <span className="block font-black text-sm">دمج كل الشيتات</span>
                  <span className={`block text-xs font-bold mt-0.5 ${choice === 'merge' ? 'text-purple-200' : 'text-[var(--muted)]'}`}>
                    {fmt(parsed.totalRows)} صف مع عمود «الشيت» للمصدر
                  </span>
                </button>
              )}
            </div>

            {parsed.warnings.length > 0 && (
              <ul className="mt-4 space-y-2">
                {parsed.warnings.map((w, i) => (
                  <li key={i} className="flex items-start gap-2.5 bg-[var(--gold-soft)] border border-[var(--gold)]/40 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#8A6A2B]">
                    <Info className="w-4 h-4 shrink-0 mt-1" />
                    <span className="[overflow-wrap:anywhere]">{w}</span>
                  </li>
                ))}
              </ul>
            )}

            {selectedSheet && (
              <>
                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <span className="font-black">معاينة أول الصفوف</span>
                  <span className="text-sm font-bold text-[var(--muted)] [overflow-wrap:anywhere]">
                    {selectedSheet.name} · {fmt(selectedSheet.rows.length)} صف × {fmt(selectedSheet.headers.length)} عمود · نوع مقترح: {KIND_META[selectedKind].label}
                  </span>
                </div>
                <div className="mt-3 overflow-x-auto border border-[var(--line)] rounded-2xl max-h-80 overflow-y-auto">
                  <table className="w-full text-sm min-w-[560px]">
                    <thead className="sticky top-0 z-10">
                      <tr className="bg-[var(--navy)] text-white text-right">
                        {selectedSheet.headers.map((h) => (
                          <th key={h} className="px-4 py-3 font-extrabold whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {selectedSheet.rows.slice(0, 8).map((r, ri) => (
                        <tr key={ri} className={`border-t border-[var(--line)] ${ri % 2 ? 'bg-slate-50' : 'bg-white'}`}>
                          {r.map((c, ci) => (
                            <td key={ci} className="px-4 py-2.5 font-semibold whitespace-nowrap max-w-[240px] overflow-hidden text-ellipsis">
                              {typeof c === 'number' ? fmt(c) : cellText(c) || <span className="text-slate-300">—</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {selectedSheet.rows.length > 8 && (
                  <p className="mt-2 text-xs font-bold text-[var(--muted)]">معروض أول 8 صفوف من {fmt(selectedSheet.rows.length)} — كل الصفوف هتدخل التحليل.</p>
                )}
                <div className="mt-5 flex flex-col sm:flex-row gap-3">
                  <button onClick={confirm} className={`${btnTeal} flex-1 text-lg py-4`}>
                    <CheckCircle2 className="w-6 h-6" /> تأكيد واستخدام البيانات
                  </button>
                  <button onClick={() => { setParsed(null); setError(null); }} className={`${btnGhost} sm:w-40`}>
                    <X className="w-5 h-5" /> إلغاء
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function PasteInput({ onOpen }: { onOpen: (sheet: SheetData, kind: SheetKind) => void }) {
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<{ sheet: SheetData; kind: SheetKind; cols: ColInfo[] } | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const trimmed = text.trim();
      if (!trimmed) { setDraft(null); return; }
      try {
        const sh = gridToSheet('شيت ملصق', parseCSV(trimmed));
        if (sh.headers.length && sh.rows.length) setDraft({ sheet: sh, kind: detectKind(sh), cols: analyze(sh) });
        else setDraft(null);
      } catch { setDraft(null); }
    }, 400);
    return () => clearTimeout(t);
  }, [text]);
  const typeCounts = useMemo(() => {
    if (!draft) return [] as { t: ColType; n: number }[];
    const m = new Map<ColType, number>();
    draft.cols.forEach((c) => m.set(c.type, (m.get(c.type) || 0) + 1));
    return [...m.entries()].map(([t, n]) => ({ t, n }));
  }, [draft]);
  return (
    <section className={`${card} p-5 sm:p-7 border-2 border-dashed border-slate-300`}>
      <div className="flex items-center gap-3">
        <IconBadge icon={ClipboardPaste} tone="gold" size="lg" />
        <div>
          <h2 className="font-black text-xl">الصق جدول من إكسل هنا</h2>
          <p className="text-sm font-semibold text-[var(--muted)]">انسخ أي جدول من Excel والصقه — النظام يحلله فورا ويكتشف الأعمدة وأنواعها.</p>
        </div>
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7}
        placeholder={'المندوب\tالمنطقة\tقيمة البيع\tالتاريخ\nأحمد\tالقاهرة\t210000\t2025-01-06\nسارة\tالجيزة\t85000\t2025-01-07'}
        className="mt-5 w-full border border-[var(--line)] rounded-2xl px-4 py-3.5 font-semibold text-sm leading-7 outline-none focus:border-[var(--teal)] bg-slate-50 resize-y" />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button disabled={!draft} onClick={() => draft && onOpen(draft.sheet, draft.kind)} className={btnPrimary}>
          <Sparkles className="w-5 h-5" /> تحليل وخريطة الأعمدة
        </button>
        {text && (
          <button onClick={() => setText('')} className="flex items-center gap-2 font-extrabold text-[var(--muted)] hover:text-[var(--ink)]">
            <RotateCcw className="w-4 h-4" /> مسح النص
          </button>
        )}
        {draft && (
          <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
            <span className="bg-[var(--teal-soft)] text-[var(--teal)] rounded-xl px-3 py-1.5">{fmt(draft.sheet.rows.length)} صف × {fmt(draft.sheet.headers.length)} عمود</span>
            <span className="bg-[var(--gold-soft)] text-[#8A6A2B] rounded-xl px-3 py-1.5">نوع مقترح: {KIND_META[draft.kind].label}</span>
            {typeCounts.map(({ t, n }) => (
              <span key={t} className="bg-slate-100 text-slate-600 rounded-xl px-3 py-1.5">{TYPE_LABEL[t]} × {n}</span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function TemplatesGrid({ onOpen }: { onOpen: (t: TemplateDef) => void }) {
  return (
    <section id="templates" className="mt-10">
      <h2 className="flex items-center gap-2.5 font-black text-xl">
        <IconBadge icon={LayoutTemplate} tone="purple" /> قوالب جاهزة ببيانات تجريبية
      </h2>
      <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {TEMPLATES.map((t) => {
          const meta = KIND_META[t.kind];
          const rows = t.build().rows.length;
          return (
            <div key={t.id} className={`${card} p-5 hover:shadow-xl hover:-translate-y-0.5 transition-all`}>
              <div className="flex items-start gap-3">
                <IconBadge icon={meta.icon} tone={meta.tone} size="lg" />
                <div className="min-w-0">
                  <div className="font-black text-lg [overflow-wrap:anywhere]">{t.name}</div>
                  <div className="text-xs font-bold text-[var(--muted)]">{fmt(rows)} صف · {meta.label}</div>
                </div>
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-600 leading-6">{t.desc}</p>
              <button onClick={() => onOpen(t)} className={`${btnTeal} mt-4 w-full`}>
                <Eye className="w-5 h-5" /> فتح القالب
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ProjectsList({ projects, error, onOpen, onDelete, onRefresh }: {
  projects: ProjectRecord[]; error: string;
  onOpen: (p: ProjectRecord) => void; onDelete: (id: string) => Promise<boolean>; onRefresh: () => void;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  async function del(id: string) {
    setBusyId(id);
    const ok = await onDelete(id);
    setBusyId(null); setConfirmId(null);
    if (ok) onRefresh();
  }
  return (
    <section id="projects" className="mt-10">
      <h2 className="flex items-center gap-2.5 font-black text-xl">
        <IconBadge icon={FolderOpen} tone="teal" /> مشاريعي المحفوظة
        <span className="text-sm font-bold text-[var(--muted)]">{fmt(projects.length)} مشروع</span>
      </h2>
      {error && !projects.length ? (
        <div className={`${card} mt-5 px-5 py-8 flex flex-col items-center text-center gap-3`}>
          <BrandLogo className="w-28" />
          <p className="text-sm font-bold text-[var(--muted)]">{error}</p>
        </div>
      ) : !projects.length ? (
        <div className={`${card} mt-5 px-5 py-8 flex flex-col items-center text-center gap-3`}>
          <BrandLogo className="w-28" />
          <p className="text-sm font-bold text-[var(--muted)]">لا توجد مشاريع محفوظة بعد — حلّل أي شيت واحفظه هنا باسمك.</p>
        </div>
      ) : (
        <ul className={`${card} mt-5 divide-y divide-[var(--line)] overflow-hidden`}>
          {projects.map((p) => {
            const meta = KIND_META[p.value.kind] || KIND_META.generic;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-slate-50 transition-colors">
                <IconBadge icon={meta.icon} tone={meta.tone} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold [overflow-wrap:anywhere]">{p.value.name}</div>
                  <div className="text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">
                    {meta.label} · {fmt(p.value.rows.length)} صف × {fmt(p.value.headers.length)} عمود · آخر تعديل {new Date(p.updated_at).toLocaleDateString('en-GB')}
                  </div>
                </div>
                <button onClick={() => onOpen(p)} className="flex items-center gap-2 bg-[var(--navy)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-slate-800">
                  <Pencil className="w-4 h-4" /> فتح وتعديل
                </button>
                {confirmId === p.id ? (
                  <span className="flex items-center gap-2">
                    <button disabled={busyId === p.id} onClick={() => void del(p.id)}
                      className="bg-[var(--rose)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm disabled:opacity-60">تأكيد الحذف</button>
                    <button onClick={() => setConfirmId(null)} className="font-extrabold text-sm text-[var(--muted)] px-2">إلغاء</button>
                  </span>
                ) : (
                  <button onClick={() => setConfirmId(p.id)} className="flex items-center gap-2 border border-[var(--rose)]/40 text-[var(--rose)] font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-[var(--rose-soft)]">
                    <Trash2 className="w-4 h-4" /> حذف
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ================= column map + grid editor ================= */
function ColumnMap({ sheet, cols, kind, onKind, picks, onPick, onRename }: {
  sheet: SheetData; cols: ColInfo[]; kind: SheetKind;
  onKind: (k: SheetKind) => void; picks: Picks;
  onPick: (role: keyof Picks, idx: number) => void; onRename: (idx: number, name: string) => void;
}) {
  const suggested = useMemo(() => suggestPicks(sheet, cols), [sheet, cols]);
  const differs = suggested.date !== picks.date || suggested.value !== picks.value || suggested.category !== picks.category || suggested.person !== picks.person;
  const roleBtn = (role: keyof Picks, idx: number, label: string, icon: React.ElementType, activeCls: string) => {
    const active = picks[role] === idx;
    return (
      <button key={role} onClick={() => onPick(role, active ? -1 : idx)}
        className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-all ${active ? activeCls : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
        {React.createElement(icon, { className: 'w-3.5 h-3.5' })}{label}
      </button>
    );
  };
  return (
    <section className={`${card} mt-6 overflow-hidden`}>
      <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
        <IconBadge icon={Columns3} tone="teal" size="sm" />
        <h2 className="font-black text-lg">خريطة تفصيص الشيت</h2>
        <label className="flex items-center gap-2 text-sm font-extrabold mr-auto">
          نوع الشيت:
          <span className="relative">
            <select value={kind} onChange={(e) => onKind(e.target.value as SheetKind)}
              className="appearance-none bg-white border border-[var(--line)] rounded-xl pl-9 pr-3.5 py-2.5 font-bold outline-none focus:border-[var(--teal)]">
              {(Object.keys(KIND_META) as SheetKind[]).map((k) => <option key={k} value={k}>{KIND_META[k].label}</option>)}
            </select>
            <ChevronDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted)]" />
          </span>
        </label>
      </div>
      <p className="px-5 pt-4 text-sm font-semibold text-[var(--muted)]">
        أعد تسمية أي عمود، وحدد عمود التاريخ وعمود القيمة (اللي هيتحسب) وعمود التصنيف (اللي هيتوزع عليه الشارتات) وعمود الشخص (العميل/المندوب/المورد — اللي هيتعمل له ملف شخص).
      </p>
      {differs && (
        <div className="mx-5 mt-3 flex flex-wrap items-center gap-3 bg-[var(--purple-soft)] border border-[var(--purple)]/30 rounded-2xl px-4 py-3 text-sm font-bold text-[var(--purple)]">
          <Sparkles className="w-5 h-5 shrink-0" />
          <span>النظام يقترح: التاريخ = {suggested.date >= 0 ? sheet.headers[suggested.date] : '—'} · القيمة = {suggested.value >= 0 ? sheet.headers[suggested.value] : '—'} · التصنيف = {suggested.category >= 0 ? sheet.headers[suggested.category] : '—'} · الشخص = {suggested.person >= 0 ? sheet.headers[suggested.person] : '—'}</span>
          <button onClick={() => { onPick('date', suggested.date); onPick('value', suggested.value); onPick('category', suggested.category); onPick('person', suggested.person); }}
            className="mr-auto bg-[var(--purple)] text-white font-extrabold rounded-xl px-4 py-2 text-sm">تطبيق الاقتراح</button>
        </div>
      )}
      <div className="overflow-x-auto mt-2">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="bg-slate-50 text-[var(--muted)] text-right">
              <th className="px-5 py-3 font-extrabold">اسم العمود (قابل للتعديل)</th>
              <th className="px-4 py-3 font-extrabold">النوع المكتشف</th>
              <th className="px-4 py-3 font-extrabold">فريدة</th>
              <th className="px-4 py-3 font-extrabold">فارغة</th>
              <th className="px-4 py-3 font-extrabold">دوره في التحليل</th>
            </tr>
          </thead>
          <tbody>
            {cols.map((c) => (
              <tr key={c.index} className="border-t border-[var(--line)]">
                <td className="px-5 py-2.5">
                  <input value={sheet.headers[c.index]} onChange={(e) => onRename(c.index, e.target.value)}
                    className="w-full min-w-[150px] border border-transparent hover:border-[var(--line)] focus:border-[var(--teal)] rounded-lg px-2.5 py-2 font-extrabold outline-none bg-transparent" />
                </td>
                <td className="px-4 py-2.5">
                  <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${
                    c.type === 'numeric' ? 'bg-[var(--teal-soft)] text-[var(--teal)]'
                    : c.type === 'currency' ? 'bg-[var(--gold-soft)] text-[#8A6A2B]'
                    : c.type === 'percent' ? 'bg-[var(--purple-soft)] text-[var(--purple)]'
                    : c.type === 'date' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-600'}`}>
                    {TYPE_LABEL[c.type]}
                  </span>
                </td>
                <td className="px-4 py-2.5 font-bold">{fmt(c.unique)}</td>
                <td className={`px-4 py-2.5 font-bold ${c.empty ? 'text-[var(--rose)]' : ''}`}>{fmt(c.empty)}</td>
                <td className="px-4 py-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {roleBtn('date', c.index, 'تاريخ', CalendarDays, 'bg-sky-600 text-white')}
                    {roleBtn('value', c.index, 'قيمة', Sigma, 'bg-[var(--navy)] text-white')}
                    {roleBtn('category', c.index, 'تصنيف', PieIcon, 'bg-[var(--gold)] text-[#0F172A]')}
                    {roleBtn('person', c.index, 'شخص', User, 'bg-[var(--teal)] text-white')}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function GridEditor({ sheet, onChange }: { sheet: SheetData; onChange: (s: SheetData) => void }) {
  const CAP = 250;
  const shown = sheet.rows.slice(0, CAP);
  const update = (ri: number, ci: number, v: string) => {
    const rows = sheet.rows.map((r, i) => (i === ri ? r.map((c, j) => {
      if (j !== ci) return c;
      if (v.trim() === '') return null;
      return /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v.trim()) : v;
    }) : r));
    onChange({ ...sheet, rows });
  };
  const addRow = () => onChange({ ...sheet, rows: [...sheet.rows, Array(sheet.headers.length).fill(null)] });
  const delRow = (ri: number) => onChange({ ...sheet, rows: sheet.rows.filter((_, i) => i !== ri) });
  return (
    <section className={`${card} mt-6 overflow-hidden`}>
      <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
        <IconBadge icon={Table2} tone="navy" size="sm" />
        <h2 className="font-black text-lg">تحرير شبكة البيانات</h2>
        <span className="text-sm font-bold text-[var(--muted)]">{fmt(sheet.rows.length)} صف</span>
        <button onClick={addRow} className="mr-auto flex items-center gap-2 bg-[var(--teal-soft)] text-[var(--teal)] font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-[#D2ECE6]">
          <Plus className="w-4 h-4" /> إضافة صف
        </button>
      </div>
      <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="sticky top-0 z-10">
            <tr className="bg-[var(--navy)] text-white text-right">
              <th className="px-3 py-3 w-10"></th>
              {sheet.headers.map((h) => <th key={h} className="px-3 py-3 font-extrabold whitespace-nowrap">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, ri) => (
              <tr key={ri} className="border-t border-[var(--line)] hover:bg-slate-50">
                <td className="px-2 py-1">
                  <button onClick={() => delRow(ri)} aria-label="حذف الصف" className="text-slate-300 hover:text-[var(--rose)] p-1"><Trash2 className="w-4 h-4" /></button>
                </td>
                {r.map((c, ci) => (
                  <td key={ci} className="px-1.5 py-1">
                    <input value={cellText(c)} onChange={(e) => update(ri, ci, e.target.value)}
                      className="w-full min-w-[110px] border border-transparent hover:border-[var(--line)] focus:border-[var(--teal)] rounded-lg px-2 py-1.5 font-semibold outline-none bg-transparent" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sheet.rows.length > CAP && (
        <p className="px-5 py-3 text-sm font-bold text-[var(--muted)] border-t border-[var(--line)]">
          معروض أول {fmt(CAP)} صف للتحرير — باقي الصفوف موجودة في التحليل.
        </p>
      )}
    </section>
  );
}

/* ================= save project box ================= */
function SaveProjectBox({ name, onName, projectId, saving, sizeKb, onSave }: {
  name: string; onName: (v: string) => void; projectId: string | null;
  saving: boolean; sizeKb: number; onSave: () => void;
}) {
  const tooBig = sizeKb > 15;
  return (
    <section className={`${card} mt-6 p-5 sm:p-6 border-2 border-[var(--gold)]/50`}>
      <div className="flex flex-wrap items-center gap-3">
        <IconBadge icon={Save} tone="gold" />
        <div className="min-w-0">
          <h2 className="font-black text-lg">{projectId ? 'حفظ تعديلات المشروع' : 'حفظ كمشروع في ترتيبك'}</h2>
          <p className="text-sm font-semibold text-[var(--muted)]">
            {projectId ? 'التعديلات هتتحفظ على نفس المشروع.' : 'هيتحفظ باسمك وتاريخه وترجع له في أي وقت.'}
            {' '}حجم البيانات: {sizeKb} KB من 16 KB.
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <input value={name} onChange={(e) => onName(e.target.value)} placeholder="اسم المشروع…"
          className="flex-1 min-w-[220px] border border-[var(--line)] rounded-2xl px-4 py-3.5 font-extrabold outline-none focus:border-[var(--gold)] bg-white" />
        <button onClick={onSave} disabled={saving || tooBig || !name.trim()} className={btnGold}>
          <Save className="w-5 h-5" /> {saving ? 'بنحفظ…' : projectId ? 'حفظ التعديلات' : 'حفظ المشروع'}
        </button>
      </div>
      {tooBig && (
        <p className="mt-3 text-sm font-bold text-[var(--rose)]">
          الشيت أكبر من حد الحفظ (16KB) — احذف صفوف أو قلّل الأعمدة من شبكة التحرير ثم احفظ.
        </p>
      )}
    </section>
  );
}

/* ================= report ================= */
function ReportView({ data, sheet, onBack, canUse, onLocked }: {
  data: ReportData; sheet: SheetData; onBack: () => void;
  canUse: GateFn; onLocked: (f: FeatureId) => void;
}) {
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState(data.title);
  const [body, setBody] = useState(data.emailBody);
  const [copied, setCopied] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const params: string[] = [];
  if (cc.trim()) params.push(`cc=${encodeURIComponent(cc.trim())}`);
  if (subject.trim()) params.push(`subject=${encodeURIComponent(subject.trim())}`);
  if (body.trim()) params.push(`body=${encodeURIComponent(body.trim())}`);
  const mailto = `mailto:${to.trim()}${params.length ? `?${params.join('&')}` : ''}`;
  function copyBody() {
    const ta = document.createElement('textarea');
    ta.value = body;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* noop */ }
    document.body.removeChild(ta);
  }
  const summaryLines = [
    data.title,
    ...data.kpis.map((k) => `${k.label}: ${k.value}`),
    ...data.sections.flatMap((s) => [s.heading, ...s.lines]),
  ];
  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onBack} className={btnGhost}>
          <ArrowRight className="w-5 h-5" /> رجوع للوحة التحليل
        </button>
        <span className="text-sm font-bold text-[var(--muted)]">{sheet.name} · {fmt(sheet.rows.length)} صف · {new Date().toLocaleDateString('en-GB')}</span>
      </div>

      <section className="rounded-[18px] overflow-hidden border border-[var(--line)]">
        <div className="bg-gradient-to-l from-[var(--teal-soft)] via-white to-[var(--gold-soft)] px-6 py-5 border-b-4 border-[var(--gold)]">
          <div className="flex flex-wrap items-center gap-5">
            <BrandLogo className="w-32 sm:w-40" />
            <div className="min-w-0">
              <div className="text-sm font-black text-[var(--teal)]">ترتيبك <span dir="ltr">| TARTEEBK</span></div>
              <div className="mt-1 text-xl sm:text-2xl font-black text-[var(--navy)] [overflow-wrap:anywhere]">{data.title}</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-5 sm:p-7 space-y-7">
          <div>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={FileText} tone="teal" size="sm" /> ملخص تنفيذي</h2>
            <ul className="mt-3 space-y-2.5">
              {data.summary.map((s, i) => (
                <li key={i} className="flex gap-3 font-semibold leading-7 text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-[var(--teal)] shrink-0 mt-1" />
                  <span className="[overflow-wrap:anywhere]">{s}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Gauge} tone="navy" size="sm" /> المؤشرات الرئيسية</h2>
            <div className="mt-4 grid grid-cols-2 lg:grid-cols-3 gap-4">
              {data.kpis.map((k) => (
                <div key={k.label} className="bg-slate-50 border border-[var(--line)] rounded-2xl p-4">
                  <div className="text-xs font-extrabold text-[var(--muted)] [overflow-wrap:anywhere]">{k.label}</div>
                  <div className="mt-1 text-xl font-black [overflow-wrap:anywhere]">{k.value}</div>
                </div>
              ))}
            </div>
          </div>
          {data.bars.length > 0 && (
            <div>
              <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={BarChart3} tone="purple" size="sm" /> أعلى التصنيفات</h2>
              <div className="mt-4"><MiniBars data={data.bars.map((b) => ({ name: b.label, value: b.value }))} tone="purple" /></div>
            </div>
          )}
          {data.sections.map((s) => (
            <div key={s.heading}>
              <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={ListChecks} tone="gold" size="sm" /> {s.heading}</h2>
              <ul className="mt-3 space-y-2">
                {s.lines.map((l, i) => (
                  <li key={i} className="font-semibold text-slate-700 leading-7 [overflow-wrap:anywhere]">{l}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <button onClick={() => { if (!canUse('pdfExport')) { onLocked('pdfExport'); return; } void downloadReportPDF(data); }} className={btnPrimary}>
          {canUse('pdfExport') ? <FileText className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} تصدير PDF
        </button>
        <button onClick={() => { if (!canUse('excelExport')) { onLocked('excelExport'); return; } downloadExcelFormatted(data.title, sheet, summaryLines); }} className={btnOutline}>
          {canUse('excelExport') ? <FileSpreadsheet className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} تصدير Excel منسق
        </button>
        <button onClick={() => { if (!canUse('excelExport')) { onLocked('excelExport'); return; } downloadCSV(sheet); }} className={btnGhost}>
          <Download className="w-5 h-5" /> البيانات CSV
        </button>
        <button onClick={() => (canUse('emailExport') ? setShowEmail((v) => !v) : onLocked('emailExport'))} className={btnTeal}>
          {canUse('emailExport') ? <Mail className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} إرسال بالإيميل
        </button>
      </div>

      {showEmail && (
        <section className={`${card} p-5 sm:p-6 border-2 border-[var(--teal)]/40`}>
          <h2 className="flex items-center gap-2.5 font-black text-lg"><IconBadge icon={Mail} tone="teal" /> إرسال التقرير بالإيميل</h2>
          <div className="mt-5 grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">إلى (To)</span>
              <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@example.com" dir="ltr"
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white text-left" />
            </label>
            <label className="block">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">نسخة (Cc)</span>
              <input value={cc} onChange={(e) => setCc(e.target.value)} placeholder="name@example.com" dir="ltr"
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white text-left" />
            </label>
            <label className="block sm:col-span-2">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">الموضوع (Subject)</span>
              <input value={subject} onChange={(e) => setSubject(e.target.value)}
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white" />
            </label>
            <label className="block sm:col-span-2">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">نص الرسالة</span>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8}
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold text-sm leading-7 outline-none focus:border-[var(--teal)] bg-white resize-y" />
            </label>
          </div>
          <div className="mt-5 rounded-2xl border border-[var(--line)] overflow-hidden">
            <div className="bg-gradient-to-l from-[var(--teal-soft)] via-white to-[var(--gold-soft)] px-5 py-3 border-b border-[var(--line)] flex items-center gap-4">
              <BrandLogo className="w-20 sm:w-24" />
              <span className="text-sm font-extrabold text-[var(--muted)]">معاينة الرسالة — ترتيبك | TARTEEBK</span>
            </div>
            <div className="px-5 py-4 space-y-1.5 text-sm">
              <div dir="ltr" className="text-left font-semibold [overflow-wrap:anywhere]"><span className="text-[var(--muted)] font-bold">To: </span>{to || '—'}</div>
              {cc && <div dir="ltr" className="text-left font-semibold [overflow-wrap:anywhere]"><span className="text-[var(--muted)] font-bold">Cc: </span>{cc}</div>}
              <div className="font-black [overflow-wrap:anywhere]"><span className="text-[var(--muted)] font-bold">الموضوع: </span>{subject}</div>
              <pre className="whitespace-pre-wrap font-semibold text-slate-700 leading-7 pt-2 [overflow-wrap:anywhere]" style={{ fontFamily: 'inherit' }}>{body}</pre>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={mailto} target="_blank" rel="noopener" onClick={() => onCharge('emailExport')} className={btnTeal}>
              <Send className="w-5 h-5" /> فتح برنامج البريد والإرسال
            </a>
            <button onClick={copyBody} className={btnGhost}>
              <Copy className="w-5 h-5" /> {copied ? 'تم النسخ' : 'نسخ النص'}
            </button>
          </div>
          <p className="mt-3 text-sm font-bold text-[var(--muted)]">
            سيفتح برنامج البريد الافتراضي لديك برسالة جاهزة بالحقول دي — الإرسال بيتم من بريدك أنت، ومفيش أي إرسال تلقائي من داخل ترتيبك.
          </p>
        </section>
      )}
    </div>
  );
}

/* ================= executive manager report (تقرير المدير التنفيذي) ================= */
interface ProCol { label: string; numeric?: boolean; pct?: boolean }
function ProTable({ title, icon, tone = 'navy', columns, rows, footer, rankCol = -1, searchable = true }: {
  title: string; icon: React.ElementType; tone?: Tone; columns: ProCol[];
  rows: (string | number)[][]; footer?: (string | number)[] | null; rankCol?: number; searchable?: boolean;
}) {
  const [q, setQ] = useState('');
  const [sortCol, setSortCol] = useState(-1);
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const shown = useMemo(() => {
    let out = rows;
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      out = out.filter((r) => r.some((c) => String(c).toLowerCase().includes(s)));
    }
    if (sortCol >= 0) {
      out = [...out].sort((a, b) => {
        const av = a[sortCol], bv = b[sortCol];
        const an = typeof av === 'number' ? av : parseNum(String(av));
        const bn = typeof bv === 'number' ? bv : parseNum(String(bv));
        const cmp = an !== null && bn !== null ? an - bn : String(av).localeCompare(String(bv), 'ar');
        return cmp * sortDir;
      });
    }
    return out;
  }, [rows, q, sortCol, sortDir]);
  const headBg = tone === 'teal' ? 'bg-[var(--teal)]' : tone === 'gold' ? 'bg-[var(--gold)]' : tone === 'purple' ? 'bg-[var(--purple)]' : tone === 'rose' ? 'bg-[var(--rose)]' : 'bg-[var(--navy)]';
  const cell = (c: string | number, col: ProCol) => {
    if (typeof c === 'number') return col.pct ? `${Math.round(c)}٪` : fmt(c);
    return c || '—';
  };
  return (
    <section className={`${card} overflow-hidden`}>
      <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
        <IconBadge icon={icon} tone={tone} size="sm" />
        <h2 className="font-black text-lg">{title}</h2>
        <span className="text-sm font-bold text-[var(--muted)]">{fmt(shown.length)} صف</span>
        {searchable && rows.length > 3 && (
          <span className="relative mr-auto w-full sm:w-60">
            <Search className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث في الجدول…"
              className="w-full border border-[var(--line)] rounded-xl pr-10 pl-3 py-2.5 font-semibold outline-none focus:border-[var(--teal)] bg-white" />
          </span>
        )}
      </div>
      <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
        <table className="w-full text-sm" style={{ minWidth: Math.max(560, columns.length * 128) }}>
          <thead className="sticky top-0 z-10">
            <tr className={`${headBg} text-white text-right`}>
              {columns.map((col, i) => (
                <th key={col.label} className="px-4 py-3.5">
                  <button onClick={() => { if (sortCol === i) setSortDir(sortDir === 1 ? -1 : 1); else { setSortCol(i); setSortDir(col.numeric ? -1 : 1); } }}
                    className="flex items-center gap-1.5 font-extrabold whitespace-nowrap hover:opacity-80">
                    {col.label}
                    <ArrowUpDown className={`w-3.5 h-3.5 ${sortCol === i ? '' : 'opacity-50'}`} />
                    {sortCol === i && <span className="text-xs">{sortDir === 1 ? '↑' : '↓'}</span>}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, ri) => {
              const rank = rankCol >= 0 ? Number(r[rankCol]) : 0;
              const rankCls = rank === 1 ? 'bg-[var(--gold-soft)]' : rank === 2 ? 'bg-slate-100' : rank === 3 ? 'bg-[#FBF1E4]' : ri % 2 ? 'bg-slate-50' : 'bg-white';
              return (
                <tr key={ri} className={`border-t border-[var(--line)] hover:bg-[var(--teal-soft)]/50 transition-colors ${rankCls}`}>
                  {r.map((c, ci) => (
                    <td key={ci} className={`px-4 py-3 font-semibold [overflow-wrap:anywhere] ${columns[ci]?.numeric ? 'font-black num whitespace-nowrap' : ''} ${ci === rankCol ? 'text-center' : ''}`}>
                      {ci === rankCol ? (
                        <span className={`inline-flex w-8 h-8 rounded-full font-black items-center justify-center ${rank === 1 ? 'bg-[var(--gold)] text-white' : rank === 2 ? 'bg-slate-300 text-slate-700' : rank === 3 ? 'bg-[#E5C298] text-[#7C4A12]' : 'bg-slate-100 text-slate-500'}`}>{cell(c, columns[ci])}</span>
                      ) : cell(c, columns[ci])}
                    </td>
                  ))}
                </tr>
              );
            })}
            {!shown.length && (
              <tr><td colSpan={columns.length} className="px-5 py-8 text-center font-bold text-[var(--muted)]">لا توجد صفوف مطابقة.</td></tr>
            )}
          </tbody>
          {footer && (
            <tfoot>
              <tr className="bg-[var(--navy)] text-white font-black">
                {footer.map((c, ci) => (
                  <td key={ci} className={`px-4 py-3.5 [overflow-wrap:anywhere] ${columns[ci]?.numeric ? 'num whitespace-nowrap' : ''}`}>{cell(c, columns[ci] || { label: '' })}</td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
}

function downloadTablesExcel(title: string, tables: { name: string; headers: string[]; rows: (string | number)[][] }[]) {
  const usedNames = new Set<string>();
  const sheetName = (raw: string) => {
    let n = raw.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28).trim() || 'جدول';
    let k = 2;
    while (usedNames.has(n)) { n = `${n.slice(0, 25)} ${k}`; k++; }
    usedNames.add(n);
    return n;
  };
  const cellXml = (c: string | number, style?: string) => {
    if (typeof c === 'number' && isFinite(c)) return `<Cell ss:StyleID="${style || 'num'}"><Data ss:Type="Number">${c}</Data></Cell>`;
    const n = parseNum(String(c));
    if (n !== null && /^-?[\d,]+(\.\d+)?$/.test(String(c).trim())) return `<Cell ss:StyleID="num"><Data ss:Type="Number">${n}</Data></Cell>`;
    return `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="String">${escXml(String(c))}</Data></Cell>`;
  };
  const sheetsXml = tables.map((tb) => {
    const widths = tb.headers.map((h, i) => Math.min(300, Math.max(95, h.length * 9 + 45, ...tb.rows.slice(0, 40).map((r) => String(r[i] ?? '').length * 8 + 24))));
    const merge = Math.max(0, tb.headers.length - 1);
    return `<Worksheet ss:Name="${escXml(sheetName(tb.name))}"><Table>
${widths.map((w) => `<Column ss:Width="${w}"/>`).join('')}
<Row><Cell ss:StyleID="title" ss:MergeAcross="${merge}"><Data ss:Type="String">${escXml(title)} — ${escXml(tb.name)}</Data></Cell></Row>
<Row><Cell ss:StyleID="sub" ss:MergeAcross="${merge}"><Data ss:Type="String">ترتيبك | TARTEEBK — ${new Date().toLocaleDateString('en-GB')}</Data></Cell></Row>
<Row/>
<Row>${tb.headers.map((h) => `<Cell ss:StyleID="h"><Data ss:Type="String">${escXml(h)}</Data></Cell>`).join('')}</Row>
${tb.rows.map((r, ri) => `<Row>${r.map((c) => cellXml(c, ri % 2 ? 'alt' : undefined)).join('')}</Row>`).join('\n')}
</Table></Worksheet>`;
  }).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles>
<Style ss:ID="title"><Font ss:Bold="1" ss:Size="14" ss:Color="#082F49"/></Style>
<Style ss:ID="sub"><Font ss:Color="#5B7285"/></Style>
<Style ss:ID="h"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#082F49" ss:Pattern="Solid"/></Style>
<Style ss:ID="num"><NumberFormat ss:Format="#,##0"/></Style>
<Style ss:ID="alt"><Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/></Style>
</Styles>
${sheetsXml}
</Workbook>`;
  downloadBlob(new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' }), 'tarteebk-manager-report.xls');
}

async function downloadExecutivePDF(data: ReportData, meta: string[]) {
  const W = 1240, H = 1754;
  const pages: HTMLCanvasElement[] = [];
  let ctx: CanvasRenderingContext2D;
  let y = 0;
  const newPage = (first = false) => {
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    ctx.direction = 'rtl'; ctx.textAlign = 'right';
    if (first) {
      ctx.fillStyle = '#F2F8F8'; ctx.fillRect(0, 0, W, 300);
      ctx.fillStyle = '#C9973F'; ctx.fillRect(0, 300, W, 8);
      y = 395;
    } else {
      ctx.fillStyle = '#082F49'; ctx.fillRect(0, 0, W, 64);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '800 28px Cairo, sans-serif';
      ctx.fillText('ترتيبك | TARTEEBK — تقرير المدير التنفيذي', W - 70, 43);
      y = 130;
    }
    pages.push(canvas);
  };
  const ensure = (h: number) => { if (y + h > H - 90) newPage(); };
  const heading = (t: string) => {
    ensure(110); y += 26;
    ctx.fillStyle = '#0E7C86'; ctx.font = '800 38px Cairo, sans-serif';
    ctx.fillText(t, W - 70, y); y += 18;
    ctx.fillStyle = '#C9973F'; ctx.fillRect(W - 70 - 220, y, 220, 5); y += 44;
  };
  const body = (t: string, bold = false, size = 29) => {
    ctx.fillStyle = bold ? '#082F49' : '#1E293B';
    ctx.font = `${bold ? '700' : '500'} ${size}px Cairo, sans-serif`;
    for (const line of wrapCanvasLines(ctx, t, W - 140)) {
      ensure(50);
      ctx.fillStyle = bold ? '#082F49' : '#1E293B';
      ctx.font = `${bold ? '700' : '500'} ${size}px Cairo, sans-serif`;
      ctx.fillText(line, W - 70, y); y += 46;
    }
  };
  newPage(true);
  try {
    const logoImg = new Image();
    await new Promise<void>((res, rej) => { logoImg.onload = () => res(); logoImg.onerror = () => rej(new Error('logo')); logoImg.src = logoUrl; });
    const lh = 260;
    const lw = (lh * logoImg.naturalWidth) / Math.max(1, logoImg.naturalHeight);
    ctx.drawImage(logoImg, W - 45 - lw, 20, lw, lh);
  } catch { /* النص يكفي */ }
  ctx.fillStyle = '#082F49'; ctx.font = '800 44px Cairo, sans-serif';
  ctx.fillText('ترتيبك | TARTEEBK', W - 310, 100);
  ctx.fillStyle = '#0E7C86'; ctx.font = '800 36px Cairo, sans-serif';
  wrapCanvasLines(ctx, data.title, 700).slice(0, 2).forEach((line, i) => ctx.fillText(line, W - 310, 165 + i * 50));
  if (meta.length) { y = 360; meta.forEach((m) => body(m, true, 28)); y += 10; }
  heading('ملخص تنفيذي');
  data.summary.forEach((s) => body(`• ${s}`));
  heading('المؤشرات الرئيسية');
  data.kpis.forEach((k) => body(`${k.label}: ${k.value}`, true));
  for (const sec of data.sections) {
    heading(sec.heading);
    sec.lines.forEach((l, i) => body(l, i === 0 && l.includes('|'), 26));
  }
  pages.forEach((canvas, i) => {
    const c = canvas.getContext('2d')!;
    c.direction = 'rtl'; c.textAlign = 'right';
    c.fillStyle = '#94A3B8'; c.font = '500 25px Cairo, sans-serif';
    c.fillText(`ترتيبك | TARTEEBK — صفحة ${i + 1} من ${pages.length}`, W - 70, H - 45);
  });
  const images: Uint8Array[] = [];
  for (const canvas of pages) {
    const jpeg = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.9));
    images.push(new Uint8Array(await jpeg.arrayBuffer()));
  }
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let len = 0;
  const push = (u: Uint8Array) => { parts.push(u); len += u.length; };
  const obj = (n: number, body: string) => {
    offsets[n] = len;
    push(enc.encode(`${n} 0 obj\n${body}\nendobj\n`));
  };
  const pageObj = (i: number) => 3 + i * 3;
  push(enc.encode('%PDF-1.4\n'));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${images.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] /Count ${images.length} >>`);
  images.forEach((img, i) => {
    const p = pageObj(i), im = p + 1, content = p + 2;
    obj(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im ${im} 0 R >> >> /Contents ${content} 0 R >>`);
    offsets[im] = len;
    push(enc.encode(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`));
    push(img);
    push(enc.encode('\nendstream\nendobj\n'));
    const stream = 'q 595 0 0 842 0 0 cm /Im Do Q';
    obj(content, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  const totalObjs = 2 + images.length * 3;
  const xrefAt = len;
  let xref = `xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= totalObjs; i++) xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  push(enc.encode(`${xref}trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`));
  downloadBlob(new Blob(parts as BlobPart[], { type: 'application/pdf' }), 'tarteebk-manager-report.pdf');
}

function ManagerReport({ sheet, cols, picks, kind, onBack, canUse, onLocked }: {
  sheet: SheetData; cols: ColInfo[]; picks: Picks; kind: SheetKind; onBack: () => void;
  canUse: GateFn; onLocked: (f: FeatureId) => void;
}) {
  const sc = useMemo(() => detectSalesCols(sheet), [sheet]);
  const salesMode = sc.rep >= 0 && sc.sales >= 0;
  const valueIdx = salesMode ? sc.sales : picks.value >= 0 ? picks.value : pickMainNumeric(cols)?.index ?? -1;
  const dateIdx = salesMode && sc.date >= 0 ? sc.date : picks.date >= 0 ? picks.date : cols.find((c) => c.type === 'date')?.index ?? -1;
  const personIdx = salesMode ? sc.rep : picks.person >= 0 ? picks.person : cols.find((c) => c.type === 'text' && PERSON_RE.test(c.name))?.index ?? -1;
  const clientIdx = sc.client >= 0 ? sc.client : sheet.headers.findIndex((h) => /عميل|client|customer/i.test(h));
  const branchIdx = sc.region >= 0 ? sc.region : picks.category >= 0 ? picks.category : pickCategorical(cols, /منطقة|region|فرع|branch|فئة|category|قسم|منتج|product/, valueIdx)?.index ?? -1;
  const productIdx = sc.product;
  const collectedIdx = sc.collected;
  const remainingIdx = sc.remaining;
  const targetIdx = sc.target;
  const statusIdx = sc.status;
  const valueName = valueIdx >= 0 ? sheet.headers[valueIdx] : 'العدد';
  const personLabel = salesMode ? 'المندوب' : personIdx >= 0 ? sheet.headers[personIdx] : 'الشخص';
  const branchLabel = branchIdx >= 0 ? sheet.headers[branchIdx] : 'التصنيف';

  const allDates = useMemo(() => {
    if (dateIdx < 0) return [] as { ts: number; label: string }[];
    return sheet.rows.map((r) => parseDateVal(r[dateIdx])).filter((d): d is { ts: number; label: string } => !!d).sort((a, b) => a.ts - b.ts);
  }, [sheet, dateIdx]);
  const [company, setCompany] = useState('');
  const [from, setFrom] = useState(() => (allDates.length ? allDates[0].label : ''));
  const [to, setTo] = useState(() => (allDates.length ? allDates[allDates.length - 1].label : ''));
  const issueDate = new Date().toLocaleDateString('en-GB');
  const companyName = company.trim() || sheet.name;

  const data = useMemo(() => {
    const valOf = (r: Cell[]) => (valueIdx >= 0 ? parseNum(r[valueIdx]) || 0 : 1);
    const colOf = (r: Cell[], idx: number) => (idx >= 0 ? parseNum(r[idx]) || 0 : 0);
    const indexed = sheet.rows.map((r, i) => ({ r, i }));
    const fromTs = from ? new Date(`${from}T00:00:00`).getTime() : null;
    const toTs = to ? new Date(`${to}T23:59:59`).getTime() : null;
    const inRange = (r: Cell[], a: number | null, b: number | null) => {
      if (dateIdx < 0 || (a === null && b === null)) return true;
      const d = parseDateVal(r[dateIdx]);
      if (!d) return false;
      if (a !== null && d.ts < a) return false;
      if (b !== null && d.ts > b) return false;
      return true;
    };
    const rows = indexed.filter(({ r }) => inRange(r, fromTs, toTs));
    let prevRows: { r: Cell[]; i: number }[] = [];
    let prevLabel = 'الفترة السابقة';
    if (dateIdx >= 0 && fromTs !== null && toTs !== null && toTs >= fromTs) {
      const span = toTs - fromTs;
      const prevTo = fromTs - 1;
      const prevFrom = prevTo - span;
      prevRows = indexed.filter(({ r }) => inRange(r, prevFrom, prevTo));
      prevLabel = `${iso(new Date(prevFrom))} ← ${iso(new Date(prevTo))}`;
    }
    const metrics = (list: { r: Cell[] }[]) => {
      const total = list.reduce((a, { r }) => a + valOf(r), 0);
      const collected = list.reduce((a, { r }) => a + colOf(r, collectedIdx), 0);
      const remaining = remainingIdx >= 0
        ? list.reduce((a, { r }) => a + colOf(r, remainingIdx), 0)
        : collectedIdx >= 0 ? total - collected : 0;
      const clients = clientIdx >= 0 ? new Set(list.map(({ r }) => cellText(r[clientIdx]).trim()).filter(Boolean)).size : 0;
      const persons = personIdx >= 0 ? new Set(list.map(({ r }) => cellText(r[personIdx]).trim()).filter(Boolean)).size : 0;
      return {
        total, collected, remaining, ops: list.length,
        avg: list.length ? total / list.length : 0,
        clients, persons,
        collectionRate: total > 0 && collectedIdx >= 0 ? (collected / total) * 100 : 0,
      };
    };
    const cur = metrics(rows);
    const prev = metrics(prevRows);
    const hasPrev = prevRows.length > 0;

    interface Acc { total: number; collected: number; remaining: number; ops: number; clients: Set<string>; target: number; last: string; region: Map<string, number> }
    const groupBy = (idx: number) => {
      const map = new Map<string, Acc>();
      if (idx < 0) return map;
      rows.forEach(({ r }) => {
        const name = cellText(r[idx]).trim();
        if (!name) return;
        let a = map.get(name);
        if (!a) { a = { total: 0, collected: 0, remaining: 0, ops: 0, clients: new Set(), target: 0, last: '', region: new Map() }; map.set(name, a); }
        a.total += valOf(r); a.collected += colOf(r, collectedIdx); a.ops += 1;
        a.remaining += remainingIdx >= 0 ? colOf(r, remainingIdx) : collectedIdx >= 0 ? valOf(r) - colOf(r, collectedIdx) : 0;
        if (clientIdx >= 0 && cellText(r[clientIdx]).trim()) a.clients.add(cellText(r[clientIdx]).trim());
        if (targetIdx >= 0) a.target = Math.max(a.target, colOf(r, targetIdx));
        if (branchIdx >= 0 && cellText(r[branchIdx]).trim()) a.region.set(cellText(r[branchIdx]).trim(), (a.region.get(cellText(r[branchIdx]).trim()) || 0) + 1);
        const d = dateIdx >= 0 ? parseDateVal(r[dateIdx]) : null;
        if (d && d.label > a.last) a.last = d.label;
      });
      return map;
    };
    const personMap = groupBy(personIdx);
    const repRows = [...personMap.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .map(([name, a], i) => [
        i + 1, name,
        [...a.region.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] || '—',
        Math.round(a.total), Math.round(a.collected), Math.round(a.remaining),
        a.clients.size, a.ops, Math.round(a.ops ? a.total / a.ops : 0),
        Math.round(a.target), a.target > 0 ? (a.total / a.target) * 100 : 0,
        a.total > 0 && collectedIdx >= 0 ? (a.collected / a.total) * 100 : 0,
        cur.total > 0 ? (a.total / cur.total) * 100 : 0,
      ] as (string | number)[]);
    const clientMap = groupBy(clientIdx);
    const clientRows = [...clientMap.entries()]
      .sort((a, b) => b[1].total - a[1].total).slice(0, 15)
      .map(([name, a], i) => [
        i + 1, name, Math.round(a.total), Math.round(a.collected), Math.round(a.remaining),
        a.ops, cur.total > 0 ? (a.total / cur.total) * 100 : 0, a.last || '—',
      ] as (string | number)[]);
    const branchMap = groupBy(branchIdx);
    const branchRows = [...branchMap.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .map(([name, a], i) => [
        i + 1, name, Math.round(a.total), Math.round(a.collected), Math.round(a.remaining),
        a.ops, a.clients.size, cur.total > 0 ? (a.total / cur.total) * 100 : 0,
      ] as (string | number)[]);
    const productRows = productIdx >= 0 && productIdx !== branchIdx
      ? [...groupBy(productIdx).entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 10)
        .map(([name, a], i) => [i + 1, name, Math.round(a.total), a.ops, cur.total > 0 ? (a.total / cur.total) * 100 : 0] as (string | number)[])
      : [];

    const monthMap = new Map<string, { total: number; collected: number; ops: number; clients: Set<string> }>();
    rows.forEach(({ r }) => {
      const d = dateIdx >= 0 ? parseDateVal(r[dateIdx]) : null;
      if (!d) return;
      const key = d.label.slice(0, 7);
      let a = monthMap.get(key);
      if (!a) { a = { total: 0, collected: 0, ops: 0, clients: new Set() }; monthMap.set(key, a); }
      a.total += valOf(r); a.collected += colOf(r, collectedIdx); a.ops += 1;
      if (clientIdx >= 0 && cellText(r[clientIdx]).trim()) a.clients.add(cellText(r[clientIdx]).trim());
    });
    const monthsSorted = [...monthMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const monthRows = monthsSorted.map(([m, a], i) => [
      m, Math.round(a.total), Math.round(a.collected), a.ops, a.clients.size,
      Math.round(a.ops ? a.total / a.ops : 0),
      i > 0 ? chg(monthsSorted[i - 1][1].total, a.total) : 0,
    ] as (string | number)[]);
    const monthChart = monthsSorted.map(([m, a]) => ({ name: m, total: Math.round(a.total), collected: Math.round(a.collected) }));

    /* الفروقات والدبلكيت والملاحظات */
    const seen = new Map<string, number>();
    const dupRows: { r: Cell[]; i: number }[] = [];
    rows.forEach(({ r, i }) => {
      const k = r.map(cellText).join('');
      if (seen.has(k)) dupRows.push({ r, i }); else seen.set(k, i);
    });
    const missingByCol = sheet.headers.map((h, ci) => ({ h, n: rows.filter(({ r }) => cellText(r[ci]).trim() === '').length })).filter((x) => x.n > 0);
    const lateRows = statusIdx >= 0 ? rows.filter(({ r }) => /متأخر|late|overdue/i.test(cellText(r[statusIdx]))) : [];
    const overCollected = collectedIdx >= 0 ? rows.filter(({ r }) => colOf(r, collectedIdx) > valOf(r) + 0.01) : [];
    const negativeRows = valueIdx >= 0 ? rows.filter(({ r }) => valOf(r) < 0) : [];
    const openRemaining = remainingIdx >= 0 ? rows.filter(({ r }) => colOf(r, remainingIdx) > 0) : [];
    const nums = rows.map(({ r }) => valOf(r));
    const sd = nums.length > 1 ? Math.sqrt(nums.reduce((a, n) => a + (n - cur.avg) ** 2, 0) / nums.length) : 0;
    const outliers = sd > 0 ? rows.filter(({ r }) => Math.abs(valOf(r) - cur.avg) > 2.5 * sd) : [];
    const issueRows: (string | number)[][] = [];
    if (dupRows.length) issueRows.push(['صفوف مكررة (دبلكيت)', dupRows.length, dupRows.slice(0, 3).map(({ r }) => rowDescriptor(r, personIdx)).join(' · '), 'عالية', 'حذف المكرر قبل اعتماد الأرقام']);
    missingByCol.forEach((m) => issueRows.push([`قيم فارغة في «${m.h}»`, m.n, `${pct(rows.length ? (m.n / rows.length) * 100 : 0)} من صفوف الفترة`, m.n > rows.length * 0.2 ? 'عالية' : 'متوسطة', 'استكمال البيانات من المصدر']));
    if (lateRows.length) issueRows.push(['عمليات متأخرة', lateRows.length, `قيمتها ${fmt(lateRows.reduce((a, { r }) => a + valOf(r), 0))}`, 'عالية', 'متابعة فورية مع المسؤولين']);
    if (openRemaining.length) issueRows.push(['متبقي لم يتحصل', openRemaining.length, `إجمالي المتبقي ${fmt(cur.remaining)}`, cur.remaining > cur.total * 0.25 ? 'عالية' : 'متوسطة', 'خطة تحصيل بمواعيد محددة']);
    if (overCollected.length) issueRows.push(['محصل أكبر من القيمة', overCollected.length, overCollected.slice(0, 3).map(({ r }) => rowDescriptor(r, personIdx)).join(' · '), 'عالية', 'مراجعة إدخال المحصل والقيمة']);
    if (negativeRows.length) issueRows.push(['قيم سالبة', negativeRows.length, negativeRows.slice(0, 3).map(({ r }) => rowDescriptor(r, personIdx)).join(' · '), 'متوسطة', 'التأكد أنها مرتجعات مقصودة']);
    if (outliers.length) issueRows.push(['قيم شاذة جدا', outliers.length, outliers.slice(0, 3).map(({ r }) => `${rowDescriptor(r, personIdx)} (${fmt(valOf(r))})`).join(' · '), 'متوسطة', 'التحقق من صحة الإدخال']);
    if (!issueRows.length) issueRows.push(['لا فروقات جوهرية', 0, 'البيانات نظيفة في الفترة المختارة', 'منخفضة', 'الاستمرار بنفس الانضباط']);

    /* توصيات */
    const recs: (string | number)[][] = [];
    const repStats = [...personMap.entries()].map(([name, a]) => ({ name, ...a, targetPct: a.target > 0 ? (a.total / a.target) * 100 : 0, rate: a.total > 0 && collectedIdx >= 0 ? (a.collected / a.total) * 100 : 100 }));
    const lowCollection = repStats.filter((x) => x.rate < 85).sort((a, b) => a.rate - b.rate);
    lowCollection.slice(0, 3).forEach((x) => recs.push(['عالية', `رفع تحصيل «${x.name}»`, `نسبة تحصيله ${Math.round(x.rate)}٪ والمتبقي عليه ${fmt(x.remaining)}`, 'اجتماع متابعة أسبوعي وخطة سداد للعملاء المتأخرين']));
    repStats.filter((x) => x.target > 0 && x.targetPct < 75).sort((a, b) => a.targetPct - b.targetPct).slice(0, 3)
      .forEach((x) => recs.push(['عالية', `دعم «${x.name}» لتحقيق الهدف`, `حقق ${Math.round(x.targetPct)}٪ من هدفه ${fmt(x.target)}`, 'مراجعة خطته ومنطقته وتوزيع العملاء']));
    if (repStats.length && repStats[0]) {
      const top = [...repStats].sort((a, b) => b.total - a.total)[0];
      recs.push(['متوسطة', `تعميم تجربة «${top.name}»`, `الأعلى بقيمة ${fmt(top.total)} (${pct(cur.total ? (top.total / cur.total) * 100 : 0)} من الإجمالي)`, 'توثيق أسلوبه ومشاركته مع الفريق']);
    }
    if (clientRows.length && Number(clientRows[0][6]) >= 25) {
      recs.push(['متوسطة', 'تقليل تركيز العملاء', `«${clientRows[0][1]}» يمثل ${Math.round(Number(clientRows[0][6]))}٪ من الإجمالي`, 'تنويع قاعدة العملاء لتقليل المخاطر']);
    }
    if (dupRows.length || missingByCol.length) {
      recs.push(['عالية', 'تنظيف البيانات', `${fmt(dupRows.length)} مكرر و${fmt(missingByCol.reduce((a, m) => a + m.n, 0))} قيمة فارغة`, 'حذف الدبلكيت واستكمال الفراغات قبل التقرير القادم']);
    }
    if (monthsSorted.length >= 2) {
      const lastM = monthsSorted[monthsSorted.length - 1];
      const prevM = monthsSorted[monthsSorted.length - 2];
      const c = chg(prevM[1].total, lastM[1].total);
      recs.push([c < 0 ? 'عالية' : 'منخفضة', c < 0 ? 'معالجة تراجع آخر شهر' : 'البناء على نمو آخر شهر',
        `${lastM[0]} مقابل ${prevM[0]}: ${chgText(prevM[1].total, lastM[1].total)}`,
        c < 0 ? 'تحليل أسباب التراجع حسب المندوب والمنطقة' : 'تثبيت ما نجح وتكراره الشهر القادم']);
    }
    if (hasPrev && prev.total > 0) {
      const c = chg(prev.total, cur.total);
      recs.push([c < 0 ? 'عالية' : 'منخفضة', c < 0 ? 'استعادة مستوى الفترة السابقة' : 'الحفاظ على زخم النمو',
        `الإجمالي تغير ${chgText(prev.total, cur.total)} عن الفترة السابقة`, 'هدف واضح للفترة القادمة ومتابعة أسبوعية']);
    }
    if (!recs.length) recs.push(['منخفضة', 'الاستمرار والمتابعة', 'لا ملاحظات جوهرية في الفترة', 'إعادة التقرير الفترة القادمة للمقارنة']);

    const kpiDefs: { label: string; cur: number; prev: number; format: (n: number) => string; note: string }[] = [
      { label: `إجمالي ${valueName}`, cur: cur.total, prev: prev.total, format: fmt, note: `${fmt(cur.ops)} عملية` },
      ...(collectedIdx >= 0 ? [{ label: 'المحصل', cur: cur.collected, prev: prev.collected, format: fmt, note: `نسبة التحصيل ${pct(cur.collectionRate)}` }] : []),
      ...(collectedIdx >= 0 || remainingIdx >= 0 ? [{ label: 'المتبقي', cur: cur.remaining, prev: prev.remaining, format: fmt, note: 'يحتاج متابعة تحصيل' }] : []),
      { label: 'عدد العمليات', cur: cur.ops, prev: prev.ops, format: fmt, note: `المتوسط ${fmt(cur.avg)}` },
      { label: 'متوسط العملية', cur: cur.avg, prev: prev.avg, format: fmt, note: '' },
      ...(clientIdx >= 0 ? [{ label: 'عدد العملاء', cur: cur.clients, prev: prev.clients, format: fmt, note: '' }] : []),
      ...(personIdx >= 0 ? [{ label: `عدد ${personLabel}`, cur: cur.persons, prev: prev.persons, format: fmt, note: repRows.length ? `الأول: ${repRows[0][1]}` : '' }] : []),
      ...(collectedIdx >= 0 ? [{ label: 'نسبة التحصيل', cur: cur.collectionRate, prev: prev.collectionRate, format: (n: number) => pct(n), note: '' }] : []),
    ];
    const summaryRows = kpiDefs.map((k) => [
      k.label, k.format(k.cur), hasPrev ? k.format(k.prev) : '—',
      hasPrev ? chgText(k.prev, k.cur) : '—', k.note || '—',
    ] as (string | number)[]);

    return {
      rows, prevRows, prevLabel, cur, prev, hasPrev, repRows, clientRows, branchRows, productRows,
      monthRows, monthChart, issueRows, recs, kpiDefs, summaryRows,
      shareData: repRows.slice(0, 8).map((r) => ({ name: String(r[1]), value: Number(r[3]) })),
    };
  }, [sheet, valueIdx, dateIdx, personIdx, clientIdx, branchIdx, productIdx, collectedIdx, remainingIdx, targetIdx, statusIdx, from, to]);

  const periodLabel = dateIdx >= 0 && (from || to) ? `الفترة: من ${from || 'البداية'} إلى ${to || 'النهاية'}` : 'الفترة: كل البيانات';
  const meta = [companyName, periodLabel, `تاريخ إصدار التقرير: ${issueDate}`, `الشيت: ${sheet.name} · ${KIND_META[kind].label} · ${fmt(data.rows.length)} عملية`];

  const tables = useMemo(() => {
    const list: { name: string; headers: string[]; rows: (string | number)[][] }[] = [
      { name: 'ملخص تنفيذي', headers: ['المؤشر', 'الفترة الحالية', 'الفترة السابقة', 'نسبة التغير', 'ملاحظة'], rows: data.summaryRows },
    ];
    if (data.repRows.length) list.push({
      name: `أداء ${personLabel}`,
      headers: ['الترتيب', personLabel, branchLabel, valueName, 'المحصل', 'المتبقي', 'عدد العملاء', 'العمليات', 'متوسط الفاتورة', 'الهدف', 'نسبة التحقيق ٪', 'نسبة التحصيل ٪', 'الحصة ٪'],
      rows: data.repRows,
    });
    if (data.clientRows.length) list.push({ name: 'أفضل العملاء', headers: ['الترتيب', 'العميل', valueName, 'المحصل', 'المتبقي', 'العمليات', 'الحصة ٪', 'آخر عملية'], rows: data.clientRows });
    if (data.monthRows.length) list.push({ name: 'الأداء الشهري', headers: ['الشهر', valueName, 'المحصل', 'العمليات', 'العملاء', 'المتوسط', 'التغير عن الشهر السابق ٪'], rows: data.monthRows });
    if (data.branchRows.length) list.push({ name: `مقارنة ${branchLabel}`, headers: ['الترتيب', branchLabel, valueName, 'المحصل', 'المتبقي', 'العمليات', 'العملاء', 'الحصة ٪'], rows: data.branchRows });
    if (data.productRows.length) list.push({ name: 'مقارنة الأصناف', headers: ['الترتيب', 'الصنف', valueName, 'العمليات', 'الحصة ٪'], rows: data.productRows });
    list.push({ name: 'الفروقات والملاحظات', headers: ['الملاحظة', 'العدد', 'التفاصيل', 'الخطورة', 'الإجراء المطلوب'], rows: data.issueRows });
    list.push({ name: 'توصيات وخطوات تالية', headers: ['الأولوية', 'التوصية', 'الأساس من البيانات', 'الخطوة التالية'], rows: data.recs });
    return list;
  }, [data, personLabel, branchLabel, valueName]);

  const reportData: ReportData = useMemo(() => {
    const summary = [
      `بلغ إجمالي «${valueName}» ${fmt(data.cur.total)} عبر ${fmt(data.cur.ops)} عملية ${periodLabel.replace('الفترة: ', 'في ')}.`,
      data.hasPrev ? `مقارنة بالفترة السابقة (${data.prevLabel}) البالغة ${fmt(data.prev.total)}: التغير ${chgText(data.prev.total, data.cur.total)}.` : 'لا توجد بيانات في فترة سابقة مماثلة للمقارنة.',
      data.repRows.length ? `الأول في الترتيب: «${data.repRows[0][1]}» بقيمة ${fmt(Number(data.repRows[0][3]))} وحصة ${Math.round(Number(data.repRows[0][12]))}٪.` : '',
      collectedIdx >= 0 ? `المحصل ${fmt(data.cur.collected)} بنسبة تحصيل ${pct(data.cur.collectionRate)} والمتبقي ${fmt(data.cur.remaining)}.` : '',
      data.clientRows.length ? `أفضل عميل: «${data.clientRows[0][1]}» بقيمة ${fmt(Number(data.clientRows[0][2]))}.` : '',
    ].filter(Boolean);
    const kpis = data.kpiDefs.map((k) => ({
      label: k.label,
      value: `${k.format(k.cur)}${data.hasPrev ? ` (${chgText(k.prev, k.cur)})` : ''}`,
    }));
    const sections = tables.map((tb) => ({
      heading: tb.name,
      lines: [tb.headers.join(' | '), ...tb.rows.map((r) => r.map((c, i) => (typeof c === 'number' ? (tb.headers[i]?.includes('٪') ? `${Math.round(c)}٪` : fmt(c)) : c)).join(' | '))],
    }));
    const emailBody = [
      `تقرير المدير التنفيذي — ${companyName}`,
      'ترتيبك | TARTEEBK',
      periodLabel,
      `تاريخ إصدار التقرير: ${issueDate}`,
      '',
      'ملخص تنفيذي:',
      ...summary,
      '',
      ...sections.flatMap((sec) => [`${sec.heading}:`, ...sec.lines, '']),
      '— تم إنشاء هذا التقرير تلقائيا من ترتيبك | TARTEEBK، وكل أرقامه من بيانات الشيت المرفوع.',
    ].join('\n');
    return {
      title: `تقرير المدير التنفيذي — ${companyName}`,
      summary, kpis,
      bars: data.shareData.map((d) => ({ label: d.name, value: d.value })),
      sections, emailBody,
    };
  }, [data, tables, companyName, periodLabel, issueDate, valueName, collectedIdx]);

  const [showEmail, setShowEmail] = useState(false);
  const [toMail, setToMail] = useState('');
  const [ccMail, setCcMail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copied, setCopied] = useState(false);
  function openEmail() {
    setSubject(reportData.title);
    setBody(reportData.emailBody);
    setShowEmail(true);
  }
  const mailParams: string[] = [];
  if (ccMail.trim()) mailParams.push(`cc=${encodeURIComponent(ccMail.trim())}`);
  if (subject.trim()) mailParams.push(`subject=${encodeURIComponent(subject.trim())}`);
  if (body.trim()) mailParams.push(`body=${encodeURIComponent(body.trim().slice(0, 6000))}`);
  const mailto = `mailto:${toMail.trim()}${mailParams.length ? `?${mailParams.join('&')}` : ''}`;
  function copyBody() {
    const ta = document.createElement('textarea');
    ta.value = body;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* noop */ }
    document.body.removeChild(ta);
  }
  const sumCol = (rows: (string | number)[][], i: number) => rows.reduce((a, r) => a + (Number(r[i]) || 0), 0);

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onBack} className={btnGhost}><ArrowRight className="w-5 h-5" /> رجوع للوحة التحليل</button>
        <span className="text-sm font-bold text-[var(--muted)] [overflow-wrap:anywhere]">{sheet.name} · كل الأرقام من بيانات الشيت المرفوع فعليا</span>
      </div>

      {/* ترويسة التقرير الرسمية */}
      <section className="rounded-[18px] overflow-hidden border border-[var(--line)]">
        <div className="bg-gradient-to-l from-[var(--teal-soft)] via-white to-[var(--gold-soft)] px-6 py-6 border-b-4 border-[var(--gold)]">
          <div className="flex flex-wrap items-center gap-6">
            <BrandLogo className="w-36 sm:w-48" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-black text-[var(--teal)]">ترتيبك <span dir="ltr">| TARTEEBK</span> — تقرير مدير تنفيذي</div>
              <div className="mt-1 text-2xl sm:text-3xl font-black text-[var(--navy)] [overflow-wrap:anywhere]">{companyName}</div>
              <div className="mt-2 flex flex-wrap gap-2 text-sm font-extrabold">
                <span className="bg-white border border-[var(--line)] rounded-xl px-3.5 py-1.5 num">{periodLabel}</span>
                <span className="bg-white border border-[var(--line)] rounded-xl px-3.5 py-1.5 num">تاريخ الإصدار: {issueDate}</span>
                <span className="bg-[var(--navy)] text-white rounded-xl px-3.5 py-1.5">{KIND_META[kind].label} · {fmt(data.rows.length)} عملية</span>
              </div>
            </div>
          </div>
          <div className="mt-5 grid sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">اسم الشركة</span>
              <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder={sheet.name}
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-extrabold outline-none focus:border-[var(--teal)] bg-white" />
            </label>
            <label className="block">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">الفترة من</span>
              <input type="date" value={from} disabled={dateIdx < 0} onChange={(e) => setFrom(e.target.value)}
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-bold outline-none focus:border-[var(--teal)] bg-white disabled:opacity-50" />
            </label>
            <label className="block">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">الفترة إلى</span>
              <input type="date" value={to} disabled={dateIdx < 0} onChange={(e) => setTo(e.target.value)}
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-bold outline-none focus:border-[var(--teal)] bg-white disabled:opacity-50" />
            </label>
          </div>
          {dateIdx >= 0 && allDates.length > 0 && (
            <button onClick={() => { setFrom(allDates[0].label); setTo(allDates[allDates.length - 1].label); }}
              className="mt-3 flex items-center gap-2 text-sm font-extrabold text-[var(--teal)] hover:underline">
              <RotateCcw className="w-4 h-4" /> كل الفترة المتاحة في الشيت ({allDates[0].label} ← {allDates[allDates.length - 1].label})
            </button>
          )}
          {data.hasPrev && (
            <p className="mt-2 text-sm font-bold text-[var(--muted)]">المقارنة مع الفترة السابقة المماثلة في الطول: {data.prevLabel} ({fmt(data.prevRows.length)} عملية).</p>
          )}
        </div>
        <div className="bg-[var(--surface)] p-5 sm:p-6">
          <ul className="space-y-2.5">
            {reportData.summary.map((s, i) => (
              <li key={i} className="flex gap-3 font-semibold leading-7 text-slate-700">
                <CheckCircle2 className="w-5 h-5 text-[var(--teal)] shrink-0 mt-1" />
                <span className="[overflow-wrap:anywhere]">{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* كروت المؤشرات بالمقارنة */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {data.kpiDefs.map((k, i) => {
          const up = k.cur >= k.prev;
          const tones: Tone[] = ['navy', 'teal', 'gold', 'purple', 'rose'];
          return (
            <div key={k.label} className={`${card} p-4 sm:p-5 border-t-4`} style={{ borderTopColor: i % 5 === 2 ? 'var(--gold)' : i % 5 === 1 ? 'var(--teal)' : i % 5 === 3 ? 'var(--purple)' : i % 5 === 4 ? 'var(--rose)' : 'var(--navy)' }}>
              <div className="flex items-center gap-2.5">
                <IconBadge icon={i === 0 ? Sigma : i === 1 ? Wallet : Gauge} tone={tones[i % 5]} size="sm" />
                <span className="text-[var(--muted)] text-sm font-extrabold [overflow-wrap:anywhere]">{k.label}</span>
              </div>
              <div className="mt-2.5 text-[clamp(1.2rem,3.2vw,1.8rem)] font-black leading-tight num [overflow-wrap:anywhere]">{k.format(k.cur)}</div>
              {data.hasPrev ? (
                <div className={`mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-black ${up ? 'text-[var(--teal)]' : 'text-[var(--rose)]'}`}>
                  {up ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  <span className="num">{chgText(k.prev, k.cur)}</span>
                  <span className="text-[var(--muted)] font-bold num">عن السابق ({k.format(k.prev)})</span>
                </div>
              ) : (
                <div className="mt-1.5 text-xs font-bold text-[var(--muted)]">{k.note || 'لا فترة سابقة للمقارنة'}</div>
              )}
            </div>
          );
        })}
      </section>

      <ProTable title="جدول الملخص التنفيذي" icon={ClipboardList} tone="navy"
        columns={[{ label: 'المؤشر' }, { label: 'الفترة الحالية', numeric: true }, { label: 'الفترة السابقة', numeric: true }, { label: 'نسبة التغير' }, { label: 'ملاحظة' }]}
        rows={data.summaryRows} searchable={false} />

      {data.repRows.length > 0 && (
        <ProTable title={`جدول أداء كل ${personLabel}`} icon={Trophy} tone="gold" rankCol={0}
          columns={[
            { label: 'الترتيب', numeric: true }, { label: personLabel }, { label: branchLabel },
            { label: valueName, numeric: true }, { label: 'المحصل', numeric: true }, { label: 'المتبقي', numeric: true },
            { label: 'عدد العملاء', numeric: true }, { label: 'العمليات', numeric: true }, { label: 'متوسط الفاتورة', numeric: true },
            { label: 'الهدف', numeric: true }, { label: 'نسبة التحقيق', numeric: true, pct: true },
            { label: 'نسبة التحصيل', numeric: true, pct: true }, { label: 'الحصة', numeric: true, pct: true },
          ]}
          rows={data.repRows}
          footer={['', 'الإجمالي', '', sumCol(data.repRows, 3), sumCol(data.repRows, 4), sumCol(data.repRows, 5), sumCol(data.repRows, 6), sumCol(data.repRows, 7), Math.round(data.cur.avg), sumCol(data.repRows, 9), '', data.cur.collectionRate, 100]} />
      )}

      {/* الشارتات */}
      <div className="grid lg:grid-cols-2 gap-6">
        {data.monthChart.length > 1 && (
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={BarChart3} tone="teal" size="sm" /> {valueName} شهر بشهر</h2>
            <div dir="ltr" className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthChart} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fontFamily: 'Cairo' }} tickMargin={8} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} width={72} />
                  <Tooltip formatter={(v: number, name: string) => [fmt(v), name]} />
                  <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 13, fontWeight: 700 }} />
                  <Bar dataKey="total" name={valueName} fill="#082F49" radius={[8, 8, 0, 0]} />
                  {collectedIdx >= 0 && <Bar dataKey="collected" name="المحصل" fill="#0E7C86" radius={[8, 8, 0, 0]} />}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}
        {data.shareData.length > 1 && (
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={PieIcon} tone="purple" size="sm" /> حصة كل {personLabel}</h2>
            <div dir="ltr" className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.shareData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={92} paddingAngle={2}>
                    {data.shareData.map((_, i) => <RCell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number, name: string) => [fmt(v), name]} />
                  <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 13, fontWeight: 700 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}
      </div>

      {data.clientRows.length > 0 && (
        <ProTable title="جدول أفضل العملاء" icon={Users} tone="teal" rankCol={0}
          columns={[
            { label: 'الترتيب', numeric: true }, { label: 'العميل' }, { label: valueName, numeric: true },
            { label: 'المحصل', numeric: true }, { label: 'المتبقي', numeric: true }, { label: 'العمليات', numeric: true },
            { label: 'الحصة', numeric: true, pct: true }, { label: 'آخر عملية' },
          ]}
          rows={data.clientRows}
          footer={['', 'إجمالي المعروض', sumCol(data.clientRows, 2), sumCol(data.clientRows, 3), sumCol(data.clientRows, 4), sumCol(data.clientRows, 5), sumCol(data.clientRows, 6), '']} />
      )}

      {data.monthRows.length > 0 && (
        <ProTable title="جدول الأداء الشهري — شهر بشهر" icon={CalendarDays} tone="purple"
          columns={[
            { label: 'الشهر' }, { label: valueName, numeric: true }, { label: 'المحصل', numeric: true },
            { label: 'العمليات', numeric: true }, { label: 'العملاء', numeric: true }, { label: 'المتوسط', numeric: true },
            { label: 'التغير عن الشهر السابق', numeric: true, pct: true },
          ]}
          rows={data.monthRows}
          footer={['الإجمالي', sumCol(data.monthRows, 1), sumCol(data.monthRows, 2), sumCol(data.monthRows, 3), '', Math.round(data.cur.avg), '']} />
      )}

      {data.branchRows.length > 0 && (
        <ProTable title={`جدول مقارنة ${branchLabel}`} icon={Building2} tone="navy" rankCol={0}
          columns={[
            { label: 'الترتيب', numeric: true }, { label: branchLabel }, { label: valueName, numeric: true },
            { label: 'المحصل', numeric: true }, { label: 'المتبقي', numeric: true }, { label: 'العمليات', numeric: true },
            { label: 'العملاء', numeric: true }, { label: 'الحصة', numeric: true, pct: true },
          ]}
          rows={data.branchRows}
          footer={['', 'الإجمالي', sumCol(data.branchRows, 2), sumCol(data.branchRows, 3), sumCol(data.branchRows, 4), sumCol(data.branchRows, 5), '', 100]} />
      )}

      {data.productRows.length > 0 && (
        <ProTable title="جدول مقارنة الأصناف" icon={Package} tone="gold" rankCol={0}
          columns={[
            { label: 'الترتيب', numeric: true }, { label: 'الصنف' }, { label: valueName, numeric: true },
            { label: 'العمليات', numeric: true }, { label: 'الحصة', numeric: true, pct: true },
          ]}
          rows={data.productRows}
          footer={['', 'إجمالي المعروض', sumCol(data.productRows, 2), sumCol(data.productRows, 3), sumCol(data.productRows, 4)]} />
      )}

      <ProTable title="جدول الفروقات والدبلكيت والملاحظات اللي محتاجة قرار" icon={AlertTriangle} tone="rose"
        columns={[{ label: 'الملاحظة' }, { label: 'العدد', numeric: true }, { label: 'التفاصيل' }, { label: 'الخطورة' }, { label: 'الإجراء المطلوب' }]}
        rows={data.issueRows} />

      <ProTable title="جدول التوصيات والخطوات التالية" icon={ListChecks} tone="teal"
        columns={[{ label: 'الأولوية' }, { label: 'التوصية' }, { label: 'الأساس من البيانات' }, { label: 'الخطوة التالية' }]}
        rows={data.recs} />

      {/* التصدير */}
      <section className={`${card} p-5 sm:p-6 border-2 border-[var(--gold)]/50`}>
        <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Send} tone="gold" size="sm" /> تصدير التقرير كاملا للإدارة</h2>
        <p className="mt-2 text-sm font-semibold text-[var(--muted)]">PDF متعدد الصفحات باللوجو وكل الجداول، أو إكسل منسق كل جدول في شيت لوحده، أو إيميل رسمي جاهز.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button onClick={() => { if (!canUse('pdfExport')) { onLocked('pdfExport'); return; } void downloadExecutivePDF(reportData, meta); }} className={btnPrimary}>
            {canUse('pdfExport') ? <FileText className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} تصدير PDF كامل
          </button>
          <button onClick={() => { if (!canUse('excelExport')) { onLocked('excelExport'); return; } downloadTablesExcel(reportData.title, tables); }} className={btnOutline}>
            {canUse('excelExport') ? <FileSpreadsheet className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} تصدير Excel — كل جدول في شيت
          </button>
          <button onClick={() => (canUse('emailExport') ? openEmail() : onLocked('emailExport'))} className={btnTeal}>
            {canUse('emailExport') ? <Mail className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} إرسال بالإيميل
          </button>
        </div>
      </section>

      {showEmail && (
        <section className={`${card} p-5 sm:p-6 border-2 border-[var(--teal)]/40`}>
          <h2 className="flex items-center gap-2.5 font-black text-lg"><IconBadge icon={Mail} tone="teal" /> إرسال تقرير المدير بالإيميل</h2>
          <div className="mt-5 grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">إلى (To)</span>
              <input value={toMail} onChange={(e) => setToMail(e.target.value)} placeholder="name@example.com" dir="ltr"
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white text-left" />
            </label>
            <label className="block">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">نسخة (Cc)</span>
              <input value={ccMail} onChange={(e) => setCcMail(e.target.value)} placeholder="name@example.com" dir="ltr"
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white text-left" />
            </label>
            <label className="block sm:col-span-2">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">الموضوع (Subject)</span>
              <input value={subject} onChange={(e) => setSubject(e.target.value)}
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white" />
            </label>
            <label className="block sm:col-span-2">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">نص الرسالة — التقرير كامل بجداوله</span>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={12}
                className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold text-sm leading-7 outline-none focus:border-[var(--teal)] bg-white resize-y" />
            </label>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={mailto} target="_blank" rel="noopener" onClick={() => onCharge('emailExport')} className={btnTeal}>
              <Send className="w-5 h-5" /> فتح برنامج البريد والإرسال
            </a>
            <button onClick={copyBody} className={btnGhost}>
              <Copy className="w-5 h-5" /> {copied ? 'تم النسخ' : 'نسخ النص كاملا'}
            </button>
            <button onClick={() => { setSubject(reportData.title); setBody(reportData.emailBody); }} className={btnGhost}>
              <RefreshCw className="w-5 h-5" /> تحديث النص من التقرير الحالي
            </button>
          </div>
          <p className="mt-3 text-sm font-bold text-[var(--muted)]">
            سيفتح برنامج البريد الافتراضي لديك برسالة جاهزة — ولو النص طويل على برنامج البريد، انسخه كاملا بالزرار أو أرفق ملف PDF/Excel المصدّر.
          </p>
        </section>
      )}
    </div>
  );
}

/* ================= person file ================= */
interface PersonCtx { personIdx: number; valueIdx: number; dateIdx: number; catIdx: number }
type BucketMode = 'day' | 'month' | 'year';
const bucketOf = (ts: number, mode: BucketMode) => {
  const d = new Date(ts);
  if (mode === 'day') return iso(d);
  if (mode === 'month') return iso(d).slice(0, 7);
  return String(d.getFullYear());
};
const MODE_LABEL: Record<BucketMode, string> = { day: 'باليوم', month: 'بالشهر', year: 'بالسنة' };

function PersonFile({ sheet, name, ctx, onBack, onReport }: {
  sheet: SheetData; name: string; ctx: PersonCtx;
  onBack: () => void; onReport: (r: ReportData) => void;
}) {
  const [mode, setMode] = useState<BucketMode>('month');
  const [bucket, setBucket] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 }>({ col: Math.max(0, ctx.dateIdx), dir: 1 });

  const data = useMemo(() => {
    const valOf = (r: Cell[]) => (ctx.valueIdx >= 0 ? parseNum(r[ctx.valueIdx]) || 0 : 1);
    const indexed = sheet.rows.map((r, i) => ({ r, i }));
    const mine = indexed.filter(({ r }) => cellText(r[ctx.personIdx]).trim() === name);
    const nums = mine.map(({ r }) => valOf(r));
    const total = nums.reduce((a, b) => a + b, 0);
    const dated = mine
      .map(({ r }) => (ctx.dateIdx >= 0 ? parseDateVal(r[ctx.dateIdx]) : null))
      .filter((d): d is { ts: number; label: string } => !!d);
    const sheetTotal = indexed.reduce((a, { r }) => a + valOf(r), 0);
    const pmap = new Map<string, number>();
    indexed.forEach(({ r }) => {
      const k = cellText(r[ctx.personIdx]).trim();
      if (k) pmap.set(k, (pmap.get(k) || 0) + valOf(r));
    });
    const totals = [...pmap.entries()].sort((a, b) => b[1] - a[1]);
    const rank = totals.findIndex(([k]) => k === name) + 1;
    const others = totals.filter(([k]) => k !== name);
    const avgOther = others.length ? others.reduce((a, [, v]) => a + v, 0) / others.length : 0;
    const topOther = others.length ? others[0] : null;
    const seen = new Map<string, number>();
    const dupSet = new Set<number>();
    sheet.rows.forEach((r, i) => {
      const k = r.map(cellText).join(' ');
      if (seen.has(k)) dupSet.add(i); else seen.set(k, i);
    });
    return { mine, nums, total, dated, sheetTotal, rank, persons: totals.length, avgOther, topOther, dupSet, valOf };
  }, [sheet, name, ctx]);

  const buckets = useMemo(() => {
    const m = new Map<string, { label: string; ts: number; count: number; total: number }>();
    data.mine.forEach(({ r }) => {
      const d = ctx.dateIdx >= 0 ? parseDateVal(r[ctx.dateIdx]) : null;
      if (!d) return;
      const key = bucketOf(d.ts, mode);
      const cur = m.get(key) || { label: key, ts: d.ts, count: 0, total: 0 };
      cur.count += 1; cur.total += data.valOf(r); m.set(key, cur);
    });
    return [...m.values()].sort((a, b) => a.ts - b.ts)
      .map((b) => ({ ...b, total: Math.round(b.total), avg: b.count ? b.total / b.count : 0 }));
  }, [data, mode, ctx]);

  const detail = useMemo(() => {
    let rows = data.mine;
    if (bucket) rows = rows.filter(({ r }) => {
      const d = ctx.dateIdx >= 0 ? parseDateVal(r[ctx.dateIdx]) : null;
      return !!d && bucketOf(d.ts, mode) === bucket;
    });
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      rows = rows.filter(({ r }) => r.some((c) => cellText(c).toLowerCase().includes(s)));
    }
    return [...rows].sort((a, b) => {
      const av = a.r[sort.col], bv = b.r[sort.col];
      const an = parseNum(av), bn = parseNum(bv);
      const cmp = an !== null && bn !== null ? an - bn : cellText(av).localeCompare(cellText(bv), 'ar');
      return cmp * sort.dir;
    });
  }, [data, bucket, q, sort, mode, ctx]);

  const donut = useMemo(() => aggregateBy(data.mine, ctx.catIdx, ctx.valueIdx, 8), [data, ctx]);
  const top5 = useMemo(() => [...data.mine].sort((a, b) => data.valOf(b.r) - data.valOf(a.r)).slice(0, 5), [data]);
  const activeDays = useMemo(() => {
    const m = new Map<string, number>();
    data.dated.forEach((d) => m.set(d.label, (m.get(d.label) || 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [data]);
  const gaps = useMemo(() => {
    const days = [...new Set(data.dated.map((d) => d.label))].sort();
    const out: { from: string; to: string; days: number }[] = [];
    for (let i = 1; i < days.length; i++) {
      const a = new Date(days[i - 1]).getTime(), b = new Date(days[i]).getTime();
      out.push({ from: days[i - 1], to: days[i], days: Math.round((b - a) / 86400000) });
    }
    return out.sort((x, y) => y.days - x.days);
  }, [data]);

  const valName = ctx.valueIdx >= 0 ? sheet.headers[ctx.valueIdx] : 'العدد';
  const share = data.sheetTotal ? (data.total / data.sheetTotal) * 100 : 0;
  const first = data.dated.length ? data.dated.reduce((a, b) => (a.ts < b.ts ? a : b)).label : '—';
  const last = data.dated.length ? data.dated.reduce((a, b) => (a.ts > b.ts ? a : b)).label : '—';
  const maxOp = data.nums.length ? Math.max(...data.nums) : 0;
  const minOp = data.nums.length ? Math.min(...data.nums) : 0;
  const avgOp = data.nums.length ? data.total / data.nums.length : 0;
  const sortedMine = useMemo(() => [...data.mine].sort((a, b) => {
    const da = ctx.dateIdx >= 0 ? parseDateVal(a.r[ctx.dateIdx])?.ts ?? 0 : 0;
    const db = ctx.dateIdx >= 0 ? parseDateVal(b.r[ctx.dateIdx])?.ts ?? 0 : 0;
    return da - db;
  }), [data, ctx]);

  function buildReport(): ReportData {
    const dateStr = new Date().toLocaleDateString('en-GB');
    const summary = [
      `إجمالي «${valName}» لملف «${name}»: ${fmt(data.total)} عبر ${fmt(data.mine.length)} عملية (المتوسط ${fmt(avgOp)}).`,
      `ترتيبه ${fmt(data.rank)} من ${fmt(data.persons)} أشخاص، ونسبته من إجمالي الشيت ${pct(share)}.`,
      `أول عملية ${first} وآخر عملية ${last}، وأعلى عملية ${fmt(maxOp)} وأقل عملية ${fmt(minOp)}.`,
      data.topOther ? `مقارنة: متوسط باقي الأشخاص ${fmt(data.avgOther)}، وأعلى شخص «${data.topOther[0]}» بقيمة ${fmt(data.topOther[1])}.` : '',
      gaps.length && gaps[0].days >= 30 ? `تنبيه: أطول فترة خمول ${fmt(gaps[0].days)} يوم بين ${gaps[0].from} و${gaps[0].to}.` : '',
    ].filter(Boolean);
    const kpis = [
      { label: `إجمالي ${valName}`, value: fmt(data.total) },
      { label: 'عدد العمليات', value: fmt(data.mine.length) },
      { label: 'المتوسط', value: fmt(avgOp) },
      { label: 'أعلى عملية', value: fmt(maxOp) },
      { label: 'أقل عملية', value: fmt(minOp) },
      { label: 'الترتيب', value: `${fmt(data.rank)} / ${fmt(data.persons)}` },
      { label: 'النسبة من الشيت', value: pct(share) },
      { label: 'آخر عملية', value: last },
    ];
    const sections = [
      { heading: 'التجميع الشهري', lines: buckets.filter((b) => mode === 'month').map((b) => `${b.label} — ${fmt(b.count)} عملية · إجمالي ${fmt(b.total)} · متوسط ${fmt(b.avg)}`) },
      { heading: 'أكبر 5 عمليات', lines: top5.map(({ r }) => `${rowDescriptor(r, ctx.catIdx)} — ${fmt(data.valOf(r))}`) },
      { heading: 'كل العمليات', lines: sortedMine.slice(0, 60).map(({ r }) => `${rowDescriptor(r, ctx.catIdx)} — ${fmt(data.valOf(r))}`) },
    ].filter((s) => s.lines.length);
    const bars = donut.slice(0, 8).map((d) => ({ label: d.name, value: d.value }));
    const emailBody = [
      `ملف شخص — ${name}`, `الشيت: ${sheet.name}`, `التاريخ: ${dateStr}`, '',
      'ملخص:', ...summary, '',
      'المؤشرات:', ...kpis.map((k) => `- ${k.label}: ${k.value}`), '',
      ...sections.flatMap((sec) => [sec.heading + ':', ...sec.lines.map((l) => `- ${l}`), '']),
      '— تم إنشاء هذا الملف تلقائيا من ترتيبك | TARTEEBK',
    ].join('\n');
    return { title: `ملف ${name} — ${sheet.name}`, summary, kpis, bars, sections, emailBody };
  }

  const summaryLines = buildReport().summary;
  const modeBtn = (m: BucketMode) => (
    <button key={m} onClick={() => { setMode(m); setBucket(null); }}
      className={`flex items-center gap-2 rounded-xl px-5 py-2.5 font-extrabold text-sm transition-all ${mode === m ? 'bg-[var(--navy)] text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
      <CalendarDays className="w-4 h-4" /> {MODE_LABEL[m]}
    </button>
  );

  return (
    <div className="mt-8 space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onBack} className={btnGhost}>
          <ArrowRight className="w-5 h-5" /> رجوع للوحة التحليل
        </button>
        <div className="flex flex-wrap gap-2.5 mr-auto">
          <button onClick={() => void downloadReportPDF(buildReport())} className={btnPrimary}>
            <FileText className="w-5 h-5" /> تصدير PDF
          </button>
          <button onClick={() => downloadExcelFormatted(`ملف ${name}`, { name: sheet.name, headers: sheet.headers, rows: sortedMine.map(({ r }) => r) }, summaryLines)} className={btnOutline}>
            <FileSpreadsheet className="w-5 h-5" /> تصدير Excel
          </button>
          <button onClick={() => onReport(buildReport())} className={btnTeal}>
            <Mail className="w-5 h-5" /> إرسال بالإيميل
          </button>
        </div>
      </div>

      <section className={`${card} p-5 sm:p-6 flex flex-wrap items-center gap-4`}>
        <IconBadge icon={User} tone="navy" size="lg" />
        <div className="min-w-0 flex-1">
          <div className="text-2xl font-black [overflow-wrap:anywhere]">{name}</div>
          <div className="text-sm font-bold text-[var(--muted)] [overflow-wrap:anywhere]">
            {sheet.name} · عمود «{sheet.headers[ctx.personIdx]}» · القيمة «{valName}»
          </div>
        </div>
        <span className="bg-[var(--gold-soft)] text-[#8A6A2B] font-black rounded-xl px-4 py-2 text-sm flex items-center gap-2">
          <Trophy className="w-4 h-4" /> الترتيب {fmt(data.rank)} / {fmt(data.persons)}
        </span>
        <span className="bg-[var(--teal-soft)] text-[var(--teal)] font-black rounded-xl px-4 py-2 text-sm">
          {pct(share)} من إجمالي الشيت
        </span>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={Sigma} label={`إجمالي ${valName}`} value={fmt(data.total)} tone="navy" />
        <Kpi icon={ListChecks} label="عدد العمليات" value={fmt(data.mine.length)} tone="teal" />
        <Kpi icon={Calculator} label="المتوسط" value={fmt(avgOp)} tone="purple" />
        <Kpi icon={TrendingUp} label="أعلى عملية" value={fmt(maxOp)} tone="gold" />
        <Kpi icon={TrendingDown} label="أقل عملية" value={fmt(minOp)} tone="rose" />
        <Kpi icon={CalendarDays} label="أول عملية" value={first} tone="teal" />
        <Kpi icon={CalendarDays} label="آخر عملية" value={last} tone="navy" />
        <Kpi icon={Percent} label="نسبته من الشيت" value={pct(share)} tone="gold" />
      </section>

      {data.topOther && (
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={ArrowLeftRight} tone="purple" size="sm" /> مقارنة بباقي الأشخاص</h2>
          <div className="mt-4 grid sm:grid-cols-3 gap-4">
            <div className="bg-[var(--navy)] text-white rounded-2xl p-4">
              <div className="text-xs font-bold text-slate-300 [overflow-wrap:anywhere]">{name}</div>
              <div className="mt-1 text-2xl font-black num">{fmt(data.total)}</div>
            </div>
            <div className="bg-slate-50 border border-[var(--line)] rounded-2xl p-4">
              <div className="text-xs font-bold text-[var(--muted)]">متوسط باقي الأشخاص ({fmt(data.persons - 1)})</div>
              <div className="mt-1 text-2xl font-black num">{fmt(data.avgOther)}</div>
            </div>
            <div className="bg-[var(--gold-soft)] border border-[var(--gold)]/40 rounded-2xl p-4">
              <div className="text-xs font-bold text-[#8A6A2B] [overflow-wrap:anywhere]">أعلى شخص: {data.topOther[0]}</div>
              <div className="mt-1 text-2xl font-black num">{fmt(data.topOther[1])}</div>
            </div>
          </div>
        </section>
      )}

      {gaps.length > 0 && gaps[0].days >= 30 && (
        <div className="flex items-start gap-3 bg-[var(--gold-soft)] border border-[var(--gold)]/40 rounded-[18px] px-4 py-3 font-semibold text-sm text-[#8A6A2B]">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="[overflow-wrap:anywhere]">
            فترة خمول طويلة: {fmt(gaps[0].days)} يوم بدون عمليات بين {gaps[0].from} و{gaps[0].to} — يستحق متابعة.
          </span>
        </div>
      )}

      <section className={`${card} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={TrendingUp} tone="teal" size="sm" /> العرض الزمني</h2>
          <div className="flex flex-wrap gap-2 mr-auto">{modeBtn('day')}{modeBtn('month')}{modeBtn('year')}</div>
        </div>
        {buckets.length > 1 ? (
          <div className="mt-5 grid lg:grid-cols-2 gap-6">
            <div dir="ltr" className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={buckets} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fontFamily: 'Cairo' }} tickMargin={8} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} width={72} />
                  <Tooltip formatter={(v: number) => [fmt(v), valName]} />
                  <Line type="monotone" dataKey="total" stroke="#0F766E" strokeWidth={3} dot={{ r: 3.5, fill: '#C69A4B', strokeWidth: 0 }} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto max-h-72 overflow-y-auto border border-[var(--line)] rounded-2xl">
              <table className="w-full text-sm min-w-[420px]">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-slate-50 text-[var(--muted)] text-right">
                    <th className="px-4 py-3 font-extrabold">{mode === 'day' ? 'اليوم' : mode === 'month' ? 'الشهر' : 'السنة'}</th>
                    <th className="px-4 py-3 font-extrabold">عدد العمليات</th>
                    <th className="px-4 py-3 font-extrabold">الإجمالي</th>
                    <th className="px-4 py-3 font-extrabold">المتوسط</th>
                  </tr>
                </thead>
                <tbody>
                  {buckets.map((b) => (
                    <tr key={b.label} onClick={() => setBucket(bucket === b.label ? null : b.label)}
                      className={`border-t border-[var(--line)] cursor-pointer transition-colors ${bucket === b.label ? 'bg-[var(--teal-soft)]' : 'hover:bg-slate-50'}`}>
                      <td className="px-4 py-2.5 font-extrabold">{b.label}</td>
                      <td className="px-4 py-2.5 font-bold num">{fmt(b.count)}</td>
                      <td className="px-4 py-2.5 font-black num">{fmt(b.total)}</td>
                      <td className="px-4 py-2.5 font-bold num">{fmt(b.avg)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[var(--navy)] text-white font-black">
                    <td className="px-4 py-3">الإجمالي</td>
                    <td className="px-4 py-3 num">{fmt(data.mine.length)}</td>
                    <td className="px-4 py-3 num">{fmt(data.total)}</td>
                    <td className="px-4 py-3 num">{fmt(avgOp)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        ) : (
          <p className="mt-5 text-center font-bold text-[var(--muted)] py-6">
            {buckets.length === 1 ? 'عملية واحدة فقط في هذا العرض — جرّب وضعا زمنيا أوسع.' : 'لا توجد بيانات بتاريخ في هذا العرض.'}
          </p>
        )}
      </section>

      <div className="grid lg:grid-cols-3 gap-6">
        {donut.length > 0 && ctx.catIdx >= 0 && (
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={PieIcon} tone="purple" size="sm" /> التوزيع حسب «{sheet.headers[ctx.catIdx]}»</h2>
            <div dir="ltr" className="mt-4 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={donut} dataKey="value" nameKey="name" innerRadius={46} outerRadius={80} paddingAngle={2}>
                    {donut.map((_, i) => <RCell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number, n: string) => [fmt(v), n]} />
                  <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 12, fontWeight: 700 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}
        {top5.length > 0 && (
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Crown} tone="gold" size="sm" /> أكبر 5 عمليات</h2>
            <div className="mt-5"><MiniBars data={top5.map(({ r }) => ({ name: rowDescriptor(r, ctx.catIdx), value: Math.round(data.valOf(r)) }))} tone="gold" /></div>
          </section>
        )}
        {activeDays.length > 0 && (
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Flame} tone="rose" size="sm" /> أيام نشاطه الأكثر</h2>
            <ul className="mt-4 space-y-2.5">
              {activeDays.map(([d, c]) => (
                <li key={d} className="flex items-center gap-3 bg-slate-50 rounded-xl px-4 py-2.5 font-semibold text-sm">
                  <span className="font-extrabold num">{d}</span>
                  <span className="mr-auto font-black text-[var(--teal)] num">{fmt(c)} عملية</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <section className={`${card} overflow-hidden`}>
        <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
          <IconBadge icon={Table2} tone="navy" size="sm" />
          <h2 className="font-black text-lg">كل عملياته ({fmt(detail.length)})</h2>
          {bucket && (
            <button onClick={() => setBucket(null)} className="flex items-center gap-2 bg-[var(--teal-soft)] text-[var(--teal)] font-extrabold rounded-xl px-3.5 py-2 text-sm">
              الفترة: {bucket} <X className="w-4 h-4" />
            </button>
          )}
          <span className="relative mr-auto w-full sm:w-64">
            <Search className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث في عملياته…"
              className="w-full border border-[var(--line)] rounded-xl pr-10 pl-3 py-2.5 font-semibold outline-none focus:border-[var(--teal)] bg-white" />
          </span>
        </div>
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[var(--navy)] text-white text-right">
                {sheet.headers.map((h, i) => (
                  <th key={h} className="px-4 py-3">
                    <button onClick={() => setSort((so) => so.col === i ? { col: i, dir: so.dir === 1 ? -1 : 1 } : { col: i, dir: 1 })}
                      className="flex items-center gap-1.5 font-extrabold whitespace-nowrap hover:text-[var(--gold)]">
                      {h}
                      <ArrowUpDown className={`w-3.5 h-3.5 ${sort.col === i ? 'text-[var(--gold)]' : 'opacity-50'}`} />
                      {sort.col === i && <span className="text-xs">{sort.dir === 1 ? '↑' : '↓'}</span>}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {detail.map(({ r, i }) => {
                const isDup = data.dupSet.has(i);
                return (
                  <tr key={i} className={`border-t border-[var(--line)] ${isDup ? 'bg-[var(--rose-soft)] text-[var(--rose)]' : 'hover:bg-slate-50'}`}>
                    {r.map((c, j) => (
                      <td key={j} className={`px-4 py-2.5 font-semibold whitespace-nowrap max-w-[260px] overflow-hidden text-ellipsis ${j === ctx.valueIdx ? 'font-black text-[var(--teal)]' : ''}`}>
                        {typeof c === 'number' ? fmt(c) : cellText(c) || '—'}
                      </td>
                    ))}
                  </tr>
                );
              })}
              {!detail.length && (
                <tr><td colSpan={sheet.headers.length} className="px-5 py-8 text-center font-bold text-[var(--muted)]">لا توجد بيانات بهذه الفترة.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function PeopleList({ sheet, personIdx, valueIdx, dateIdx, onSelectCol, onOpen }: {
  sheet: SheetData; personIdx: number; valueIdx: number; dateIdx: number;
  onSelectCol: (idx: number) => void; onOpen: (name: string) => void;
}) {
  const [q, setQ] = useState('');
  const [sortMode, setSortMode] = useState<'total' | 'count' | 'last'>('total');
  const persons = useMemo(() => {
    if (personIdx < 0) return [] as { name: string; total: number; count: number; last: number; avg: number }[];
    const m = new Map<string, { total: number; count: number; last: number }>();
    sheet.rows.forEach((r) => {
      const k = cellText(r[personIdx]).trim();
      if (!k) return;
      const cur = m.get(k) || { total: 0, count: 0, last: 0 };
      cur.total += valueIdx >= 0 ? parseNum(r[valueIdx]) || 0 : 1;
      cur.count += 1;
      const d = dateIdx >= 0 ? parseDateVal(r[dateIdx]) : null;
      if (d && d.ts > cur.last) cur.last = d.ts;
      m.set(k, cur);
    });
    return [...m.entries()].map(([name, v]) => ({ name, ...v, avg: v.count ? v.total / v.count : 0 }));
  }, [sheet, personIdx, valueIdx, dateIdx]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = s ? persons.filter((p) => p.name.toLowerCase().includes(s)) : [...persons];
    list.sort((a, b) => sortMode === 'count' ? b.count - a.count : sortMode === 'last' ? b.last - a.last : b.total - a.total);
    return list;
  }, [persons, q, sortMode]);

  return (
    <section className={`${card} p-5 sm:p-6`}>
      <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Users} tone="teal" size="sm" /> ملفات الأشخاص</h2>
      {personIdx < 0 ? (
        <div className="mt-4">
          <p className="text-sm font-semibold text-[var(--muted)]">لم يتعرف النظام على عمود شخص (عميل/مندوب/مورد) تلقائيا — اختر العمود بنفسك:</p>
          <label className="block mt-3 max-w-sm">
            <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">عمود الشخص</span>
            <span className="relative block">
              <select value={personIdx} onChange={(e) => onSelectCol(Number(e.target.value))}
                className="appearance-none w-full bg-white border border-[var(--line)] rounded-xl pl-9 pr-3.5 py-3 font-bold outline-none focus:border-[var(--teal)]">
                <option value={-1}>اختر عمودا…</option>
                {sheet.headers.map((h, i) => <option key={h} value={i}>{h}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted)]" />
            </span>
          </label>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="relative flex-1 min-w-[200px]">
              <Search className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن شخص…"
                className="w-full border border-[var(--line)] rounded-xl pr-10 pl-3 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white" />
            </span>
            <label className="flex items-center gap-2 text-sm font-extrabold text-[var(--muted)]">
              ترتيب:
              <span className="relative">
                <select value={sortMode} onChange={(e) => setSortMode(e.target.value as 'total' | 'count' | 'last')}
                  className="appearance-none bg-white border border-[var(--line)] rounded-xl pl-9 pr-3.5 py-3 font-bold outline-none focus:border-[var(--teal)]">
                  <option value="total">حسب الإجمالي</option>
                  <option value="count">حسب عدد العمليات</option>
                  <option value="last">حسب آخر عملية</option>
                </select>
                <ChevronDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted)]" />
              </span>
            </label>
            <span className="text-sm font-bold text-[var(--muted)]">عمود «{sheet.headers[personIdx]}» · {fmt(persons.length)} شخص</span>
          </div>
          {shown.length ? (
            <ul className="mt-4 divide-y divide-[var(--line)] border border-[var(--line)] rounded-2xl overflow-hidden">
              {shown.map((p) => (
                <li key={p.name} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3.5 hover:bg-slate-50 transition-colors">
                  <span className="w-10 h-10 rounded-xl bg-[var(--teal-soft)] text-[var(--teal)] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </span>
                  <div className="min-w-[140px] flex-1">
                    <div className="font-black [overflow-wrap:anywhere]">{p.name}</div>
                    <div className="text-xs font-bold text-[var(--muted)]">
                      {fmt(p.count)} عملية · متوسط {fmt(p.avg)} · آخر عملية {p.last ? iso(new Date(p.last)) : '—'}
                    </div>
                  </div>
                  <div className="font-black text-lg num">{fmt(p.total)}</div>
                  <button onClick={() => onOpen(p.name)}
                    className="flex items-center gap-2 bg-[var(--navy)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-slate-800 hover:-translate-y-0.5 hover:shadow-lg transition-all">
                    <Eye className="w-4 h-4" /> فتح الملف
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 flex flex-col items-center text-center gap-3 py-6">
              <BrandLogo className="w-24" />
              <p className="font-bold text-[var(--muted)]">لا توجد بيانات مطابقة.</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* ================= pivot table ================= */
type PivotAgg = 'sum' | 'count' | 'avg' | 'max' | 'min' | 'pctGrand' | 'pctRow' | 'pctCol';
type DateGroup = 'none' | 'day' | 'week' | 'month' | 'quarter' | 'year';
type PivotSort = 'alpha-asc' | 'alpha-desc' | 'value-asc' | 'value-desc';
interface PivotField { col: number; dateGroup: DateGroup }
interface PivotValue { col: number; agg: PivotAgg }
interface PivotFilter { col: number; values: string[] }
interface PivotConfig {
  id?: string; name: string;
  rows: PivotField[]; cols: PivotField[]; values: PivotValue[]; filters: PivotFilter[];
  dateCol: number; dateFrom: string; dateTo: string;
  showSubtotals: boolean; showGrandRow: boolean; showGrandCol: boolean;
  sortRows: PivotSort; sortCols: PivotSort;
  numberFormat: 'thousands' | 'currency' | 'percent' | 'plain';
  decimals: number; heatmap: boolean;
}
const AGG_LABEL: Record<PivotAgg, string> = {
  sum: 'مجموع', count: 'عدد', avg: 'متوسط', max: 'أعلى', min: 'أقل',
  pctGrand: '٪ من الإجمالي العام', pctRow: '٪ من الصف', pctCol: '٪ من العمود',
};
const DATE_GROUP_LABEL: Record<DateGroup, string> = {
  none: 'بدون تجميع', day: 'باليوم', week: 'بالأسبوع', month: 'بالشهر', quarter: 'بالربع', year: 'بالسنة',
};
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const AR_QUARTERS = ['الربع الأول', 'الربع الثاني', 'الربع الثالث', 'الربع الرابع'];

function defaultPivotConfig(sheet: SheetData, cols: ColInfo[], picks: Picks): PivotConfig {
  const dateIdx = picks.date >= 0 ? picks.date : cols.find((c) => c.type === 'date')?.index ?? -1;
  const rowIdx = picks.person >= 0 ? picks.person : picks.category >= 0 ? picks.category
    : pickCategorical(cols, /عميل|مندوب|موظف|منتج|صنف|قسم|فئة/, picks.value)?.index ?? -1;
  const valIdx = picks.value >= 0 ? picks.value : pickMainNumeric(cols)?.index ?? -1;
  void sheet;
  return {
    name: 'بيفوت جديد',
    rows: rowIdx >= 0 ? [{ col: rowIdx, dateGroup: 'none' }] : [],
    cols: dateIdx >= 0 ? [{ col: dateIdx, dateGroup: 'month' }] : [],
    values: valIdx >= 0 ? [{ col: valIdx, agg: 'sum' }] : [{ col: -1, agg: 'count' }],
    filters: [], dateCol: dateIdx, dateFrom: '', dateTo: '',
    showSubtotals: true, showGrandRow: true, showGrandCol: true,
    sortRows: 'value-desc', sortCols: 'alpha-asc',
    numberFormat: 'thousands', decimals: 0, heatmap: false,
  };
}

interface PivotPart { label: string; sortKey: number }
function pivotPart(r: Cell[], f: PivotField): PivotPart {
  const raw = cellText(r[f.col]).trim();
  if (f.dateGroup !== 'none') {
    const d = parseDateVal(r[f.col]);
    if (d) {
      const dt = new Date(d.ts);
      const y = dt.getFullYear(), mo = dt.getMonth();
      if (f.dateGroup === 'day') return { label: d.label, sortKey: d.ts };
      if (f.dateGroup === 'month') return { label: `${AR_MONTHS[mo]} ${y}`, sortKey: new Date(y, mo, 1).getTime() };
      if (f.dateGroup === 'quarter') { const q = Math.floor(mo / 3); return { label: `${AR_QUARTERS[q]} ${y}`, sortKey: new Date(y, q * 3, 1).getTime() }; }
      if (f.dateGroup === 'year') return { label: String(y), sortKey: new Date(y, 0, 1).getTime() };
      const tmp = new Date(Date.UTC(y, mo, dt.getDate()));
      const dayNum = (tmp.getUTCDay() + 6) % 7;
      tmp.setUTCDate(tmp.getUTCDate() - dayNum + 3);
      const firstThu = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 4));
      const week = 1 + Math.round(((tmp.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
      return { label: `أسبوع ${week} — ${tmp.getUTCFullYear()}`, sortKey: d.ts - dayNum * 86400000 };
    }
  }
  return { label: raw || '(فارغ)', sortKey: 0 };
}

interface PivotAcc { sum: number; count: number; rows: number; max: number; min: number }
const emptyAcc = (): PivotAcc => ({ sum: 0, count: 0, rows: 0, max: -Infinity, min: Infinity });
function mergeAccs(list: PivotAcc[]): PivotAcc {
  const out = emptyAcc();
  list.forEach((a) => {
    out.sum += a.sum; out.count += a.count; out.rows += a.rows;
    if (a.count) { out.max = Math.max(out.max, a.max); out.min = Math.min(out.min, a.min); }
  });
  return out;
}
function aggRaw(acc: PivotAcc, v: PivotValue, den: { grand: PivotAcc; row: PivotAcc; col: PivotAcc }): number | null {
  if (!acc.rows) return null;
  const base = (a: PivotAcc) => (v.col < 0 ? a.rows : a.sum);
  switch (v.agg) {
    case 'sum': return acc.sum;
    case 'count': return v.col < 0 ? acc.rows : acc.count;
    case 'avg': return acc.count ? acc.sum / acc.count : null;
    case 'max': return acc.count ? acc.max : null;
    case 'min': return acc.count ? acc.min : null;
    case 'pctGrand': return base(den.grand) ? (base(acc) / base(den.grand)) * 100 : null;
    case 'pctRow': return base(den.row) ? (base(acc) / base(den.row)) * 100 : null;
    case 'pctCol': return base(den.col) ? (base(acc) / base(den.col)) * 100 : null;
  }
}
function formatPivotNum(n: number | null, cfg: PivotConfig, agg: PivotAgg): string {
  if (n === null || !isFinite(n)) return '—';
  const d = cfg.decimals;
  const num = n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  if (agg === 'pctGrand' || agg === 'pctRow' || agg === 'pctCol' || cfg.numberFormat === 'percent') return `${num}٪`;
  if (cfg.numberFormat === 'currency') return `${num} ج.م`;
  if (cfg.numberFormat === 'plain') return String(Math.round(n * 10 ** d) / 10 ** d);
  return num;
}

interface PivotLeaf { key: string; parts: PivotPart[] }
interface PivotTreeNode {
  id: string; label: string; sortKey: number; depth: number; path: string[];
  children: PivotTreeNode[]; leafKeys: string[]; isLeaf: boolean;
}
interface PivotBuilt {
  filtered: number[];
  rowLeaves: PivotLeaf[]; colLeaves: PivotLeaf[];
  cellAcc: Map<string, PivotAcc[]>; cellRows: Map<string, number[]>;
  rowTotal: Map<string, PivotAcc[]>; colTotal: Map<string, PivotAcc[]>; grand: PivotAcc[];
  rowTree: PivotTreeNode[]; colTree: PivotTreeNode[];
}
const PSEP = '';
function buildPivot(sheet: SheetData, cfg: PivotConfig): PivotBuilt {
  const fromTs = cfg.dateFrom ? new Date(`${cfg.dateFrom}T00:00:00`).getTime() : null;
  const toTs = cfg.dateTo ? new Date(`${cfg.dateTo}T23:59:59`).getTime() : null;
  const filtered: number[] = [];
  sheet.rows.forEach((r, i) => {
    for (const f of cfg.filters) {
      if (f.values.length && !f.values.includes(cellText(r[f.col]).trim() || '(فارغ)')) return;
    }
    if ((fromTs !== null || toTs !== null) && cfg.dateCol >= 0) {
      const d = parseDateVal(r[cfg.dateCol]);
      if (!d) return;
      if (fromTs !== null && d.ts < fromTs) return;
      if (toTs !== null && d.ts > toTs) return;
    }
    filtered.push(i);
  });
  const leafOf = (r: Cell[], fields: PivotField[]): PivotLeaf => {
    if (!fields.length) return { key: '__all__', parts: [] };
    const parts = fields.map((f) => pivotPart(r, f));
    return { key: parts.map((p) => p.label).join(PSEP), parts };
  };
  const rowLeafMap = new Map<string, PivotLeaf>();
  const colLeafMap = new Map<string, PivotLeaf>();
  const cellAcc = new Map<string, PivotAcc[]>();
  const cellRows = new Map<string, number[]>();
  const rowTotal = new Map<string, PivotAcc[]>();
  const colTotal = new Map<string, PivotAcc[]>();
  const grand = cfg.values.map(emptyAcc);
  const accsFor = (m: Map<string, PivotAcc[]>, k: string) => {
    let a = m.get(k);
    if (!a) { a = cfg.values.map(emptyAcc); m.set(k, a); }
    return a;
  };
  filtered.forEach((i) => {
    const r = sheet.rows[i];
    const rl = leafOf(r, cfg.rows);
    const cl = leafOf(r, cfg.cols);
    if (!rowLeafMap.has(rl.key)) rowLeafMap.set(rl.key, rl);
    if (!colLeafMap.has(cl.key)) colLeafMap.set(cl.key, cl);
    const ck = rl.key + PSEP + PSEP + cl.key;
    const targets = [accsFor(cellAcc, ck), accsFor(rowTotal, rl.key), accsFor(colTotal, cl.key), grand];
    cfg.values.forEach((v, vi) => {
      const n = v.col >= 0 ? parseNum(r[v.col]) : null;
      targets.forEach((t) => {
        const a = t[vi];
        a.rows += 1;
        if (n !== null) { a.sum += n; a.count += 1; a.max = Math.max(a.max, n); a.min = Math.min(a.min, n); }
      });
    });
    const cr = cellRows.get(ck) || [];
    cr.push(i); cellRows.set(ck, cr);
  });
  const rowLeaves = [...rowLeafMap.values()];
  const colLeaves = [...colLeafMap.values()];
  const buildTree = (leaves: PivotLeaf[], fields: PivotField[]): PivotTreeNode[] => {
    if (!fields.length) return [{ id: '__all__', label: 'الإجمالي', sortKey: 0, depth: 0, path: [], children: [], leafKeys: ['__all__'], isLeaf: true }];
    const roots: PivotTreeNode[] = [];
    leaves.forEach((leaf) => {
      let level = roots;
      const path: string[] = [];
      leaf.parts.forEach((p, depth) => {
        path.push(p.label);
        const id = path.join(PSEP);
        let node = level.find((n) => n.id === id);
        if (!node) {
          node = { id, label: p.label, sortKey: p.sortKey, depth, path: [...path], children: [], leafKeys: [], isLeaf: depth === leaf.parts.length - 1 };
          level.push(node);
        }
        node.leafKeys.push(leaf.key);
        level = node.children;
      });
    });
    return roots;
  };
  return {
    filtered, rowLeaves, colLeaves, cellAcc, cellRows, rowTotal, colTotal, grand,
    rowTree: buildTree(rowLeaves, cfg.rows), colTree: buildTree(colLeaves, cfg.cols),
  };
}

function PivotStudio({ sheet, cols, config, onConfig, pivots, projectId, onSavePivot, onLoadPivot, onDeletePivot, onDuplicatePivot, onOpenPerson, onEmail, canUse, onLocked, onCharge }: {
  sheet: SheetData; cols: ColInfo[]; config: PivotConfig;
  onConfig: (c: PivotConfig) => void; pivots: PivotConfig[]; projectId: string | null;
  onSavePivot: (c: PivotConfig) => void; onLoadPivot: (c: PivotConfig) => void;
  onDeletePivot: (id: string) => void; onDuplicatePivot: (c: PivotConfig) => void;
  onOpenPerson: (name: string, col: number) => void;
  onEmail: (data: ReportData, pivotSheet: SheetData) => void;
  canUse: GateFn; onLocked: (f: FeatureId) => void; onCharge: (f: UsageFeatureId) => void;
}) {
  const cfg = config;
  const [search, setSearch] = useState('');
  const [chartType, setChartType] = useState<'bar' | 'line' | 'donut'>('bar');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [drill, setDrill] = useState<{ title: string; rows: number[] } | null>(null);
  const [saveName, setSaveName] = useState(cfg.name);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setSaveName(cfg.name); setDrill(null); }, [cfg.id]); // eslint-disable-line
  const set = (patch: Partial<PivotConfig>) => onConfig({ ...cfg, ...patch });

  const built = useMemo(() => buildPivot(sheet, cfg), [sheet, cfg]);
  const valueLabel = (v: PivotValue) => `${AGG_LABEL[v.agg]} ${v.col >= 0 ? sheet.headers[v.col] : 'العمليات'}`;

  const nodeAcc = (rowLeafKeys: string[], colLeafKeys: string[], vi: number): PivotAcc =>
    mergeAccs(rowLeafKeys.flatMap((rk) => colLeafKeys.map((ck) => built.cellAcc.get(rk + PSEP + PSEP + ck)?.[vi] || emptyAcc())));
  const nodeTotalAcc = (leafKeys: string[], totals: Map<string, PivotAcc[]>, vi: number): PivotAcc =>
    mergeAccs(leafKeys.map((k) => totals.get(k)?.[vi] || emptyAcc()));

  const sortNodes = (nodes: PivotTreeNode[], sort: PivotSort, totals: Map<string, PivotAcc[]>): PivotTreeNode[] => {
    const val = (n: PivotTreeNode) => (cfg.values.length ? aggRaw(nodeTotalAcc(n.leafKeys, totals, 0), cfg.values[0], { grand: built.grand[0], row: built.grand[0], col: built.grand[0] }) ?? -Infinity : 0);
    const sorted = [...nodes].sort((a, b) => {
      if (sort === 'value-desc') return val(b) - val(a);
      if (sort === 'value-asc') return val(a) - val(b);
      const cmp = a.sortKey !== b.sortKey && (a.sortKey || b.sortKey) ? a.sortKey - b.sortKey : a.label.localeCompare(b.label, 'ar');
      return sort === 'alpha-desc' ? -cmp : cmp;
    });
    return sorted.map((n) => ({ ...n, children: sortNodes(n.children, sort, totals) }));
  };
  const rowTree = useMemo(() => sortNodes(built.rowTree, cfg.sortRows, built.rowTotal), [built, cfg.sortRows]); // eslint-disable-line
  const colTree = useMemo(() => sortNodes(built.colTree, cfg.sortCols, built.colTotal), [built, cfg.sortCols]); // eslint-disable-line

  interface DisplayRow { node: PivotTreeNode; isGroup: boolean }
  const displayRows: DisplayRow[] = [];
  const walkRows = (nodes: PivotTreeNode[]) => {
    nodes.forEach((n) => {
      displayRows.push({ node: n, isGroup: !n.isLeaf });
      if (!n.isLeaf && !collapsed.has(n.id)) walkRows(n.children);
    });
  };
  walkRows(rowTree);
  const shownRows = search.trim()
    ? displayRows.filter(({ node }) => node.path.join(' ').toLowerCase().includes(search.trim().toLowerCase()) || node.label.toLowerCase().includes(search.trim().toLowerCase()))
    : displayRows;

  interface DisplayCol { id: string; label: string; leafKeys: string[]; isSubtotal: boolean }
  const displayCols: DisplayCol[] = [];
  const walkCols = (nodes: PivotTreeNode[]) => {
    nodes.forEach((n) => {
      if (n.isLeaf) displayCols.push({ id: n.id, label: cfg.cols.length ? n.path.join(' / ') : 'القيم', leafKeys: n.leafKeys, isSubtotal: false });
      else {
        walkCols(n.children);
        if (cfg.showSubtotals) displayCols.push({ id: `sub:${n.id}`, label: `إجمالي ${n.path.join(' / ')}`, leafKeys: n.leafKeys, isSubtotal: true });
      }
    });
  };
  walkCols(colTree);
  const allColKeys = built.colLeaves.map((l) => l.key);
  const allRowKeys = built.rowLeaves.map((l) => l.key);
  if (cfg.showGrandCol && cfg.cols.length) displayCols.push({ id: '__grand__', label: 'الإجمالي العام', leafKeys: allColKeys, isSubtotal: true });

  const cellValue = (rowKeys: string[], colKeys: string[], vi: number): number | null => {
    const acc = nodeAcc(rowKeys, colKeys, vi);
    return aggRaw(acc, cfg.values[vi], {
      grand: built.grand[vi],
      row: nodeTotalAcc(rowKeys, built.rowTotal, vi),
      col: nodeTotalAcc(colKeys, built.colTotal, vi),
    });
  };
  const heatRange = useMemo(() => {
    if (!cfg.heatmap) return null;
    return cfg.values.map((_, vi) => {
      const vals: number[] = [];
      built.rowLeaves.forEach((rl) => built.colLeaves.forEach((cl) => {
        const v = cellValue([rl.key], [cl.key], vi);
        if (v !== null) vals.push(v);
      }));
      return vals.length ? { min: Math.min(...vals), max: Math.max(...vals) } : null;
    });
  }, [built, cfg.heatmap]); // eslint-disable-line
  const heatBg = (v: number | null, vi: number) => {
    if (!heatRange || v === null || !heatRange[vi]) return undefined;
    const { min, max } = heatRange[vi]!;
    const t = max === min ? 0.5 : (v - min) / (max - min);
    return `rgba(15,118,110,${(0.06 + t * 0.5).toFixed(2)})`;
  };

  function drillCell(rowLabel: string, colLabel: string, rowKeys: string[], colKeys: string[]) {
    const rows = rowKeys.flatMap((rk) => colKeys.flatMap((ck) => built.cellRows.get(rk + PSEP + PSEP + ck) || []));
    setDrill({ title: `${rowLabel} × ${colLabel} — ${fmt(rows.length)} عملية أصلية`, rows });
  }

  /* ----- designer helpers ----- */
  const inZone = (zone: 'rows' | 'cols' | 'values' | 'filters', col: number) =>
    zone === 'values' ? cfg.values.some((v) => v.col === col)
    : zone === 'filters' ? cfg.filters.some((f) => f.col === col)
    : cfg[zone].some((f) => f.col === col);
  function toggleZone(zone: 'rows' | 'cols' | 'values' | 'filters', col: number) {
    if (zone === 'values') {
      set({ values: inZone(zone, col) ? cfg.values.filter((v) => v.col !== col) : [...cfg.values, { col, agg: cols[col]?.type === 'numeric' || cols[col]?.type === 'currency' || cols[col]?.type === 'percent' ? 'sum' : 'count' }] });
    } else if (zone === 'filters') {
      set({ filters: inZone(zone, col) ? cfg.filters.filter((f) => f.col !== col) : [...cfg.filters, { col, values: [] }] });
    } else {
      const other = zone === 'rows' ? 'cols' : 'rows';
      set({
        [zone]: inZone(zone, col) ? cfg[zone].filter((f) => f.col !== col)
          : [...cfg[zone], { col, dateGroup: cols[col]?.type === 'date' ? 'month' : 'none' }],
        [other]: cfg[other].filter((f) => f.col !== col),
      } as Partial<PivotConfig>);
    }
  }
  const moveField = (zone: 'rows' | 'cols', idx: number, dir: -1 | 1) => {
    const arr = [...cfg[zone]];
    const j = idx + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[idx], arr[j]] = [arr[j], arr[idx]];
    set({ [zone]: arr } as Partial<PivotConfig>);
  };
  const distinctOf = (col: number) => {
    const s = new Set<string>();
    sheet.rows.forEach((r) => s.add(cellText(r[col]).trim() || '(فارغ)'));
    return [...s].sort((a, b) => a.localeCompare(b, 'ar'));
  };

  /* ----- templates ----- */
  const findH = (re: RegExp) => sheet.headers.findIndex((h) => re.test(h.toLowerCase()));
  const dateColIdx = cols.find((c) => c.type === 'date')?.index ?? -1;
  const mainVal = pickMainNumeric(cols)?.index ?? -1;
  const clientIdx = findH(/عميل|customer|client/);
  const empIdx = findH(/مندوب|موظف|rep|employee|بائع/);
  const personIdx = empIdx >= 0 ? empIdx : clientIdx >= 0 ? clientIdx : findH(/شخص|اسم|مورد|name|person/);
  const typeIdx = findH(/نوع العملية|نوع|type|حالة|status|طريقة/);
  const itemIdx = findH(/صنف|منتج|product|item/);
  const expenseIdx = findH(/بند|بيان|قسم|فئة|category/);
  const tplBase = (): PivotConfig => ({ ...cfg, id: undefined, filters: [], dateCol: dateColIdx, dateFrom: '', dateTo: '' });
  const templates: { name: string; desc: string; build: () => PivotConfig | null }[] = [
    { name: 'إجمالي كل عميل بالشهر', desc: 'العميل × الشهر', build: () => clientIdx >= 0 && dateColIdx >= 0 && mainVal >= 0 ? { ...tplBase(), name: 'إجمالي كل عميل بالشهر', rows: [{ col: clientIdx, dateGroup: 'none' }], cols: [{ col: dateColIdx, dateGroup: 'month' }], values: [{ col: mainVal, agg: 'sum' }] } : null },
    { name: 'إجمالي كل موظف / مندوب بالشهر', desc: 'الموظف × الشهر', build: () => empIdx >= 0 && dateColIdx >= 0 && mainVal >= 0 ? { ...tplBase(), name: 'إجمالي كل موظف بالشهر', rows: [{ col: empIdx, dateGroup: 'none' }], cols: [{ col: dateColIdx, dateGroup: 'month' }], values: [{ col: mainVal, agg: 'sum' }] } : null },
    { name: 'إجمالي كل عميل بنوع العملية', desc: 'العميل × النوع', build: () => clientIdx >= 0 && typeIdx >= 0 && typeIdx !== clientIdx && mainVal >= 0 ? { ...tplBase(), name: 'إجمالي كل عميل بنوع العملية', rows: [{ col: clientIdx, dateGroup: 'none' }], cols: [{ col: typeIdx, dateGroup: 'none' }], values: [{ col: mainVal, agg: 'sum' }] } : null },
    { name: 'مبيعات كل صنف بالشهر', desc: 'الصنف × الشهر', build: () => itemIdx >= 0 && dateColIdx >= 0 && mainVal >= 0 ? { ...tplBase(), name: 'مبيعات كل صنف بالشهر', rows: [{ col: itemIdx, dateGroup: 'none' }], cols: [{ col: dateColIdx, dateGroup: 'month' }], values: [{ col: mainVal, agg: 'sum' }] } : null },
    { name: 'مصروفات كل بند بالشهر', desc: 'البند × الشهر', build: () => expenseIdx >= 0 && dateColIdx >= 0 && mainVal >= 0 ? { ...tplBase(), name: 'مصروفات كل بند بالشهر', rows: [{ col: expenseIdx, dateGroup: 'none' }], cols: [{ col: dateColIdx, dateGroup: 'month' }], values: [{ col: mainVal, agg: 'sum' }] } : null },
    { name: 'عدد العمليات لكل شخص باليوم', desc: 'الشخص × اليوم (عدد)', build: () => personIdx >= 0 && dateColIdx >= 0 ? { ...tplBase(), name: 'عدد العمليات لكل شخص باليوم', rows: [{ col: personIdx, dateGroup: 'none' }], cols: [{ col: dateColIdx, dateGroup: 'day' }], values: [{ col: -1, agg: 'count' }] } : null },
  ];
  function applyTemplate(t: { name: string; build: () => PivotConfig | null }) {
    const c = t.build();
    if (!c) return;
    onConfig(c); setSaveName(c.name); setCollapsed(new Set()); setDrill(null);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
  }

  /* ----- chart data ----- */
  const chartCats = rowTree.slice(0, 12);
  const chartCols = displayCols.filter((c) => !c.isSubtotal).slice(0, 6);
  const chartData = chartCats.map((n) => {
    const row: Record<string, string | number> = { name: n.label };
    chartCols.forEach((c) => { row[c.label] = cfg.values.length ? Math.round(cellValue(n.leafKeys, c.leafKeys, 0) || 0) : 0; });
    return row;
  });
  const donutData = chartCats.map((n) => ({ name: n.label, value: cfg.values.length ? Math.round(cellValue(n.leafKeys, allColKeys, 0) || 0) : 0 })).filter((d) => d.value !== 0);

  /* ----- export ----- */
  function pivotSheet(): SheetData {
    const rowHead = cfg.rows.length ? cfg.rows.map((f) => sheet.headers[f.col]).join(' / ') : 'الكل';
    const headers = [rowHead, ...displayCols.flatMap((c) => cfg.values.map((v) => cfg.values.length > 1 || cfg.cols.length ? `${c.label} — ${valueLabel(v)}` : valueLabel(v)))];
    const rows: Cell[][] = displayRows.map(({ node }) => [
      node.path.join(' / ') || node.label,
      ...displayCols.flatMap((c) => cfg.values.map((_, vi) => {
        const v = cellValue(node.leafKeys, c.leafKeys, vi);
        return v === null ? null : Math.round(v * 100) / 100;
      })),
    ]);
    if (cfg.showGrandRow) {
      rows.push(['الإجمالي العام', ...displayCols.flatMap((c) => cfg.values.map((_, vi) => {
        const v = cellValue(allRowKeys, c.leafKeys, vi);
        return v === null ? null : Math.round(v * 100) / 100;
      }))]);
    }
    return { name: cfg.name || 'Pivot', headers, rows };
  }
  function pivotReport(): ReportData {
    const ps = pivotSheet();
    const title = `Pivot Table — ${cfg.name || sheet.name}`;
    const summary = [
      `جدول تلخيصي من شيت «${sheet.name}»: الصفوف ${cfg.rows.map((f) => sheet.headers[f.col]).join(' ثم ') || 'بدون'}، الأعمدة ${cfg.cols.map((f) => sheet.headers[f.col]).join(' ثم ') || 'بدون'}، القيم ${cfg.values.map(valueLabel).join('، ')}.`,
      `عدد العمليات الداخلة في الجدول ${fmt(built.filtered.length)} من ${fmt(sheet.rows.length)}.`,
      cfg.values.length ? `الإجمالي العام لأول قيمة (${valueLabel(cfg.values[0])}): ${formatPivotNum(aggRaw(built.grand[0], cfg.values[0], { grand: built.grand[0], row: built.grand[0], col: built.grand[0] }), cfg, cfg.values[0].agg)}.` : '',
    ].filter(Boolean);
    const kpis = cfg.values.map((v, vi) => ({
      label: `إجمالي ${valueLabel(v)}`,
      value: formatPivotNum(aggRaw(built.grand[vi], v, { grand: built.grand[vi], row: built.grand[vi], col: built.grand[vi] }), cfg, v.agg),
    })).concat([{ label: 'عدد العمليات', value: fmt(built.filtered.length) }]);
    const sections = [{
      heading: 'الجدول التلخيصي',
      lines: ps.rows.slice(0, 40).map((r) => `${cellText(r[0])}: ${r.slice(1).map((c, i) => `${ps.headers[i + 1]} = ${c === null ? '—' : fmt(Number(c))}`).join(' · ')}`),
    }];
    const bars = donutData.slice(0, 8).map((d) => ({ label: d.name, value: d.value }));
    const emailBody = [
      title, `الشيت: ${sheet.name}`, `التاريخ: ${new Date().toLocaleDateString('en-GB')}`, '',
      'ملخص:', ...summary, '',
      'المؤشرات:', ...kpis.map((k) => `- ${k.label}: ${k.value}`), '',
      ...sections.flatMap((sec) => [sec.heading + ':', ...sec.lines.map((l) => `- ${l}`), '']),
      '— تم إنشاء هذا الجدول تلقائيا من ترتيبك | TARTEEBK',
    ].join('\n');
    return { title, summary, kpis, bars, sections, emailBody };
  }

  const zoneBtn = (zone: 'rows' | 'cols' | 'values' | 'filters', col: number, label: string, activeCls: string) => (
    <button key={zone} onClick={() => toggleZone(zone, col)}
      className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-all ${inZone(zone, col) ? activeCls : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
      {label}
    </button>
  );
  const fieldList = (zone: 'rows' | 'cols') => (
    <div className="space-y-2">
      {cfg[zone].map((f, i) => (
        <div key={`${f.col}-${i}`} className="flex flex-wrap items-center gap-2 bg-slate-50 border border-[var(--line)] rounded-xl px-3 py-2">
          <span className="font-extrabold text-sm [overflow-wrap:anywhere]">{i + 1}. {sheet.headers[f.col]}</span>
          {cols[f.col]?.type === 'date' && (
            <select value={f.dateGroup} onChange={(e) => set({ [zone]: cfg[zone].map((x, j) => j === i ? { ...x, dateGroup: e.target.value as DateGroup } : x) } as Partial<PivotConfig>)}
              className="bg-white border border-[var(--line)] rounded-lg px-2 py-1.5 text-xs font-extrabold outline-none focus:border-[var(--teal)]">
              {(Object.keys(DATE_GROUP_LABEL) as DateGroup[]).map((g) => <option key={g} value={g}>{DATE_GROUP_LABEL[g]}</option>)}
            </select>
          )}
          <span className="mr-auto flex items-center gap-1">
            <button onClick={() => moveField(zone, i, -1)} aria-label="تحريك لأعلى" className="p-1.5 rounded-lg hover:bg-slate-200 text-[var(--muted)]"><ArrowUp className="w-4 h-4" /></button>
            <button onClick={() => moveField(zone, i, 1)} aria-label="تحريك لأسفل" className="p-1.5 rounded-lg hover:bg-slate-200 text-[var(--muted)]"><ArrowDown className="w-4 h-4" /></button>
            <button onClick={() => toggleZone(zone, f.col)} aria-label="إزالة" className="p-1.5 rounded-lg hover:bg-[var(--rose-soft)] text-[var(--rose)]"><X className="w-4 h-4" /></button>
          </span>
        </div>
      ))}
      {!cfg[zone].length && <p className="text-sm font-bold text-[var(--muted)]">اختر عمودا من القائمة فوق.</p>}
    </div>
  );
  const toggleRow = (label: string, checked: boolean, onChange: (v: boolean) => void) => (
    <button onClick={() => onChange(!checked)} className="flex items-center gap-2.5 font-extrabold text-sm text-right">
      <span className={`w-11 h-6 rounded-full relative transition-colors shrink-0 ${checked ? 'bg-[var(--teal)]' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? 'right-[22px]' : 'right-0.5'}`} />
      </span>
      {label}
    </button>
  );
  const sortSelect = (label: string, value: PivotSort, onChange: (v: PivotSort) => void) => (
    <label className="block">
      <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">{label}</span>
      <span className="relative block">
        <select value={value} onChange={(e) => onChange(e.target.value as PivotSort)}
          className="appearance-none w-full bg-white border border-[var(--line)] rounded-xl pl-9 pr-3.5 py-2.5 font-bold outline-none focus:border-[var(--teal)]">
          <option value="alpha-asc">أبجدي / زمني تصاعدي</option>
          <option value="alpha-desc">أبجدي / زمني تنازلي</option>
          <option value="value-desc">بالقيمة تنازلي</option>
          <option value="value-asc">بالقيمة تصاعدي</option>
        </select>
        <ChevronDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted)]" />
      </span>
    </label>
  );

  const empty = !cfg.values.length || !built.filtered.length;

  return (
    <div className="mt-8 space-y-6">
      {/* templates */}
      <section className={`${card} p-5 sm:p-6`}>
        <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Sparkles} tone="purple" size="sm" /> قوالب بيفوت جاهزة بضغطة واحدة</h2>
        <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {templates.map((t) => {
            const ok = !!t.build();
            return (
              <button key={t.name} disabled={!ok} onClick={() => applyTemplate(t)}
                className={`text-right border rounded-2xl px-4 py-3.5 transition-all ${ok ? 'border-[var(--purple)]/30 bg-[var(--purple-soft)] hover:-translate-y-0.5 hover:shadow-lg' : 'border-[var(--line)] bg-slate-50 opacity-50 cursor-not-allowed'}`}>
                <span className="block font-black text-sm [overflow-wrap:anywhere]">{t.name}</span>
                <span className="block text-xs font-bold text-[var(--muted)] mt-1">{ok ? t.desc : 'الأعمدة المطلوبة غير موجودة في هذا الشيت'}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* designer */}
      <section className={`${card} p-5 sm:p-6`}>
        <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={LayoutGrid} tone="gold" size="sm" /> مصمم الجدول التلخيصي</h2>
        <p className="mt-2 text-sm font-semibold text-[var(--muted)]">من شيت «{sheet.name}» ({fmt(sheet.rows.length)} صف) — اضغط على دور كل عمود: صفوف، أعمدة، قيم، أو فلتر. تقدر تختار أكثر من عمود في كل منطقة وترتبهم بالأسهم.</p>
        <div className="mt-4 overflow-x-auto border border-[var(--line)] rounded-2xl">
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="bg-slate-50 text-[var(--muted)] text-right">
                <th className="px-4 py-3 font-extrabold">العمود</th>
                <th className="px-4 py-3 font-extrabold">النوع</th>
                <th className="px-4 py-3 font-extrabold">دوره في البيفوت</th>
              </tr>
            </thead>
            <tbody>
              {cols.map((c) => (
                <tr key={c.index} className="border-t border-[var(--line)]">
                  <td className="px-4 py-2.5 font-extrabold [overflow-wrap:anywhere]">{sheet.headers[c.index]}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${c.type === 'date' ? 'bg-sky-50 text-sky-700' : c.type === 'text' ? 'bg-slate-100 text-slate-600' : 'bg-[var(--teal-soft)] text-[var(--teal)]'}`}>
                      {TYPE_LABEL[c.type]}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {zoneBtn('rows', c.index, 'صفوف Rows', 'bg-[var(--navy)] text-white')}
                      {zoneBtn('cols', c.index, 'أعمدة Columns', 'bg-[var(--purple)] text-white')}
                      {zoneBtn('values', c.index, 'قيم Values', 'bg-[var(--gold)] text-[#0F172A]')}
                      {zoneBtn('filters', c.index, 'فلتر Filters', 'bg-[var(--teal)] text-white')}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 grid md:grid-cols-2 gap-5">
          <div className="border border-[var(--line)] rounded-2xl p-4">
            <h3 className="font-black flex items-center gap-2"><IconBadge icon={Rows3} tone="navy" size="sm" /> الصفوف Rows <span className="text-xs font-bold text-[var(--muted)]">متداخلة بالترتيب</span></h3>
            <div className="mt-3">{fieldList('rows')}</div>
          </div>
          <div className="border border-[var(--line)] rounded-2xl p-4">
            <h3 className="font-black flex items-center gap-2"><IconBadge icon={Columns3} tone="purple" size="sm" /> الأعمدة Columns</h3>
            <div className="mt-3">{fieldList('cols')}</div>
          </div>
          <div className="border border-[var(--line)] rounded-2xl p-4">
            <h3 className="font-black flex items-center gap-2"><IconBadge icon={Sigma} tone="gold" size="sm" /> القيم Values وطريقة التجميع</h3>
            <div className="mt-3 space-y-2">
              {cfg.values.map((v, i) => (
                <div key={`${v.col}-${i}`} className="flex flex-wrap items-center gap-2 bg-slate-50 border border-[var(--line)] rounded-xl px-3 py-2">
                  <span className="font-extrabold text-sm [overflow-wrap:anywhere]">{v.col >= 0 ? sheet.headers[v.col] : 'عدد العمليات'}</span>
                  <select value={v.agg} onChange={(e) => set({ values: cfg.values.map((x, j) => j === i ? { ...x, agg: e.target.value as PivotAgg } : x) })}
                    className="bg-white border border-[var(--line)] rounded-lg px-2 py-1.5 text-xs font-extrabold outline-none focus:border-[var(--teal)]">
                    {(Object.keys(AGG_LABEL) as PivotAgg[]).map((a) => <option key={a} value={a}>{AGG_LABEL[a]}</option>)}
                  </select>
                  <button onClick={() => set({ values: cfg.values.filter((_, j) => j !== i) })} aria-label="إزالة القيمة" className="mr-auto p-1.5 rounded-lg hover:bg-[var(--rose-soft)] text-[var(--rose)]"><X className="w-4 h-4" /></button>
                </div>
              ))}
              {!cfg.values.length && <p className="text-sm font-bold text-[var(--muted)]">اختر عمود قيم من القائمة فوق.</p>}
              <button onClick={() => set({ values: [...cfg.values, { col: -1, agg: 'count' }] })}
                className="flex items-center gap-2 bg-[var(--gold-soft)] text-[#8A6A2B] font-extrabold rounded-xl px-3.5 py-2 text-sm hover:brightness-95">
                <Plus className="w-4 h-4" /> إضافة عدد العمليات كقيمة
              </button>
            </div>
          </div>
          <div className="border border-[var(--line)] rounded-2xl p-4">
            <h3 className="font-black flex items-center gap-2"><IconBadge icon={Filter} tone="teal" size="sm" /> الفلاتر Filters</h3>
            <div className="mt-3 space-y-3">
              {cfg.filters.map((f) => {
                const options = distinctOf(f.col);
                return (
                  <div key={f.col} className="bg-slate-50 border border-[var(--line)] rounded-xl px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm [overflow-wrap:anywhere]">{sheet.headers[f.col]}</span>
                      <span className="text-xs font-bold text-[var(--muted)]">{f.values.length ? `${fmt(f.values.length)} قيمة مختارة` : 'كل القيم'}</span>
                      <button onClick={() => toggleZone('filters', f.col)} aria-label="إزالة الفلتر" className="mr-auto p-1.5 rounded-lg hover:bg-[var(--rose-soft)] text-[var(--rose)]"><X className="w-4 h-4" /></button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs font-extrabold">
                      <button onClick={() => set({ filters: cfg.filters.map((x) => x.col === f.col ? { ...x, values: [] } : x) })} className="text-[var(--teal)] hover:underline">اختيار الكل</button>
                      <button onClick={() => set({ filters: cfg.filters.map((x) => x.col === f.col ? { ...x, values: ['__none__'] } : x) })} className="text-[var(--rose)] hover:underline">إلغاء الكل</button>
                    </div>
                    <div className="mt-2 max-h-36 overflow-y-auto space-y-1">
                      {options.slice(0, 80).map((o) => {
                        const checked = !f.values.length || f.values.includes(o);
                        return (
                          <label key={o} className="flex items-center gap-2 text-sm font-semibold cursor-pointer hover:bg-white rounded-lg px-2 py-1">
                            <input type="checkbox" checked={checked} className="w-4 h-4 accent-[#0F766E]"
                              onChange={() => {
                                const cur = f.values.length ? f.values.filter((x) => x !== '__none__') : options;
                                const next = checked ? cur.filter((x) => x !== o) : [...cur, o];
                                set({ filters: cfg.filters.map((x) => x.col === f.col ? { ...x, values: next.length === options.length ? [] : next.length ? next : ['__none__'] } : x) });
                              }} />
                            <span className="[overflow-wrap:anywhere]">{o}</span>
                          </label>
                        );
                      })}
                      {options.length > 80 && <p className="text-xs font-bold text-[var(--muted)] px-2">معروض أول 80 قيمة من {fmt(options.length)}.</p>}
                    </div>
                  </div>
                );
              })}
              {!cfg.filters.length && <p className="text-sm font-bold text-[var(--muted)]">بدون فلاتر — كل البيانات داخلة.</p>}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <label className="block">
                  <span className="block text-xs font-extrabold text-[var(--muted)] mb-1">فلتر تاريخ — العمود</span>
                  <select value={cfg.dateCol} onChange={(e) => set({ dateCol: Number(e.target.value) })}
                    className="w-full bg-white border border-[var(--line)] rounded-xl px-3 py-2.5 font-bold outline-none focus:border-[var(--teal)]">
                    <option value={-1}>بدون</option>
                    {cols.filter((c) => c.type === 'date').map((c) => <option key={c.index} value={c.index}>{sheet.headers[c.index]}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs font-extrabold text-[var(--muted)] mb-1">من تاريخ</span>
                  <input type="date" value={cfg.dateFrom} onChange={(e) => set({ dateFrom: e.target.value })}
                    className="w-full border border-[var(--line)] rounded-xl px-3 py-2.5 font-bold outline-none focus:border-[var(--teal)] bg-white" />
                </label>
                <label className="block">
                  <span className="block text-xs font-extrabold text-[var(--muted)] mb-1">إلى تاريخ</span>
                  <input type="date" value={cfg.dateTo} onChange={(e) => set({ dateTo: e.target.value })}
                    className="w-full border border-[var(--line)] rounded-xl px-3 py-2.5 font-bold outline-none focus:border-[var(--teal)] bg-white" />
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 border border-[var(--line)] rounded-2xl p-4">
          <h3 className="font-black flex items-center gap-2"><IconBadge icon={SlidersHorizontal} tone="teal" size="sm" /> إعدادات العرض والتنسيق</h3>
          <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3.5">
            {toggleRow('إظهار الإجماليات الفرعية', cfg.showSubtotals, (v) => set({ showSubtotals: v }))}
            {toggleRow('الإجمالي العام للصفوف', cfg.showGrandRow, (v) => set({ showGrandRow: v }))}
            {toggleRow('الإجمالي العام للأعمدة', cfg.showGrandCol, (v) => set({ showGrandCol: v }))}
            {toggleRow('تدرج لوني Heatmap على القيم', cfg.heatmap, (v) => set({ heatmap: v }))}
          </div>
          <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {sortSelect('ترتيب الصفوف', cfg.sortRows, (v) => set({ sortRows: v }))}
            {sortSelect('ترتيب الأعمدة', cfg.sortCols, (v) => set({ sortCols: v }))}
            <label className="block">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">تنسيق الأرقام</span>
              <span className="relative block">
                <select value={cfg.numberFormat} onChange={(e) => set({ numberFormat: e.target.value as PivotConfig['numberFormat'] })}
                  className="appearance-none w-full bg-white border border-[var(--line)] rounded-xl pl-9 pr-3.5 py-2.5 font-bold outline-none focus:border-[var(--teal)]">
                  <option value="thousands">فواصل آلاف</option>
                  <option value="currency">عملة (ج.م)</option>
                  <option value="percent">نسبة مئوية</option>
                  <option value="plain">رقم عادي</option>
                </select>
                <ChevronDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted)]" />
              </span>
            </label>
            <label className="block">
              <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">خانات عشرية</span>
              <span className="relative block">
                <select value={cfg.decimals} onChange={(e) => set({ decimals: Number(e.target.value) })}
                  className="appearance-none w-full bg-white border border-[var(--line)] rounded-xl pl-9 pr-3.5 py-2.5 font-bold outline-none focus:border-[var(--teal)]">
                  {[0, 1, 2, 3].map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <ChevronDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted)]" />
              </span>
            </label>
          </div>
        </div>
      </section>

      {/* save / saved pivots */}
      <section className={`${card} p-5 sm:p-6 border-2 border-[var(--gold)]/50`}>
        <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Save} tone="gold" size="sm" /> حفظ البيفوت داخل المشروع</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <input value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="اسم البيفوت…"
            className="flex-1 min-w-[220px] border border-[var(--line)] rounded-2xl px-4 py-3.5 font-extrabold outline-none focus:border-[var(--gold)] bg-white" />
          <button disabled={!saveName.trim()} onClick={() => onSavePivot({ ...cfg, name: saveName.trim() })} className={btnGold}>
            <Save className="w-5 h-5" /> {cfg.id ? 'حفظ تعديلات البيفوت' : 'حفظ البيفوت'}
          </button>
          {cfg.id && (
            <button onClick={() => { onConfig({ ...cfg, id: undefined, name: 'بيفوت جديد' }); setSaveName('بيفوت جديد'); }} className={btnGhost}>
              <Plus className="w-5 h-5" /> بيفوت جديد
            </button>
          )}
        </div>
        <p className="mt-2.5 text-sm font-bold text-[var(--muted)]">
          {projectId ? 'هيتحفظ داخل المشروع الحالي وترجع له وتعدّله في أي وقت.' : 'لسه المشروع مش محفوظ — احفظ المشروع من الداشبورد عشان البيفوت يفضل محفوظ جواه.'}
        </p>
        {pivots.length > 0 && (
          <ul className="mt-4 divide-y divide-[var(--line)] border border-[var(--line)] rounded-2xl overflow-hidden">
            {pivots.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-slate-50">
                <IconBadge icon={LayoutGrid} tone="purple" size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold [overflow-wrap:anywhere]">{p.name}</div>
                  <div className="text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">
                    صفوف: {p.rows.map((f) => sheet.headers[f.col] || '—').join(' ثم ') || 'بدون'} · أعمدة: {p.cols.map((f) => sheet.headers[f.col] || '—').join(' ثم ') || 'بدون'} · قيم: {p.values.map((v) => `${AGG_LABEL[v.agg]} ${v.col >= 0 ? sheet.headers[v.col] || '—' : 'العمليات'}`).join('، ')}
                  </div>
                </div>
                <button onClick={() => { onLoadPivot(p); setSaveName(p.name); setCollapsed(new Set()); setDrill(null); }} className="flex items-center gap-2 bg-[var(--navy)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-slate-800">
                  <Pencil className="w-4 h-4" /> فتح وتعديل
                </button>
                <button onClick={() => onDuplicatePivot(p)} className="flex items-center gap-2 border border-[var(--line)] font-extrabold rounded-xl px-4 py-2.5 text-sm hover:border-slate-400">
                  <Copy className="w-4 h-4" /> تكرار
                </button>
                {confirmDel === p.id ? (
                  <span className="flex items-center gap-2">
                    <button onClick={() => { onDeletePivot(p.id!); setConfirmDel(null); }} className="bg-[var(--rose)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm">تأكيد الحذف</button>
                    <button onClick={() => setConfirmDel(null)} className="font-extrabold text-sm text-[var(--muted)] px-1">إلغاء</button>
                  </span>
                ) : (
                  <button onClick={() => setConfirmDel(p.id!)} className="flex items-center gap-2 border border-[var(--rose)]/40 text-[var(--rose)] font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-[var(--rose-soft)]">
                    <Trash2 className="w-4 h-4" /> حذف
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* result */}
      <div ref={resultRef}>
        <section className={`${card} overflow-hidden`}>
          <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
            <IconBadge icon={Table2} tone="navy" size="sm" />
            <h2 className="font-black text-lg [overflow-wrap:anywhere]">{cfg.name || 'الجدول التلخيصي'}</h2>
            <span className="text-sm font-bold text-[var(--muted)]">{fmt(built.filtered.length)} عملية داخلة</span>
            <span className="relative mr-auto w-full sm:w-64">
              <Search className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث داخل الجدول…"
                className="w-full border border-[var(--line)] rounded-xl pr-10 pl-3 py-2.5 font-semibold outline-none focus:border-[var(--teal)] bg-white" />
            </span>
          </div>
          {empty ? (
            <div className="px-5 py-10 flex flex-col items-center text-center gap-3">
              <BrandLogo className="w-28" />
              <p className="font-bold text-[var(--muted)]">
                {!cfg.values.length ? 'اختر عمود قيم واحد على الأقل من المصمم فوق.' : 'لا يوجد بيانات بهذه الفترة.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[620px] overflow-y-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead className="sticky top-0 z-20">
                  <tr className="bg-[var(--navy)] text-white text-right">
                    <th rowSpan={2} className="px-4 py-3 font-extrabold sticky right-0 bg-[var(--navy)] z-10 min-w-[190px]">
                      {cfg.rows.length ? cfg.rows.map((f) => sheet.headers[f.col]).join(' / ') : 'الكل'}
                    </th>
                    {displayCols.map((c) => (
                      <th key={c.id} colSpan={Math.max(1, cfg.values.length)}
                        className={`px-4 py-3 font-extrabold whitespace-nowrap text-center border-r border-white/10 ${c.isSubtotal ? 'bg-[#1E293B] text-[var(--gold)]' : ''}`}>
                        {c.label}
                      </th>
                    ))}
                  </tr>
                  <tr className="bg-[#1E293B] text-slate-300 text-right">
                    {displayCols.flatMap((c) => cfg.values.map((v, vi) => (
                      <th key={`${c.id}-${vi}`} className="px-4 py-2 font-bold whitespace-nowrap text-center text-xs border-r border-white/10">{valueLabel(v)}</th>
                    )))}
                  </tr>
                </thead>
                <tbody>
                  {shownRows.map(({ node, isGroup }, ri) => {
                    const fieldCol = cfg.rows[node.depth]?.col ?? -1;
                    const isPerson = fieldCol >= 0 && PERSON_RE.test(sheet.headers[fieldCol]);
                    const isCollapsed = collapsed.has(node.id);
                    return (
                      <tr key={node.id} className={`border-t border-[var(--line)] ${isGroup ? 'bg-[var(--gold-soft)] font-black' : ri % 2 ? 'bg-slate-50' : 'bg-white'} hover:bg-[var(--teal-soft)]/60`}>
                        <td className={`px-4 py-2.5 sticky right-0 z-10 ${isGroup ? 'bg-[var(--gold-soft)]' : ri % 2 ? 'bg-slate-50' : 'bg-white'}`}
                          style={{ paddingRight: `${16 + node.depth * 22}px` }}>
                          <span className="flex items-center gap-1.5">
                            {isGroup && (
                              <button aria-label={isCollapsed ? 'توسيع المجموعة' : 'طي المجموعة'}
                                onClick={() => setCollapsed((prev) => { const n = new Set(prev); if (n.has(node.id)) n.delete(node.id); else n.add(node.id); return n; })}
                                className="p-0.5 rounded hover:bg-white shrink-0">
                                {isCollapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </button>
                            )}
                            {isPerson && node.label !== '(فارغ)' ? (
                              <button onClick={() => onOpenPerson(node.label, fieldCol)} title="فتح ملف الشخص"
                                className="font-extrabold text-[var(--teal)] underline decoration-dotted underline-offset-4 hover:text-[var(--navy)] [overflow-wrap:anywhere] text-right">
                                {node.label}
                              </button>
                            ) : (
                              <span className="[overflow-wrap:anywhere]">{node.label}{isGroup && cfg.showSubtotals ? ' — إجمالي' : ''}</span>
                            )}
                          </span>
                        </td>
                        {displayCols.flatMap((c) => cfg.values.map((v, vi) => {
                          const val = isGroup && !cfg.showSubtotals ? null : cellValue(node.leafKeys, c.leafKeys, vi);
                          return (
                            <td key={`${c.id}-${vi}`}
                              onClick={() => drillCell(node.path.join(' / ') || node.label, c.label, node.leafKeys, c.leafKeys)}
                              title="اضغط لعرض العمليات الأصلية"
                              className={`px-4 py-2.5 text-center whitespace-nowrap cursor-pointer border-r border-[var(--line)] num ${c.isSubtotal ? 'font-black bg-slate-100/70' : isGroup ? 'font-black' : 'font-semibold'}`}
                              style={{ backgroundColor: heatBg(val, vi) }}>
                              {isGroup && !cfg.showSubtotals ? '' : formatPivotNum(val, cfg, v.agg)}
                            </td>
                          );
                        }))}
                      </tr>
                    );
                  })}
                  {!shownRows.length && (
                    <tr><td colSpan={1 + displayCols.length * cfg.values.length} className="px-5 py-8 text-center font-bold text-[var(--muted)]">لا يوجد بيانات بهذه الفترة.</td></tr>
                  )}
                </tbody>
                {cfg.showGrandRow && (
                  <tfoot className="sticky bottom-0">
                    <tr className="bg-[var(--navy)] text-white font-black">
                      <td className="px-4 py-3 sticky right-0 bg-[var(--navy)]">الإجمالي العام</td>
                      {displayCols.flatMap((c) => cfg.values.map((v, vi) => (
                        <td key={`${c.id}-${vi}`} onClick={() => drillCell('الإجمالي العام', c.label, allRowKeys, c.leafKeys)}
                          title="اضغط لعرض العمليات الأصلية"
                          className="px-4 py-3 text-center whitespace-nowrap cursor-pointer border-r border-white/10 num">
                          {formatPivotNum(cellValue(allRowKeys, c.leafKeys, vi), cfg, v.agg)}
                        </td>
                      )))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
          <p className="px-5 py-3 text-xs font-bold text-[var(--muted)] border-t border-[var(--line)]">
            اضغط أي خلية لعرض العمليات الأصلية المكونة لها، واضغط اسم عميل أو موظف لفتح ملف الشخص.
          </p>
        </section>
      </div>

      {/* drill-down */}
      {drill && (
        <section className={`${card} overflow-hidden border-2 border-[var(--teal)]/40`}>
          <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
            <IconBadge icon={Eye} tone="teal" size="sm" />
            <h2 className="font-black [overflow-wrap:anywhere]">{drill.title}</h2>
            <button onClick={() => setDrill(null)} className="mr-auto flex items-center gap-1.5 font-extrabold text-sm text-[var(--muted)] hover:text-[var(--ink)]">
              <X className="w-4 h-4" /> إغلاق
            </button>
          </div>
          <div className="overflow-x-auto max-h-[440px] overflow-y-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[var(--navy)] text-white text-right">
                  {sheet.headers.map((h) => <th key={h} className="px-4 py-3 font-extrabold whitespace-nowrap">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {drill.rows.slice(0, 300).map((i) => (
                  <tr key={i} className="border-t border-[var(--line)] hover:bg-slate-50">
                    {sheet.rows[i].map((c, j) => (
                      <td key={j} className="px-4 py-2.5 font-semibold whitespace-nowrap max-w-[260px] overflow-hidden text-ellipsis">
                        {typeof c === 'number' ? fmt(c) : cellText(c) || '—'}
                      </td>
                    ))}
                  </tr>
                ))}
                {!drill.rows.length && (
                  <tr><td colSpan={sheet.headers.length} className="px-5 py-8 text-center font-bold text-[var(--muted)]">لا توجد عمليات أصلية لهذه الخلية.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {drill.rows.length > 300 && <p className="px-5 py-3 text-sm font-bold text-[var(--muted)] border-t border-[var(--line)]">معروض أول 300 عملية من {fmt(drill.rows.length)}.</p>}
        </section>
      )}

      {/* chart + export */}
      {!empty && chartCats.length > 0 && (
        <section className={`${card} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={BarChart3} tone="purple" size="sm" /> شارت من نتيجة البيفوت</h2>
            <div className="flex flex-wrap gap-2 mr-auto">
              {([['bar', 'أعمدة', BarChart3], ['line', 'خط', TrendingUp], ['donut', 'دونات', PieIcon]] as const).map(([t, label, Icon]) => (
                <button key={t} onClick={() => setChartType(t)}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2.5 font-extrabold text-sm transition-all ${chartType === t ? 'bg-[var(--navy)] text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  <Icon className="w-4 h-4" /> {label}
                </button>
              ))}
            </div>
          </div>
          <div dir="ltr" className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'donut' ? (
                <PieChart>
                  <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={92} paddingAngle={2}>
                    {donutData.map((_, i) => <RCell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number, n: string) => [fmt(v), n]} />
                  <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 13, fontWeight: 700 }} />
                </PieChart>
              ) : chartType === 'line' ? (
                <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fontFamily: 'Cairo' }} tickMargin={8} interval={0} angle={-18} textAnchor="end" height={56} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} width={72} />
                  <Tooltip formatter={(v: number, n: string) => [fmt(v), n]} />
                  <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 13, fontWeight: 700 }} />
                  {chartCols.map((c, i) => (
                    <Line key={c.id} type="monotone" dataKey={c.label} stroke={PIE_COLORS[i % PIE_COLORS.length]} strokeWidth={3} dot={{ r: 3.5, strokeWidth: 0 }} />
                  ))}
                </LineChart>
              ) : (
                <BarChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fontFamily: 'Cairo' }} tickMargin={8} interval={0} angle={-18} textAnchor="end" height={56} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} width={72} />
                  <Tooltip formatter={(v: number, n: string) => [fmt(v), n]} />
                  <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 13, fontWeight: 700 }} />
                  {chartCols.map((c, i) => (
                    <Bar key={c.id} dataKey={c.label} fill={PIE_COLORS[i % PIE_COLORS.length]} radius={[8, 8, 0, 0]} />
                  ))}
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <button disabled={empty} onClick={() => { if (!canUse('pdfExport')) { onLocked('pdfExport'); return; } onCharge('pdfExport'); void downloadReportPDF(pivotReport()); }} className={btnPrimary}>
          {canUse('pdfExport') ? <FileText className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} تصدير PDF
        </button>
        <button disabled={empty} onClick={() => { if (!canUse('excelExport')) { onLocked('excelExport'); return; } onCharge('excelExport'); const r = pivotReport(); downloadExcelFormatted(r.title, pivotSheet(), [r.title, ...r.summary, ...r.kpis.map((k) => `${k.label}: ${k.value}`)]); }} className={btnOutline}>
          {canUse('excelExport') ? <FileSpreadsheet className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} تصدير Excel منسق
        </button>
        <button disabled={empty} onClick={() => (canUse('emailExport') ? onEmail(pivotReport(), pivotSheet()) : onLocked('emailExport'))} className={btnTeal}>
          {canUse('emailExport') ? <Mail className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} إرسال بالإيميل
        </button>
      </div>
    </div>
  );
}

/* ================= الاشتراكات وإدارة النظام =================
   ملحوظة: بيئة النشر مشتركة وبدون حسابات خاصة أو كلمات سر محمية،
   فالدخول مفتوح وإدارة الاشتراكات ظاهرة لكل من لديه رابط التطبيق. */
type Lang = 'ar' | 'en';
type PlanId = 'monthly' | 'quarterly' | 'semiannual' | 'yearly';
type SubStatus = 'pending' | 'active' | 'suspended' | 'disabled' | 'rejected';
type EffStatus = SubStatus | 'expired';
interface SubValue {
  name: string; username: string; mobile: string; accountName: string;
  plan: PlanId; amount: number; status: SubStatus; transferRef: string;
  startDate: string; endDate: string; paidTotal: number;
  createdAt: string; updatedAt: string;
  lastRequestAt?: string; decidedAt?: string; rejectReason?: string; passwordResetAt?: string;
}
interface SubRecord { id: string; value: SubValue; created_at: string; updated_at: string }
const PLAN_AMOUNT: Record<PlanId, number> = { monthly: 50, quarterly: 135, semiannual: 240, yearly: 300 };
const PLAN_DAYS: Record<PlanId, number> = { monthly: 30, quarterly: 90, semiannual: 180, yearly: 365 };
const PLAN_ORDER: PlanId[] = ['monthly', 'quarterly', 'semiannual', 'yearly'];
const PLAN_RANK: Record<PlanId, number> = { monthly: 1, quarterly: 2, semiannual: 3, yearly: 4 };
const PLAN_META: Record<PlanId, { ar: string; en: string; perAr: string; perEn: string; months: number }> = {
  monthly: { ar: 'الباقة الشهرية', en: 'Monthly plan', perAr: '/ شهر', perEn: '/ month', months: 1 },
  quarterly: { ar: 'باقة 3 أشهر', en: '3-month plan', perAr: '/ 3 أشهر', perEn: '/ 3 months', months: 3 },
  semiannual: { ar: 'باقة 6 أشهر', en: '6-month plan', perAr: '/ 6 أشهر', perEn: '/ 6 months', months: 6 },
  yearly: { ar: 'الباقة السنوية', en: 'Yearly plan', perAr: '/ سنة', perEn: '/ year', months: 12 },
};
/* مصفوفة فتح الأدوات بالباقة: minRank = أقل باقة تفتح الأداة (1 شهري، 2 ثلاث أشهر، 3 ست أشهر، 4 سنوي) */
const FEATURES: { id: FeatureId; ar: string; en: string; minRank: number }[] = [
  { id: 'upload', ar: 'رفع ملف إكسل وتحليله', en: 'Excel upload & analysis', minRank: 1 },
  { id: 'dashboard', ar: 'داشبورد تحليل أساسية', en: 'Basic analysis dashboard', minRank: 1 },
  { id: 'dataTable', ar: 'جدول البيانات التفصيلي', en: 'Detailed data table', minRank: 1 },
  { id: 'excelExport', ar: 'تصدير Excel', en: 'Excel export', minRank: 1 },
  { id: 'personFile', ar: 'ملف الشخص (عميل / مندوب / مورد)', en: 'Person file (client / rep / supplier)', minRank: 2 },
  { id: 'pivot', ar: 'Pivot Table — الجدول التلخيصي', en: 'Pivot Table', minRank: 2 },
  { id: 'pdfExport', ar: 'تصدير PDF', en: 'PDF export', minRank: 2 },
  { id: 'managerReport', ar: 'تقرير المدير والمناديب', en: 'Manager & reps report', minRank: 3 },
  { id: 'emailExport', ar: 'إرسال التقارير بالإيميل', en: 'Send reports by email', minRank: 4 },
  { id: 'prioritySupport', ar: 'أولوية الدعم', en: 'Priority support', minRank: 4 },
];
const featureLabel = (lang: Lang, id: FeatureId) => FEATURES.find((f) => f.id === id)?.[lang] || id;
const planForRank = (rank: number): PlanId => PLAN_ORDER[Math.min(4, Math.max(1, rank)) - 1];
const DEFAULT_PLAN_TERMS_AR = [
  'الحساب شخصي لصاحبه فقط ولا يجوز مشاركته أو تسليم بيانات الدخول لغيره.',
  'لا يُفعّل الاشتراك إلا بعد تأكيد الدفع ومرجع التحويل من إدارة النظام.',
  'يبدأ الاشتراك من تاريخ التفعيل وينتهي تلقائيا بانتهاء مدته، والتجديد بدفع جديد.',
  'لا يوجد استرداد لقيمة الاشتراك بعد التفعيل.',
  'الترقية لباقة أعلى تكون بدفع فرق السعر، وتتفتح أدوات الباقة الأعلى فور تأكيد الدفع.',
  'للإدارة إيقاف أو تعطيل الحساب عند إساءة الاستخدام أو مشاركة الحساب.',
  'أي تعديل لاحق في الأسعار أو الشروط لا يسري على اشتراك قائم حتى انتهاء مدته.',
].join('\n');
const DEFAULT_PLAN_TERMS_EN = [
  'The account is personal to its owner only and must not be shared.',
  'The subscription is activated only after payment and the transfer reference are confirmed by the admin.',
  'The subscription starts on activation and ends automatically at the end of its term; renewal needs a new payment.',
  'No refund after activation.',
  'Upgrading to a higher plan is by paying the price difference; higher-plan tools unlock once payment is confirmed.',
  'The admin may suspend or disable the account for misuse or account sharing.',
  'Later price or terms changes do not apply to a running subscription until it ends.',
].join('\n');
/* نصوص المميزات والشروط القابلة للتعديل من لوحة الإدارة — تُحمّل من سجل الإعدادات */
let PLAN_FEATURES_OVERRIDE: Partial<Record<PlanId, string>> = {};
let PLAN_TERMS_OVERRIDE: Partial<Record<PlanId, string>> = {};
const planOpenFeatures = (p: PlanId, lang: Lang): string[] => {
  const custom = (PLAN_FEATURES_OVERRIDE[p] || '').split('\n').map((s) => s.trim()).filter(Boolean);
  if (custom.length && lang === 'ar') return custom;
  return FEATURES.filter((f) => f.minRank <= PLAN_RANK[p]).map((f) => f[lang]);
};
const planLockedFeatures = (p: PlanId, lang: Lang): string[] =>
  FEATURES.filter((f) => f.minRank > PLAN_RANK[p]).map((f) => f[lang]);
const planTerms = (p: PlanId, lang: Lang): string[] => {
  const custom = (PLAN_TERMS_OVERRIDE[p] || '').split('\n').map((s) => s.trim()).filter(Boolean);
  if (custom.length && lang === 'ar') return custom;
  return (lang === 'ar' ? DEFAULT_PLAN_TERMS_AR : DEFAULT_PLAN_TERMS_EN).split('\n');
};
const WHATSAPP_URL = 'https://whatsapp.com/channel/0029VbD6IaIBPzjSW4LDoZ3h';
/* قابلة للتعديل من صفحة الأسعار والاشتراكات عند الأدمن — تُحمّل من سجل الإعدادات */
let INSTAPAY_NUMBER = '01203488137';
let INSTAPAY_URL = 'https://ipn.eg/S/michealmofeed/instapay/73dX8i';

interface Dict {
  welcomeTitle: string; welcomeSub: string; enter: string; createAccount: string; pricing: string;
  forgot: string; forgotMsg: string; langBtn: string;
  navInput: string; navTemplates: string; navProjects: string; navColumns: string; navDashboard: string;
  navReport: string; navPricing: string; navAccount: string; navAdmin: string; navWelcome: string;
  currentSheet: string; newSheet: string;
  monthly: string; yearly: string; egp: string; perMonth: string; perYear: string;
  choosePlan: string; mostPopular: string; saveYearly: string; planFeatures: string[];
  instapayTitle: string; instapayNum: string; instapayLink: string; instapayNote: string;
  registerTitle: string; registerSub: string; fullName: string; username: string; mobile: string;
  accountName: string; transferRef: string; plan: string; sendRequest: string; sending: string;
  pendingMsg: string; renewSentMsg: string; fillAll: string; badUsername: string; badMobile: string; saveError: string;
  lookupTitle: string; lookupSub: string; lookupPlaceholder: string; lookupBtn: string; notFound: string;
  activeMsg: string; rejectedMsg: string; pendingStatusMsg: string; suspendedMsg: string; disabledMsg: string; expiredMsg: string;
  remainingDays: string; endsOn: string; startsOn: string; renew: string; days: string; expiredAgo: string;
  adminTitle: string; totalSubs: string; activeSubs: string; pendingSubs: string; expiredSubs: string; revenue: string;
  requestsTitle: string; approve: string; reject: string; noRequests: string; noSubs: string;
  colName: string; colPlan: string; colStart: string; colEnd: string; colRemaining: string; colStatus: string; colActions: string;
  activate: string; suspend: string; disable: string; del: string; confirmDelete: string; cancel: string;
  extendMonth: string; extendYear: string; searchSub: string; allStatuses: string; sharedNote: string;
  contactTitle: string; facebookPage: string; whatsappChannel: string; whatsappDesc: string; instapay: string;
  accountTitle: string; pricingTitle: string; nearExpiry: string; mySub: string; refLabel: string;
  statusLabels: Record<EffStatus, string>;
}
const T: Record<Lang, Dict> = {
  ar: {
    welcomeTitle: 'أهلا بيك في ترتيبك', welcomeSub: 'حلّل شيتات إكسل، تابع المناديب والتحصيل، وابنِ Pivot Table وتقارير احترافية في دقائق.',
    enter: 'دخول النظام', createAccount: 'إنشاء حساب واشتراك', pricing: 'الأسعار والاشتراكات',
    forgot: 'حالة حسابي واشتراكي', forgotMsg: 'تواصل معنا وسيتم الرد خلال 24 ساعة — من روابط التواصل تحت.',
    langBtn: 'English',
    navInput: 'إدخال بيانات', navTemplates: 'قوالب جاهزة', navProjects: 'مشاريعي', navColumns: 'خريطة الأعمدة',
    navDashboard: 'لوحة التحليل', navReport: 'تقرير المدير', navPricing: 'الأسعار والاشتراكات',
    navAccount: 'حسابي والاشتراك', navAdmin: 'إدارة النظام والمشتركين', navWelcome: 'شاشة البداية',
    currentSheet: 'الشيت الحالي', newSheet: 'شيت جديد',
    monthly: 'الخطة الشهرية', yearly: 'الخطة السنوية', egp: 'جنيه', perMonth: '/ شهر', perYear: '/ سنة',
    choosePlan: 'اشترك في الخطة دي', mostPopular: 'الأوفر', saveYearly: 'وفّر 300 جنيه بدل 600',
    planFeatures: ['تحليل أي شيت إكسل واكتشاف الأعمدة تلقائيا', 'داشبورد مبيعات ومناديب وتحصيل', 'ملف شخص لكل عميل أو مندوب', 'Pivot Table بقوالب جاهزة', 'تقارير PDF وExcel وإيميل', 'حفظ مشاريعك والرجوع لها'],
    instapayTitle: 'الدفع بإنستاباي InstaPay', instapayNum: 'رقم التحويل', instapayLink: 'رابط التحويل المباشر',
    instapayNote: 'حوّل قيمة الخطة، وبعدين اكتب رقم موبايلك واسم الحساب اللي سجلت بيه ورقم أو مرجع التحويل في نموذج طلب التفعيل. رفع صورة الإيصال غير متاح داخل التطبيق، فمرجع التحويل هو إثبات الدفع.',
    registerTitle: 'تسجيل حساب وطلب تفعيل الاشتراك', registerSub: 'املأ بياناتك بعد تحويل إنستاباي، وطلبك هيبقى قيد المراجعة لحد ما يتقبل.',
    fullName: 'الاسم بالكامل', username: 'اسم المستخدم (Username)', mobile: 'رقم الموبايل',
    accountName: 'اسم الحساب اللي سجلت بيه', transferRef: 'رقم / مرجع تحويل إنستاباي', plan: 'الخطة',
    sendRequest: 'إرسال طلب التفعيل', sending: 'بنرسل…',
    pendingMsg: 'تم إرسال طلب التفعيل — حالتك دلوقتي: قيد المراجعة. تابع حالتك من «حسابي والاشتراك».',
    renewSentMsg: 'تم إرسال طلب التجديد لنفس الحساب — قيد المراجعة.',
    fillAll: 'املأ كل الخانات المطلوبة.', badUsername: 'اليوزر نيم أو الإيميل: إيميل صحيح، أو 3 حروف على الأقل بحروف إنجليزية وأرقام و . _ - بس.',
    badMobile: 'اكتب رقم موبايل صحيح (10 أرقام على الأقل).', saveError: 'تعذر الحفظ — حاول تاني.',
    lookupTitle: 'حسابي وحالة اشتراكي', lookupSub: 'اكتب اسم المستخدم أو رقم الموبايل اللي سجلت بيه عشان تعرف حالتك والوقت المتبقي.',
    lookupPlaceholder: 'اسم المستخدم أو رقم الموبايل…', lookupBtn: 'عرض حالة الاشتراك', notFound: 'مفيش حساب بالبيانات دي — سجّل من نموذج طلب التفعيل.',
    activeMsg: 'مبروك! تم تفعيل اشتراكك واشتغل النظام.', rejectedMsg: 'فشل التفعيل — جرب تاني وتواصل معنا من روابط التواصل.',
    pendingStatusMsg: 'طلبك قيد المراجعة — هنفعّله بعد التأكد من التحويل.', suspendedMsg: 'حسابك موقوف مؤقتا — تواصل معنا لإعادة التفعيل.',
    disabledMsg: 'حسابك معطّل — تواصل معنا من روابط التواصل.', expiredMsg: 'اشتراكك منتهي — جدّد من نموذج طلب التفعيل تحت.',
    remainingDays: 'المتبقي في الاشتراك', endsOn: 'ينتهي في', startsOn: 'بدأ في', renew: 'تجديد الاشتراك', days: 'يوم', expiredAgo: 'منتهي من',
    adminTitle: 'إدارة النظام والمشتركين', totalSubs: 'إجمالي المشتركين', activeSubs: 'النشطين', pendingSubs: 'قيد المراجعة',
    expiredSubs: 'المنتهين', revenue: 'إيراد الاشتراكات',
    requestsTitle: 'طلبات التفعيل الواردة', approve: 'قبول وتفعيل', reject: 'رفض', noRequests: 'لا توجد طلبات تفعيل قيد المراجعة.',
    noSubs: 'لا يوجد مشتركين مطابقين.',
    colName: 'المشترك', colPlan: 'الخطة', colStart: 'البداية', colEnd: 'النهاية', colRemaining: 'المتبقي', colStatus: 'الحالة', colActions: 'إجراءات',
    activate: 'تفعيل / فتح', suspend: 'إيقاف مؤقت', disable: 'تعطيل', del: 'حذف', confirmDelete: 'تأكيد الحذف', cancel: 'إلغاء',
    extendMonth: 'تمديد شهر', extendYear: 'تمديد سنة', searchSub: 'ابحث بالاسم أو اليوزر أو الموبايل…', allStatuses: 'كل الحالات',
    sharedNote: 'تنبيه: النسخة دي مشتركة وبدون كلمات سر محمية — أي حد معاه رابط التطبيق يقدر يشوف الاشتراكات ويديرها من الصفحة دي.',
    contactTitle: 'تواصل مع ترتيبك', facebookPage: 'صفحة ترتيبك على فيسبوك', whatsappChannel: 'قناة Tarteebk على واتساب',
    whatsappDesc: 'مجتمع وقناة ترتيبك على واتساب', instapay: 'إنستاباي',
    accountTitle: 'حسابي والاشتراك', pricingTitle: 'الأسعار والاشتراكات', nearExpiry: 'اشتراكك قرب ينتهي — جدّد دلوقتي عشان النظام يفضل شغال.',
    mySub: 'اشتراكي', refLabel: 'مرجع التحويل',
    statusLabels: { pending: 'قيد المراجعة', active: 'نشط', suspended: 'موقوف', disabled: 'معطّل', rejected: 'مرفوض', expired: 'منتهي' },
  },
  en: {
    welcomeTitle: 'Welcome to Tarteebk', welcomeSub: 'Analyze Excel sheets, track reps and collections, and build pivot tables and professional reports in minutes.',
    enter: 'Enter the system', createAccount: 'Create account & subscribe', pricing: 'Pricing & subscriptions',
    forgot: 'My account & subscription status', forgotMsg: 'Contact us and we will reply within 24 hours — use the contact links below.',
    langBtn: 'عربي',
    navInput: 'Enter data', navTemplates: 'Ready templates', navProjects: 'My projects', navColumns: 'Column map',
    navDashboard: 'Dashboard', navReport: 'Manager report', navPricing: 'Pricing & subscriptions',
    navAccount: 'My account & subscription', navAdmin: 'System & subscribers admin', navWelcome: 'Start screen',
    currentSheet: 'Current sheet', newSheet: 'New sheet',
    monthly: 'Monthly plan', yearly: 'Yearly plan', egp: 'EGP', perMonth: '/ month', perYear: '/ year',
    choosePlan: 'Subscribe to this plan', mostPopular: 'Best value', saveYearly: 'Save 300 EGP instead of 600',
    planFeatures: ['Analyze any Excel sheet with auto column detection', 'Sales, reps and collections dashboard', 'A file for every client or rep', 'Pivot table with ready templates', 'PDF, Excel and email reports', 'Save your projects and reopen them'],
    instapayTitle: 'Pay with InstaPay', instapayNum: 'Transfer number', instapayLink: 'Direct transfer link',
    instapayNote: 'Transfer the plan amount, then enter your mobile number, the account name you registered with, and the transfer reference in the activation form. Receipt image upload is not available in the app, so the transfer reference is your proof of payment.',
    registerTitle: 'Register & request activation', registerSub: 'Fill in your details after the InstaPay transfer. Your request stays under review until approved.',
    fullName: 'Full name', username: 'Username', mobile: 'Mobile number',
    accountName: 'Account name you registered with', transferRef: 'InstaPay transfer number / reference', plan: 'Plan',
    sendRequest: 'Send activation request', sending: 'Sending…',
    pendingMsg: 'Activation request sent — your status is now: under review. Track it from “My account & subscription”.',
    renewSentMsg: 'Renewal request sent for the same account — under review.',
    fillAll: 'Please fill in all required fields.', badUsername: 'Username or email: a valid email, or at least 3 characters with English letters, digits and . _ - only.',
    badMobile: 'Enter a valid mobile number (at least 10 digits).', saveError: 'Could not save — please try again.',
    lookupTitle: 'My account & subscription status', lookupSub: 'Enter the username or mobile number you registered with to see your status and remaining time.',
    lookupPlaceholder: 'Username or mobile number…', lookupBtn: 'Show subscription status', notFound: 'No account with these details — register from the activation form.',
    activeMsg: 'Congratulations! Your subscription is active and the system is running.', rejectedMsg: 'Activation failed — try again and contact us via the contact links.',
    pendingStatusMsg: 'Your request is under review — we will activate it after verifying the transfer.', suspendedMsg: 'Your account is temporarily suspended — contact us to reactivate.',
    disabledMsg: 'Your account is disabled — contact us via the contact links.', expiredMsg: 'Your subscription has expired — renew from the activation form below.',
    remainingDays: 'Remaining in subscription', endsOn: 'Ends on', startsOn: 'Started on', renew: 'Renew subscription', days: 'days', expiredAgo: 'Expired',
    adminTitle: 'System & subscribers admin', totalSubs: 'Total subscribers', activeSubs: 'Active', pendingSubs: 'Under review',
    expiredSubs: 'Expired', revenue: 'Subscription revenue',
    requestsTitle: 'Incoming activation requests', approve: 'Approve & activate', reject: 'Reject', noRequests: 'No activation requests under review.',
    noSubs: 'No matching subscribers.',
    colName: 'Subscriber', colPlan: 'Plan', colStart: 'Start', colEnd: 'End', colRemaining: 'Remaining', colStatus: 'Status', colActions: 'Actions',
    activate: 'Activate / open', suspend: 'Suspend', disable: 'Disable', del: 'Delete', confirmDelete: 'Confirm delete', cancel: 'Cancel',
    extendMonth: 'Extend 1 month', extendYear: 'Extend 1 year', searchSub: 'Search by name, username or mobile…', allStatuses: 'All statuses',
    sharedNote: 'Note: this version is shared with no protected passwords — anyone with the app link can view and manage subscriptions from this page.',
    contactTitle: 'Contact Tarteebk', facebookPage: 'Tarteebk Facebook page', whatsappChannel: 'Tarteebk WhatsApp channel',
    whatsappDesc: 'Tarteebk community & channel on WhatsApp', instapay: 'InstaPay',
    accountTitle: 'My account & subscription', pricingTitle: 'Pricing & subscriptions', nearExpiry: 'Your subscription is about to expire — renew now to keep the system running.',
    mySub: 'My subscription', refLabel: 'Transfer reference',
    statusLabels: { pending: 'Under review', active: 'Active', suspended: 'Suspended', disabled: 'Disabled', rejected: 'Rejected', expired: 'Expired' },
  },
};

async function listSubscribers(): Promise<SubRecord[]> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.list', args: { collection: 'subscribers' } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return ((json.data && json.data.records) || []) as SubRecord[];
}
async function createSubscriber(value: SubValue, key: string): Promise<SubRecord> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.create', args: { collection: 'subscribers', value, idempotency_key: key } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return json.data as SubRecord;
}
async function replaceSubscriber(id: string, value: SubValue): Promise<SubRecord> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.replace', args: { collection: 'subscribers', id, value } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return json.data as SubRecord;
}
async function deleteSubscriber(id: string): Promise<boolean> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.delete', args: { collection: 'subscribers', id } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return !!json.data;
}

/* ===== أرشيف طلبات الاشتراك + سجل الحركات ===== */
type ReqStatus = 'pending' | 'approved' | 'rejected';
interface SubRequestValue {
  username: string; name: string; mobile: string; accountName: string;
  plan: PlanId; amount: number; transferRef: string; status: ReqStatus;
  requestedAt: string; decidedAt: string; rejectReason: string;
  startDate: string; endDate: string;
}
interface SubRequestRecord { id: string; value: SubRequestValue; created_at: string; updated_at: string }
interface ActivityValue {
  at: string; actor: string; username: string; name: string;
  action: string; details: string; amount: number; plan: string;
}
interface ActivityRecord { id: string; value: ActivityValue; created_at: string; updated_at: string }
const ADMIN_USERNAME = 'accordixsupport@gmail.com';

async function listSubRequests(): Promise<SubRequestRecord[]> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.list', args: { collection: 'sub_requests' } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return ((json.data && json.data.records) || []) as SubRequestRecord[];
}
async function createSubRequest(value: SubRequestValue, key: string): Promise<SubRequestRecord> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.create', args: { collection: 'sub_requests', value, idempotency_key: key } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return json.data as SubRequestRecord;
}
async function replaceSubRequest(id: string, value: SubRequestValue): Promise<SubRequestRecord> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.replace', args: { collection: 'sub_requests', id, value } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return json.data as SubRequestRecord;
}
async function listActivity(): Promise<ActivityRecord[]> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.list', args: { collection: 'activity_log' } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return ((json.data && json.data.records) || []) as ActivityRecord[];
}
async function logActivity(v: Omit<ActivityValue, 'at' | 'amount' | 'plan'> & { amount?: number; plan?: string }): Promise<boolean> {
  try {
    const value: ActivityValue = {
      at: new Date().toISOString(), actor: v.actor, username: v.username, name: v.name,
      action: v.action, details: v.details, amount: v.amount || 0, plan: v.plan || '',
    };
    const res = await fetch("actions", {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'records.create', args: { collection: 'activity_log', value, idempotency_key: `act-${Date.now()}-${Math.random().toString(36).slice(2, 9)}` } }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.error) throw new Error('unavailable');
    return true;
  } catch { return false; /* سجل الحركات مساعد — لا يوقف العملية الأساسية */ }
}

/* ===== إعدادات الأسعار وإنستاباي (يعدّلها الأدمن وتظهر للمستخدمين) ===== */
interface PricingSettings {
  monthly: number; quarterly?: number; semiannual?: number; yearly: number;
  instapayNumber: string; instapayUrl: string; updatedAt: string;
  planFeatures?: Partial<Record<PlanId, string>>; planTerms?: Partial<Record<PlanId, string>>;
}
interface SettingsRecord { id: string; value: PricingSettings; created_at: string; updated_at: string }
function applyPricing(s: Partial<PricingSettings>) {
  if (s.monthly && s.monthly > 0) PLAN_AMOUNT.monthly = s.monthly;
  if (s.quarterly && s.quarterly > 0) PLAN_AMOUNT.quarterly = s.quarterly;
  if (s.semiannual && s.semiannual > 0) PLAN_AMOUNT.semiannual = s.semiannual;
  if (s.yearly && s.yearly > 0) PLAN_AMOUNT.yearly = s.yearly;
  if (s.instapayNumber) INSTAPAY_NUMBER = s.instapayNumber;
  if (s.instapayUrl) INSTAPAY_URL = s.instapayUrl;
  if (s.planFeatures) PLAN_FEATURES_OVERRIDE = s.planFeatures;
  if (s.planTerms) PLAN_TERMS_OVERRIDE = s.planTerms;
}
async function loadPricingSettings(): Promise<SettingsRecord | null> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.list', args: { collection: 'app_settings' } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  const recs = ((json.data && json.data.records) || []) as SettingsRecord[];
  const rec = recs[0] || null;
  if (rec) applyPricing(rec.value);
  return rec;
}
async function savePricingSettings(existingId: string | null, value: PricingSettings): Promise<SettingsRecord> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(existingId
      ? { action: 'records.replace', args: { collection: 'app_settings', id: existingId, value } }
      : { action: 'records.create', args: { collection: 'app_settings', value, idempotency_key: `settings-${Date.now()}` } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  applyPricing(value);
  return json.data as SettingsRecord;
}

/* ===== مشاكل وطلبات دعم المستخدمين — توصل لصفحة الأدمن ===== */
type TicketStatus = 'open' | 'answered' | 'resolved';
interface SupportValue {
  name: string; username: string; mobile: string; subject: string; message: string;
  status: TicketStatus; reply: string; createdAt: string; updatedAt: string;
}
interface SupportRecord { id: string; value: SupportValue; created_at: string; updated_at: string }
async function listSupportTickets(): Promise<SupportRecord[]> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.list', args: { collection: 'support_tickets' } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return ((json.data && json.data.records) || []) as SupportRecord[];
}
async function createSupportTicket(value: SupportValue): Promise<SupportRecord> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.create', args: { collection: 'support_tickets', value, idempotency_key: `ticket-${Date.now()}-${Math.random().toString(36).slice(2, 9)}` } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return json.data as SupportRecord;
}
async function replaceSupportTicket(id: string, value: SupportValue): Promise<SupportRecord> {
  const res = await fetch("actions", {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'records.replace', args: { collection: 'support_tickets', id, value } }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error((json && json.error) || 'unavailable');
  return json.data as SupportRecord;
}

const todayISO = () => iso(new Date());
function addDaysISO(base: string, days: number): string {
  const d = base ? new Date(`${base}T00:00:00`) : new Date();
  d.setDate(d.getDate() + days);
  return iso(d);
}
function daysLeft(endDate: string): number | null {
  if (!endDate) return null;
  const end = new Date(`${endDate}T00:00:00`).getTime();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((end - today.getTime()) / 86400000);
}
function effStatus(v: SubValue): EffStatus {
  if (v.status === 'active') { const d = daysLeft(v.endDate); if (d !== null && d < 0) return 'expired'; }
  return v.status;
}
const planLabel = (lang: Lang, p: PlanId) => PLAN_META[p]?.[lang] || PLAN_META.monthly[lang];

function SubStatusBadge({ lang, v }: { lang: Lang; v: SubValue }) {
  const st = effStatus(v);
  const cls: Record<EffStatus, string> = {
    active: 'bg-[var(--teal-soft)] text-[var(--teal)]', pending: 'bg-[var(--gold-soft)] text-[#8A6A2B]',
    suspended: 'bg-orange-50 text-orange-700', disabled: 'bg-[var(--rose-soft)] text-[var(--rose)]',
    rejected: 'bg-[var(--rose-soft)] text-[var(--rose)]', expired: 'bg-slate-200 text-slate-600',
  };
  return <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${cls[st]}`}>{T[lang].statusLabels[st]}</span>;
}

function ContactFooter({ lang, stacked = false }: { lang: Lang; stacked?: boolean }) {
  const t = T[lang];
  const chip = 'flex items-center gap-3 bg-[var(--surface)] border border-[var(--line)] rounded-2xl px-4 py-3 font-extrabold text-sm hover:shadow-lg hover:-translate-y-0.5 transition-all min-w-0';
  return (
    <footer className="mt-10 border-t-2 border-[var(--gold)]/50 pt-6 pb-2">
      <div className="flex flex-wrap items-center gap-4">
        <BrandLogo className="w-24" />
        <div className="font-black">{t.contactTitle}</div>
        <span className="text-sm font-bold text-[var(--muted)]">ترتيبك <span dir="ltr">| TARTEEBK</span></span>
      </div>
      <div className={`mt-4 grid grid-cols-1 ${stacked ? '' : 'lg:grid-cols-3'} gap-3`}>
        <span className={chip}>
          <span className="w-10 h-10 rounded-xl bg-[#1877F2] text-white flex items-center justify-center shrink-0"><Facebook className="w-5 h-5" /></span>
          <span className="[overflow-wrap:anywhere]">{t.facebookPage}</span>
        </span>
        <a href={WHATSAPP_URL} target="_blank" rel="noopener" className={chip}>
          <span className="w-10 h-10 rounded-xl bg-[#25D366] text-white flex items-center justify-center shrink-0"><MessageCircle className="w-5 h-5" /></span>
          <span className="min-w-0">
            <span className="block [overflow-wrap:anywhere]">{t.whatsappChannel}</span>
            <span className="block text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">{t.whatsappDesc}</span>
          </span>
        </a>
        <a href={INSTAPAY_URL} target="_blank" rel="noopener" className={chip}>
          <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white" style={{ background: TONE_BG.purple }}><CreditCard className="w-5 h-5" /></span>
          <span className="min-w-0">
            <span className="block [overflow-wrap:anywhere]">{t.instapay} InstaPay</span>
            <span className="block text-xs font-bold text-[var(--muted)] num" dir="ltr">{INSTAPAY_NUMBER}</span>
          </span>
        </a>
      </div>
    </footer>
  );
}

function InstaPayBox({ lang }: { lang: Lang }) {
  const t = T[lang];
  return (
    <section className={`${card} p-5 sm:p-6 border-2 border-[var(--purple)]/30`}>
      <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={CreditCard} tone="purple" size="sm" /> {t.instapayTitle}</h2>
      <div className="mt-4 grid sm:grid-cols-2 gap-3">
        <div className="bg-[var(--purple-soft)] rounded-2xl px-4 py-3.5">
          <div className="text-xs font-extrabold text-[var(--muted)] flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> {t.instapayNum}</div>
          <div className="mt-1 text-2xl font-black num" dir="ltr">{INSTAPAY_NUMBER}</div>
        </div>
        <a href={INSTAPAY_URL} target="_blank" rel="noopener"
          className="flex items-center justify-center gap-2.5 bg-[var(--purple)] text-white font-extrabold rounded-2xl px-5 py-3.5 hover:brightness-110 hover:-translate-y-0.5 hover:shadow-xl transition-all">
          <CreditCard className="w-5 h-5 shrink-0" /> {t.instapayLink}
        </a>
      </div>
      <p className="mt-3 text-sm font-semibold text-[var(--muted)] leading-7">{t.instapayNote}</p>
    </section>
  );
}

/* قائمة مميزات باقة: المفتوحة بصح والمقفولة بقفل + شروط الباقة */
function PlanFeaturesList({ lang, plan, showTerms = true }: { lang: Lang; plan: PlanId; showTerms?: boolean }) {
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const open = planOpenFeatures(plan, lang);
  const locked = planLockedFeatures(plan, lang);
  return (
    <div>
      <div className="text-sm font-black text-[var(--teal)] flex items-center gap-1.5">
        <LockOpen className="w-4 h-4" /> {L('المميزات المفتوحة في الباقة دي', 'Included in this plan')}
      </div>
      <ul className="mt-2.5 space-y-2">
        {open.map((f) => (
          <li key={f} className="flex gap-2.5 font-semibold text-sm leading-6 text-slate-700">
            <CheckCircle2 className="w-5 h-5 text-[var(--teal)] shrink-0" /><span className="[overflow-wrap:anywhere]">{f}</span>
          </li>
        ))}
      </ul>
      {locked.length > 0 && (
        <>
          <div className="mt-4 text-sm font-black text-[var(--muted)] flex items-center gap-1.5">
            <Lock className="w-4 h-4" /> {L('غير متاح في الباقة دي', 'Not included in this plan')}
          </div>
          <ul className="mt-2.5 space-y-2">
            {locked.map((f) => (
              <li key={f} className="flex gap-2.5 font-semibold text-sm leading-6 text-slate-400">
                <Lock className="w-5 h-5 shrink-0" />
                <span className="[overflow-wrap:anywhere]">{f} <span className="text-xs font-black text-[var(--gold)]">— {L('متاح في باقة أعلى', 'available in a higher plan')}</span></span>
              </li>
            ))}
          </ul>
        </>
      )}
      {showTerms && (
        <div className="mt-4 bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3.5">
          <div className="text-sm font-black flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-[var(--gold)]" /> {L('شروط الباقة', 'Plan terms')}</div>
          <ul className="mt-2 space-y-1.5">
            {planTerms(plan, lang).map((term) => (
              <li key={term} className="flex gap-2 text-[13px] font-semibold leading-6 text-slate-600">
                <span className="text-[var(--gold)] font-black shrink-0">•</span>
                <span className="[overflow-wrap:anywhere]">{term}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function PricingPlans({ lang, onChoose, currentPlan = null }: {
  lang: Lang; onChoose: (p: PlanId) => void; currentPlan?: PlanId | null;
}) {
  const t = T[lang];
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const tones: Record<PlanId, Tone> = { monthly: 'teal', quarterly: 'navy', semiannual: 'purple', yearly: 'gold' };
  const planCard = (p: PlanId) => {
    const highlight = p === 'yearly';
    const isCurrent = currentPlan === p;
    const isUpgrade = !!currentPlan && PLAN_RANK[p] > PLAN_RANK[currentPlan];
    return (
      <div key={p} className={`${card} p-6 relative flex flex-col ${highlight ? 'border-2 border-[var(--gold)] shadow-xl' : ''} ${isCurrent ? 'border-2 border-[var(--teal)] shadow-lg' : ''}`}>
        {highlight && (
          <span className="absolute -top-3.5 start-6 bg-[var(--gold)] text-[#0F172A] text-xs font-black rounded-full px-3.5 py-1.5 flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5" /> {t.mostPopular} — {L('كل الأدوات مفتوحة', 'all tools unlocked')}
          </span>
        )}
        {isCurrent && (
          <span className="absolute -top-3.5 end-6 bg-[var(--teal)] text-white text-xs font-black rounded-full px-3.5 py-1.5 flex items-center gap-1.5">
            <BadgeCheck className="w-3.5 h-3.5" /> {L('باقتك الحالية', 'Your current plan')}
          </span>
        )}
        <div className="flex items-center gap-3">
          <IconBadge icon={p === 'yearly' ? Crown : CalendarDays} tone={tones[p]} size="lg" />
          <div>
            <div className="font-black text-xl">{planLabel(lang, p)}</div>
            <div className="text-xs font-bold text-[var(--muted)]">{fmt(PLAN_DAYS[p])} {L('يوم', 'days')}</div>
          </div>
        </div>
        <div className="mt-4 flex items-end gap-2">
          <span className="text-5xl font-black num">{fmt(PLAN_AMOUNT[p])}</span>
          <span className="font-extrabold text-[var(--muted)] pb-1.5">{t.egp} {lang === 'ar' ? PLAN_META[p].perAr : PLAN_META[p].perEn}</span>
        </div>
        {isUpgrade && currentPlan && (
          <div className="mt-3 bg-[var(--gold-soft)] border border-[var(--gold)]/50 rounded-xl px-3.5 py-2.5 text-sm font-extrabold text-[#8A6A2B]">
            {L(`الترقية من باقتك الحالية بفرق السعر: ${fmt(Math.max(0, PLAN_AMOUNT[p] - PLAN_AMOUNT[currentPlan]))} جنيه`, `Upgrade from your current plan for the difference: ${fmt(Math.max(0, PLAN_AMOUNT[p] - PLAN_AMOUNT[currentPlan]))} EGP`)}
          </div>
        )}
        <div className="mt-5 flex-1"><PlanFeaturesList lang={lang} plan={p} /></div>
        <button onClick={() => onChoose(p)} disabled={isCurrent}
          className={`${highlight ? btnGold : btnTeal} mt-6 w-full disabled:opacity-50`}>
          <BadgeCheck className="w-5 h-5" /> {isCurrent ? L('دي باقتك الحالية', 'This is your current plan') : isUpgrade ? L('ترقية لهذه الباقة', 'Upgrade to this plan') : t.choosePlan}
        </button>
      </div>
    );
  };
  return (
    <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5 mt-6 items-stretch">
      {PLAN_ORDER.map(planCard)}
    </div>
  );
}

/* ===== صفحة الأسعار والاشتراكات عند الأدمن: تعديل الأسعار وإنستاباي ===== */
function AdminPricingSettings({ lang, onSaved }: { lang: Lang; onSaved: () => void }) {
  const t = T[lang];
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [recId, setRecId] = useState<string | null>(null);
  const [monthly, setMonthly] = useState(String(PLAN_AMOUNT.monthly));
  const [quarterly, setQuarterly] = useState(String(PLAN_AMOUNT.quarterly));
  const [semiannual, setSemiannual] = useState(String(PLAN_AMOUNT.semiannual));
  const [yearly, setYearly] = useState(String(PLAN_AMOUNT.yearly));
  const [featText, setFeatText] = useState<Record<PlanId, string>>(() => ({
    monthly: planOpenFeatures('monthly', 'ar').join('\n'), quarterly: planOpenFeatures('quarterly', 'ar').join('\n'),
    semiannual: planOpenFeatures('semiannual', 'ar').join('\n'), yearly: planOpenFeatures('yearly', 'ar').join('\n'),
  }));
  const [termsText, setTermsText] = useState<Record<PlanId, string>>(() => ({
    monthly: planTerms('monthly', 'ar').join('\n'), quarterly: planTerms('quarterly', 'ar').join('\n'),
    semiannual: planTerms('semiannual', 'ar').join('\n'), yearly: planTerms('yearly', 'ar').join('\n'),
  }));
  const [number, setNumber] = useState(INSTAPAY_NUMBER);
  const [url, setUrl] = useState(INSTAPAY_URL);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    loadPricingSettings().then((rec) => {
      if (!rec) return;
      setRecId(rec.id);
      setMonthly(String(PLAN_AMOUNT.monthly)); setQuarterly(String(PLAN_AMOUNT.quarterly));
      setSemiannual(String(PLAN_AMOUNT.semiannual)); setYearly(String(PLAN_AMOUNT.yearly));
      setFeatText({
        monthly: planOpenFeatures('monthly', 'ar').join('\n'), quarterly: planOpenFeatures('quarterly', 'ar').join('\n'),
        semiannual: planOpenFeatures('semiannual', 'ar').join('\n'), yearly: planOpenFeatures('yearly', 'ar').join('\n'),
      });
      setTermsText({
        monthly: planTerms('monthly', 'ar').join('\n'), quarterly: planTerms('quarterly', 'ar').join('\n'),
        semiannual: planTerms('semiannual', 'ar').join('\n'), yearly: planTerms('yearly', 'ar').join('\n'),
      });
      setNumber(INSTAPAY_NUMBER); setUrl(INSTAPAY_URL);
    }).catch(() => { /* القيم الحالية تفضل */ });
  }, []);
  async function save() {
    const m = Number(monthly), q = Number(quarterly), s6 = Number(semiannual), y = Number(yearly);
    setMsg(''); setErr('');
    if (!m || m <= 0 || !q || q <= 0 || !s6 || s6 <= 0 || !y || y <= 0) { setErr(L('اكتب أسعار الباقات الأربع صحيحة وأكبر من صفر.', 'Enter valid prices above zero for all four plans.')); return; }
    if (number.replace(/\D/g, '').length < 10) { setErr(L('اكتب رقم إنستاباي صحيح.', 'Enter a valid InstaPay number.')); return; }
    if (url.trim() && !/^https:\/\//i.test(url.trim())) { setErr(L('رابط التحويل لازم يبدأ بـ https://', 'The transfer link must start with https://')); return; }
    setBusy(true);
    try {
      const rec = await savePricingSettings(recId, {
        monthly: m, quarterly: q, semiannual: s6, yearly: y,
        instapayNumber: number.trim(), instapayUrl: url.trim(),
        planFeatures: featText, planTerms: termsText,
        updatedAt: new Date().toISOString(),
      });
      setRecId(rec.id);
      await logActivity({ actor: ADMIN_USERNAME, username: ADMIN_USERNAME, name: L('الأدمن العام', 'General admin'), action: 'pricing_update', details: `تعديل الأسعار والمميزات والشروط: شهري ${m}، 3 أشهر ${q}، 6 أشهر ${s6}، سنوي ${y} جنيه، رقم إنستاباي ${number.trim()}` });
      setMsg(L(`تم الحفظ — أسعار الباقات الأربع (${m} / ${q} / ${s6} / ${y}) والمميزات والشروط ورقم إنستاباي هيظهروا للمستخدمين في التسجيل وصفحة الأسعار فورا.`, `Saved — all four plan prices (${m} / ${q} / ${s6} / ${y}), features, terms and the InstaPay number now show to users in registration and pricing.`));
      onSaved();
    } catch { setErr(t.saveError); }
    finally { setBusy(false); }
  }
  const inputCls = 'w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white';
  const labelCls = 'block text-sm font-extrabold text-[var(--muted)] mb-1.5';
  return (
    <section className={`${card} p-5 sm:p-6 border-2 border-[var(--gold)]/60`}>
      <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Settings} tone="gold" size="sm" /> {L('تعديل الأسعار وبيانات إنستاباي', 'Edit prices & InstaPay details')}</h2>
      <p className="mt-2 text-sm font-semibold text-[var(--muted)] leading-6">{L('أي تعديل هنا بيتحفظ ويظهر للمستخدمين في صفحة التسجيل واختيار الخطة والدفع بإنستاباي.', 'Any change here is saved and shown to users in registration, plan choice, and InstaPay payment.')}</p>
      <div className="mt-4 grid sm:grid-cols-2 gap-3.5">
        <label className="block"><span className={labelCls}>{L('سعر الباقة الشهرية (جنيه)', 'Monthly price (EGP)')} *</span>
          <input value={monthly} onChange={(e) => setMonthly(e.target.value)} inputMode="numeric" dir="ltr" className={`${inputCls} text-left`} /></label>
        <label className="block"><span className={labelCls}>{L('سعر باقة 3 أشهر (جنيه)', '3-month price (EGP)')} *</span>
          <input value={quarterly} onChange={(e) => setQuarterly(e.target.value)} inputMode="numeric" dir="ltr" className={`${inputCls} text-left`} /></label>
        <label className="block"><span className={labelCls}>{L('سعر باقة 6 أشهر (جنيه)', '6-month price (EGP)')} *</span>
          <input value={semiannual} onChange={(e) => setSemiannual(e.target.value)} inputMode="numeric" dir="ltr" className={`${inputCls} text-left`} /></label>
        <label className="block"><span className={labelCls}>{L('سعر الباقة السنوية (جنيه)', 'Yearly price (EGP)')} *</span>
          <input value={yearly} onChange={(e) => setYearly(e.target.value)} inputMode="numeric" dir="ltr" className={`${inputCls} text-left`} /></label>
        <label className="block"><span className={labelCls}>{L('رقم إنستاباي للتحويل', 'InstaPay transfer number')} *</span>
          <input value={number} onChange={(e) => setNumber(e.target.value)} inputMode="tel" dir="ltr" className={`${inputCls} text-left`} /></label>
        <label className="block"><span className={labelCls}>{L('رابط التحويل المباشر', 'Direct transfer link')}</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} dir="ltr" placeholder="https://…" className={`${inputCls} text-left`} /></label>
      </div>
      {err && <div className="mt-4 flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-800 rounded-2xl px-4 py-3 font-semibold text-sm"><AlertTriangle className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{err}</span></div>}
      {msg && <div className="mt-4 flex items-start gap-2.5 bg-[var(--teal-soft)] border border-[var(--teal)]/30 text-[var(--teal)] rounded-2xl px-4 py-3 font-semibold text-sm"><CheckCircle2 className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{msg}</span></div>}
      <button onClick={() => void save()} disabled={busy} className={`${btnGold} mt-5`}>
        <Save className="w-5 h-5" /> {busy ? t.sending : L('حفظ الأسعار وبيانات إنستاباي', 'Save prices & InstaPay details')}
      </button>
    </section>
  );
}

/* ===== صفحة حسابي والاشتراك عند الأدمن ===== */
function AdminAccount({ lang, subscribers }: { lang: Lang; subscribers: SubRecord[] }) {
  const t = T[lang];
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const pending = subscribers.filter((s) => effStatus(s.value) === 'pending').length;
  const active = subscribers.filter((s) => effStatus(s.value) === 'active').length;
  return (
    <div className="mt-6 space-y-6">
      <section className="rounded-[20px] overflow-hidden border border-[var(--line)] shadow-lg">
        <div className="px-5 sm:px-7 py-6 flex flex-wrap items-center gap-5" style={{ background: 'linear-gradient(120deg,#082F49 0%,#0B4A5E 55%,#0E7C86 100%)' }}>
          <span className="bg-white rounded-2xl px-4 py-2 shadow"><BrandLogo className="w-28 sm:w-36" /></span>
          <div className="min-w-0 text-white">
            <div className="font-black text-xl sm:text-2xl flex items-center gap-2.5"><Crown className="w-7 h-7 text-[var(--gold)] shrink-0" /> {L('حساب الأدمن العام — Accordix', 'General admin account — Accordix')}</div>
            <div className="mt-1 font-bold text-white/85 [overflow-wrap:anywhere]" dir="ltr">{ADMIN_USERNAME}</div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-black">
              <span className="bg-[var(--gold)] text-[#0F172A] rounded-lg px-3 py-1.5">{L('مسئول النظام والمشتركين', 'System & subscribers owner')}</span>
              <span className="bg-white/15 text-white rounded-lg px-3 py-1.5">{L('تحت التسوية', 'Under review')}: {fmt(pending)}</span>
              <span className="bg-white/15 text-white rounded-lg px-3 py-1.5">{L('مشتركين نشطين', 'Active subscribers')}: {fmt(active)}</span>
            </div>
          </div>
        </div>
      </section>
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={Users} label={L('إجمالي المستخدمين', 'Total users')} value={fmt(subscribers.length)} tone="navy" />
        <Kpi icon={UserCheck} label={L('مشتركين نشطين', 'Active subscribers')} value={fmt(active)} tone="teal" />
        <Kpi icon={Clock} label={L('تحت التسوية', 'Under review')} value={fmt(pending)} tone="gold" />
        <Kpi icon={Wallet} label={L('الأسعار الحالية', 'Current prices')} value={`${fmt(PLAN_AMOUNT.monthly)} / ${fmt(PLAN_AMOUNT.yearly)}`} sub={L('شهري / سنوي بالجنيه', 'monthly / yearly EGP')} tone="purple" />
      </section>
      <section className={`${card} p-5 sm:p-6`}>
        <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={AtSign} tone="teal" size="sm" /> {L('بيانات حساب الأدمن', 'Admin account details')}</h2>
        <dl className="mt-4 grid sm:grid-cols-2 gap-3.5 text-sm">
          <div className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3.5">
            <dt className="font-extrabold text-[var(--muted)]">{L('اليوزر نيم / الإيميل', 'Username / email')}</dt>
            <dd className="mt-1 font-black [overflow-wrap:anywhere]" dir="ltr">{ADMIN_USERNAME}</dd>
          </div>
          <div className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3.5">
            <dt className="font-extrabold text-[var(--muted)]">{L('الدور', 'Role')}</dt>
            <dd className="mt-1 font-black">{L('الأدمن العام — الأسعار والاشتراكات، حسابي والاشتراك، إدارة النظام والمشتركين فقط', 'General admin — pricing, my account, and system admin only')}</dd>
          </div>
          <div className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3.5">
            <dt className="font-extrabold text-[var(--muted)]">{t.instapayNum}</dt>
            <dd className="mt-1 font-black num" dir="ltr">{INSTAPAY_NUMBER}</dd>
          </div>
          <div className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3.5">
            <dt className="font-extrabold text-[var(--muted)]">{L('حالة الاشتراك', 'Subscription status')}</dt>
            <dd className="mt-1 font-black">{L('حساب إدارة — بدون اشتراك مدفوع', 'Admin account — no paid subscription')}</dd>
          </div>
        </dl>
        <div className="mt-4 flex items-start gap-2.5 bg-[var(--gold-soft)] border border-[var(--gold)]/50 rounded-2xl px-4 py-3 font-semibold text-sm text-[#8A6A2B]">
          <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="[overflow-wrap:anywhere]">{t.sharedNote} {L('عشان كده مفيش تغيير كلمة سر محمية هنا، وكلمات سر المشتركين لا تُعرض ولا تُحفظ كنص مكشوف.', 'That is why there is no protected password change here, and subscriber passwords are never shown or stored in plain text.')}</span>
        </div>
      </section>
    </div>
  );
}

/* ===== إرسال مشكلة / طلب دعم من المستخدم العادي للأدمن ===== */
function SupportForm({ lang, currentSub }: { lang: Lang; currentSub: SubRecord | null }) {
  const t = T[lang];
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [name, setName] = useState(currentSub?.value.name || '');
  const [username, setUsername] = useState(currentSub?.value.username || '');
  const [mobile, setMobile] = useState(currentSub?.value.mobile || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [mine, setMine] = useState<SupportRecord[]>([]);
  async function loadMine(u: string) {
    try {
      const all = await listSupportTickets();
      setMine(all.filter((x) => x.value.username.toLowerCase() === u.trim().toLowerCase())
        .sort((a, b) => String(b.value.createdAt).localeCompare(String(a.value.createdAt))));
    } catch { /* القائمة تفضل */ }
  }
  useEffect(() => { if (currentSub) void loadMine(currentSub.value.username); }, []); // eslint-disable-line
  async function submit() {
    setMsg(''); setErr('');
    if (!name.trim() || !username.trim() || !subject.trim() || !message.trim()) { setErr(L('املأ الاسم واليوزر نيم وموضوع المشكلة وشرحها.', 'Fill in name, username, subject, and description.')); return; }
    setBusy(true);
    const now = new Date().toISOString();
    try {
      await createSupportTicket({
        name: name.trim(), username: username.trim(), mobile: mobile.trim(),
        subject: subject.trim(), message: message.trim(),
        status: 'open', reply: '', createdAt: now, updatedAt: now,
      });
      await logActivity({ actor: username.trim(), username: username.trim(), name: name.trim(), action: 'support_request', details: `مشكلة / طلب دعم — ${subject.trim()}: ${message.trim().slice(0, 300)}` });
      setMsg(L('تم إرسال مشكلتك لإدارة النظام — هتظهر فورا في صفحة إدارة النظام والمشتركين عند الأدمن، ورده هيظهر هنا تحت طلباتك.', 'Your issue was sent to the system admin — it appears immediately in the admin page, and the reply will show under your requests here.'));
      setSubject(''); setMessage('');
      await loadMine(username);
    } catch { setErr(t.saveError); }
    finally { setBusy(false); }
  }
  const inputCls = 'w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white';
  const labelCls = 'block text-sm font-extrabold text-[var(--muted)] mb-1.5';
  const statusLabel = (s: TicketStatus) => s === 'open' ? L('جديدة — بانتظار الأدمن', 'New — waiting for admin') : s === 'answered' ? L('تم الرد', 'Answered') : L('اتحلت', 'Resolved');
  return (
    <div className="mt-6 space-y-6">
      <section className={`${card} p-5 sm:p-6 border-2 border-[var(--teal)]/40`}>
        <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={MessageCircle} tone="teal" size="sm" /> {L('ابعت مشكلتك أو طلبك لإدارة النظام', 'Send your issue or request to the system admin')}</h2>
        <p className="mt-2 text-sm font-semibold text-[var(--muted)] leading-6">{L('اكتب المشكلة اللي واجهتك في التحويل أو الاشتراك أو استخدام النظام، وهتوصل فورا لصفحة الأدمن المنفصلة.', 'Describe the problem you faced with payment, subscription, or using the system — it reaches the separate admin page immediately.')}</p>
        <div className="mt-4 grid sm:grid-cols-3 gap-3.5">
          <label className="block"><span className={labelCls}>{t.fullName} *</span>
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} /></label>
          <label className="block"><span className={labelCls}>{L('اليوزر نيم أو الإيميل', 'Username or email')} *</span>
            <input value={username} onChange={(e) => setUsername(e.target.value)} dir="ltr" className={`${inputCls} text-left`} /></label>
          <label className="block"><span className={labelCls}>{t.mobile}</span>
            <input value={mobile} onChange={(e) => setMobile(e.target.value)} dir="ltr" inputMode="tel" className={`${inputCls} text-left`} /></label>
          <label className="block sm:col-span-3"><span className={labelCls}>{L('موضوع المشكلة', 'Issue subject')} *</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={L('مثال: حولت إنستاباي ولسه تحت التسوية', 'e.g. I paid via InstaPay and still under review')} className={inputCls} /></label>
          <label className="block sm:col-span-3"><span className={labelCls}>{L('شرح المشكلة', 'Describe the issue')} *</span>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} className={`${inputCls} resize-y`} /></label>
        </div>
        {err && <div className="mt-4 flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-800 rounded-2xl px-4 py-3 font-semibold text-sm"><AlertTriangle className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{err}</span></div>}
        {msg && <div className="mt-4 flex items-start gap-2.5 bg-[var(--teal-soft)] border border-[var(--teal)]/30 text-[var(--teal)] rounded-2xl px-4 py-3 font-semibold text-sm"><CheckCircle2 className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{msg}</span></div>}
        <button onClick={() => void submit()} disabled={busy} className={`${btnTeal} mt-5`}>
          <Send className="w-5 h-5" /> {busy ? t.sending : L('إرسال المشكلة للأدمن', 'Send issue to admin')}
        </button>
      </section>
      {mine.length > 0 && (
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={History} tone="gold" size="sm" /> {L('طلباتي السابقة وردود الأدمن', 'My previous requests & admin replies')}</h2>
          <ul className="mt-4 space-y-3">
            {mine.map((x) => (
              <li key={x.id} className="border border-[var(--line)] rounded-2xl px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-black [overflow-wrap:anywhere]">{x.value.subject}</span>
                  <span className={`text-xs font-extrabold rounded-lg px-2.5 py-1 ${x.value.status === 'resolved' ? 'bg-[var(--teal-soft)] text-[var(--teal)]' : x.value.status === 'answered' ? 'bg-[var(--purple-soft)] text-[var(--purple)]' : 'bg-[var(--gold-soft)] text-[#8A6A2B]'}`}>{statusLabel(x.value.status)}</span>
                  <span className="text-xs font-bold text-[var(--muted)] num">{fmtDT(x.value.createdAt)}</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-slate-600 leading-6 [overflow-wrap:anywhere]">{x.value.message}</p>
                {x.value.reply && (
                  <p className="mt-2 bg-[var(--teal-soft)] rounded-xl px-3.5 py-2.5 text-sm font-bold text-[var(--teal)] leading-6 [overflow-wrap:anywhere]">
                    {L('رد إدارة النظام', 'Admin reply')}: {x.value.reply}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function WelcomeScreen({ lang, onLang, onEnter }: {
  lang: Lang; onLang: (l: Lang) => void; onEnter: () => void;
}) {
  const t = T[lang];
  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(160deg,#082F49 0%,#0B4A5E 45%,#0E7C86 100%)' }}>
      <div className="flex items-center justify-between gap-3 px-4 sm:px-8 py-4">
        <span className="text-white/90 font-black text-sm">ترتيبك <span dir="ltr">| TARTEEBK</span></span>
        <button onClick={() => onLang(lang === 'ar' ? 'en' : 'ar')}
          className="flex items-center gap-2 bg-white/15 text-white font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-white/25 transition-all">
          <Languages className="w-4 h-4" /> {t.langBtn}
        </button>
      </div>
      <div className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-xl bg-white rounded-[26px] shadow-2xl px-6 sm:px-10 py-8 text-center border-t-8 border-[var(--gold)]">
          <div className="flex justify-center"><BrandLogo className="w-60 sm:w-80" /></div>
          <h1 className="mt-2 text-[clamp(1.5rem,4.5vw,2.2rem)] font-black leading-tight text-[var(--navy)]">{t.welcomeTitle}</h1>
          <p className="mt-2 font-semibold text-[var(--muted)] leading-7">{t.welcomeSub}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5 text-sm font-black">
            <span className="bg-[var(--teal-soft)] text-[var(--teal)] rounded-xl px-4 py-2 num">{t.monthly}: {fmt(PLAN_AMOUNT.monthly)} {t.egp}</span>
            <span className="bg-[var(--gold-soft)] text-[#8A6A2B] rounded-xl px-4 py-2 num">{t.yearly}: {fmt(PLAN_AMOUNT.yearly)} {t.egp}</span>
          </div>
          <div className="mt-5 flex items-start gap-2.5 bg-[var(--gold-soft)] border-2 border-[var(--gold)]/50 rounded-2xl px-4 py-3 font-semibold text-sm text-[#8A6A2B] text-start">
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
            <span className="[overflow-wrap:anywhere]">
              {lang === 'ar'
                ? 'دوس «دخول النظام» وهنسألك: هل أنت مشترك؟ لو مشترك سجل دخولك باليوزر نيم أو الإيميل عشان نتأكد من حالة اشتراكك، ولو لا سجل حساب جديد واختار خطتك. ملحوظة: النسخة دي مشتركة وبدون كلمة سر محمية، فأي حد معاه رابط التطبيق يقدر يفتحه ويشوف البيانات ويعدّلها. شاشة البداية دي بتظهر كل مرة تفتح الموقع أو تعمل تحديث، ومفيش جلسة محفوظة.'
                : 'Tap “Enter the system” and we will ask: are you a subscriber? If yes, sign in with your username or email so we can check your subscription status; if not, register a new account and choose your plan. Note: this version is shared with no protected password, so anyone with the app link can open it, view the data, and change it. This start screen appears every time you open or refresh the site, and no session is saved.'}
            </span>
          </div>
          <div className="mt-6">
            <button onClick={onEnter} className={`${btnPrimary} w-full text-xl py-5`}>
              <LogIn className="w-7 h-7" /> {t.enter}
            </button>
          </div>
          <div className="mt-6 text-start"><ContactFooter lang={lang} stacked /></div>
        </div>
      </div>
    </div>
  );
}

/* ================= تدفق الدخول والتسجيل =================
   دخول النظام ← هل أنت مشترك؟ ← نعم: تسجيل الدخول / لا: تسجيل حساب جديد.
   النسخة مشتركة وبدون كلمة سر محمية، فالتحقق باليوزر نيم أو الإيميل لحالة
   الاشتراك فقط، ومفيش جلسة محفوظة: كل فتح أو تحديث يبدأ من شاشة البداية. */
type AuthView = 'welcome' | 'question' | 'login' | 'register' | 'forgot' | 'welcomeMsg';

function AuthFlow({ view, lang, onLang, subscribers, reload, initialPlan, remembered, onRemember, onView, onEnterSystem }: {
  view: AuthView; lang: Lang; onLang: (l: Lang) => void;
  subscribers: SubRecord[]; reload: () => Promise<void>; initialPlan: PlanId;
  remembered: string; onRemember: (u: string | null) => void;
  onView: (v: AuthView) => void; onEnterSystem: (rec: SubRecord | null, role?: 'admin' | 'user') => void;
}) {
  const t = T[lang];
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const inputCls = 'w-full border border-[var(--line)] rounded-xl px-3.5 py-3.5 font-semibold outline-none focus:border-[var(--teal)] bg-white';
  const labelCls = 'block text-sm font-extrabold text-[var(--muted)] mb-1.5 text-start';
  const backIcon = lang === 'en' ? 'w-5 h-5 -scale-x-100' : 'w-5 h-5';

  /* تسجيل الدخول */
  const [loginUser, setLoginUser] = useState(remembered);
  const [remember, setRemember] = useState(!!remembered);
  const [loginErr, setLoginErr] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [foundRec, setFoundRec] = useState<SubRecord | null>(null);
  const [welcomeRec, setWelcomeRec] = useState<SubRecord | null>(null);
  const [welcomeAdmin, setWelcomeAdmin] = useState(false);
  useEffect(() => {
    if (view === 'login' && remembered && !loginUser) { setLoginUser(remembered); setRemember(true); }
  }, [view, remembered]); // eslint-disable-line

  /* تسجيل حساب جديد */
  const [regStep, setRegStep] = useState<1 | 2>(1);
  const [regName, setRegName] = useState('');
  const [regUser, setRegUser] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regPlan, setRegPlan] = useState<PlanId>(initialPlan);
  const [regAccount, setRegAccount] = useState('');
  const [regRef, setRegRef] = useState('');
  const [regErr, setRegErr] = useState('');
  const [regBusy, setRegBusy] = useState(false);
  const [regDone, setRegDone] = useState(false);
  useEffect(() => { setRegPlan(initialPlan); }, [initialPlan]);

  /* نسيت كلمة السر */
  const [forgotUser, setForgotUser] = useState('');
  const [forgotMobile, setForgotMobile] = useState('');
  const [forgotErr, setForgotErr] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotDone, setForgotDone] = useState(false);

  async function freshList(): Promise<{ list: SubRecord[]; fetched: boolean }> {
    try { return { list: await listSubscribers(), fetched: true }; }
    catch { return { list: subscribers, fetched: false }; }
  }
  function findAccount(list: SubRecord[], id: string): SubRecord | null {
    const q = id.trim().toLowerCase();
    const digits = id.replace(/\D/g, '');
    return list.find((s) => s.value.username.toLowerCase() === q
      || (digits.length >= 10 && s.value.mobile.replace(/\D/g, '') === digits)) || null;
  }
  function blockedMsg(rec: SubRecord): string {
    const st = effStatus(rec.value);
    const left = daysLeft(rec.value.endDate);
    if (st === 'pending') return L(`حسابك «${rec.value.name}» لسه تحت التسوية قيد المراجعة — مش هتقدر تدخل لحد ما إدارة النظام تقبل طلب التفعيل. تابع حالتك من هنا أو تواصل معنا.`, `Your account “${rec.value.name}” is still under review — you cannot enter until the system admin approves your activation request.`);
    if (st === 'suspended') return L(`حسابك «${rec.value.name}» موقوف مؤقتا — الدخول مرفوض. تواصل معنا لإعادة التفعيل.`, `Your account “${rec.value.name}” is temporarily suspended — entry refused. Contact us to reactivate.`);
    if (st === 'disabled') return L(`حسابك «${rec.value.name}» معطّل — الدخول مرفوض. تواصل معنا من روابط التواصل.`, `Your account “${rec.value.name}” is disabled — entry refused. Contact us via the contact links.`);
    if (st === 'rejected') return L(`طلب اشتراكك «${rec.value.name}» اترفض${rec.value.rejectReason ? `: ${rec.value.rejectReason}` : ''} — الدخول مرفوض. سجل طلب جديد أو تواصل معنا.`, `Your subscription request “${rec.value.name}” was rejected${rec.value.rejectReason ? `: ${rec.value.rejectReason}` : ''} — entry refused.`);
    if (st === 'expired') return L(`اشتراكك «${rec.value.name}» منتهي${left !== null ? ` من ${fmt(-left)} يوم` : ''} (انتهى في ${rec.value.endDate || '—'}) — الدخول مرفوض. جدّد اشتراكك من تسجيل حساب جديد بنفس اليوزر نيم أو تواصل معنا.`, `Your subscription “${rec.value.name}” has expired (ended ${rec.value.endDate || '—'}) — entry refused. Renew to continue.`);
    return '';
  }

  async function submitLogin() {
    setLoginErr(''); setFoundRec(null);
    if (!loginUser.trim()) { setLoginErr(L('اكتب اليوزر نيم أو الإيميل اللي سجلت بيه.', 'Enter the username or email you registered with.')); return; }
    /* فصل كامل: يوزر الأدمن العام يدخل مساحة الأدمن فقط (3 أدوات)، وأي يوزر تاني يدخل نظام المستخدمين */
    if (loginUser.trim().toLowerCase() === ADMIN_USERNAME) {
      onRemember(remember ? loginUser.trim() : null);
      void logActivity({ actor: ADMIN_USERNAME, username: ADMIN_USERNAME, name: L('الأدمن العام', 'General admin'), action: 'login_success', details: 'دخول الأدمن العام لمساحة إدارة النظام والمشتركين' });
      setWelcomeRec(null); setWelcomeAdmin(true);
      onView('welcomeMsg');
      return;
    }
    setWelcomeAdmin(false);
    setLoginBusy(true);
    try {
      const { list, fetched } = await freshList();
      if (!fetched && !list.length) {
        setLoginErr(L('تعذر الاتصال ببيانات المشتركين دلوقتي — راجع اتصالك وحاول تاني.', 'Could not reach subscriber data right now — check your connection and try again.'));
        return;
      }
      const rec = findAccount(list, loginUser);
      if (!rec) {
        void logActivity({ actor: loginUser.trim(), username: loginUser.trim(), name: '', action: 'login_failed', details: `محاولة دخول فاشلة — مفيش حساب باليوزر نيم أو الإيميل «${loginUser.trim()}»` });
        setLoginErr(L('بيانات الدخول غير صحيحة — مفيش حساب باليوزر نيم أو الإيميل ده. راجع البيانات وحاول تاني، أو لو لست مشتركا سجل جديد.', 'Incorrect sign-in details — no account with this username or email. Check your details, or register if you are not a subscriber.'));
        return;
      }
      if (effStatus(rec.value) !== 'active') {
        setFoundRec(rec);
        void logActivity({ actor: rec.value.username, username: rec.value.username, name: rec.value.name, action: 'login_failed', details: `محاولة دخول مرفوضة — حالة الحساب: ${T.ar.statusLabels[effStatus(rec.value)]}` });
        setLoginErr(blockedMsg(rec));
        return;
      }
      onRemember(remember ? loginUser.trim() : null);
      void logActivity({ actor: rec.value.username, username: rec.value.username, name: rec.value.name, action: 'login_success', details: `دخول ناجح — ${rec.value.name} (@${rec.value.username})، ${planLabel('ar', rec.value.plan)}`, plan: rec.value.plan });
      setWelcomeRec(rec);
      onView('welcomeMsg');
    } finally { setLoginBusy(false); }
  }

  async function submitRegisterStep1() {
    setRegErr('');
    if (!regName.trim() || !regUser.trim() || !regMobile.trim()) { setRegErr(L('كل الخانات مطلوبة: الاسم بالكامل واليوزر نيم أو الإيميل ورقم الموبايل.', 'All fields are required: full name, username or email, and mobile number.')); return; }
    if (!/^([A-Za-z0-9._-]{3,}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(regUser.trim())) { setRegErr(t.badUsername); return; }
    if (regUser.trim().toLowerCase() === ADMIN_USERNAME) { setRegErr(L('اليوزر نيم ده محجوز لحساب الأدمن العام — اختار يوزر نيم تاني لحسابك.', 'This username is reserved for the general admin account — choose another username.')); return; }
    if (regMobile.replace(/\D/g, '').length < 10) { setRegErr(t.badMobile); return; }
    setRegBusy(true);
    try {
      const { list } = await freshList();
      if (list.some((s) => s.value.username.toLowerCase() === regUser.trim().toLowerCase())) {
        setRegErr(L('اليوزر نيم أو الإيميل ده مستخدم قبل كده — لو ده حسابك سجل الدخول، أو اختار يوزر نيم تاني.', 'This username or email is already used — sign in if it is your account, or choose another username.'));
        return;
      }
      if (!regAccount.trim()) setRegAccount(regName.trim());
      setRegStep(2);
    } finally { setRegBusy(false); }
  }

  async function submitRegister() {
    setRegErr('');
    if (!regMobile.trim() || !regAccount.trim() || !regRef.trim()) { setRegErr(L('كل الخانات مطلوبة في خطوة الدفع: رقم الموبايل واسم الحساب ومرجع التحويل.', 'All payment-step fields are required: mobile number, account name, and transfer reference.')); return; }
    if (regMobile.replace(/\D/g, '').length < 10) { setRegErr(t.badMobile); return; }
    setRegBusy(true);
    const now = new Date().toISOString();
    try {
      const { list } = await freshList();
      if (list.some((s) => s.value.username.toLowerCase() === regUser.trim().toLowerCase())) {
        setRegErr(L('اليوزر نيم أو الإيميل ده مستخدم قبل كده — سجل الدخول أو اختار غيره.', 'This username or email is already used — sign in or choose another.'));
        setRegStep(1);
        return;
      }
      const value: SubValue = {
        name: regName.trim(), username: regUser.trim(), mobile: regMobile.trim(),
        accountName: regAccount.trim(), plan: regPlan, amount: PLAN_AMOUNT[regPlan],
        status: 'pending', transferRef: regRef.trim(),
        startDate: '', endDate: '', paidTotal: 0,
        createdAt: now, updatedAt: now, lastRequestAt: now, decidedAt: '', rejectReason: '', passwordResetAt: '',
      };
      await createSubscriber(value, `sub-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
      try {
        await createSubRequest({
          username: value.username, name: value.name, mobile: value.mobile,
          accountName: value.accountName, plan: regPlan, amount: PLAN_AMOUNT[regPlan],
          transferRef: value.transferRef, status: 'pending', requestedAt: now,
          decidedAt: '', rejectReason: '', startDate: '', endDate: '',
        }, `req-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
      } catch { /* الطلب الأساسي اتحفظ في حساب المشترك */ }
      await logActivity({ actor: value.username, username: value.username, name: value.name, action: 'register', details: `تسجيل حساب جديد — ${value.name} (@${value.username})`, plan: regPlan });
      await logActivity({
        actor: value.username, username: value.username, name: value.name, action: 'request',
        details: `إرسال طلب اشتراك — ${planLabel('ar', regPlan)} بقيمة ${PLAN_AMOUNT[regPlan]} جنيه، مرجع إنستاباي: ${value.transferRef} — تحت التسوية`,
        amount: PLAN_AMOUNT[regPlan], plan: regPlan,
      });
      await reload();
      setRegDone(true);
    } catch { setRegErr(t.saveError); }
    finally { setRegBusy(false); }
  }

  async function submitForgot() {
    setForgotErr('');
    if (!forgotUser.trim() || !forgotMobile.trim()) { setForgotErr(L('اكتب اليوزر نيم أو الإيميل ورقم الموبايل اللي سجلت بيهم.', 'Enter the username or email and mobile number you registered with.')); return; }
    if (forgotMobile.replace(/\D/g, '').length < 10) { setForgotErr(t.badMobile); return; }
    setForgotBusy(true);
    try {
      const { list, fetched } = await freshList();
      if (!fetched && !list.length) { setForgotErr(L('تعذر الاتصال ببيانات المشتركين دلوقتي — حاول تاني.', 'Could not reach subscriber data right now — try again.')); return; }
      const rec = findAccount(list, forgotUser);
      if (!rec) { setForgotErr(L('مفيش حساب باليوزر نيم أو الإيميل ده — راجع البيانات أو سجل جديد.', 'No account with this username or email — check your details or register.')); return; }
      if (rec.value.mobile.replace(/\D/g, '') !== forgotMobile.replace(/\D/g, '')) {
        setForgotErr(L('رقم الموبايل مش مطابق لرقم الموبايل المسجل على الحساب ده.', 'This mobile number does not match the one registered on this account.'));
        return;
      }
      const sent = await logActivity({
        actor: rec.value.username, username: rec.value.username, name: rec.value.name, action: 'forgot_request',
        details: `طلب نسيت كلمة السر — ${rec.value.name} (@${rec.value.username})، موبايل ${rec.value.mobile} — بانتظار رد إدارة النظام`,
        plan: rec.value.plan,
      });
      if (!sent) { setForgotErr(t.saveError); return; }
      setForgotDone(true);
    } finally { setForgotBusy(false); }
  }

  const errBox = (msg: string) => msg ? (
    <div className="mt-4 flex items-start gap-2.5 bg-[var(--rose-soft)] border-2 border-[var(--rose)]/40 text-[var(--rose)] rounded-2xl px-4 py-3 font-bold text-sm text-start">
      <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" /><span className="[overflow-wrap:anywhere]">{msg}</span>
    </div>
  ) : null;
  const sharedNote = (
    <div className="mt-5 flex items-start gap-2.5 bg-[var(--gold-soft)] border border-[var(--gold)]/50 rounded-2xl px-4 py-3 font-semibold text-sm text-[#8A6A2B] text-start">
      <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
      <span className="[overflow-wrap:anywhere]">{L('النسخة دي مشتركة وبدون كلمة سر محمية، فمفيش خانة باسورد: التحقق هنا باليوزر نيم أو الإيميل لحالة اشتراكك فقط، وأي حد معاه رابط التطبيق يقدر يفتحه ويشوف البيانات ويعدّلها.', 'This version is shared with no protected password, so there is no password field: this check uses your username or email for your subscription status only, and anyone with the app link can open it, view the data, and change it.')}</span>
    </div>
  );
  const shell = (title: string, sub: string, icon: React.ElementType, tone: Tone, children: React.ReactNode) => (
    <div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(160deg,#082F49 0%,#0B4A5E 45%,#0E7C86 100%)' }}>
      <div className="flex items-center justify-between gap-3 px-4 sm:px-8 py-4">
        <span className="text-white/90 font-black text-sm">ترتيبك <span dir="ltr">| TARTEEBK</span></span>
        <button onClick={() => onLang(lang === 'ar' ? 'en' : 'ar')}
          className="flex items-center gap-2 bg-white/15 text-white font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-white/25 transition-all">
          <Languages className="w-4 h-4" /> {t.langBtn}
        </button>
      </div>
      <div className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-xl bg-white rounded-[26px] shadow-2xl px-6 sm:px-10 py-8 text-center border-t-8 border-[var(--gold)]">
          <div className="flex justify-center"><BrandLogo className="w-60 sm:w-80" /></div>
          <div className="mt-3 flex items-center justify-center gap-3">
            <IconBadge icon={icon} tone={tone} />
            <h1 className="text-[clamp(1.5rem,4.5vw,2.2rem)] font-black leading-tight text-[var(--navy)] [overflow-wrap:anywhere]">{title}</h1>
          </div>
          {sub && <p className="mt-2 font-semibold text-[var(--muted)] leading-7">{sub}</p>}
          {children}
        </div>
      </div>
    </div>
  );

  if (view === 'question') {
    return shell(
      L('هل أنت مشترك؟', 'Are you a subscriber?'),
      L('لو عندك حساب واشتراك في ترتيبك دوس «نعم أنا مشترك» وسجل دخولك، ولو أول مرة دوس «لا لست مشتركا» وسجل حساب جديد.', 'If you already have a Tarteebk account and subscription, tap “Yes, I am a subscriber” to sign in. If this is your first time, tap “No, I am not a subscriber” to register.'),
      LogIn, 'navy',
      <>
        <div className="mt-7 space-y-3.5">
          <button onClick={() => { setLoginErr(''); onView('login'); }} className={`${btnTeal} w-full text-xl py-5`}>
            <UserCheck className="w-7 h-7 shrink-0" /> {L('نعم أنا مشترك', 'Yes, I am a subscriber')}
          </button>
          <button onClick={() => { setRegErr(''); setRegDone(false); setRegStep(1); onView('register'); }} className={`${btnGold} w-full text-xl py-5`}>
            <UserX className="w-7 h-7 shrink-0" /> {L('لا لست مشتركا', 'No, I am not a subscriber')}
          </button>
        </div>
        <button onClick={() => onView('welcome')} className={`${btnGhost} mt-5 w-full`}>
          <ArrowRight className={backIcon} /> {L('رجوع لشاشة البداية', 'Back to start screen')}
        </button>
        {sharedNote}
        <div className="mt-6 text-start"><ContactFooter lang={lang} stacked /></div>
      </>,
    );
  }

  if (view === 'login') {
    return shell(
      L('تسجيل الدخول', 'Sign in'),
      L('اكتب اليوزر نيم أو الإيميل اللي سجلت بيه عشان نتأكد إن اشتراكك نشط.', 'Enter the username or email you registered with so we can confirm your subscription is active.'),
      LogIn, 'teal',
      <>
        <div className="mt-6 text-start">
          <label className="block"><span className={labelCls}>{L('اليوزر نيم أو الإيميل', 'Username or email')} *</span>
            <span className="relative block">
              <AtSign className="w-5 h-5 absolute start-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input value={loginUser} onChange={(e) => setLoginUser(e.target.value)} dir="ltr" autoComplete="username"
                onKeyDown={(e) => { if (e.key === 'Enter' && !loginBusy) void submitLogin(); }}
                placeholder="username / name@example.com" className={`${inputCls} ps-10 text-left`} />
            </span></label>
          <label className="mt-4 flex items-center gap-2.5 font-extrabold text-sm cursor-pointer">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
              className="w-5 h-5 accent-[#0E7C86] shrink-0" />
            <span>{L('تذكرني — يحفظ اليوزر نيم فقط أثناء فتح الصفحة، من غير أي جلسة دخول محفوظة', 'Remember me — keeps the username only while this page is open, with no saved sign-in session')}</span>
          </label>
          {errBox(loginErr)}
          {foundRec && effStatus(foundRec.value) !== 'active' && (
            <div className="mt-3 flex flex-wrap items-center gap-2.5 text-sm font-extrabold">
              <SubStatusBadge lang={lang} v={foundRec.value} />
              <span className="[overflow-wrap:anywhere]">{planLabel(lang, foundRec.value.plan)} · {fmt(foundRec.value.amount)} {t.egp}</span>
            </div>
          )}
          <button onClick={() => void submitLogin()} disabled={loginBusy} className={`${btnTeal} mt-5 w-full text-lg py-4`}>
            {loginBusy ? <RefreshCw className="w-6 h-6 animate-spin" /> : <LogIn className="w-6 h-6" />}
            {loginBusy ? L('بنراجع حسابك…', 'Checking your account…') : L('سجل الدخول', 'Sign in')}
          </button>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button onClick={() => { setForgotErr(''); setForgotDone(false); setForgotUser(loginUser); onView('forgot'); }}
              className="inline-flex items-center gap-2 font-extrabold text-sm text-[var(--teal)] hover:underline">
              <KeyRound className="w-4 h-4" /> {L('نسيت كلمة السر؟', 'Forgot your password?')}
            </button>
            <button onClick={() => { setRegErr(''); setRegDone(false); setRegStep(1); onView('register'); }}
              className="inline-flex items-center gap-2 font-extrabold text-sm text-[#8A6A2B] hover:underline">
              <UserCheck className="w-4 h-4" /> {L('لست مشتركا؟ سجل جديد', 'Not a subscriber? Register')}
            </button>
          </div>
          <button onClick={() => onView('question')} className={`${btnGhost} mt-5 w-full`}>
            <ArrowRight className={backIcon} /> {L('رجوع لصفحة السؤال', 'Back to the question')}
          </button>
          {sharedNote}
          <button onClick={() => onEnterSystem(null)} className={`${btnOutline} mt-4 w-full`}>
            <LayoutDashboard className="w-5 h-5" /> {L('فتح النظام المشترك بدون تسجيل', 'Open the shared system without signing in')}
          </button>
        </div>
      </>,
    );
  }

  if (view === 'register') {
    if (regDone) {
      return shell(
        L('تم إرسال طلب التفعيل', 'Activation request sent'),
        '',
        CheckCircle2, 'teal',
        <>
          <div className="mt-5 flex items-start gap-3 bg-[var(--gold-soft)] border-2 border-[var(--gold)]/60 rounded-2xl px-4 py-4 font-bold text-[#8A6A2B] text-start leading-7">
            <Clock className="w-6 h-6 shrink-0 mt-0.5" />
            <span className="[overflow-wrap:anywhere]">
              {L(`أهلا بيك يا ${regName.trim()} — حسابك اتسجل وطلب تفعيل ${planLabel('ar', regPlan)} بقيمة ${PLAN_AMOUNT[regPlan]} جنيه اتبعت، وحالتك دلوقتي: تحت التسوية قيد المراجعة لحد ما إدارة النظام تقبل الطلب وتفعّل اشتراكك. بعد القبول ارجع دوس «دخول النظام» ثم «نعم أنا مشترك» وسجل دخولك باليوزر نيم أو الإيميل «${regUser.trim()}».`,
                `Welcome ${regName.trim()} — your account is registered and your ${planLabel('en', regPlan)} activation request (${PLAN_AMOUNT[regPlan]} EGP) was sent. Your status is now: under review until the system admin approves and activates your subscription. Then tap “Enter the system”, then “Yes, I am a subscriber”, and sign in with “${regUser.trim()}”.`)}
            </span>
          </div>
          <button onClick={() => { setLoginUser(regUser.trim()); setLoginErr(''); onView('login'); }} className={`${btnTeal} mt-6 w-full text-lg py-4`}>
            <LogIn className="w-6 h-6" /> {L('عندك حساب؟ سجل الدخول', 'Have an account? Sign in')}
          </button>
          <button onClick={() => onView('question')} className={`${btnGhost} mt-3.5 w-full`}>
            <ArrowRight className={backIcon} /> {L('رجوع لصفحة السؤال', 'Back to the question')}
          </button>
          <div className="mt-6 text-start"><ContactFooter lang={lang} stacked /></div>
        </>,
      );
    }
    const planCard = (p: PlanId) => (
      <button type="button" aria-pressed={regPlan === p} onClick={() => setRegPlan(p)}
        className={`flex-1 min-w-[150px] rounded-2xl border-2 px-4 py-4 text-start transition-all hover:-translate-y-0.5 hover:shadow-lg ${regPlan === p ? 'border-[var(--gold)] bg-[var(--gold-soft)] shadow-md' : 'border-[var(--line)] bg-white'}`}>
        <span className="flex items-center gap-2.5">
          <IconBadge icon={p === 'monthly' ? CalendarDays : Crown} tone={p === 'monthly' ? 'teal' : 'gold'} size="sm" />
          <span className="font-black">{planLabel(lang, p)}</span>
          {regPlan === p && <CheckCircle2 className="w-5 h-5 text-[var(--teal)] ms-auto shrink-0" />}
        </span>
        <span className="mt-2 block text-3xl font-black num">{PLAN_AMOUNT[p]} <span className="text-sm font-extrabold text-[var(--muted)]">{t.egp} {p === 'monthly' ? t.perMonth : t.perYear}</span></span>
      </button>
    );
    return shell(
      L('تسجيل حساب جديد', 'Register a new account'),
      regStep === 1
        ? L(`الخطوة 1 من 2: بيانات الحساب واختيار الخطة — ${fmt(PLAN_AMOUNT.monthly)} جنيه شهريا أو ${fmt(PLAN_AMOUNT.yearly)} جنيه سنويا.`, `Step 1 of 2: account details and plan — ${fmt(PLAN_AMOUNT.monthly)} EGP monthly or ${fmt(PLAN_AMOUNT.yearly)} EGP yearly.`)
        : L('الخطوة 2 من 2: الدفع بإنستاباي وإرسال طلب التفعيل.', 'Step 2 of 2: pay with InstaPay and send the activation request.'),
      UserCheck, 'gold',
      <>
        <div className="mt-5 flex items-center gap-2" aria-hidden="true">
          <span className={`h-2.5 flex-1 rounded-full ${regStep >= 1 ? 'bg-[var(--teal)]' : 'bg-slate-200'}`} />
          <span className={`h-2.5 flex-1 rounded-full ${regStep >= 2 ? 'bg-[var(--gold)]' : 'bg-slate-200'}`} />
        </div>
        {regStep === 1 ? (
          <div className="mt-5 text-start space-y-4">
            <label className="block"><span className={labelCls}>{t.fullName} *</span>
              <input value={regName} onChange={(e) => setRegName(e.target.value)} autoComplete="name" className={inputCls} /></label>
            <label className="block"><span className={labelCls}>{L('اليوزر نيم أو الإيميل', 'Username or email')} *</span>
              <input value={regUser} onChange={(e) => setRegUser(e.target.value)} dir="ltr" autoComplete="username"
                placeholder="username / name@example.com" className={`${inputCls} text-left`} /></label>
            <label className="block"><span className={labelCls}>{t.mobile} *</span>
              <span className="relative block">
                <Phone className="w-5 h-5 absolute start-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input value={regMobile} onChange={(e) => setRegMobile(e.target.value)} dir="ltr" inputMode="tel" autoComplete="tel"
                  placeholder="01xxxxxxxxx" className={`${inputCls} ps-10 text-left`} />
              </span></label>
            <div>
              <span className={labelCls}>{L('اختيار الخطة', 'Choose your plan')} *</span>
              <div className="flex flex-wrap gap-3">{planCard('monthly')}{planCard('yearly')}</div>
            </div>
            {errBox(regErr)}
            <button onClick={() => void submitRegisterStep1()} disabled={regBusy} className={`${btnGold} w-full text-lg py-4`}>
              {regBusy ? <RefreshCw className="w-6 h-6 animate-spin" /> : <UserCheck className="w-6 h-6" />}
              {regBusy ? L('بنراجع البيانات…', 'Checking details…') : L('تسجيل جديد والمتابعة للدفع', 'Register and continue to payment')}
            </button>
          </div>
        ) : (
          <div className="mt-5 text-start space-y-4">
            <div className="flex flex-wrap items-center gap-2.5 bg-[var(--teal-soft)] border border-[var(--teal)]/30 rounded-2xl px-4 py-3 font-extrabold text-sm text-[var(--teal)]">
              <BadgeCheck className="w-5 h-5 shrink-0" />
              <span className="[overflow-wrap:anywhere]">{regName.trim()} · <span dir="ltr">{regUser.trim()}</span> · {planLabel(lang, regPlan)} — {fmt(PLAN_AMOUNT[regPlan])} {t.egp}</span>
            </div>
            <InstaPayBox lang={lang} />
            <label className="block"><span className={labelCls}>{t.mobile} *</span>
              <input value={regMobile} onChange={(e) => setRegMobile(e.target.value)} dir="ltr" inputMode="tel"
                placeholder="01xxxxxxxxx" className={`${inputCls} text-left`} /></label>
            <label className="block"><span className={labelCls}>{t.accountName} *</span>
              <input value={regAccount} onChange={(e) => setRegAccount(e.target.value)} className={inputCls} /></label>
            <label className="block"><span className={labelCls}>{t.transferRef} *</span>
              <input value={regRef} onChange={(e) => setRegRef(e.target.value)} className={inputCls} /></label>
            {errBox(regErr)}
            <button onClick={() => void submitRegister()} disabled={regBusy} className={`${btnTeal} w-full text-lg py-4`}>
              {regBusy ? <RefreshCw className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
              {regBusy ? t.sending : L('إرسال طلب التفعيل', 'Send activation request')}
            </button>
            <p className="text-sm font-bold text-[var(--muted)] leading-6">
              {L('بعد الإرسال حالتك هتبقى تحت التسوية قيد المراجعة لحد قبول إدارة النظام.', 'After sending, your status stays under review until the system admin approves it.')}
            </p>
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button onClick={() => { setLoginErr(''); onView('login'); }}
            className="inline-flex items-center gap-2 font-extrabold text-sm text-[var(--teal)] hover:underline">
            <LogIn className="w-4 h-4" /> {L('عندك حساب؟ سجل الدخول', 'Have an account? Sign in')}
          </button>
        </div>
        <button onClick={() => { setRegErr(''); if (regStep === 2) setRegStep(1); else onView('question'); }} className={`${btnGhost} mt-4 w-full`}>
          <ArrowRight className={backIcon} /> {regStep === 2 ? L('رجوع لبيانات الحساب', 'Back to account details') : L('رجوع لصفحة السؤال', 'Back to the question')}
        </button>
        {sharedNote}
      </>,
    );
  }

  if (view === 'forgot') {
    return shell(
      L('نسيت كلمة السر؟', 'Forgot your password?'),
      L('اكتب اليوزر نيم أو الإيميل ورقم الموبايل اللي سجلت بيهم، وهنبعت طلبك لإدارة النظام.', 'Enter the username or email and mobile number you registered with, and we will send your request to the system admin.'),
      KeyRound, 'purple',
      forgotDone ? (
        <>
          <div className="mt-5 flex items-start gap-3 bg-[var(--teal-soft)] border-2 border-[var(--teal)]/40 rounded-2xl px-4 py-4 font-bold text-[var(--teal)] text-start leading-7">
            <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" />
            <span className="[overflow-wrap:anywhere]">
              {L('تم إرسال طلبك لإدارة النظام وتسجيله في سجل الحركات. تواصل معنا وسيتم الرد خلال 24 ساعة — من فيسبوك أو واتساب تحت.', 'Your request was sent to the system admin and recorded in the activity log. Contact us and we will reply within 24 hours — via Facebook or WhatsApp below.')}
            </span>
          </div>
          <div className="mt-5 text-start"><ContactFooter lang={lang} stacked /></div>
          <button onClick={() => onView('login')} className={`${btnTeal} mt-6 w-full text-lg py-4`}>
            <LogIn className="w-6 h-6" /> {L('رجوع لتسجيل الدخول', 'Back to sign in')}
          </button>
        </>
      ) : (
        <div className="mt-6 text-start space-y-4">
          <label className="block"><span className={labelCls}>{L('اليوزر نيم أو الإيميل', 'Username or email')} *</span>
            <input value={forgotUser} onChange={(e) => setForgotUser(e.target.value)} dir="ltr" autoComplete="username"
              placeholder="username / name@example.com" className={`${inputCls} text-left`} /></label>
          <label className="block"><span className={labelCls}>{t.mobile} *</span>
            <span className="relative block">
              <Phone className="w-5 h-5 absolute start-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input value={forgotMobile} onChange={(e) => setForgotMobile(e.target.value)} dir="ltr" inputMode="tel"
                placeholder="01xxxxxxxxx" className={`${inputCls} ps-10 text-left`} />
            </span></label>
          {errBox(forgotErr)}
          <button onClick={() => void submitForgot()} disabled={forgotBusy} className={`${btnPrimary} w-full text-lg py-4`}>
            {forgotBusy ? <RefreshCw className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
            {forgotBusy ? t.sending : L('إرسال الطلب', 'Send request')}
          </button>
          <div className="flex items-start gap-2.5 bg-[var(--gold-soft)] border border-[var(--gold)]/50 rounded-2xl px-4 py-3 font-semibold text-sm text-[#8A6A2B]">
            <Info className="w-5 h-5 shrink-0 mt-0.5" />
            <span className="[overflow-wrap:anywhere]">{t.forgotMsg}</span>
          </div>
          <button onClick={() => onView('login')} className={`${btnGhost} w-full`}>
            <ArrowRight className={backIcon} /> {L('رجوع لتسجيل الدخول', 'Back to sign in')}
          </button>
          <div className="text-start"><ContactFooter lang={lang} stacked /></div>
        </div>
      ),
    );
  }

  /* رسالة الترحيب بعد دخول ناجح */
  const rec = welcomeRec;
  const left = rec ? daysLeft(rec.value.endDate) : null;
  return shell(
    welcomeAdmin ? L('أهلا بيك يا أدمن ترتيبك العام', 'Welcome, Tarteebk general admin')
      : rec ? L(`أهلا بيك في ترتيبك يا ${rec.value.name}`, `Welcome to Tarteebk, ${rec.value.name}`) : L('أهلا بيك في ترتيبك', 'Welcome to Tarteebk'),
    welcomeAdmin ? L('دخلت بحساب الأدمن العام — هتظهر لك 3 أدوات بس: الأسعار والاشتراكات، حسابي والاشتراك، وإدارة النظام والمشتركين، ومعاهم تسجيل الخروج.', 'You signed in as the general admin — only 3 tools will show: pricing & subscriptions, my account & subscription, and system & subscribers admin, plus log out.')
      : rec ? L('تم تسجيل دخولك بنجاح واشتراكك نشط.', 'You signed in successfully and your subscription is active.') : '',
    welcomeAdmin ? Crown : BadgeCheck, welcomeAdmin ? 'gold' : 'teal',
    welcomeAdmin ? (
      <>
        <div className="mt-6 grid grid-cols-1 gap-3 text-start">
          {[
            { icon: Wallet, label: t.navPricing },
            { icon: AtSign, label: t.navAccount },
            { icon: Settings, label: t.navAdmin },
          ].map((x) => (
            <div key={x.label} className="flex items-center gap-3 bg-[var(--gold-soft)] border border-[var(--gold)]/50 rounded-2xl px-4 py-3.5 font-black">
              <IconBadge icon={x.icon} tone="gold" size="sm" /> {x.label}
            </div>
          ))}
        </div>
        <div className="mt-4 text-sm font-bold text-[var(--muted)] [overflow-wrap:anywhere]" dir="ltr">{ADMIN_USERNAME}</div>
        <button onClick={() => onEnterSystem(null, 'admin')} className={`${btnGold} mt-6 w-full text-xl py-5`}>
          <ShieldCheck className="w-7 h-7" /> {L('دخول مساحة الأدمن', 'Enter admin workspace')}
        </button>
        {sharedNote}
      </>
    ) : rec ? (
      <>
        <div className="mt-6 grid grid-cols-2 gap-3 text-start">
          <div className="bg-[var(--teal-soft)] rounded-2xl px-4 py-3.5">
            <div className="text-xs font-extrabold text-[var(--muted)] flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5" /> {t.plan}</div>
            <div className="mt-1 font-black [overflow-wrap:anywhere]">{planLabel(lang, rec.value.plan)} — {fmt(rec.value.amount)} {t.egp}</div>
          </div>
          <div className="bg-[var(--gold-soft)] rounded-2xl px-4 py-3.5">
            <div className="text-xs font-extrabold text-[var(--muted)] flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {t.remainingDays}</div>
            <div className="mt-1 font-black num">{left === null ? '—' : `${fmt(Math.max(0, left))} ${t.days}`}</div>
          </div>
          <div className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3.5">
            <div className="text-xs font-extrabold text-[var(--muted)]">{t.startsOn}</div>
            <div className="mt-1 font-black num">{rec.value.startDate || '—'}</div>
          </div>
          <div className="bg-slate-50 border border-[var(--line)] rounded-2xl px-4 py-3.5">
            <div className="text-xs font-extrabold text-[var(--muted)]">{t.endsOn}</div>
            <div className="mt-1 font-black num">{rec.value.endDate || '—'}</div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <SubStatusBadge lang={lang} v={rec.value} />
          <span className="text-sm font-bold text-[var(--muted)] [overflow-wrap:anywhere]" dir="ltr">@{rec.value.username}</span>
        </div>
        {left !== null && left <= 7 && (
          <div className="mt-4 flex items-start gap-2.5 bg-[var(--gold-soft)] border border-[var(--gold)]/50 rounded-2xl px-4 py-3 font-bold text-sm text-[#8A6A2B] text-start">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" /><span className="[overflow-wrap:anywhere]">{t.nearExpiry}</span>
          </div>
        )}
        <button onClick={() => onEnterSystem(rec)} className={`${btnTeal} mt-6 w-full text-xl py-5`}>
          <LayoutDashboard className="w-7 h-7" /> {L('دخول النظام', 'Enter the system')}
        </button>
      </>
    ) : (
      <button onClick={() => onView('question')} className={`${btnPrimary} mt-6 w-full text-lg py-4`}>
        <LogIn className="w-6 h-6" /> {L('دخول النظام', 'Enter the system')}
      </button>
    ),
  );
}

function SubscriptionCenter({ lang, subscribers, reload, initialPlan, onFound }: {
  lang: Lang; subscribers: SubRecord[]; reload: () => Promise<void>;
  initialPlan: PlanId; onFound: (r: SubRecord | null) => void;
}) {
  const t = T[lang];
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [mobile, setMobile] = useState('');
  const [accountName, setAccountName] = useState('');
  const [transferRef, setTransferRef] = useState('');
  const [plan, setPlan] = useState<PlanId>(initialPlan);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [lookupQ, setLookupQ] = useState('');
  const [found, setFound] = useState<SubRecord | null>(null);
  const [lookupErr, setLookupErr] = useState('');
  useEffect(() => { setPlan(initialPlan); }, [initialPlan]);
  const inputCls = 'w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white';
  const labelCls = 'block text-sm font-extrabold text-[var(--muted)] mb-1.5';

  async function submit() {
    setMsg(''); setErr('');
    if (!name.trim() || !username.trim() || !mobile.trim() || !transferRef.trim()) { setErr(t.fillAll); return; }
    if (!/^([A-Za-z0-9._-]{3,}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(username.trim())) { setErr(t.badUsername); return; }
    if (mobile.replace(/\D/g, '').length < 10) { setErr(t.badMobile); return; }
    setBusy(true);
    const now = new Date().toISOString();
    const existing = subscribers.find((s) => s.value.username.toLowerCase() === username.trim().toLowerCase());
    const value: SubValue = {
      name: name.trim(), username: username.trim(), mobile: mobile.trim(),
      accountName: accountName.trim() || username.trim(), plan, amount: PLAN_AMOUNT[plan],
      status: 'pending', transferRef: transferRef.trim(),
      startDate: existing?.value.startDate || '', endDate: existing?.value.endDate || '',
      paidTotal: existing?.value.paidTotal || 0,
      createdAt: existing?.value.createdAt || now, updatedAt: now,
      lastRequestAt: now, decidedAt: '', rejectReason: '',
      passwordResetAt: existing?.value.passwordResetAt || '',
    };
    try {
      const rec = existing
        ? await replaceSubscriber(existing.id, value)
        : await createSubscriber(value, `sub-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
      try {
        await createSubRequest({
          username: value.username, name: value.name, mobile: value.mobile,
          accountName: value.accountName, plan, amount: PLAN_AMOUNT[plan],
          transferRef: value.transferRef, status: 'pending', requestedAt: now,
          decidedAt: '', rejectReason: '', startDate: value.startDate, endDate: value.endDate,
        }, `req-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
      } catch { /* الطلب الأساسي اتحفظ في حساب المشترك */ }
      if (!existing) {
        await logActivity({ actor: value.username, username: value.username, name: value.name, action: 'register', details: `تسجيل حساب جديد — ${value.name} (@${value.username})`, plan });
      }
      await logActivity({
        actor: value.username, username: value.username, name: value.name,
        action: existing ? 'renew_request' : 'request',
        details: `${existing ? 'إرسال طلب تجديد اشتراك' : 'إرسال طلب اشتراك'} — ${planLabel(lang, plan)} بقيمة ${PLAN_AMOUNT[plan]} جنيه، مرجع إنستاباي: ${value.transferRef} — تحت التسوية`,
        amount: PLAN_AMOUNT[plan], plan,
      });
      await reload();
      setFound(rec); onFound(rec);
      setMsg(existing ? t.renewSentMsg : t.pendingMsg);
    } catch { setErr(t.saveError); }
    finally { setBusy(false); }
  }
  function lookup() {
    setLookupErr('');
    const q = lookupQ.trim().toLowerCase();
    const digits = lookupQ.replace(/\D/g, '');
    const rec = subscribers.find((s) => s.value.username.toLowerCase() === q
      || (digits.length >= 10 && s.value.mobile.replace(/\D/g, '') === digits)) || null;
    setFound(rec); onFound(rec);
    if (!rec) setLookupErr(t.notFound);
  }
  const foundStatus = found ? effStatus(found.value) : null;
  const foundMsg = foundStatus === 'active' ? t.activeMsg : foundStatus === 'rejected' ? t.rejectedMsg
    : foundStatus === 'pending' ? t.pendingStatusMsg : foundStatus === 'suspended' ? t.suspendedMsg
    : foundStatus === 'disabled' ? t.disabledMsg : foundStatus === 'expired' ? t.expiredMsg : '';
  const foundLeft = found ? daysLeft(found.value.endDate) : null;

  return (
    <div className="mt-6 space-y-6">
      <PricingPlans lang={lang} onChoose={(p) => { setPlan(p); document.getElementById('sub-register')?.scrollIntoView({ behavior: 'smooth' }); }} />
      <InstaPayBox lang={lang} />
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <section id="sub-register" className={`${card} p-5 sm:p-6 border-2 border-[var(--gold)]/50`}>
          <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={UserCheck} tone="gold" size="sm" /> {t.registerTitle}</h2>
          <p className="mt-2 text-sm font-semibold text-[var(--muted)] leading-6">{t.registerSub}</p>
          <div className="mt-4 grid sm:grid-cols-2 gap-3.5">
            <label className="block"><span className={labelCls}>{t.fullName} *</span>
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} /></label>
            <label className="block"><span className={labelCls}>{t.username} *</span>
              <input value={username} onChange={(e) => setUsername(e.target.value)} dir="ltr" className={`${inputCls} text-left`} placeholder="username" /></label>
            <label className="block"><span className={labelCls}>{t.mobile} *</span>
              <input value={mobile} onChange={(e) => setMobile(e.target.value)} dir="ltr" inputMode="tel" className={`${inputCls} text-left`} placeholder="01xxxxxxxxx" /></label>
            <label className="block"><span className={labelCls}>{t.accountName}</span>
              <input value={accountName} onChange={(e) => setAccountName(e.target.value)} className={inputCls} /></label>
            <label className="block"><span className={labelCls}>{t.transferRef} *</span>
              <input value={transferRef} onChange={(e) => setTransferRef(e.target.value)} className={inputCls} /></label>
            <label className="block"><span className={labelCls}>{t.plan}</span>
              <span className="relative block">
                <select value={plan} onChange={(e) => setPlan(e.target.value as PlanId)}
                  className="appearance-none w-full bg-white border border-[var(--line)] rounded-xl ps-3.5 pe-9 py-3 font-bold outline-none focus:border-[var(--teal)]">
                  <option value="monthly">{t.monthly} — 50 {t.egp}</option>
                  <option value="yearly">{t.yearly} — 300 {t.egp}</option>
                </select>
                <ChevronDown className="w-4 h-4 absolute end-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted)]" />
              </span></label>
          </div>
          {err && <div className="mt-4 flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-800 rounded-2xl px-4 py-3 font-semibold text-sm"><AlertTriangle className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{err}</span></div>}
          {msg && <div className="mt-4 flex items-start gap-2.5 bg-[var(--teal-soft)] border border-[var(--teal)]/30 text-[var(--teal)] rounded-2xl px-4 py-3 font-semibold text-sm"><CheckCircle2 className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{msg}</span></div>}
          <button onClick={() => void submit()} disabled={busy} className={`${btnGold} mt-5 w-full`}>
            <Send className="w-5 h-5" /> {busy ? t.sending : t.sendRequest}
          </button>
        </section>

        <section className={`${card} p-5 sm:p-6`}>
          <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={AtSign} tone="teal" size="sm" /> {t.lookupTitle}</h2>
          <p className="mt-2 text-sm font-semibold text-[var(--muted)] leading-6">{t.lookupSub}</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <span className="relative flex-1 min-w-[200px]">
              <Search className="w-5 h-5 absolute start-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input value={lookupQ} onChange={(e) => setLookupQ(e.target.value)} placeholder={t.lookupPlaceholder}
                className="w-full border border-[var(--line)] rounded-xl ps-10 pe-3 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white" />
            </span>
            <button onClick={lookup} className={btnTeal}><Eye className="w-5 h-5" /> {t.lookupBtn}</button>
          </div>
          {lookupErr && <div className="mt-4 flex items-start gap-2.5 bg-[var(--gold-soft)] border border-[var(--gold)]/40 text-[#8A6A2B] rounded-2xl px-4 py-3 font-semibold text-sm"><Info className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{lookupErr}</span></div>}
          {found && (
            <div className={`mt-4 rounded-2xl border-2 px-4 py-4 ${foundStatus === 'active' ? 'border-[var(--teal)]/50 bg-[var(--teal-soft)]' : foundStatus === 'pending' ? 'border-[var(--gold)]/50 bg-[var(--gold-soft)]' : 'border-[var(--rose)]/40 bg-[var(--rose-soft)]'}`}>
              <div className="flex flex-wrap items-center gap-3">
                <IconBadge icon={foundStatus === 'active' ? BadgeCheck : User} tone={foundStatus === 'active' ? 'teal' : 'gold'} />
                <div className="min-w-0 flex-1">
                  <div className="font-black [overflow-wrap:anywhere]">{found.value.name}</div>
                  <div className="text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]" dir="ltr">@{found.value.username} · {found.value.mobile}</div>
                </div>
                <SubStatusBadge lang={lang} v={found.value} />
              </div>
              <p className="mt-3 font-extrabold leading-7 [overflow-wrap:anywhere]">{foundMsg}</p>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div className="bg-white/70 rounded-xl px-3.5 py-2.5">
                  <div className="text-xs font-extrabold text-[var(--muted)]">{t.plan}</div>
                  <div className="font-black mt-0.5">{planLabel(lang, found.value.plan)} — {fmt(found.value.amount)} {t.egp}</div>
                </div>
                <div className="bg-white/70 rounded-xl px-3.5 py-2.5">
                  <div className="text-xs font-extrabold text-[var(--muted)]">{t.remainingDays}</div>
                  <div className="font-black mt-0.5 num">
                    {foundLeft === null ? '—' : foundLeft >= 0 ? `${fmt(foundLeft)} ${t.days}` : `${t.expiredAgo} ${fmt(-foundLeft)} ${t.days}`}
                  </div>
                </div>
                <div className="bg-white/70 rounded-xl px-3.5 py-2.5">
                  <div className="text-xs font-extrabold text-[var(--muted)]">{t.startsOn}</div>
                  <div className="font-black mt-0.5 num">{found.value.startDate || '—'}</div>
                </div>
                <div className="bg-white/70 rounded-xl px-3.5 py-2.5">
                  <div className="text-xs font-extrabold text-[var(--muted)]">{t.endsOn}</div>
                  <div className="font-black mt-0.5 num">{found.value.endDate || '—'}</div>
                </div>
              </div>
              <button onClick={() => { setPlan(found.value.plan); setUsername(found.value.username); setName(found.value.name); setMobile(found.value.mobile); document.getElementById('sub-register')?.scrollIntoView({ behavior: 'smooth' }); }}
                className={`${btnPrimary} mt-4 w-full`}>
                <CalendarPlus className="w-5 h-5" /> {t.renew}
              </button>
            </div>
          )}
          <p className="mt-4 text-xs font-bold text-[var(--muted)] leading-6">{t.sharedNote}</p>
        </section>
      </div>
    </div>
  );
}

/* ================= داشبورد الأدمن الاحترافي ================= */
type AdminTab = 'all' | 'pending' | 'approved' | 'rejected' | 'active' | 'suspended' | 'expired';
interface ArchiveRow {
  key: string; sub: SubRecord | null; req: SubRequestRecord | null;
  name: string; username: string; mobile: string; accountName: string;
  plan: PlanId; amount: number; transferRef: string;
  reqStatus: ReqStatus | ''; eff: EffStatus;
  requestedAt: string; decidedAt: string; rejectReason: string;
  startDate: string; endDate: string;
}
const ACTION_LABELS: Record<string, [string, string]> = {
  register: ['تسجيل حساب', 'Account registered'],
  request: ['إرسال طلب اشتراك', 'Subscription request sent'],
  renew_request: ['إرسال طلب تجديد', 'Renewal request sent'],
  approve: ['قبول الاشتراك', 'Subscription approved'],
  reject: ['رفض الطلب', 'Request rejected'],
  activate: ['تنشيط الحساب', 'Account activated'],
  suspend: ['إيقاف مؤقت', 'Account suspended'],
  disable: ['تعطيل الحساب', 'Account disabled'],
  delete: ['حذف اليوزر', 'User deleted'],
  extend_month: ['تمديد شهر', 'Extended 1 month'],
  extend_year: ['تمديد سنة', 'Extended 1 year'],
  password_reset: ['إعادة تعيين كلمة السر', 'Password reset'],
  password_change: ['تغيير كلمة السر', 'Password changed'],
  login_success: ['دخول ناجح', 'Successful login'],
  login_failed: ['دخول فاشل', 'Failed login'],
  forgot_request: ['طلب نسيت كلمة السر', 'Forgot password request'],
  support_request: ['مشكلة / طلب دعم', 'Issue / support request'],
  support_reply: ['رد الأدمن على مشكلة', 'Admin replied to an issue'],
  pricing_update: ['تعديل الأسعار وإنستاباي', 'Prices & InstaPay updated'],
  logout: ['تسجيل خروج', 'Logged out'],
};
function fmtDT(s: string): string {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return `${d.toLocaleDateString('en-GB')} · ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

function AdminPanelPro({ lang, subscribers, reload }: { lang: Lang; subscribers: SubRecord[]; reload: () => Promise<void> }) {
  const t = T[lang];
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [requests, setRequests] = useState<SubRequestRecord[]>([]);
  const [activity, setActivity] = useState<ActivityRecord[]>([]);
  const [tickets, setTickets] = useState<SupportRecord[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<AdminTab>('all');
  const [q, setQ] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sortMode, setSortMode] = useState('newest');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [noteMsg, setNoteMsg] = useState('');
  const [rejectTarget, setRejectTarget] = useState<SubRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [resetTarget, setResetTarget] = useState<SubRecord | null>(null);
  const [actQ, setActQ] = useState('');
  const [actFilter, setActFilter] = useState('');
  const [actFrom, setActFrom] = useState('');
  const [actTo, setActTo] = useState('');

  async function loadArchive() {
    try { setRequests(await listSubRequests()); } catch { /* تفضل القائمة الحالية */ }
    try { setActivity(await listActivity()); } catch { /* تفضل القائمة الحالية */ }
    try { setTickets(await listSupportTickets()); } catch { /* تفضل القائمة الحالية */ }
  }
  useEffect(() => { void loadArchive(); }, []); // eslint-disable-line
  /* سماع لحظي: تحديث تلقائي كل 30 ثانية للتسجيلات والتحويلات والمشاكل */
  useEffect(() => {
    const id = setInterval(() => { void reload(); void loadArchive(); }, 30000);
    return () => clearInterval(id);
  }, []); // eslint-disable-line
  const openTickets = tickets.filter((x) => x.value.status === 'open');
  async function answerTicket(ticket: SupportRecord, status: TicketStatus) {
    const reply = (replyDrafts[ticket.id] ?? ticket.value.reply).trim();
    if (status === 'answered' && !reply) { setErr(L('اكتب الرد الأول قبل إرساله للمستخدم.', 'Write the reply before sending it.')); return; }
    setBusyId(ticket.id); setErr(''); setNoteMsg('');
    try {
      await replaceSupportTicket(ticket.id, { ...ticket.value, reply, status, updatedAt: new Date().toISOString() });
      await logActivity({
        actor: ADMIN_USERNAME, username: ticket.value.username, name: ticket.value.name,
        action: 'support_reply',
        details: `${status === 'resolved' ? 'حل مشكلة' : 'الرد على مشكلة'} «${ticket.value.subject}» من ${ticket.value.name} (@${ticket.value.username})${reply ? `: ${reply.slice(0, 300)}` : ''}`,
      });
      await loadArchive();
      setNoteMsg(status === 'resolved'
        ? L(`تم حل مشكلة «${ticket.value.subject}» — الرد ظاهر عند المستخدم في طلباته.`, `Issue “${ticket.value.subject}” resolved — the reply shows in the user's requests.`)
        : L(`تم إرسال الرد على «${ticket.value.subject}» للمستخدم.`, `Reply sent for “${ticket.value.subject}”.`));
    } catch { setErr(t.saveError); }
    finally { setBusyId(null); }
  }
  async function reloadAll() { await reload(); await loadArchive(); }

  const subByUsername = useMemo(() => {
    const m = new Map<string, SubRecord>();
    subscribers.forEach((s) => m.set(s.value.username.toLowerCase(), s));
    return m;
  }, [subscribers]);

  function subRow(s: SubRecord): ArchiveRow {
    const v = s.value;
    const reqStatus: ReqStatus | '' = v.status === 'pending' ? 'pending'
      : v.status === 'rejected' ? 'rejected'
      : (v.paidTotal > 0 || v.startDate) ? 'approved' : '';
    return {
      key: `sub-${s.id}`, sub: s, req: null, name: v.name, username: v.username,
      mobile: v.mobile, accountName: v.accountName, plan: v.plan, amount: v.amount,
      transferRef: v.transferRef, reqStatus, eff: effStatus(v),
      requestedAt: v.lastRequestAt || v.createdAt || s.created_at,
      decidedAt: v.decidedAt || '', rejectReason: v.rejectReason || '',
      startDate: v.startDate, endDate: v.endDate,
    };
  }
  function reqRow(r: SubRequestRecord): ArchiveRow {
    const v = r.value;
    const sub = subByUsername.get(v.username.toLowerCase()) || null;
    return {
      key: `req-${r.id}`, sub, req: r, name: v.name, username: v.username,
      mobile: v.mobile, accountName: v.accountName, plan: v.plan, amount: v.amount,
      transferRef: v.transferRef, reqStatus: v.status,
      eff: sub ? effStatus(sub.value) : v.status === 'pending' ? 'pending' : v.status === 'approved' ? 'active' : 'rejected',
      requestedAt: v.requestedAt || r.created_at, decidedAt: v.decidedAt || '',
      rejectReason: v.rejectReason || '',
      startDate: v.startDate || sub?.value.startDate || '', endDate: v.endDate || sub?.value.endDate || '',
    };
  }
  function rowsForTab(tb: AdminTab): ArchiveRow[] {
    if (tb === 'pending' || tb === 'approved' || tb === 'rejected') {
      const rows = requests.filter((r) => r.value.status === tb).map(reqRow);
      const covered = new Set(rows.map((r) => r.username.toLowerCase()));
      subscribers.forEach((s) => {
        if (covered.has(s.value.username.toLowerCase())) return;
        const row = subRow(s);
        if (row.reqStatus === tb) rows.push(row);
      });
      return rows;
    }
    const rows = subscribers.map(subRow);
    if (tb === 'active') return rows.filter((r) => r.eff === 'active');
    if (tb === 'suspended') return rows.filter((r) => r.eff === 'suspended' || r.eff === 'disabled');
    if (tb === 'expired') return rows.filter((r) => r.eff === 'expired');
    return rows;
  }

  const tabDefs: { id: AdminTab; ar: string; en: string; icon: React.ElementType; cls: string }[] = [
    { id: 'all', ar: 'الكل', en: 'All', icon: Users, cls: 'bg-[var(--navy)] text-white' },
    { id: 'pending', ar: 'تحت التسوية', en: 'Under review', icon: Clock, cls: 'bg-[var(--gold)] text-[#0F172A]' },
    { id: 'approved', ar: 'المقبولة', en: 'Approved', icon: BadgeCheck, cls: 'bg-[var(--teal)] text-white' },
    { id: 'rejected', ar: 'المرفوضة', en: 'Rejected', icon: Ban, cls: 'bg-[var(--rose)] text-white' },
    { id: 'active', ar: 'النشطة', en: 'Active', icon: UserCheck, cls: 'bg-emerald-600 text-white' },
    { id: 'suspended', ar: 'الموقوفة والمعطلة', en: 'Suspended & disabled', icon: Pause, cls: 'bg-orange-500 text-white' },
    { id: 'expired', ar: 'المنتهية', en: 'Expired', icon: UserX, cls: 'bg-slate-500 text-white' },
  ];
  const tabCounts = useMemo(() => {
    const out = {} as Record<AdminTab, number>;
    tabDefs.forEach((d) => { out[d.id] = rowsForTab(d.id).length; });
    return out;
  }, [subscribers, requests]); // eslint-disable-line

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = rowsForTab(tab).filter((r) => {
      if (planFilter && r.plan !== planFilter) return false;
      if (statusFilter && r.eff !== statusFilter && r.reqStatus !== statusFilter) return false;
      const day = (r.requestedAt || '').slice(0, 10);
      if (from && day < from) return false;
      if (to && day > to) return false;
      if (needle && !`${r.name} ${r.username} ${r.mobile} ${r.accountName} ${r.transferRef}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    rows.sort((a, b) => {
      if (sortMode === 'oldest') return String(a.requestedAt).localeCompare(String(b.requestedAt));
      if (sortMode === 'amount-desc') return b.amount - a.amount;
      if (sortMode === 'amount-asc') return a.amount - b.amount;
      if (sortMode === 'name') return a.name.localeCompare(b.name, 'ar');
      if (sortMode === 'end') return String(a.endDate || '9999').localeCompare(String(b.endDate || '9999'));
      return String(b.requestedAt).localeCompare(String(a.requestedAt));
    });
    return rows;
  }, [tab, q, planFilter, statusFilter, from, to, sortMode, subscribers, requests]); // eslint-disable-line

  /* ---------- KPIs ---------- */
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const todayKey = iso(now);
  const pendingRows = rowsForTab('pending');
  const revenueTotal = subscribers.reduce((a, s) => a + (s.value.paidTotal || 0), 0);
  const moneyEvents = activity.filter((a) => (a.value.action === 'approve' || a.value.action === 'extend_month' || a.value.action === 'extend_year') && a.value.amount > 0);
  const monthRevenue = moneyEvents.length
    ? moneyEvents.filter((a) => (a.value.at || '').slice(0, 7) === monthKey).reduce((x, a) => x + a.value.amount, 0)
    : requests.filter((r) => r.value.status === 'approved' && (r.value.decidedAt || '').slice(0, 7) === monthKey).reduce((x, r) => x + r.value.amount, 0);
  const pendingAmount = pendingRows.reduce((a, r) => a + r.amount, 0);
  const todayRequests = requests.length
    ? requests.filter((r) => (r.value.requestedAt || '').slice(0, 10) === todayKey).length
    : subscribers.filter((s) => (s.value.lastRequestAt || s.value.createdAt || '').slice(0, 10) === todayKey).length;
  const kpis: { icon: React.ElementType; label: string; value: string; sub?: string; tone: Tone }[] = [
    { icon: Users, label: L('كل اليوزرات', 'All users'), value: fmt(subscribers.length), tone: 'navy' },
    { icon: UserCheck, label: L('النشطين', 'Active'), value: fmt(tabCounts.active), tone: 'teal' },
    { icon: Pause, label: L('الموقوفين والمعطلين', 'Suspended & disabled'), value: fmt(tabCounts.suspended), tone: 'rose' },
    { icon: Clock, label: L('تحت التسوية قيد المراجعة', 'Under review'), value: fmt(tabCounts.pending), sub: `${fmt(pendingAmount)} ${t.egp} ${L('منتظرة', 'waiting')}`, tone: 'gold' },
    { icon: UserX, label: L('المنتهين', 'Expired'), value: fmt(tabCounts.expired), tone: 'purple' },
    { icon: Banknote, label: L('إجمالي مبالغ الاشتراكات المقبولة', 'Total approved revenue'), value: `${fmt(revenueTotal)} ${t.egp}`, tone: 'teal' },
    { icon: CalendarDays, label: L('مبالغ الشهر الحالي', 'This month revenue'), value: `${fmt(monthRevenue)} ${t.egp}`, sub: `${AR_MONTHS[now.getMonth()]} ${now.getFullYear()}`, tone: 'navy' },
    { icon: Wallet, label: L('مبالغ تحت التسوية المنتظرة', 'Pending amount waiting'), value: `${fmt(pendingAmount)} ${t.egp}`, tone: 'gold' },
    { icon: CalendarClock, label: L('طلبات اليوم', "Today's requests"), value: fmt(todayRequests), sub: todayKey, tone: 'rose' },
  ];

  /* ---------- charts ---------- */
  const months6 = useMemo(() => {
    const out: { label: string; amount: number; count: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const amount = moneyEvents.length
        ? moneyEvents.filter((a) => (a.value.at || '').slice(0, 7) === key).reduce((x, a) => x + a.value.amount, 0)
        : requests.filter((r) => r.value.status === 'approved' && (r.value.decidedAt || '').slice(0, 7) === key).reduce((x, r) => x + r.value.amount, 0);
      const count = requests.length
        ? requests.filter((r) => (r.value.requestedAt || '').slice(0, 7) === key).length
        : subscribers.filter((s) => (s.value.createdAt || '').slice(0, 7) === key).length;
      out.push({ label: `${AR_MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`, amount, count });
    }
    return out;
  }, [activity, requests, subscribers]); // eslint-disable-line
  const planData = [
    { name: t.monthly, value: subscribers.filter((s) => s.value.plan === 'monthly').length },
    { name: t.yearly, value: subscribers.filter((s) => s.value.plan === 'yearly').length },
  ].filter((d) => d.value > 0);
  const statusOrder: EffStatus[] = ['active', 'pending', 'suspended', 'disabled', 'rejected', 'expired'];
  const statusData = statusOrder
    .map((st) => ({ name: t.statusLabels[st], value: subscribers.filter((s) => effStatus(s.value) === st).length }))
    .filter((d) => d.value > 0);

  /* ---------- actions ---------- */
  async function patchSub(rec: SubRecord, p: Partial<SubValue>, action: string, details: string, amount = 0) {
    setBusyId(rec.id); setErr(''); setNoteMsg('');
    try {
      await replaceSubscriber(rec.id, { ...rec.value, ...p, updatedAt: new Date().toISOString() });
      await logActivity({ actor: ADMIN_USERNAME, username: rec.value.username, name: rec.value.name, action, details, amount, plan: rec.value.plan });
      await reloadAll();
      return true;
    } catch { setErr(t.saveError); return false; }
    finally { setBusyId(null); }
  }
  async function decideRequest(rec: SubRecord, status: ReqStatus, extra: Partial<SubRequestValue>) {
    const pending = requests
      .filter((r) => r.value.username.toLowerCase() === rec.value.username.toLowerCase() && r.value.status === 'pending')
      .sort((a, b) => String(b.value.requestedAt).localeCompare(String(a.value.requestedAt)))[0];
    if (pending) {
      try { await replaceSubRequest(pending.id, { ...pending.value, status, decidedAt: new Date().toISOString(), ...extra }); } catch { /* حساب المشترك اتحدث */ }
    }
  }
  async function approve(rec: SubRecord) {
    const v = rec.value;
    const valid = v.endDate && (daysLeft(v.endDate) ?? -1) >= 0;
    const startDate = valid && v.startDate ? v.startDate : todayISO();
    const endDate = addDaysISO(valid ? v.endDate : todayISO(), PLAN_DAYS[v.plan]);
    setBusyId(rec.id); setErr(''); setNoteMsg('');
    try {
      await replaceSubscriber(rec.id, {
        ...v, status: 'active', startDate, endDate,
        paidTotal: (v.paidTotal || 0) + v.amount,
        decidedAt: new Date().toISOString(), rejectReason: '', updatedAt: new Date().toISOString(),
      });
      await decideRequest(rec, 'approved', { startDate, endDate, rejectReason: '' });
      await logActivity({
        actor: ADMIN_USERNAME, username: v.username, name: v.name, action: 'approve',
        details: `قبول اشتراك ${v.name} (@${v.username}) — ${planLabel(lang, v.plan)} بقيمة ${v.amount} جنيه، مرجع إنستاباي: ${v.transferRef || '—'}، من ${startDate} إلى ${endDate}`,
        amount: v.amount, plan: v.plan,
      });
      await reloadAll();
      setTab('approved');
      setNoteMsg(L(`تم قبول اشتراك «${v.name}» وتفعيل حسابه — انتقل لجدول المقبولة المؤرشف.`, `Approved «${v.name}» and activated the account — moved to the approved archive.`));
    } catch { setErr(t.saveError); }
    finally { setBusyId(null); }
  }
  async function reject(rec: SubRecord, reason: string) {
    const v = rec.value;
    setBusyId(rec.id); setErr(''); setNoteMsg('');
    try {
      await replaceSubscriber(rec.id, {
        ...v, status: 'rejected', decidedAt: new Date().toISOString(),
        rejectReason: reason.trim(), updatedAt: new Date().toISOString(),
      });
      await decideRequest(rec, 'rejected', { rejectReason: reason.trim() });
      await logActivity({
        actor: ADMIN_USERNAME, username: v.username, name: v.name, action: 'reject',
        details: `رفض طلب ${v.name} (@${v.username}) — ${planLabel(lang, v.plan)} بقيمة ${v.amount} جنيه${reason.trim() ? ` — السبب: ${reason.trim()}` : ''}`,
        amount: v.amount, plan: v.plan,
      });
      await reloadAll();
      setRejectTarget(null); setRejectReason('');
      setTab('rejected');
      setNoteMsg(L(`تم رفض طلب «${v.name}» — انتقل لجدول المرفوضة، وهتظهر له رسالة فشل التفعيل.`, `Rejected «${v.name}» — moved to the rejected archive.`));
    } catch { setErr(t.saveError); }
    finally { setBusyId(null); }
  }
  function activate(rec: SubRecord) {
    const v = rec.value;
    const valid = v.endDate && (daysLeft(v.endDate) ?? -1) >= 0;
    void patchSub(rec, {
      status: 'active',
      startDate: valid && v.startDate ? v.startDate : todayISO(),
      endDate: valid ? v.endDate : addDaysISO(todayISO(), PLAN_DAYS[v.plan]),
    }, 'activate', `تنشيط حساب ${v.name} (@${v.username})`);
  }
  function extend(rec: SubRecord, days: number, amount: number, action: string) {
    const v = rec.value;
    const base = v.endDate && (daysLeft(v.endDate) ?? -1) >= 0 ? v.endDate : todayISO();
    const endDate = addDaysISO(base, days);
    void patchSub(rec, {
      status: 'active', startDate: v.startDate || todayISO(), endDate,
      paidTotal: (v.paidTotal || 0) + amount,
    }, action, `تمديد اشتراك ${v.name} (@${v.username}) ${days === 30 ? 'شهر' : 'سنة'} بقيمة ${amount} جنيه — النهاية الجديدة ${endDate}`, amount);
  }
  async function remove(rec: SubRecord) {
    setBusyId(rec.id); setErr(''); setNoteMsg('');
    try {
      await logActivity({ actor: ADMIN_USERNAME, username: rec.value.username, name: rec.value.name, action: 'delete', details: `حذف اليوزر ${rec.value.name} (@${rec.value.username}) — ${rec.value.mobile}`, plan: rec.value.plan });
      await deleteSubscriber(rec.id);
      await reloadAll();
      setNoteMsg(L(`تم حذف اليوزر «${rec.value.name}» — الحركة متسجلة في سجل الحركات.`, `Deleted «${rec.value.name}».`));
    } catch { setErr(t.saveError); }
    finally { setBusyId(null); setConfirmId(null); }
  }
  async function confirmReset(rec: SubRecord) {
    const ok = await patchSub(rec, { passwordResetAt: new Date().toISOString() }, 'password_reset',
      `إعادة تعيين كلمة سر ${rec.value.name} (@${rec.value.username}) بطلب الأدمن — بدون عرض أي كلمة سر`);
    if (ok) {
      setResetTarget(null);
      setNoteMsg(L(`اتسجلت إعادة تعيين كلمة سر «${rec.value.name}» في سجل الحركات.`, `Password reset recorded for «${rec.value.name}».`));
    }
  }

  /* ---------- export ---------- */
  function rowsSheet(rows: ArchiveRow[], title: string): SheetData {
    return {
      name: title,
      headers: [L('التاريخ والوقت', 'Date & time'), L('اسم المشترك', 'Subscriber'), L('اليوزر نيم', 'Username'), L('الموبايل', 'Mobile'), L('الخطة', 'Plan'), L('المبلغ', 'Amount'), L('مرجع تحويل إنستاباي', 'InstaPay reference'), L('حالة الطلب', 'Request status'), L('حالة الحساب', 'Account status'), L('تاريخ القبول / الرفض', 'Decision date'), L('سبب الرفض', 'Reject reason'), L('بداية الاشتراك', 'Start'), L('نهاية الاشتراك', 'End'), L('المتبقي بالأيام', 'Days left')],
      rows: rows.map((r) => [
        fmtDT(r.requestedAt), r.name, r.username, r.mobile, planLabel(lang, r.plan), r.amount,
        r.transferRef || '—', reqLabel(r.reqStatus), t.statusLabels[r.eff], fmtDT(r.decidedAt),
        r.rejectReason || '—', r.startDate || '—', r.endDate || '—',
        daysLeft(r.endDate) === null ? '—' : daysLeft(r.endDate)!,
      ]),
    };
  }
  function rowsReport(rows: ArchiveRow[], title: string): ReportData {
    const total = rows.reduce((a, r) => a + r.amount, 0);
    const summary = [
      `${title} — ${fmt(rows.length)} ${L('سجل', 'records')}، ${L('إجمالي المبالغ', 'total amount')} ${fmt(total)} ${t.egp}.`,
      `${L('كل اليوزرات', 'All users')}: ${fmt(subscribers.length)} · ${L('النشطين', 'Active')}: ${fmt(tabCounts.active)} · ${L('تحت التسوية', 'Under review')}: ${fmt(tabCounts.pending)} · ${L('المنتهين', 'Expired')}: ${fmt(tabCounts.expired)}.`,
      `${L('إجمالي المقبولة', 'Approved total')}: ${fmt(revenueTotal)} ${t.egp} · ${L('الشهر الحالي', 'This month')}: ${fmt(monthRevenue)} ${t.egp} · ${L('تحت التسوية المنتظرة', 'Pending waiting')}: ${fmt(pendingAmount)} ${t.egp}.`,
    ];
    const kpiList = kpis.slice(0, 6).map((k) => ({ label: k.label, value: k.value }));
    const sections = [{
      heading: title,
      lines: rows.slice(0, 60).map((r) => `${fmtDT(r.requestedAt)} — ${r.name} (@${r.username}) · ${r.mobile} · ${planLabel(lang, r.plan)} ${fmt(r.amount)} ${t.egp} · ${L('مرجع', 'Ref')}: ${r.transferRef || '—'} · ${reqLabel(r.reqStatus)} / ${t.statusLabels[r.eff]}${r.decidedAt ? ` · ${L('القرار', 'Decision')}: ${fmtDT(r.decidedAt)}` : ''}${r.rejectReason ? ` · ${L('السبب', 'Reason')}: ${r.rejectReason}` : ''} · ${r.startDate || '—'} ← ${r.endDate || '—'}`),
    }];
    const bars = rows.slice().sort((a, b) => b.amount - a.amount).slice(0, 8).map((r) => ({ label: r.name, value: r.amount }));
    const emailBody = [title, '', ...summary, '', ...sections[0].lines.map((x) => `- ${x}`), '', '— ترتيبك | TARTEEBK'].join('\n');
    return { title, summary, kpis: kpiList, bars, sections, emailBody };
  }
  const reqLabel = (st: ReqStatus | '') => st === 'pending' ? L('تحت التسوية', 'Under review')
    : st === 'approved' ? L('مقبول', 'Approved') : st === 'rejected' ? L('مرفوض', 'Rejected') : '—';
  const reqBadge = (st: ReqStatus | '') => st === 'pending' ? 'bg-[var(--gold-soft)] text-[#8A6A2B]'
    : st === 'approved' ? 'bg-[var(--teal-soft)] text-[var(--teal)]'
    : st === 'rejected' ? 'bg-[var(--rose-soft)] text-[var(--rose)]' : 'bg-slate-100 text-slate-500';

  const shownActivity = useMemo(() => {
    const needle = actQ.trim().toLowerCase();
    return activity
      .filter((a) => {
        if (actFilter && a.value.action !== actFilter) return false;
        const day = (a.value.at || '').slice(0, 10);
        if (actFrom && day < actFrom) return false;
        if (actTo && day > actTo) return false;
        if (needle && !`${a.value.name} ${a.value.username} ${a.value.actor} ${a.value.details}`.toLowerCase().includes(needle)) return false;
        return true;
      })
      .slice().sort((a, b) => String(b.value.at).localeCompare(String(a.value.at)));
  }, [activity, actQ, actFilter, actFrom, actTo]);
  const actionLabel = (a: string) => ACTION_LABELS[a] ? L(ACTION_LABELS[a][0], ACTION_LABELS[a][1]) : a;
  function activitySheet(): SheetData {
    return {
      name: L('سجل الحركات', 'Activity log'),
      headers: [L('التاريخ والوقت', 'Date & time'), L('اليوزر', 'User'), L('الاسم', 'Name'), L('الحركة', 'Action'), L('التفاصيل', 'Details'), L('المبلغ', 'Amount'), L('نفذها', 'Actor')],
      rows: shownActivity.map((a) => [fmtDT(a.value.at), a.value.username, a.value.name, actionLabel(a.value.action), a.value.details, a.value.amount || '—', a.value.actor]),
    };
  }

  const smallBtn = 'flex items-center gap-1.5 font-extrabold rounded-lg px-2.5 py-1.5 text-xs transition-all disabled:opacity-50 hover:-translate-y-0.5 hover:shadow';
  const inputCls = 'w-full border border-[var(--line)] rounded-xl px-3.5 py-2.5 font-semibold outline-none focus:border-[var(--teal)] bg-white';
  const labelCls = 'block text-sm font-extrabold text-[var(--muted)] mb-1.5';
  const activeTab = tabDefs.find((d) => d.id === tab)!;
  const tabTitle = `${L('جدول', 'Table')} ${L(activeTab.ar, activeTab.en)} ${L('المؤرشف', 'archive')}`;

  const actionButtons = (r: ArchiveRow) => {
    const rec = r.sub;
    if (!rec) return <span className="text-xs font-bold text-[var(--muted)]">{L('الحساب محذوف — سجل مؤرشف', 'Account deleted — archived record')}</span>;
    const busy = busyId === rec.id;
    const isPending = rec.value.status === 'pending';
    return (
      <div className="flex flex-wrap gap-1.5 min-w-[330px]">
        {isPending && (
          <>
            <button disabled={busy} onClick={() => void approve(rec)} className={`${smallBtn} bg-[var(--teal)] text-white px-3.5 py-2 text-sm`}><CheckCircle2 className="w-4 h-4" /> {L('قبول الاشتراك', 'Approve')}</button>
            <button disabled={busy} onClick={() => { setRejectTarget(rec); setRejectReason(''); }} className={`${smallBtn} bg-[var(--rose)] text-white px-3.5 py-2 text-sm`}><Ban className="w-4 h-4" /> {L('رفض', 'Reject')}</button>
          </>
        )}
        {r.eff !== 'active' && <button disabled={busy} onClick={() => activate(rec)} className={`${smallBtn} bg-emerald-600 text-white`}><Play className="w-3.5 h-3.5" /> {L('تنشيط', 'Activate')}</button>}
        {r.eff !== 'suspended' && <button disabled={busy} onClick={() => void patchSub(rec, { status: 'suspended' }, 'suspend', `إيقاف مؤقت لحساب ${rec.value.name} (@${rec.value.username})`)} className={`${smallBtn} bg-orange-500 text-white`}><Pause className="w-3.5 h-3.5" /> {L('إيقاف مؤقت', 'Suspend')}</button>}
        {r.eff !== 'disabled' && <button disabled={busy} onClick={() => void patchSub(rec, { status: 'disabled' }, 'disable', `تعطيل حساب ${rec.value.name} (@${rec.value.username})`)} className={`${smallBtn} bg-slate-700 text-white`}><UserX className="w-3.5 h-3.5" /> {L('تعطيل', 'Disable')}</button>}
        <button disabled={busy} onClick={() => extend(rec, 30, PLAN_AMOUNT.monthly, 'extend_month')} className={`${smallBtn} bg-[var(--gold)] text-[#0F172A]`}><CalendarPlus className="w-3.5 h-3.5" /> {t.extendMonth}</button>
        <button disabled={busy} onClick={() => extend(rec, 365, PLAN_AMOUNT.yearly, 'extend_year')} className={`${smallBtn} bg-[var(--purple)] text-white`}><CalendarPlus className="w-3.5 h-3.5" /> {t.extendYear}</button>
        <button disabled={busy} onClick={() => setResetTarget(rec)} className={`${smallBtn} bg-[var(--navy)] text-white`}><KeyRound className="w-3.5 h-3.5" /> {L('إعادة تعيين كلمة السر', 'Reset password')}</button>
        {confirmId === rec.id ? (
          <>
            <button disabled={busy} onClick={() => void remove(rec)} className={`${smallBtn} bg-[var(--rose)] text-white`}>{t.confirmDelete}</button>
            <button onClick={() => setConfirmId(null)} className={`${smallBtn} text-[var(--muted)]`}>{t.cancel}</button>
          </>
        ) : (
          <button disabled={busy} onClick={() => setConfirmId(rec.id)} className={`${smallBtn} border border-[var(--rose)]/50 text-[var(--rose)] hover:bg-[var(--rose-soft)]`}><Trash2 className="w-3.5 h-3.5" /> {t.del}</button>
        )}
      </div>
    );
  };

  return (
    <div className="mt-6 space-y-6">
      {/* رأس الأدمن */}
      <section className="rounded-[20px] overflow-hidden border border-[var(--line)] shadow-lg">
        <div className="px-5 sm:px-7 py-5 flex flex-wrap items-center gap-5" style={{ background: 'linear-gradient(120deg,#082F49 0%,#0B4A5E 55%,#0E7C86 100%)' }}>
          <span className="bg-white rounded-2xl px-4 py-2 shadow"><BrandLogo className="w-28 sm:w-36" /></span>
          <div className="min-w-0 flex-1 text-white">
            <div className="font-black text-xl sm:text-2xl flex items-center gap-2.5"><ShieldCheck className="w-7 h-7 text-[var(--gold)] shrink-0" /> {t.adminTitle}</div>
            <div className="mt-1 text-sm font-bold text-white/85 [overflow-wrap:anywhere]">
              {L('حساب الأدمن', 'Admin account')}: <span dir="ltr" className="num">{ADMIN_USERNAME}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-black">
              <span className="bg-[var(--gold)] text-[#0F172A] rounded-lg px-3 py-1.5">{L('تحت التسوية', 'Under review')}: {fmt(tabCounts.pending)}</span>
              <span className="bg-white/15 text-white rounded-lg px-3 py-1.5">{L('طلبات اليوم', "Today's requests")}: {fmt(todayRequests)}</span>
              <span className="bg-[var(--rose)] text-white rounded-lg px-3 py-1.5 flex items-center gap-1.5"><Bell className="w-3.5 h-3.5" /> {L('مشاكل جديدة', 'New issues')}: {fmt(openTickets.length)}</span>
              <span className="bg-white/15 text-white rounded-lg px-3 py-1.5">{L('مبالغ الشهر', 'This month')}: {fmt(monthRevenue)} {t.egp}</span>
            </div>
          </div>
          <button onClick={() => void reloadAll()} className="flex items-center gap-2 bg-[var(--gold)] text-[#0F172A] font-extrabold rounded-2xl px-5 py-3 hover:brightness-105 hover:-translate-y-0.5 hover:shadow-xl transition-all">
            <RefreshCw className="w-5 h-5" /> {L('تحديث البيانات', 'Refresh')}
          </button>
        </div>
        <div className="bg-[var(--gold-soft)] px-5 sm:px-7 py-3 flex items-start gap-2.5 text-sm font-semibold text-[#8A6A2B]">
          <Info className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="[overflow-wrap:anywhere]">{t.sharedNote} {L('كلمات سر المشتركين لا تُعرض ولا تُحفظ كنص مكشوف أبدا.', 'Subscriber passwords are never shown or stored in plain text.')}</span>
        </div>
      </section>

      {err && <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-800 rounded-[18px] px-4 py-3 font-semibold text-sm"><AlertTriangle className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{err}</span></div>}
      {noteMsg && <div className="flex items-start gap-3 bg-[var(--teal-soft)] border border-[var(--teal)]/40 text-[var(--teal)] rounded-[18px] px-4 py-3 font-extrabold text-sm"><CheckCircle2 className="w-5 h-5 shrink-0" /><span className="[overflow-wrap:anywhere]">{noteMsg}</span></div>}

      {/* كروت كبيرة */}
      <section className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((k) => <Kpi key={k.label} icon={k.icon} label={k.label} value={k.value} sub={k.sub} tone={k.tone} />)}
      </section>

      {/* مشاكل وطلبات دعم + طلبات نسيان كلمة السر */}
      <section className={`${card} p-5 sm:p-6 border-2 ${openTickets.length ? 'border-[var(--rose)]/50' : 'border-[var(--line)]'}`}>
        <h2 className="font-black text-lg flex flex-wrap items-center gap-2.5">
          <IconBadge icon={MessageCircle} tone="rose" size="sm" /> {L('مشاكل وطلبات دعم المستخدمين', 'User issues & support requests')}
          <span className="text-sm font-bold text-[var(--muted)]">{fmt(tickets.length)} {L('طلب', 'requests')} · {fmt(openTickets.length)} {L('جديدة', 'new')}</span>
          {openTickets.length > 0 && <span className="flex items-center gap-1.5 bg-[var(--rose)] text-white text-xs font-black rounded-full px-3 py-1"><Bell className="w-3.5 h-3.5" /> {L('تنبيه: مشاكل بانتظار الرد', 'Alert: issues waiting')}</span>}
        </h2>
        {tickets.length ? (
          <ul className="mt-4 space-y-3">
            {tickets.slice().sort((a, b) => String(b.value.createdAt).localeCompare(String(a.value.createdAt))).map((x) => (
              <li key={x.id} className={`border rounded-2xl px-4 py-4 ${x.value.status === 'open' ? 'border-[var(--rose)]/40 bg-[var(--rose-soft)]/50' : 'border-[var(--line)]'}`}>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-black [overflow-wrap:anywhere]">{x.value.subject}</span>
                  <span className={`text-xs font-extrabold rounded-lg px-2.5 py-1 ${x.value.status === 'resolved' ? 'bg-[var(--teal-soft)] text-[var(--teal)]' : x.value.status === 'answered' ? 'bg-[var(--purple-soft)] text-[var(--purple)]' : 'bg-[var(--rose)] text-white'}`}>
                    {x.value.status === 'open' ? L('جديدة', 'New') : x.value.status === 'answered' ? L('تم الرد', 'Answered') : L('اتحلت', 'Resolved')}
                  </span>
                  <span className="text-xs font-bold text-[var(--muted)] num">{fmtDT(x.value.createdAt)}</span>
                </div>
                <div className="mt-1 text-sm font-bold text-[var(--muted)] [overflow-wrap:anywhere]">
                  {x.value.name} · <span dir="ltr">@{x.value.username}</span>{x.value.mobile ? <> · <span dir="ltr" className="num">{x.value.mobile}</span></> : null}
                </div>
                <p className="mt-2 font-semibold text-slate-700 leading-7 [overflow-wrap:anywhere]">{x.value.message}</p>
                <div className="mt-3 flex flex-col sm:flex-row gap-2.5">
                  <input value={replyDrafts[x.id] ?? x.value.reply}
                    onChange={(e) => setReplyDrafts((d) => ({ ...d, [x.id]: e.target.value }))}
                    placeholder={L('اكتب ردك على المستخدم…', 'Write your reply…')}
                    className="flex-1 border border-[var(--line)] rounded-xl px-3.5 py-2.5 font-semibold outline-none focus:border-[var(--teal)] bg-white" />
                  <button disabled={busyId === x.id} onClick={() => void answerTicket(x, 'answered')}
                    className="flex items-center justify-center gap-2 bg-[var(--purple)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm disabled:opacity-60">
                    <Send className="w-4 h-4" /> {L('الرد على المشكلة', 'Reply')}
                  </button>
                  <button disabled={busyId === x.id} onClick={() => void answerTicket(x, 'resolved')}
                    className="flex items-center justify-center gap-2 bg-[var(--teal)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm disabled:opacity-60">
                    <CheckCircle2 className="w-4 h-4" /> {L('حل المشكلة', 'Resolve')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 font-bold text-[var(--muted)]">{L('لا توجد مشاكل أو طلبات دعم لسه — أي مشكلة يبعتها مستخدم من جوه النظام هتظهر هنا فورا. وطلبات نسيان كلمة السر بتظهر في سجل الحركات تحت.', 'No issues yet — any issue a user sends from inside the system appears here immediately. Forgot-password requests appear in the activity log below.')}</p>
        )}
      </section>

      {/* شارتات */}
      <div className="grid lg:grid-cols-3 gap-6">
        <section className={`${card} p-5 sm:p-6 lg:col-span-2`}>
          <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={BarChart3} tone="navy" size="sm" /> {L('اشتراكات آخر 6 شهور — المبالغ المقبولة وعدد الطلبات', 'Last 6 months — approved amounts & requests')}</h2>
          <div dir="ltr" className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months6} margin={{ top: 8, right: 8, bottom: 0, left: 4 }}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fontFamily: 'Cairo' }} tickMargin={8} interval={0} angle={-14} textAnchor="end" height={48} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} width={64} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} width={36} allowDecimals={false} />
                <Tooltip formatter={(v: number, name: string) => [fmt(v), name]} />
                <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 13, fontWeight: 700 }} />
                <Bar yAxisId="left" dataKey="amount" name={L('المبالغ المقبولة (جنيه)', 'Approved amount (EGP)')} fill="#0E7C86" radius={[8, 8, 0, 0]} />
                <Bar yAxisId="right" dataKey="count" name={L('عدد الطلبات', 'Requests')} fill="#C9973F" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={PieIcon} tone="gold" size="sm" /> {L('توزيع الخطط', 'Plan distribution')}</h2>
          {planData.length ? (
            <div dir="ltr" className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={planData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={92} paddingAngle={2}>
                    {planData.map((_, i) => <RCell key={i} fill={i === 0 ? '#0E7C86' : '#C9973F'} />)}
                  </Pie>
                  <Tooltip formatter={(v: number, name: string) => [fmt(v), name]} />
                  <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 13, fontWeight: 700 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="mt-6 text-center font-bold text-[var(--muted)]">{t.noSubs}</p>}
          <div className="mt-2 grid grid-cols-2 gap-3 text-center">
            <div className="bg-[var(--teal-soft)] rounded-xl py-2.5"><div className="text-xs font-extrabold text-[var(--muted)]">{t.monthly} · 50 {t.egp}</div><div className="font-black text-lg num">{fmt(subscribers.filter((s) => s.value.plan === 'monthly').length)}</div></div>
            <div className="bg-[var(--gold-soft)] rounded-xl py-2.5"><div className="text-xs font-extrabold text-[var(--muted)]">{t.yearly} · 300 {t.egp}</div><div className="font-black text-lg num">{fmt(subscribers.filter((s) => s.value.plan === 'yearly').length)}</div></div>
          </div>
        </section>
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={PieIcon} tone="purple" size="sm" /> {L('حالات المشتركين', 'Subscriber statuses')}</h2>
          {statusData.length ? (
            <div dir="ltr" className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={46} outerRadius={84} paddingAngle={2}>
                    {statusData.map((_, i) => <RCell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number, name: string) => [fmt(v), name]} />
                  <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 12, fontWeight: 700 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="mt-6 text-center font-bold text-[var(--muted)]">{t.noSubs}</p>}
        </section>
        <section className={`${card} p-5 sm:p-6 lg:col-span-2`}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={History} tone="teal" size="sm" /> {L('آخر الحركات', 'Latest activity')}</h2>
            <button onClick={() => document.getElementById('activity-log')?.scrollIntoView({ behavior: 'smooth' })} className="ms-auto flex items-center gap-2 font-extrabold text-sm text-[var(--teal)] hover:underline">
              <ClipboardList className="w-4 h-4" /> {L('سجل الحركات الكامل', 'Full activity log')}
            </button>
          </div>
          {activity.length ? (
            <ul className="mt-4 space-y-2.5">
              {activity.slice().sort((a, b) => String(b.value.at).localeCompare(String(a.value.at))).slice(0, 5).map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-slate-50 border border-[var(--line)] rounded-xl px-4 py-2.5 text-sm">
                  <span className="font-black text-[var(--navy)]">{actionLabel(a.value.action)}</span>
                  <span className="font-semibold [overflow-wrap:anywhere] flex-1 min-w-[180px]">{a.value.details}</span>
                  <span className="text-xs font-bold text-[var(--muted)] num">{fmtDT(a.value.at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-5 font-bold text-[var(--muted)]">{L('لا توجد حركات مسجلة بعد — أول تسجيل أو قبول هيظهر هنا.', 'No activity recorded yet.')}</p>}
        </section>
      </div>

      {/* تابات مؤرشفة */}
      <section className={`${card} overflow-hidden`}>
        <div className="px-5 pt-5">
          <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Archive} tone="gold" size="sm" /> {L('الجداول المؤرشفة', 'Archived tables')}</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {tabDefs.map((d) => (
              <button key={d.id} onClick={() => setTab(d.id)}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 font-extrabold text-sm transition-all hover:-translate-y-0.5 hover:shadow ${tab === d.id ? `${d.cls} shadow-md` : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                <d.icon className="w-4 h-4 shrink-0" /> {L(d.ar, d.en)}
                <span className={`rounded-lg px-2 py-0.5 text-xs font-black num ${tab === d.id ? 'bg-white/25' : 'bg-white text-[var(--muted)]'}`}>{fmt(tabCounts[d.id])}</span>
              </button>
            ))}
          </div>
        </div>

        {/* فلاتر */}
        <div className="px-5 py-4 border-b border-[var(--line)]">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="block"><span className={labelCls}>{L('بحث', 'Search')}</span>
              <span className="relative block">
                <Search className="w-5 h-5 absolute start-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchSub} className={`${inputCls} ps-10`} />
              </span></label>
            <label className="block"><span className={labelCls}>{t.plan}</span>
              <select value={planFilter} onChange={(e) => setPlanFilter(e.target.value)} className={inputCls}>
                <option value="">{L('كل الخطط', 'All plans')}</option>
                <option value="monthly">{t.monthly} — 50 {t.egp}</option>
                <option value="yearly">{t.yearly} — 300 {t.egp}</option>
              </select></label>
            <label className="block"><span className={labelCls}>{t.colStatus}</span>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputCls}>
                <option value="">{t.allStatuses}</option>
                {statusOrder.map((st) => <option key={st} value={st}>{t.statusLabels[st]}</option>)}
                <option value="approved">{L('طلب مقبول', 'Approved request')}</option>
              </select></label>
            <label className="block"><span className={labelCls}>{L('من تاريخ الطلب', 'Request from')}</span>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls} /></label>
            <label className="block"><span className={labelCls}>{L('إلى تاريخ الطلب', 'Request to')}</span>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inputCls} /></label>
            <label className="block"><span className={labelCls}>{L('الترتيب', 'Sort')}</span>
              <select value={sortMode} onChange={(e) => setSortMode(e.target.value)} className={inputCls}>
                <option value="newest">{L('الأحدث أولا', 'Newest first')}</option>
                <option value="oldest">{L('الأقدم أولا', 'Oldest first')}</option>
                <option value="amount-desc">{L('المبلغ: الأعلى', 'Amount: high to low')}</option>
                <option value="amount-asc">{L('المبلغ: الأقل', 'Amount: low to high')}</option>
                <option value="name">{L('الاسم أبجدي', 'Name A–Z')}</option>
                <option value="end">{L('أقرب نهاية اشتراك', 'Nearest expiry')}</option>
              </select></label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <span className="font-black">{tabTitle}</span>
            <span className="text-sm font-bold text-[var(--muted)]">{fmt(shown.length)} {L('سجل', 'records')} · {fmt(shown.reduce((a, r) => a + r.amount, 0))} {t.egp}</span>
            <span className="ms-auto flex flex-wrap gap-2">
              <button onClick={() => { const rep = rowsReport(shown, tabTitle); downloadExcelFormatted(rep.title, rowsSheet(shown, tabTitle), [rep.title, ...rep.summary]); }}
                className="flex items-center gap-2 bg-[var(--teal)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm hover:brightness-110 hover:-translate-y-0.5 transition-all">
                <FileSpreadsheet className="w-4 h-4" /> {L('تصدير إكسل', 'Export Excel')}
              </button>
              <button onClick={() => void downloadReportPDF(rowsReport(shown, tabTitle))}
                className="flex items-center gap-2 bg-[var(--navy)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-slate-800 hover:-translate-y-0.5 transition-all">
                <FileText className="w-4 h-4" /> {L('تصدير PDF', 'Export PDF')}
              </button>
              {(q || planFilter || statusFilter || from || to) && (
                <button onClick={() => { setQ(''); setPlanFilter(''); setStatusFilter(''); setFrom(''); setTo(''); }}
                  className="flex items-center gap-2 font-extrabold rounded-xl px-4 py-2.5 text-sm text-[var(--muted)] hover:text-[var(--ink)]">
                  <RotateCcw className="w-4 h-4" /> {L('مسح الفلاتر', 'Clear filters')}
                </button>
              )}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[680px] overflow-y-auto">
          <table className="w-full text-sm min-w-[1520px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[var(--navy)] text-white text-start">
                {[L('التاريخ والوقت', 'Date & time'), L('المشترك', 'Subscriber'), L('الموبايل', 'Mobile'), t.colPlan, L('مرجع إنستاباي', 'InstaPay ref'), L('حالة الطلب', 'Request'), t.colStatus, L('تاريخ القبول / الرفض', 'Decision date'), L('سبب الرفض', 'Reject reason'), t.colStart, t.colEnd, t.colRemaining, t.colActions].map((h) => (
                  <th key={h} className="px-4 py-3.5 font-extrabold text-start whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => {
                const left = daysLeft(r.endDate);
                return (
                  <tr key={r.key} className={`border-t border-[var(--line)] align-top transition-colors hover:bg-[var(--teal-soft)]/50 ${i % 2 ? 'bg-slate-50' : 'bg-white'} ${r.reqStatus === 'pending' ? 'bg-[var(--gold-soft)]/50' : ''}`}>
                    <td className="px-4 py-3 font-bold num whitespace-nowrap">{fmtDT(r.requestedAt)}</td>
                    <td className="px-4 py-3 min-w-[170px]">
                      <div className="font-black [overflow-wrap:anywhere]">{r.name}</div>
                      <div className="text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]" dir="ltr">@{r.username}</div>
                      {r.accountName && r.accountName !== r.username && <div className="text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">{r.accountName}</div>}
                    </td>
                    <td className="px-4 py-3 font-bold num whitespace-nowrap" dir="ltr">{r.mobile}</td>
                    <td className="px-4 py-3 font-bold whitespace-nowrap">{planLabel(lang, r.plan)}<br /><span className="num font-black">{fmt(r.amount)} {t.egp}</span></td>
                    <td className="px-4 py-3 font-bold [overflow-wrap:anywhere] max-w-[160px]">{r.transferRef || '—'}</td>
                    <td className="px-4 py-3"><span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${reqBadge(r.reqStatus)}`}>{reqLabel(r.reqStatus)}</span></td>
                    <td className="px-4 py-3">{r.sub ? <SubStatusBadge lang={lang} v={r.sub.value} /> : <span className="text-xs font-bold text-[var(--muted)]">{t.statusLabels[r.eff]}</span>}</td>
                    <td className="px-4 py-3 font-bold num whitespace-nowrap">{fmtDT(r.decidedAt)}</td>
                    <td className="px-4 py-3 font-semibold [overflow-wrap:anywhere] max-w-[190px]">{r.rejectReason || '—'}</td>
                    <td className="px-4 py-3 font-bold num whitespace-nowrap">{r.startDate || '—'}</td>
                    <td className="px-4 py-3 font-bold num whitespace-nowrap">{r.endDate || '—'}</td>
                    <td className={`px-4 py-3 font-black num whitespace-nowrap ${left !== null && left < 0 ? 'text-[var(--rose)]' : left !== null && left <= 7 ? 'text-[#8A6A2B]' : 'text-[var(--teal)]'}`}>
                      {left === null ? '—' : left >= 0 ? `${fmt(left)} ${t.days}` : `${t.expiredAgo} ${fmt(-left)} ${t.days}`}
                    </td>
                    <td className="px-4 py-3">{actionButtons(r)}</td>
                  </tr>
                );
              })}
              {!shown.length && (
                <tr><td colSpan={13} className="px-5 py-10 text-center">
                  <span className="flex flex-col items-center gap-3"><BrandLogo className="w-24" /><span className="font-bold text-[var(--muted)]">{tab === 'pending' ? t.noRequests : t.noSubs}</span></span>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* سجل الحركات الكامل */}
      <section id="activity-log" className={`${card} overflow-hidden`}>
        <div className="px-5 pt-5 pb-4 border-b border-[var(--line)]">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={History} tone="purple" size="sm" /> {L('سجل الحركات الكامل المؤرشف', 'Full archived activity log')}</h2>
            <span className="text-sm font-bold text-[var(--muted)]">{fmt(shownActivity.length)} {L('حركة', 'events')}</span>
            <span className="ms-auto flex flex-wrap gap-2">
              <button onClick={() => downloadExcelFormatted(L('سجل الحركات — ترتيبك', 'Activity log — Tarteebk'), activitySheet(), [L('سجل الحركات الكامل المؤرشف', 'Full archived activity log'), `${fmt(shownActivity.length)} ${L('حركة', 'events')}`])}
                className="flex items-center gap-2 bg-[var(--teal)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm hover:brightness-110 hover:-translate-y-0.5 transition-all">
                <FileSpreadsheet className="w-4 h-4" /> {L('تصدير إكسل', 'Export Excel')}
              </button>
              <button onClick={() => void downloadReportPDF({
                title: L('سجل الحركات — ترتيبك', 'Activity log — Tarteebk'),
                summary: [`${fmt(shownActivity.length)} ${L('حركة مؤرشفة بالتاريخ والوقت', 'archived events with date & time')}.`],
                kpis: kpis.slice(0, 4).map((k) => ({ label: k.label, value: k.value })),
                bars: [],
                sections: [{ heading: L('الحركات', 'Events'), lines: shownActivity.slice(0, 60).map((a) => `${fmtDT(a.value.at)} — ${actionLabel(a.value.action)} — ${a.value.details}`) }],
                emailBody: shownActivity.slice(0, 60).map((a) => `${fmtDT(a.value.at)} — ${actionLabel(a.value.action)} — ${a.value.details}`).join('\n'),
              })}
                className="flex items-center gap-2 bg-[var(--navy)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-slate-800 hover:-translate-y-0.5 transition-all">
                <FileText className="w-4 h-4" /> {L('تصدير PDF', 'Export PDF')}
              </button>
            </span>
          </div>
          <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block"><span className={labelCls}>{L('بحث في الحركات', 'Search activity')}</span>
              <span className="relative block">
                <Search className="w-5 h-5 absolute start-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input value={actQ} onChange={(e) => setActQ(e.target.value)} placeholder={L('اسم، يوزر، تفاصيل…', 'Name, username, details…')} className={`${inputCls} ps-10`} />
              </span></label>
            <label className="block"><span className={labelCls}>{L('نوع الحركة', 'Action type')}</span>
              <select value={actFilter} onChange={(e) => setActFilter(e.target.value)} className={inputCls}>
                <option value="">{L('كل الحركات', 'All actions')}</option>
                {Object.keys(ACTION_LABELS).map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}
              </select></label>
            <label className="block"><span className={labelCls}>{L('من تاريخ', 'From')}</span>
              <input type="date" value={actFrom} onChange={(e) => setActFrom(e.target.value)} className={inputCls} /></label>
            <label className="block"><span className={labelCls}>{L('إلى تاريخ', 'To')}</span>
              <input type="date" value={actTo} onChange={(e) => setActTo(e.target.value)} className={inputCls} /></label>
          </div>
        </div>
        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <table className="w-full text-sm min-w-[980px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[var(--navy)] text-white text-start">
                {[L('التاريخ والوقت', 'Date & time'), L('اليوزر', 'User'), L('الحركة', 'Action'), L('التفاصيل', 'Details'), L('المبلغ', 'Amount'), L('نفذها', 'Actor')].map((h) => (
                  <th key={h} className="px-4 py-3.5 font-extrabold text-start whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shownActivity.map((a, i) => (
                <tr key={a.id} className={`border-t border-[var(--line)] align-top hover:bg-[var(--teal-soft)]/50 ${i % 2 ? 'bg-slate-50' : 'bg-white'}`}>
                  <td className="px-4 py-3 font-bold num whitespace-nowrap">{fmtDT(a.value.at)}</td>
                  <td className="px-4 py-3 min-w-[150px]">
                    <div className="font-black [overflow-wrap:anywhere]">{a.value.name || '—'}</div>
                    <div className="text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]" dir="ltr">@{a.value.username}</div>
                  </td>
                  <td className="px-4 py-3"><span className="inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap bg-[var(--purple-soft)] text-[var(--purple)]">{actionLabel(a.value.action)}</span></td>
                  <td className="px-4 py-3 font-semibold [overflow-wrap:anywhere] min-w-[300px]">{a.value.details}</td>
                  <td className="px-4 py-3 font-black num whitespace-nowrap">{a.value.amount ? `${fmt(a.value.amount)} ${t.egp}` : '—'}</td>
                  <td className="px-4 py-3 font-bold [overflow-wrap:anywhere] max-w-[200px]" dir="ltr">{a.value.actor}</td>
                </tr>
              ))}
              {!shownActivity.length && (
                <tr><td colSpan={6} className="px-5 py-10 text-center">
                  <span className="flex flex-col items-center gap-3"><BrandLogo className="w-24" /><span className="font-bold text-[var(--muted)]">{L('لا توجد حركات مطابقة.', 'No matching activity.')}</span></span>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* رفض بسبب */}
      {rejectTarget && (
        <div className="fixed inset-0 overflow-y-auto bg-black/55 z-50 pt-[max(1rem,var(--safe-area-inset-top))] pb-6">
          <div className="min-h-full flex items-center justify-center px-4">
            <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-md p-6 border-t-8 border-[var(--rose)]">
              <div className="flex justify-center"><BrandLogo className="w-28" /></div>
              <h2 className="mt-2 font-black text-xl text-center">{L('رفض طلب الاشتراك', 'Reject subscription request')}</h2>
              <p className="mt-2 text-sm font-semibold text-[var(--muted)] text-center [overflow-wrap:anywhere]">
                {rejectTarget.value.name} <span dir="ltr">(@{rejectTarget.value.username})</span> — {planLabel(lang, rejectTarget.value.plan)} · {fmt(rejectTarget.value.amount)} {t.egp}
              </p>
              <label className="block mt-4"><span className={labelCls}>{L('سبب الرفض (هيتسجل في الأرشيف وسجل الحركات)', 'Reject reason (archived & logged)')}</span>
                <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3}
                  placeholder={L('مثال: مرجع التحويل غير صحيح / المبلغ ناقص…', 'e.g. wrong transfer reference…')}
                  className={`${inputCls} resize-y`} /></label>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button disabled={busyId === rejectTarget.id} onClick={() => void reject(rejectTarget, rejectReason)}
                  className="flex-1 flex items-center justify-center gap-2 bg-[var(--rose)] text-white font-extrabold rounded-2xl px-5 py-3.5 hover:brightness-110 disabled:opacity-60">
                  <Ban className="w-5 h-5" /> {L('تأكيد الرفض', 'Confirm reject')}
                </button>
                <button onClick={() => setRejectTarget(null)} className={btnGhost}>{t.cancel}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* إعادة تعيين كلمة السر */}
      {resetTarget && (
        <div className="fixed inset-0 overflow-y-auto bg-black/55 z-50 pt-[max(1rem,var(--safe-area-inset-top))] pb-6">
          <div className="min-h-full flex items-center justify-center px-4">
            <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-md p-6 border-t-8 border-[var(--gold)]">
              <div className="flex justify-center"><BrandLogo className="w-28" /></div>
              <h2 className="mt-2 font-black text-xl text-center flex items-center justify-center gap-2"><KeyRound className="w-6 h-6 text-[var(--gold)]" /> {L('إعادة تعيين كلمة السر', 'Reset password')}</h2>
              <p className="mt-2 text-sm font-semibold text-[var(--muted)] text-center [overflow-wrap:anywhere]">
                {resetTarget.value.name} <span dir="ltr">(@{resetTarget.value.username})</span>
              </p>
              <div className="mt-4 flex items-start gap-2.5 bg-[var(--gold-soft)] border border-[var(--gold)]/40 rounded-2xl px-4 py-3 text-sm font-semibold text-[#8A6A2B]">
                <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
                <span className="[overflow-wrap:anywhere]">
                  {L('كلمات سر المشتركين لا تُعرض ولا تُحفظ كنص مكشوف في النظام، فمفيش كلمة سر قديمة تتشاف. التأكيد هنا بيسجل إعادة التعيين بتاريخها ووقتها في سجل الحركات وعلى حساب اليوزر.', 'Subscriber passwords are never shown or stored in plain text, so there is no old password to view. Confirming records the reset with date & time in the activity log and on the user account.')}
                </span>
              </div>
              {resetTarget.value.passwordResetAt && (
                <p className="mt-3 text-sm font-bold text-[var(--muted)] text-center num">{L('آخر إعادة تعيين', 'Last reset')}: {fmtDT(resetTarget.value.passwordResetAt)}</p>
              )}
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button disabled={busyId === resetTarget.id} onClick={() => void confirmReset(resetTarget)}
                  className="flex-1 flex items-center justify-center gap-2 bg-[var(--navy)] text-white font-extrabold rounded-2xl px-5 py-3.5 hover:bg-slate-800 disabled:opacity-60">
                  <KeyRound className="w-5 h-5" /> {L('تأكيد إعادة التعيين', 'Confirm reset')}
                </button>
                <button onClick={() => setResetTarget(null)} className={btnGhost}>{t.cancel}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}



/* ================= app ================= */
type Stage = 'welcome' | 'input' | 'mapped' | 'dashboard' | 'rep' | 'person' | 'report' | 'pivot' | 'pricing' | 'account' | 'admin' | 'support' | 'manage';

/* أسعار الاستخدام الافتراضية قبل تحميل الأسعار الحقيقية من قاعدة البيانات —
   قيمة فارغة بدون أسعار حتى لا يُحسب أي مبلغ قبل التحميل */
const DEFAULT_USAGE_PRICING = { enabled: true, prices: {} as Record<string, number>, updatedAt: '', updatedBy: '' };

function App() {
  const [stage, setStage] = useState<Stage>('welcome');
  const [lang, setLang] = useState<Lang>('ar');
  const t = T[lang];
  const [subscribers, setSubscribers] = useState<SubRecord[]>([]);
  const [chosenPlan, setChosenPlan] = useState<PlanId>('monthly');
  const [currentSubId, setCurrentSubId] = useState<string | null>(null);
  const [authView, setAuthView] = useState<AuthView>('welcome');
  /* فصل كامل: admin = 3 أدوات فقط، user = كل نظام المستخدمين بدون أدوات الأدمن */
  const [workspace, setWorkspace] = useState<'admin' | 'user'>('user');
  const [pricingVersion, setPricingVersion] = useState(0);
  const [rememberedUsername, setRememberedUsername] = useState('');
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [lockedFeature, setLockedFeature] = useState<FeatureId | null>(null);
  /* المحاسبة بالاستخدام: عداد المستحق + رسالة الخصم الصغيرة */
  const [usageDue, setUsageDue] = useState(0);
  const [usageToast, setUsageToast] = useState('');
  const usagePricingRef = useRef<UsagePricing>(DEFAULT_USAGE_PRICING);
  const usageDueRef = useRef(0);
  const usageQueueRef = useRef<Promise<void>>(Promise.resolve());
  const usageToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [upgradeMonths, setUpgradeMonths] = useState(0);
  const [sheet, setSheet] = useState<SheetData | null>(null);
  const [kind, setKind] = useState<SheetKind>('generic');
  const [picks, setPicks] = useState<Picks>({ date: -1, value: -1, category: -1, person: -1 });
  const [projectId, setProjectId] = useState<string | null>(null);
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [selectedRep, setSelectedRep] = useState<string | null>(null);
  const [personCtx, setPersonCtx] = useState<PersonCtx | null>(null);
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  const [personColOverride, setPersonColOverride] = useState(-1);
  const [personReport, setPersonReport] = useState<ReportData | null>(null);
  const [personBack, setPersonBack] = useState<Stage>('dashboard');
  const [pivots, setPivots] = useState<PivotConfig[]>([]);
  const [pivotConfig, setPivotConfig] = useState<PivotConfig | null>(null);
  const [pivotReport, setPivotReport] = useState<{ data: ReportData; sheet: SheetData } | null>(null);
  function openPerson(name: string, ctx: PersonCtx, back: Stage = 'dashboard') {
    if (!guardFeature('personFile')) return;
    chargeUsage('personFile');
    setPersonCtx(ctx); setSelectedPerson(name); setPersonReport(null); setPersonBack(back); setStage('person');
  }
  const [sFilters, setSFilters] = useState<SFilter>({ rep: '', region: '', status: '', q: '', from: '', to: '' });
  const [gFilters, setGFilters] = useState<GFilter>({ category: '', q: '', from: '', to: '' });
  const [periodA, setPeriodA] = useState('');
  const [periodB, setPeriodB] = useState('');
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(null);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [projectsError, setProjectsError] = useState('');

  async function reloadProjects() {
    try {
      const recs = await listProjects();
      setProjects(recs.slice().sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))));
      setProjectsError('');
    } catch {
      setProjectsError('تعذر تحميل المشاريع المحفوظة.');
    }
  }
  async function reloadSubscribers() {
    try { setSubscribers(await listSubscribers()); } catch { /* تفضل القائمة الحالية */ }
  }
  useEffect(() => {
    document.title = 'ترتيبك | TARTEEBK'; void reloadProjects(); void reloadSubscribers();
    loadPricingSettings().then(() => setPricingVersion((v) => v + 1)).catch(() => { /* الأسعار الافتراضية */ });
  }, []); // eslint-disable-line
  useEffect(() => { window.scrollTo({ top: 0 }); }, [stage, selectedRep]);
  /* تحميل أسعار الاستخدام وعداد المستحق عند الدخول وعند الرجوع من حسابي/الإدارة */
  useEffect(() => {
    if (currentSubId && (stage === 'input' || stage === 'manage')) void refreshUsage();
  }, [currentSubId, stage]); // eslint-disable-line

  const cols = useMemo(() => (sheet ? analyze(sheet) : []), [sheet]);
  const salesCols = useMemo<SalesCols>(() => (sheet ? detectSalesCols(sheet) : { rep: -1, region: -1, client: -1, product: -1, date: -1, qty: -1, sales: -1, collected: -1, remaining: -1, target: -1, status: -1 }), [sheet]);
  const isSales = kind === 'sales' && salesCols.rep >= 0 && salesCols.sales >= 0;

  function openPivot() {
    if (!guardFeature('pivot')) return;
    if (!sheet) return;
    if (stage !== 'pivot') chargeUsage('pivot');
    if (!pivotConfig) setPivotConfig(defaultPivotConfig(sheet, cols, picks));
    setError(''); setStage('pivot');
  }
  async function persistPivots(next: PivotConfig[], msg: string) {
    setPivots(next);
    if (!projectId || !sheet) {
      setNote(`${msg} احفظ المشروع عشان البيفوت يفضل محفوظ داخل المشروع.`);
      return;
    }
    const existing = projects.find((p) => p.id === projectId);
    const now = new Date().toISOString();
    const value: ProjectValue = {
      name: saveName.trim() || sheet.name, kind, headers: sheet.headers, rows: sheet.rows, picks,
      pivots: next, createdAt: existing?.value.createdAt || now, updatedAt: now,
    };
    if (new Blob([JSON.stringify(value)]).size > 15000) {
      setError('حجم المشروع مع البيفوت أكبر من حد الحفظ (16KB) — قلّل الصفوف أو الأعمدة ثم احفظ.');
      return;
    }
    try {
      const rec = await replaceProjectRecord(projectId, value);
      setProjects((prev) => [rec, ...prev.filter((p) => p.id !== rec.id)]);
      setNote(msg);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر حفظ البيفوت داخل المشروع — حاول تاني.');
    }
  }
  function savePivot(c: PivotConfig) {
    const withId: PivotConfig = { ...c, id: c.id || `pivot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
    setPivotConfig(withId);
    const next = pivots.some((p) => p.id === withId.id)
      ? pivots.map((p) => (p.id === withId.id ? withId : p))
      : [...pivots, withId];
    void persistPivots(next, `تم حفظ البيفوت «${withId.name}» داخل المشروع.`);
  }
  function deletePivot(id: string) {
    if (pivotConfig?.id === id) setPivotConfig({ ...pivotConfig, id: undefined });
    void persistPivots(pivots.filter((p) => p.id !== id), 'تم حذف البيفوت.');
  }
  function duplicatePivot(c: PivotConfig) {
    const copy: PivotConfig = { ...JSON.parse(JSON.stringify(c)) as PivotConfig, id: `pivot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: `${c.name} (نسخة)` };
    void persistPivots([...pivots, copy], `تم تكرار البيفوت باسم «${copy.name}».`);
  }

  const g = useMemo(() => (sheet && !isSales ? computeGeneric(sheet, cols, picks, gFilters, periodA, periodB) : null), [sheet, cols, picks, gFilters, periodA, periodB, isSales]);
  const s = useMemo(() => (sheet && isSales ? computeSales(sheet, salesCols, sFilters, periodA, periodB) : null), [sheet, salesCols, sFilters, periodA, periodB, isSales]);

  /* default periods = last two months */
  useEffect(() => {
    const months = isSales ? s?.months || [] : g?.months || [];
    if (months.length >= 2) {
      if (!periodA || !months.includes(periodA)) setPeriodA(months[months.length - 2]);
      if (!periodB || !months.includes(periodB)) setPeriodB(months[months.length - 1]);
    }
  }, [g?.months, s?.months, isSales]); // eslint-disable-line

  const sheetSizeKb = useMemo(() => {
    if (!sheet) return 0;
    const v: ProjectValue = { name: saveName || sheet.name, kind, headers: sheet.headers, rows: sheet.rows, picks, pivots, createdAt: '', updatedAt: '' };
    return Math.round((new Blob([JSON.stringify(v)]).size / 1024) * 10) / 10;
  }, [sheet, saveName, kind, picks, pivots]);

  function loadSheet(data: SheetData, k: SheetKind, opts: { projectId?: string | null; go: Stage; note?: string; pivots?: PivotConfig[] }) {
    const c = analyze(data);
    setSheet(data); setKind(k); setPicks(suggestPicks(data, c));
    setProjectId(opts.projectId ?? null);
    setSaveName(data.name);
    setSelectedRep(null); setSort(null);
    setPersonColOverride(-1); setPersonCtx(null); setSelectedPerson(null); setPersonReport(null);
    setPivots(opts.pivots || []); setPivotConfig(null); setPivotReport(null);
    setSFilters({ rep: '', region: '', status: '', q: '', from: '', to: '' });
    setGFilters({ category: '', q: '', from: '', to: '' });
    setPeriodA(''); setPeriodB('');
    setError(''); setNote(opts.note || '');
    setStage(opts.go);
  }
  function newSheet() {
    setSheet(null); setProjectId(null); setSelectedRep(null);
    setPivots([]); setPivotConfig(null); setPivotReport(null);
    setError(''); setNote(''); setStage('input');
  }
  /* تسجيل الخروج: مسح كل حالة الجلسة من الذاكرة والرجوع لشاشة البداية فورا.
     مفيش جلسة محفوظة أصلا، فتحديث الصفحة أو قفلها وفتحها بيرجع لشاشة البداية،
     وزرار الرجوع في المتصفح مش بيرجع لأي شاشة داخلية لأن التنقل كله حالة داخلية. */
  function logout() {
    const leaving = currentSubId ? subscribers.find((s) => s.id === currentSubId) : null;
    if (leaving) {
      void logActivity({ actor: leaving.value.username, username: leaving.value.username, name: leaving.value.name, action: 'logout', details: `تسجيل خروج — ${leaving.value.name} (@${leaving.value.username})`, plan: leaving.value.plan });
    }
    setLogoutConfirm(false);
    setUsageDue(0); usageDueRef.current = 0; setUsageToast('');
    setAuthView('welcome');
    setWorkspace('user'); REPORT_USER = '';
    setCurrentSubId(null);
    setSheet(null); setProjectId(null); setSaveName('');
    setSelectedRep(null); setSelectedPerson(null); setPersonCtx(null); setPersonColOverride(-1);
    setPersonReport(null); setPivotReport(null); setPivotConfig(null); setPivots([]);
    setSFilters({ rep: '', region: '', status: '', q: '', from: '', to: '' });
    setGFilters({ category: '', q: '', from: '', to: '' });
    setPeriodA(''); setPeriodB(''); setSort(null);
    setError(''); setNote('');
    setStage('welcome');
  }
  function openTemplate(t: TemplateDef) {
    if (!guardFeature('dashboard')) return;
    chargeUsage('dashboard');
    loadSheet(t.build(), t.kind, { go: 'dashboard', note: 'قالب تجريبي ببيانات افتراضية — عدّل الأعمدة أو البيانات من «خريطة الأعمدة»، أو احفظه كمشروع باسمك.' });
  }
  function openProject(p: ProjectRecord) {
    const data: SheetData = { name: p.value.name, headers: p.value.headers, rows: p.value.rows };
    loadSheet(data, p.value.kind, { projectId: p.id, go: 'mapped', pivots: p.value.pivots || [], note: `بتعدّل المشروع «${p.value.name}» — احفظ التعديلات عشان تتحدث.` });
    setPicks({ date: -1, value: -1, category: -1, person: -1, ...p.value.picks });
  }
  async function deleteProject(id: string): Promise<boolean> {
    try {
      await deleteProjectRecord(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setNote('تم حذف المشروع.');
      return true;
    } catch {
      setError('تعذر حذف المشروع — حاول تاني.');
      return false;
    }
  }
  async function saveProject() {
    if (!sheet || !saveName.trim()) return;
    setSaving(true); setError('');
    const now = new Date().toISOString();
    const existing = projectId ? projects.find((p) => p.id === projectId) : null;
    const value: ProjectValue = {
      name: saveName.trim(), kind, headers: sheet.headers, rows: sheet.rows, picks, pivots,
      createdAt: existing?.value.createdAt || now, updatedAt: now,
    };
    const bytes = new Blob([JSON.stringify(value)]).size;
    if (bytes > 15000) {
      setError(`حجم الشيت ${Math.round(bytes / 102.4) / 10} KB أكبر من حد الحفظ (16KB) — قلّل الصفوف أو الأعمدة من شبكة التحرير ثم احفظ.`);
      setSaving(false);
      return;
    }
    try {
      if (projectId) {
        const rec = await replaceProjectRecord(projectId, value);
        setProjects((prev) => [rec, ...prev.filter((p) => p.id !== rec.id)]);
        setNote(`تم حفظ تعديلات «${value.name}».`);
      } else {
        const key = `proj-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        const rec = await createProjectRecord(value, key);
        setProjectId(rec.id);
        setProjects((prev) => [rec, ...prev]);
        setNote(`تم حفظ «${value.name}» في مشاريعك.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر الحفظ — حاول تاني.');
    } finally { setSaving(false); }
  }
  function deleteDuplicates() {
    if (!sheet) return;
    const seen = new Set<string>();
    const kept = sheet.rows.filter((r) => {
      const k = r.map(cellText).join('');
      if (seen.has(k)) return false;
      seen.add(k); return true;
    });
    const removed = sheet.rows.length - kept.length;
    if (!removed) { setNote('مفيش صفوف مكررة.'); return; }
    setSheet({ ...sheet, rows: kept });
    setNote(`تم حذف ${fmt(removed)} صف مكرر.${projectId ? ' احفظ المشروع عشان الحذف يثبت.' : ''}`);
  }
  function renameCol(idx: number, name: string) {
    if (!sheet) return;
    setSheet({ ...sheet, headers: sheet.headers.map((h, i) => (i === idx ? name : h)) });
  }
  function pickRole(role: keyof Picks, idx: number) {
    setPicks((p) => ({ ...p, [role]: idx }));
  }
  function scrollToId(id: string) {
    setStage('input');
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 90);
  }

  /* ---------- sales filter options ---------- */
  const sFilterOptions = useMemo(() => {
    const grab = (col: number) => {
      if (!sheet || col < 0) return [] as string[];
      const st = new Set<string>();
      sheet.rows.forEach((r) => { const v = cellText(r[col]).trim(); if (v) st.add(v); });
      return [...st].sort((a, b) => a.localeCompare(b, 'ar'));
    };
    return { reps: grab(salesCols.rep), regions: grab(salesCols.region), statuses: grab(salesCols.status) };
  }, [sheet, salesCols]);

  /* ---------- rep detail ---------- */
  const repDetail = useMemo(() => {
    if (!selectedRep || !s || !isSales || !sheet) return null;
    const sc = salesCols;
    const rows = s.filteredRows.filter(({ r }) => cellText(r[sc.rep]) === selectedRep);
    const stat = s.repStats.find((x) => x.name === selectedRep) || null;
    const byDate = new Map<string, { ts: number; total: number }>();
    rows.forEach(({ r }) => {
      const d = sc.date >= 0 ? parseDateVal(r[sc.date]) : null;
      if (!d) return;
      const cur = byDate.get(d.label) || { ts: d.ts, total: 0 };
      cur.total += parseNum(r[sc.sales]) || 0; byDate.set(d.label, cur);
    });
    const daily = [...byDate.entries()].sort((a, b) => a[1].ts - b[1].ts).map(([label, v]) => ({ label, total: Math.round(v.total) }));
    return { rows, stat, daily, topClients: aggregateBy(rows, sc.client, sc.sales, 5), topProducts: aggregateBy(rows, sc.product, sc.sales, 5) };
  }, [selectedRep, s, salesCols, isSales, sheet]);

  /* ---------- generic table sorting ---------- */
  const sortedGenericRows = useMemo(() => {
    if (!g) return [];
    if (!sort) return g.rows;
    return [...g.rows].sort((a, b) => {
      const av = a.r[sort.col], bv = b.r[sort.col];
      const an = parseNum(av), bn = parseNum(bv);
      const cmp = an !== null && bn !== null ? an - bn : cellText(av).localeCompare(cellText(bv), 'ar');
      return cmp * sort.dir;
    });
  }, [g, sort]);

  /* ---------- report data ---------- */
  const reportData: ReportData | null = useMemo(() => {
    if (!sheet) return null;
    const dateStr = new Date().toLocaleDateString('en-GB');
    if (isSales && s) {
      const summary = [
        `بلغ إجمالي المبيعات ${fmt(s.totalSales)} عبر ${fmt(s.filteredRows.length)} عملية من ${fmt(s.reps)} مندوب.`,
        s.best ? `أفضل مندوب هو «${s.best.name}» بقيمة ${fmt(s.best.sales)} وحقق ${Math.round(s.best.targetPct)}٪ من هدفه.` : '',
        `نسبة التحصيل الإجمالية ${Math.round(s.collectionRate)}٪ والمحصل ${fmt(s.totalCollected)}.`,
        s.comp.emptyA || s.comp.emptyB ? '' : `مقارنة الفترتين: ${s.comp.aLabel} (${fmt(s.comp.aTotal)}) مقابل ${s.comp.bLabel} (${fmt(s.comp.bTotal)}) — التغير ${chgText(s.comp.aTotal, s.comp.bTotal)}.`,
      ].filter(Boolean);
      const sections = [
        { heading: 'ترتيب المناديب', lines: s.repStats.map((x) => `«${x.name}» (${x.region}) — مبيعات ${fmt(x.sales)} · محصل ${fmt(x.collected)} · متبقي ${fmt(x.remaining)} · هدف ${Math.round(x.targetPct)}٪ · ${fmt(x.clients)} عميل`) },
        { heading: 'ملاحظات وتنبيهات', lines: [...s.insights, ...s.alerts.map((a) => `[${a.sev === 'high' ? 'عالية' : a.sev === 'medium' ? 'متوسطة' : 'منخفضة'}] ${a.text}`)] },
        ...(s.regionData.length ? [{ heading: 'توزيع المناطق', lines: s.regionData.map((d) => `«${d.name}» — ${fmt(d.value)}`) }] : []),
      ];
      const kpis = [
        { label: 'إجمالي المبيعات', value: fmt(s.totalSales) },
        { label: 'المحصل', value: fmt(s.totalCollected) },
        { label: 'نسبة التحصيل', value: pct(s.collectionRate) },
        { label: 'عدد المناديب', value: fmt(s.reps) },
        { label: 'أفضل مندوب', value: s.best ? `${s.best.name} (${fmt(s.best.sales)})` : '—' },
        { label: 'متوسط تحقيق الهدف', value: pct(s.avgTarget) },
      ];
      const bars = s.repStats.slice(0, 8).map((x) => ({ label: x.name, value: Math.round(x.sales) }));
      const emailBody = [
        `تقرير ترتيبك | TARTEEBK — مبيعات المناديب`, `التاريخ: ${dateStr}`, '',
        'ملخص تنفيذي:', ...summary, '',
        'المؤشرات:', ...kpis.map((k) => `- ${k.label}: ${k.value}`), '',
        ...sections.flatMap((sec) => [sec.heading + ':', ...sec.lines.map((l) => `- ${l}`), '']),
        '— تم إنشاء هذا التقرير تلقائيا من ترتيبك | TARTEEBK',
      ].join('\n');
      return { title: `تقرير مبيعات — ${sheet.name}`, summary, kpis, bars, sections, emailBody };
    }
    if (g) {
      const valName = g.valueCol ? g.valueCol.name : 'العدد';
      const summary = [
        `بلغ إجمالي «${valName}» ${fmt(g.total)} عبر ${fmt(g.count)} عملية.`,
        g.bar.length ? `أكبر تصنيف هو «${g.bar[0].name}» بنسبة ${pct((g.bar[0].value / g.total) * 100)} من الإجمالي.` : '',
        g.changePct !== null ? `مقارنة الفترتين: ${g.comp.aLabel} (${fmt(g.comp.aTotal)}) مقابل ${g.comp.bLabel} (${fmt(g.comp.bTotal)}) — التغير ${chgText(g.comp.aTotal, g.comp.bTotal)}.` : '',
        g.alerts.length ? `يوجد ${fmt(g.alerts.length)} تنبيه، أخطرها: ${g.alerts[0].text}` : 'لا توجد تنبيهات عالية الخطورة.',
      ].filter(Boolean);
      const kpis = [
        { label: `إجمالي ${valName}`, value: fmt(g.total) },
        { label: 'المتوسط', value: fmt(g.avg) },
        { label: 'الأعلى', value: fmt(g.max) },
        { label: 'الأقل', value: fmt(g.min) },
        { label: 'عدد الصفوف', value: fmt(g.count) },
        { label: 'التغير بين الفترتين', value: g.changePct !== null ? chgText(g.comp.aTotal, g.comp.bTotal) : '—' },
      ];
      const sections = [
        { heading: 'رؤى ذكية', lines: g.insights },
        { heading: 'التنبيهات', lines: g.alerts.map((a) => `[${a.sev === 'high' ? 'عالية' : a.sev === 'medium' ? 'متوسطة' : 'منخفضة'}] ${a.text}`) },
        ...(g.top10.length ? [{ heading: 'أعلى 10 عمليات', lines: g.top10.map((t) => `${t.label} — ${fmt(t.value)}`) }] : []),
      ].filter((sec) => sec.lines.length);
      const bars = g.bar.slice(0, 8).map((b) => ({ label: b.name, value: b.value }));
      const emailBody = [
        `تقرير ترتيبك | TARTEEBK — ${sheet.name}`, `التاريخ: ${dateStr}`, '',
        'ملخص تنفيذي:', ...summary, '',
        'المؤشرات:', ...kpis.map((k) => `- ${k.label}: ${k.value}`), '',
        ...sections.flatMap((sec) => [sec.heading + ':', ...sec.lines.map((l) => `- ${l}`), '']),
        '— تم إنشاء هذا التقرير تلقائيا من ترتيبك | TARTEEBK',
      ].join('\n');
      return { title: `تقرير ${sheet.name}`, summary, kpis, bars, sections, emailBody };
    }
    return null;
  }, [sheet, isSales, s, g]);

  const currentSub = currentSubId ? subscribers.find((s) => s.id === currentSubId) || null : null;
  /* ربط الأدوات بالباقة المدفوعة فعليا: السوبر أدمن كل حاجة مفتوحة، وبدون اشتراك نشط الكل مقفول */
  const activePlan: PlanId | null = currentSub && effStatus(currentSub.value) === 'active' ? currentSub.value.plan : null;
  const currentRank = workspace === 'admin' ? 99 : activePlan ? PLAN_RANK[activePlan] : 0;
  function canUse(f: FeatureId): boolean {
    return currentRank >= (FEATURES.find((x) => x.id === f)?.minRank ?? 99);
  }
  function guardFeature(f: FeatureId): boolean {
    if (canUse(f)) return true;
    setLockedFeature(f);
    return false;
  }
  /* خصم استخدام ميزة فعليا: لا خصم للأدمن/السوبر أدمن، ولا للأداة المقفولة بالباقة
     (كل نقاط الاستدعاء بعد guardFeature)، ولا لو المحاسبة موقوفة من الإدارة.
     السعر والمستحق بيتجابوا طازة قبل التسجيل عشان تعديلات الأدمن تسري فورا. */
  function showUsageToast(text: string) {
    setUsageToast(text);
    if (usageToastTimer.current) clearTimeout(usageToastTimer.current);
    usageToastTimer.current = setTimeout(() => setUsageToast(''), 5000);
  }
  async function refreshUsage() {
    if (!currentSub || workspace === 'admin' || isSuperAdmin(currentSub.value.username)) return;
    try {
      const data = await loadUsageData();
      usagePricingRef.current = data.pricing;
      const due = usageDueFor(data, { id: currentSub.id, name: currentSub.value.name, username: currentSub.value.username });
      usageDueRef.current = due;
      setUsageDue(due);
    } catch { /* العداد الحالي يفضل */ }
  }
  function chargeUsage(feature: UsageFeatureId) {
    if (workspace === 'admin' || !currentSub || isSuperAdmin(currentSub.value.username)) return;
    const user = currentSub;
    usageQueueRef.current = usageQueueRef.current.then(async () => {
      let pricing = usagePricingRef.current;
      try {
        const data = await loadUsageData();
        pricing = data.pricing;
        usagePricingRef.current = pricing;
        usageDueRef.current = usageDueFor(data, { id: user.id, name: user.value.name, username: user.value.username });
      } catch { /* نكمل بالأسعار والمستحق المعروفين */ }
      if (!pricing.enabled) return;
      const amount = pricing.prices[feature];
      if (!amount || amount <= 0) return;
      const totalDueAfter = Math.round((usageDueRef.current + amount) * 100) / 100;
      try {
        await createUsageLog({
          userId: user.id, username: user.value.username, name: user.value.name,
          email: user.value.username.includes('@') ? user.value.username : '',
          feature, featureLabel: usageLabel(feature), amount, totalDueAfter,
          at: new Date().toISOString(),
        });
        usageDueRef.current = totalDueAfter;
        setUsageDue(totalDueAfter);
        showUsageToast(`تم خصم ${fmtMoney(amount)} جنيه مقابل ${usageLabel(feature)} — إجمالي مستحق الاستخدام ${fmtMoney(totalDueAfter)} جنيه`);
      } catch {
        showUsageToast(`تعذر تسجيل مبلغ ${usageLabel(feature)} (${fmtMoney(amount)} جنيه) في محفظة الاستخدام — راجع اتصالك.`);
      }
    });
  }
  function openDashboard() {
    if (!guardFeature('dashboard')) return;
    if (stage !== 'dashboard') chargeUsage('dashboard');
    setStage('dashboard');
  }
  function openManagerReport() {
    if (!guardFeature('managerReport')) return;
    chargeUsage('managerReport');
    setPersonReport(null); setPivotReport(null); setStage('report');
  }
  const lockMark = (f: FeatureId) => (!canUse(f) ? <Lock className="w-4 h-4 shrink-0 text-[var(--gold)]" /> : null);
  const h1 = stage === 'manage' ? (lang === 'ar' ? 'نظام إدارة المستخدمين والاشتراكات والمدفوعات' : 'Users, subscriptions & payments management')
    : stage === 'pricing' ? t.pricingTitle
    : stage === 'account' ? t.accountTitle
    : stage === 'admin' ? t.adminTitle
    : stage === 'input' ? 'إدخال البيانات وتحليلها'
    : stage === 'mapped' ? 'خريطة تفصيص الشيت'
    : stage === 'rep' ? `تفاصيل ${selectedRep || 'المندوب'}`
    : stage === 'person' ? `ملف ${selectedPerson || 'الشخص'}`
    : stage === 'report' ? 'تقرير المدير'
    : stage === 'support' ? (lang === 'ar' ? 'مشكلة / طلب دعم' : 'Issue / support request')
    : stage === 'pivot' ? 'Pivot Table — الجدول التلخيصي'
    : sheet ? sheet.name : 'لوحة التحليل';

  const rankBadge = (i: number) =>
    `inline-flex w-9 h-9 rounded-full font-black items-center justify-center shrink-0 ${
      i === 0 ? 'bg-[var(--gold)] text-white' : i === 1 ? 'bg-slate-300 text-slate-700' : i === 2 ? 'bg-[#E5C298] text-[#7C4A12]' : 'bg-slate-100 text-slate-500'
    }`;

  const navItem = (active: boolean) =>
    `flex items-center gap-2.5 lg:gap-3 rounded-xl px-3.5 lg:px-4 py-2.5 lg:py-3 text-start font-extrabold transition-all ${active ? 'bg-[var(--navy)] text-white shadow-md' : 'text-slate-600 hover:text-[var(--navy)] hover:bg-[var(--teal-soft)]'}`;

  return (
    <div data-safe-area-inset-root="true" dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-[var(--bg)] overflow-x-clip"
      style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)' }}>
      {stage === 'welcome' ? (
        authView === 'welcome' ? (
          <WelcomeScreen lang={lang} onLang={setLang}
            onEnter={() => setAuthView('question')} />
        ) : (
          <AuthFlow view={authView} lang={lang} onLang={setLang}
            subscribers={subscribers} reload={reloadSubscribers} initialPlan={chosenPlan}
            remembered={rememberedUsername}
            onRemember={(u) => setRememberedUsername(u || '')}
            onView={setAuthView}
            onEnterSystem={(rec, role) => {
              setAuthView('welcome');
              if (role === 'admin') {
                setWorkspace('admin'); setCurrentSubId(null); REPORT_USER = ADMIN_USERNAME;
                void reloadSubscribers(); setStage('admin');
              } else {
                setWorkspace('user'); setCurrentSubId(rec ? rec.id : null);
                REPORT_USER = rec ? `${rec.value.name} (@${rec.value.username})` : '';
                setStage('input');
              }
            }} />
        )
      ) : (
      <div className="flex flex-col lg:flex-row min-h-screen">

        {/* sidebar */}
        <aside className={`bg-gradient-to-b from-white via-[#F2F8F8] to-[var(--gold-soft)] text-[var(--ink)] ${lang === 'ar' ? 'border-l-4' : 'border-r-4'} border-[var(--gold)] lg:w-72 shrink-0 lg:min-h-screen flex flex-wrap lg:flex-col items-center lg:items-stretch gap-4 px-5 py-4 lg:py-7 lg:px-6`}>
          <button onClick={() => setStage(workspace === 'admin' ? 'admin' : 'input')} aria-label="ترتيبك | TARTEEBK — صفحة البداية"
            className="shrink-0 lg:self-center transition-transform hover:scale-[1.03]">
            <BrandLogo className="w-24 sm:w-28 lg:w-48" />
          </button>
          <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            className="flex items-center gap-2 bg-[var(--navy)] text-white font-extrabold rounded-xl px-4 py-2.5 text-sm hover:bg-slate-800 transition-all lg:self-center">
            <Globe className="w-4 h-4" /> {lang === 'ar' ? 'English' : 'عربي'}
          </button>
          <nav className="flex flex-wrap lg:flex-col gap-1.5 lg:gap-1.5 lg:mt-6 text-sm font-semibold w-full lg:w-auto">
            {workspace === 'admin' ? (
              <>
                {/* مساحة الأدمن: 3 أدوات فقط لا غير + تسجيل الخروج تحت */}
                <button onClick={() => setStage('pricing')} className={navItem(stage === 'pricing')}>
                  <Wallet className="w-5 h-5 shrink-0" /> {t.navPricing}
                </button>
                <button onClick={() => setStage('account')} className={navItem(stage === 'account')}>
                  <AtSign className="w-5 h-5 shrink-0" /> {t.navAccount}
                </button>
                <button onClick={() => setStage('manage')} className={navItem(stage === 'manage')}>
                  <Database className="w-5 h-5 shrink-0" /> {lang === 'ar' ? 'نظام الإدارة الكامل' : 'Full management system'}
                </button>
                <button onClick={() => { void reloadSubscribers(); setStage('admin'); }} className={navItem(stage === 'admin')}>
                  <Settings className="w-5 h-5 shrink-0" /> {t.navAdmin}
                  {subscribers.some((x) => effStatus(x.value) === 'pending') && (
                    <span className="ms-auto flex items-center gap-1 bg-[var(--rose)] text-white text-xs font-black rounded-full px-2.5 py-0.5">
                      <Bell className="w-3.5 h-3.5" /> {fmt(subscribers.filter((x) => effStatus(x.value) === 'pending').length)}
                    </span>
                  )}
                </button>
              </>
            ) : (
              <>
                {/* مساحة المستخدم: كل النظام بدون أدوات الأدمن الثلاثة */}
                <button onClick={() => setStage('input')} className={navItem(stage === 'input')}>
                  <ClipboardPaste className="w-5 h-5 shrink-0" /> {t.navInput}
                </button>
                <button onClick={() => scrollToId('templates')} className={navItem(false)}>
                  <LayoutTemplate className="w-5 h-5 shrink-0" /> {t.navTemplates}
                </button>
                <button onClick={() => scrollToId('projects')} className={navItem(false)}>
                  <FolderOpen className="w-5 h-5 shrink-0" /> {t.navProjects}
                </button>
                <button onClick={() => setStage('support')} className={navItem(stage === 'support')}>
                  <MessageCircle className="w-5 h-5 shrink-0" /> {lang === 'ar' ? 'مشكلة / طلب دعم' : 'Issue / support'}
                </button>
                <button onClick={() => setStage('manage')} className={navItem(stage === 'manage')}>
                  <Database className="w-5 h-5 shrink-0" /> {lang === 'ar' ? 'حسابي والباقات والدفع والإدارة' : 'Account, plans, payment & management'}
                </button>
              </>
            )}
            {workspace === 'user' && sheet && (
              <>
                <div className="hidden lg:block border-t border-[var(--line)] my-3" />
                <button onClick={() => setStage('mapped')} className={navItem(stage === 'mapped')}>
                  <Columns3 className="w-5 h-5 shrink-0" /> {t.navColumns}
                </button>
                <button onClick={() => setStage('dashboard')} className={navItem(stage === 'dashboard' || stage === 'rep' || stage === 'person')}>
                  <BarChart3 className="w-5 h-5 shrink-0" /> {t.navDashboard}
                </button>
                <button onClick={openPivot} className={navItem(stage === 'pivot')}>
                  <LayoutGrid className="w-5 h-5 shrink-0" /> Pivot Table
                </button>
                {stage === 'person' && selectedPerson && (
                  <button onClick={() => setStage('person')} className={navItem(true)}>
                    <User className="w-5 h-5 shrink-0" /> ملف {selectedPerson}
                  </button>
                )}
                <button onClick={() => { setPersonReport(null); setPivotReport(null); setStage('report'); }} className={navItem(stage === 'report')}>
                  <FileText className="w-5 h-5 shrink-0" /> {t.navReport}
                </button>
              </>
            )}
          </nav>
          <button onClick={() => setLogoutConfirm(true)}
            className="flex items-center justify-center gap-2.5 w-full lg:w-auto bg-[var(--rose)] text-white font-extrabold rounded-2xl px-5 py-3.5 text-base hover:brightness-105 hover:-translate-y-0.5 hover:shadow-xl transition-all lg:mt-4">
            <LogOut className="w-5 h-5 shrink-0" /> {lang === 'ar' ? 'تسجيل خروج' : 'Log out'}
          </button>
          {sheet && (
            <div className="hidden lg:block mt-auto bg-white/70 border border-[var(--line)] rounded-2xl p-4">
              <div className="text-xs text-[var(--muted)] font-bold mb-1">{t.currentSheet}</div>
              <div className="font-bold text-sm [overflow-wrap:anywhere]">{sheet.name}</div>
              <div className="text-xs text-[var(--muted)] mt-1">{KIND_META[kind].label} · {fmt(sheet.rows.length)} صف · {fmt(sheet.headers.length)} عمود</div>
              <button onClick={newSheet} className="mt-3 flex items-center gap-2 text-sm font-extrabold text-[var(--teal)] hover:text-[var(--navy)]">
                <RotateCcw className="w-4 h-4" /> شيت جديد
              </button>
            </div>
          )}
          {sheet && (
            <button onClick={newSheet} className="lg:hidden mr-auto flex items-center gap-2 text-sm font-extrabold text-[var(--teal)]">
              <RotateCcw className="w-4 h-4" /> شيت جديد
            </button>
          )}
        </aside>

        {/* main */}
        <main className="flex-1 min-w-0 px-4 sm:px-8 py-6 sm:py-10 max-w-6xl mx-auto w-full">
          <h1 className="text-[clamp(1.5rem,4vw,2.4rem)] font-black leading-tight">{h1}</h1>

          {workspace === 'user' && currentSub && (
            <div
              className={`mt-4 w-full flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[18px] border-2 px-4 py-3 font-extrabold text-sm text-start transition-all hover:shadow-lg ${
                effStatus(currentSub.value) === 'active' && (daysLeft(currentSub.value.endDate) ?? 99) > 7
                  ? 'border-[var(--teal)]/40 bg-[var(--teal-soft)] text-[var(--teal)]'
                  : 'border-[var(--gold)]/60 bg-[var(--gold-soft)] text-[#8A6A2B]'}`}>
              <BadgeCheck className="w-5 h-5 shrink-0" />
              <span className="[overflow-wrap:anywhere]">{t.mySub}: {planLabel(lang, currentSub.value.plan)} — {currentSub.value.name}</span>
              <SubStatusBadge lang={lang} v={currentSub.value} />
              <span className="num">{t.remainingDays}: {daysLeft(currentSub.value.endDate) === null ? '—' : `${fmt(Math.max(0, daysLeft(currentSub.value.endDate)!))} ${t.days}`}</span>
              <span className="num">{t.endsOn}: {currentSub.value.endDate || '—'}</span>
              {effStatus(currentSub.value) === 'active' && (daysLeft(currentSub.value.endDate) ?? 99) <= 7 && (
                <span className="[overflow-wrap:anywhere]">{t.nearExpiry}</span>
              )}
            </div>
          )}

          {error && (
            <div className="mt-5 flex items-start gap-3 bg-red-50 border border-red-200 text-red-800 rounded-[18px] px-4 py-3 font-semibold text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <span className="[overflow-wrap:anywhere]">{error}</span>
              <button onClick={() => setError('')} aria-label="إغلاق" className="mr-auto shrink-0"><X className="w-5 h-5" /></button>
            </div>
          )}
          {note && (
            <div className="mt-5 flex items-start gap-3 bg-[var(--teal-soft)] border border-[var(--teal)]/30 text-[var(--teal)] rounded-[18px] px-4 py-3 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <span className="[overflow-wrap:anywhere]">{note}</span>
              <button onClick={() => setNote('')} aria-label="إغلاق" className="mr-auto shrink-0"><X className="w-5 h-5" /></button>
            </div>
          )}

          {/* ============ PRICING ============ */}
          {workspace === 'admin' && stage === 'pricing' && (
            <div className="mt-6 space-y-6" key={pricingVersion}>
              <AdminPricingSettings lang={lang} onSaved={() => setPricingVersion((v) => v + 1)} />
              <PricingPlans lang={lang} onChoose={() => setStage('admin')} />
              <InstaPayBox lang={lang} />
            </div>
          )}

          {/* ============ PRICING (مستخدم) — مميزات باقته والترقية ============ */}
          {workspace === 'user' && stage === 'pricing' && (
            <div className="mt-6 space-y-6">
              <section className={`${card} p-5 sm:p-6 border-2 ${activePlan ? 'border-[var(--teal)]/40' : 'border-[var(--gold)]/60'}`}>
                <h2 className="font-black text-lg flex items-center gap-2.5">
                  <IconBadge icon={activePlan ? BadgeCheck : Lock} tone={activePlan ? 'teal' : 'gold'} size="sm" />
                  {activePlan
                    ? (lang === 'ar' ? `باقتك الحالية: ${planLabel(lang, activePlan)} — دي مميزاتها المفتوحة والمقفولة` : `Your current plan: ${planLabel(lang, activePlan)} — included and locked features`)
                    : (lang === 'ar' ? 'مفيش اشتراك نشط على حسابك — كل الأدوات مقفولة لحد ما تشترك وتتأكد عملية الدفع' : 'No active subscription — all tools are locked until you subscribe and payment is confirmed')}
                </h2>
                {activePlan && currentSub && (
                  <>
                    <p className="mt-2 text-sm font-bold text-[var(--muted)]">
                      {t.endsOn}: <span className="num">{currentSub.value.endDate || '—'}</span>
                      {' · '}{t.remainingDays}: <span className="num">{daysLeft(currentSub.value.endDate) === null ? '—' : `${fmt(Math.max(0, daysLeft(currentSub.value.endDate)!))} ${t.days}`}</span>
                    </p>
                    <div className="mt-4"><PlanFeaturesList lang={lang} plan={activePlan} /></div>
                  </>
                )}
              </section>
              <PricingPlans key={pricingVersion} lang={lang} currentPlan={activePlan}
                onChoose={(p) => { setChosenPlan(p); setUpgradeMonths(PLAN_META[p].months); setStage('manage'); }} />
              <InstaPayBox lang={lang} />
              <p className="text-sm font-bold text-[var(--muted)] leading-7">
                {lang === 'ar'
                  ? 'اختيار أي باقة هيوديك لصفحة الدفع وتأكيد الاشتراك والباقة مختارة جاهزة — اكتب مرجع تحويل إنستاباي، وبعد تأكيد الدفع والمرجع من الإدارة تتفتح أدوات الباقة فورا. الترقية من باقة قائمة بفرق السعر.'
                  : 'Choosing a plan opens the payment page with that plan preselected — enter the InstaPay reference, and once payment is confirmed the plan tools unlock immediately. Upgrades are charged the price difference.'}
              </p>
            </div>
          )}

          {/* ============ ACCOUNT (أدمن فقط) ============ */}
          {workspace === 'admin' && stage === 'account' && (
            <AdminAccount lang={lang} subscribers={subscribers} />
          )}

          {/* ============ ADMIN ============ */}
          {workspace === 'admin' && stage === 'admin' && (
            <AdminPanelPro lang={lang} subscribers={subscribers} reload={reloadSubscribers} />
          )}

          {/* ============ نظام إدارة المستخدمين والاشتراكات والمدفوعات ============ */}
          {stage === 'manage' && (
            <ManagementSystem currentSubId={currentSubId} upgradeMonths={upgradeMonths} onDataChanged={() => void reloadSubscribers()} />
          )}

          {/* ============ SUPPORT (مستخدم فقط) ============ */}
          {workspace === 'user' && stage === 'support' && (
            <SupportForm lang={lang} currentSub={currentSub} />
          )}

          {/* أداة مقفولة بالباقة الحالية */}
          {workspace === 'user' && currentRank === 0 && ['input', 'mapped', 'dashboard', 'rep', 'person', 'pivot', 'report'].includes(stage) && (
            <section className={`${card} mt-8 p-6 sm:p-10 text-center border-2 border-[var(--gold)]/60`}>
              <span className="mx-auto flex w-16 h-16 rounded-2xl bg-[var(--gold-soft)] items-center justify-center">
                <Lock className="w-8 h-8 text-[var(--gold)]" />
              </span>
              <h2 className="mt-4 font-black text-2xl">{lang === 'ar' ? 'الأدوات مقفولة — مفيش اشتراك نشط' : 'Tools are locked — no active subscription'}</h2>
              <p className="mt-2 font-semibold text-[var(--muted)] leading-7 max-w-xl mx-auto">
                {lang === 'ar'
                  ? 'هذه الميزة غير متاحة في باقتك الحالية. اختر باقة من صفحة الأسعار، وبعد تأكيد الدفع ومرجع التحويل تتفتح أدوات باقتك فورا.'
                  : 'This feature is not available in your current plan. Choose a plan from pricing; once payment is confirmed your plan tools unlock immediately.'}
              </p>
              <button onClick={() => setStage('pricing')} className={`${btnGold} mt-6 mx-auto text-lg px-8 py-4`}>
                <Wallet className="w-6 h-6" /> {lang === 'ar' ? 'ترقية الباقة — صفحة الأسعار' : 'Upgrade — pricing page'}
              </button>
            </section>
          )}

          {/* ============ INPUT ============ */}
          {stage === 'input' && currentRank >= 1 && (
            <>
              <section className="mt-4 flex flex-col sm:flex-row items-center gap-5 rounded-[18px] border border-[var(--line)] bg-gradient-to-l from-[var(--teal-soft)] via-white to-[var(--gold-soft)] px-6 py-5">
                <BrandLogo className="w-44 sm:w-56" />
                <div className="text-center sm:text-right">
                  <div className="text-2xl font-black text-[var(--navy)]">ترتيبك <span className="text-base text-[var(--teal)]" dir="ltr">| TARTEEBK</span></div>
                  <p className="mt-2 text-[var(--muted)] font-semibold leading-7">
                    ارفع ملف إكسل من جهازك أو اسحبه هنا، أو الصق أي جدول، أو اختار قالب جاهز — وترتيبك هيكتشف الأعمدة وأنواعها ويبني لوحة تحليل كاملة برؤى وتنبيهات.
                  </p>
                </div>
              </section>
              <div className="mt-6">
                <FileUploadInput onOpen={(sh, k, note) => loadSheet(sh, k, { go: 'mapped', note })} />
              </div>
              <div className="mt-6">
                <PasteInput onOpen={(sh, k) => loadSheet(sh, k, { go: 'mapped', note: 'تم تحليل الجدول الملصق — راجع خريطة الأعمدة ثم ابنِ لوحة التحليل.' })} />
              </div>
              <TemplatesGrid onOpen={openTemplate} />
              <ProjectsList projects={projects} error={projectsError} onOpen={openProject} onDelete={deleteProject} onRefresh={() => void reloadProjects()} />
            </>
          )}

          {/* ============ MAPPED ============ */}
          {stage === 'mapped' && sheet && currentRank >= 1 && (
            <>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-2 font-bold text-sm bg-[var(--surface)] border border-[var(--line)] rounded-xl px-3.5 py-2 max-w-full">
                  <FileSpreadsheet className="w-4 h-4 text-[var(--teal)] shrink-0" />
                  <span className="[overflow-wrap:anywhere]">{sheet.name}</span>
                </span>
                <span className="text-sm font-bold text-[var(--muted)]">{fmt(sheet.rows.length)} صف · {fmt(sheet.headers.length)} عمود</span>
                <span className="flex items-center gap-2 text-sm font-extrabold bg-[var(--gold-soft)] text-[#8A6A2B] rounded-xl px-3.5 py-2">
                  <Sparkles className="w-4 h-4 shrink-0" /> نوع مقترح: {KIND_META[kind].label}
                </span>
              </div>
              <ColumnMap sheet={sheet} cols={cols} kind={kind} onKind={setKind} picks={picks} onPick={pickRole} onRename={renameCol} />
              <GridEditor sheet={sheet} onChange={setSheet} />
              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <button onClick={() => setStage('dashboard')} className={`${btnTeal} flex-1 text-xl py-5`}>
                  <LayoutDashboard className="w-7 h-7 shrink-0" /> بناء لوحة التحليل
                </button>
                <button onClick={openPivot} className="flex-1 flex items-center justify-center gap-2.5 bg-[var(--purple)] text-white font-extrabold rounded-2xl px-6 py-5 text-xl hover:brightness-110 hover:-translate-y-0.5 hover:shadow-xl transition-all">
                  <LayoutGrid className="w-7 h-7 shrink-0" /> إنشاء Pivot Table
                </button>
              </div>
              <SaveProjectBox name={saveName} onName={setSaveName} projectId={projectId} saving={saving} sizeKb={sheetSizeKb} onSave={() => void saveProject()} />
            </>
          )}

          {/* ============ SALES DASHBOARD ============ */}
          {stage === 'dashboard' && sheet && isSales && s && currentRank >= 1 && (
            <div className="mt-8 space-y-6">
              <div className="flex flex-wrap gap-3">
                <button onClick={openPivot} className="flex items-center justify-center gap-2.5 bg-[var(--purple)] text-white font-extrabold rounded-2xl px-6 py-3.5 text-base hover:brightness-110 hover:-translate-y-0.5 hover:shadow-xl transition-all">
                  <LayoutGrid className="w-5 h-5" /> إنشاء Pivot Table
                </button>
                <button onClick={openManagerReport} className={btnPrimary}>
                  {canUse('managerReport') ? <FileText className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} تقرير المدير
                </button>
                <button onClick={() => downloadCSV(sheet)} className={btnGhost}>
                  <Download className="w-5 h-5" /> البيانات CSV
                </button>
                {s.dupCount > 0 && (
                  <button onClick={deleteDuplicates} className="flex items-center gap-2.5 bg-[var(--rose)] text-white font-extrabold rounded-2xl px-6 py-3.5 text-base hover:brightness-105 hover:-translate-y-0.5 hover:shadow-xl transition-all">
                    <Eraser className="w-5 h-5" /> حذف المكرر ({fmt(s.dupCount)})
                  </button>
                )}
                <button onClick={() => setStage('mapped')} className="flex items-center gap-2 font-extrabold rounded-2xl px-5 py-3.5 text-base text-[var(--muted)] hover:text-[var(--ink)]">
                  <SlidersHorizontal className="w-5 h-5" /> تعديل الأعمدة والبيانات
                </button>
              </div>

              <section className={`${card} p-5`}>
                <div className="flex flex-wrap items-center gap-2 font-black">
                  <IconBadge icon={Filter} tone="teal" size="sm" /> فلاتر
                  <span className="text-sm font-bold text-[var(--muted)]">{fmt(s.filteredRows.length)} عملية</span>
                  {(sFilters.rep || sFilters.region || sFilters.status || sFilters.q || sFilters.from || sFilters.to) && (
                    <button onClick={() => setSFilters({ rep: '', region: '', status: '', q: '', from: '', to: '' })} className="mr-auto flex items-center gap-1.5 text-sm font-extrabold text-[var(--teal)] hover:underline">
                      <RotateCcw className="w-4 h-4" /> إعادة تعيين الفلاتر
                    </button>
                  )}
                </div>
                <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <FilterSelect label="المندوب" value={sFilters.rep} options={sFilterOptions.reps} onChange={(v) => setSFilters((f) => ({ ...f, rep: v }))} />
                  <FilterSelect label="المنطقة" value={sFilters.region} options={sFilterOptions.regions} onChange={(v) => setSFilters((f) => ({ ...f, region: v }))} />
                  <FilterSelect label="الحالة" value={sFilters.status} options={sFilterOptions.statuses} onChange={(v) => setSFilters((f) => ({ ...f, status: v }))} />
                  <label className="block">
                    <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">من تاريخ</span>
                    <input type="date" value={sFilters.from} onChange={(e) => setSFilters((f) => ({ ...f, from: e.target.value }))}
                      className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-bold outline-none focus:border-[var(--teal)] bg-white" />
                  </label>
                  <label className="block">
                    <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">إلى تاريخ</span>
                    <input type="date" value={sFilters.to} onChange={(e) => setSFilters((f) => ({ ...f, to: e.target.value }))}
                      className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-bold outline-none focus:border-[var(--teal)] bg-white" />
                  </label>
                  <label className="block">
                    <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">بحث</span>
                    <span className="relative block">
                      <Search className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                      <input value={sFilters.q} onChange={(e) => setSFilters((f) => ({ ...f, q: e.target.value }))} placeholder="مندوب، عميل، منتج…"
                        className="w-full border border-[var(--line)] rounded-xl pr-10 pl-3 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white" />
                    </span>
                  </label>
                </div>
              </section>

              <section className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <Kpi icon={Sigma} label="إجمالي المبيعات" value={fmt(s.totalSales)} tone="navy" />
                <Kpi icon={Wallet} label="المحصل" value={fmt(s.totalCollected)} tone="teal" />
                <Kpi icon={Percent} label="نسبة التحصيل" value={pct(s.collectionRate)} tone="purple" />
                <Kpi icon={Users} label="عدد المناديب" value={fmt(s.reps)} tone="gold" />
                <Kpi icon={Trophy} label="أفضل مندوب" value={s.best ? s.best.name : '—'} sub={s.best ? fmt(s.best.sales) : undefined} tone="gold" />
                <Kpi icon={Target} label="متوسط تحقيق الهدف" value={pct(s.avgTarget)} tone="rose" />
              </section>

              <AlertsCard alerts={s.alerts} />
              <ComparisonCard comp={s.comp} months={s.months} a={periodA} b={periodB} onA={setPeriodA} onB={setPeriodB} valueLabel="المبيعات" />

              <div className="grid lg:grid-cols-2 gap-6">
                {s.repStats.length > 0 && (
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={BarChart3} tone="navy" size="sm" /> مقارنة المناديب — مبيعات ومحصل</h2>
                    <div dir="ltr" className="mt-4 h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={s.repStats.map((x) => ({ name: x.name, sales: Math.round(x.sales), collected: Math.round(x.collected) }))} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
                          <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fontFamily: 'Cairo' }} tickMargin={8} interval={0} angle={-18} textAnchor="end" height={56} />
                          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} width={72} />
                          <Tooltip formatter={(v: number, name: string) => [fmt(v), name]} />
                          <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 13, fontWeight: 700 }} />
                          <Bar dataKey="sales" name="المبيعات" fill="#0F172A" radius={[8, 8, 0, 0]} />
                          <Bar dataKey="collected" name="المحصل" fill="#0F766E" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                )}
                {s.timeSeries.length > 1 && (
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={TrendingUp} tone="teal" size="sm" /> المبيعات عبر الوقت</h2>
                    <div dir="ltr" className="mt-4 h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={s.timeSeries} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
                          <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" />
                          <XAxis dataKey="label" tick={{ fontSize: 11, fontFamily: 'Cairo' }} tickMargin={8} interval="preserveStartEnd" />
                          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} width={72} />
                          <Tooltip formatter={(v: number) => [fmt(v), sheet.headers[salesCols.sales]]} />
                          <Line type="monotone" dataKey="total" stroke="#0F766E" strokeWidth={3} dot={{ r: 3.5, fill: '#C69A4B', strokeWidth: 0 }} activeDot={{ r: 5 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                )}
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                {s.regionData.length > 0 && (
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={PieIcon} tone="purple" size="sm" /> توزيع المبيعات حسب المنطقة</h2>
                    <div dir="ltr" className="mt-4 h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={s.regionData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={92} paddingAngle={2}>
                            {s.regionData.map((_, i) => <RCell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                          </Pie>
                          <Tooltip formatter={(v: number, name: string) => [fmt(v), name]} />
                          <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 13, fontWeight: 700 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                )}
                <InsightsCard insights={s.insights} />
              </div>

              <section className={`${card} overflow-hidden`}>
                <h2 className="px-5 py-4 font-black text-lg border-b border-[var(--line)] flex items-center gap-2.5">
                  <IconBadge icon={Trophy} tone="gold" size="sm" /> صفحة مدير المبيعات — ترتيب المناديب
                </h2>
                {s.repStats.length ? (
                  <div className="divide-y divide-[var(--line)]">
                    {s.repStats.map((x, i) => (
                      <div key={x.name} className="py-4 px-5 flex flex-wrap items-center gap-x-5 gap-y-3 hover:bg-slate-50 transition-colors">
                        <span className={rankBadge(i)}>{i + 1}</span>
                        <div className="min-w-[150px]">
                          <div className="font-black text-lg [overflow-wrap:anywhere]">{x.name}</div>
                          <div className="text-xs font-bold text-[var(--muted)] flex items-center gap-1.5 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 shrink-0" /> {x.region} · {fmt(x.clients)} عميل · {fmt(x.ops)} عملية
                          </div>
                        </div>
                        <div className="min-w-[110px]">
                          <div className="text-xs font-bold text-[var(--muted)]">المبيعات</div>
                          <div className="font-black">{fmt(x.sales)}</div>
                        </div>
                        <div className="min-w-[110px]">
                          <div className="text-xs font-bold text-[var(--muted)]">المحصل</div>
                          <div className="font-black text-[var(--teal)]">{fmt(x.collected)}</div>
                        </div>
                        <div className="flex-1 min-w-[170px]">
                          <div className="flex justify-between text-xs font-bold text-[var(--muted)]">
                            <span>نسبة الهدف{x.target ? ` (${fmt(x.target)})` : ''}</span>
                            <span className="text-[var(--ink)]">{Math.round(x.targetPct)}٪</span>
                          </div>
                          <div className="mt-1.5 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full rounded-full transition-all"
                              style={{ width: `${Math.min(100, x.targetPct)}%`, background: x.targetPct >= 100 ? 'var(--gold)' : x.targetPct >= 75 ? 'var(--teal)' : 'var(--rose)' }} />
                          </div>
                        </div>
                        <button onClick={() => openPerson(x.name, { personIdx: salesCols.rep, valueIdx: salesCols.sales, dateIdx: salesCols.date, catIdx: salesCols.product >= 0 ? salesCols.product : salesCols.region })}
                          className="flex items-center gap-2 bg-[var(--navy)] text-white font-extrabold rounded-xl px-5 py-3 hover:bg-slate-800 hover:-translate-y-0.5 hover:shadow-lg transition-all">
                          <Eye className="w-5 h-5" /> عرض التفاصيل
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="px-5 py-8 text-center font-bold text-[var(--muted)]">لا توجد نتائج مطابقة للفلاتر.</p>
                )}
              </section>

              <SaveProjectBox name={saveName} onName={setSaveName} projectId={projectId} saving={saving} sizeKb={sheetSizeKb} onSave={() => void saveProject()} />
            </div>
          )}

          {/* ============ GENERIC DASHBOARD ============ */}
          {stage === 'dashboard' && sheet && !isSales && g && (
            <div className="mt-8 space-y-6">
              <div className="flex flex-wrap gap-3">
                <button onClick={openPivot} className="flex items-center justify-center gap-2.5 bg-[var(--purple)] text-white font-extrabold rounded-2xl px-6 py-3.5 text-base hover:brightness-110 hover:-translate-y-0.5 hover:shadow-xl transition-all">
                  <LayoutGrid className="w-5 h-5" /> إنشاء Pivot Table
                </button>
                <button onClick={openManagerReport} className={btnPrimary}>
                  {canUse('managerReport') ? <FileText className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[var(--gold)]" />} تقرير المدير
                </button>
                <button onClick={() => downloadCSV(sheet)} className={btnGhost}>
                  <Download className="w-5 h-5" /> البيانات CSV
                </button>
                {g.dupCount > 0 && (
                  <button onClick={deleteDuplicates} className="flex items-center gap-2.5 bg-[var(--rose)] text-white font-extrabold rounded-2xl px-6 py-3.5 text-base hover:brightness-105 hover:-translate-y-0.5 hover:shadow-xl transition-all">
                    <Eraser className="w-5 h-5" /> حذف المكرر ({fmt(g.dupCount)})
                  </button>
                )}
                <button onClick={() => setStage('mapped')} className="flex items-center gap-2 font-extrabold rounded-2xl px-5 py-3.5 text-base text-[var(--muted)] hover:text-[var(--ink)]">
                  <SlidersHorizontal className="w-5 h-5" /> تعديل الأعمدة والبيانات
                </button>
              </div>

              <section className={`${card} p-5`}>
                <div className="flex flex-wrap items-center gap-2 font-black">
                  <IconBadge icon={Filter} tone="teal" size="sm" /> فلاتر
                  <span className="text-sm font-bold text-[var(--muted)]">{fmt(g.count)} عملية</span>
                  {(gFilters.category || gFilters.q || gFilters.from || gFilters.to) && (
                    <button onClick={() => setGFilters({ category: '', q: '', from: '', to: '' })} className="mr-auto flex items-center gap-1.5 text-sm font-extrabold text-[var(--teal)] hover:underline">
                      <RotateCcw className="w-4 h-4" /> إعادة تعيين الفلاتر
                    </button>
                  )}
                </div>
                <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {g.catCol && (
                    <FilterSelect label={g.catCol.name} value={gFilters.category} options={g.catOptions} onChange={(v) => setGFilters((f) => ({ ...f, category: v }))} />
                  )}
                  {g.dateCol && (
                    <>
                      <label className="block">
                        <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">من تاريخ</span>
                        <input type="date" value={gFilters.from} onChange={(e) => setGFilters((f) => ({ ...f, from: e.target.value }))}
                          className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-bold outline-none focus:border-[var(--teal)] bg-white" />
                      </label>
                      <label className="block">
                        <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">إلى تاريخ</span>
                        <input type="date" value={gFilters.to} onChange={(e) => setGFilters((f) => ({ ...f, to: e.target.value }))}
                          className="w-full border border-[var(--line)] rounded-xl px-3.5 py-3 font-bold outline-none focus:border-[var(--teal)] bg-white" />
                      </label>
                    </>
                  )}
                  <label className="block">
                    <span className="block text-sm font-extrabold text-[var(--muted)] mb-1.5">بحث</span>
                    <span className="relative block">
                      <Search className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                      <input value={gFilters.q} onChange={(e) => setGFilters((f) => ({ ...f, q: e.target.value }))} placeholder="ابحث في أي خلية…"
                        className="w-full border border-[var(--line)] rounded-xl pr-10 pl-3 py-3 font-semibold outline-none focus:border-[var(--teal)] bg-white" />
                    </span>
                  </label>
                </div>
              </section>

              <section className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <Kpi icon={Sigma} label={g.valueCol ? `إجمالي ${g.valueCol.name}` : 'عدد الصفوف'} value={fmt(g.total)} tone="navy" />
                <Kpi icon={Calculator} label="المتوسط" value={fmt(g.avg)} tone="teal" />
                <Kpi icon={TrendingUp} label="الأعلى" value={fmt(g.max)} tone="gold" />
                <Kpi icon={TrendingDown} label="الأقل" value={fmt(g.min)} tone="rose" />
                <Kpi icon={Rows3} label="عدد الصفوف" value={fmt(g.count)} tone="purple" />
                <Kpi icon={ArrowLeftRight} label="التغير بين الفترتين" value={g.changePct !== null ? chgText(g.comp.aTotal, g.comp.bTotal) : '—'} sub={g.changePct !== null ? `${g.comp.aLabel} ← ${g.comp.bLabel}` : 'اختر فترتين'} tone="teal" />
              </section>

              <AlertsCard alerts={g.alerts} />
              <ComparisonCard comp={g.comp} months={g.months} a={periodA} b={periodB} onA={setPeriodA} onB={setPeriodB} valueLabel={g.valueCol ? g.valueCol.name : 'العدد'} />

              <PeopleList
                sheet={sheet}
                personIdx={personColOverride >= 0 ? personColOverride : picks.person}
                valueIdx={g.valIdx}
                dateIdx={g.dateIdx}
                onSelectCol={setPersonColOverride}
                onOpen={(n) => openPerson(n, {
                  personIdx: personColOverride >= 0 ? personColOverride : picks.person,
                  valueIdx: g.valIdx, dateIdx: g.dateIdx, catIdx: g.catIdx,
                })}
              />

              <KindExtras kind={kind} sheet={sheet} rows={g.rows} />

              <div className="grid lg:grid-cols-2 gap-6">
                {g.bar.length > 0 && g.catCol && (
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={BarChart3} tone="navy" size="sm" /> أعلى 10 — «{g.catCol.name}»</h2>
                    <div dir="ltr" className="mt-4 h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={g.bar} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
                          <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fontFamily: 'Cairo' }} tickMargin={8} interval={0} angle={-18} textAnchor="end" height={56} />
                          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} width={72} />
                          <Tooltip formatter={(v: number) => [fmt(v), g.valueCol ? g.valueCol.name : 'العدد']} />
                          <Bar dataKey="value" fill="#0F172A" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                )}
                {g.timeline.length > 1 && (
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={TrendingUp} tone="teal" size="sm" />
                      {g.dateCol ? `الخط الزمني عبر «${g.dateCol.name}»` : 'التطور عبر ترتيب الصفوف'}
                    </h2>
                    <div dir="ltr" className="mt-4 h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={g.timeline} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
                          <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" />
                          <XAxis dataKey="label" tick={{ fontSize: 11, fontFamily: 'Cairo' }} tickMargin={8} interval="preserveStartEnd" />
                          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} width={72} />
                          <Tooltip formatter={(v: number) => [fmt(v), g.valueCol ? g.valueCol.name : 'العدد']} />
                          <Line type="monotone" dataKey="total" stroke="#0F766E" strokeWidth={3} dot={{ r: 3.5, fill: '#C69A4B', strokeWidth: 0 }} activeDot={{ r: 5 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                )}
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                {g.donut.length > 0 && g.catCol && (
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={PieIcon} tone="purple" size="sm" /> توزيع «{g.catCol.name}»</h2>
                    <div dir="ltr" className="mt-4 h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={g.donut} dataKey="value" nameKey="name" innerRadius={52} outerRadius={92} paddingAngle={2}>
                            {g.donut.map((_, i) => <RCell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                          </Pie>
                          <Tooltip formatter={(v: number, name: string) => [fmt(v), name]} />
                          <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: 13, fontWeight: 700 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                )}
                {g.top10.length > 0 && (
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Crown} tone="gold" size="sm" /> أعلى 10 عمليات</h2>
                    <div className="mt-5"><MiniBars data={g.top10.map((t) => ({ name: t.label, value: t.value }))} tone="gold" /></div>
                  </section>
                )}
              </div>

              <InsightsCard insights={g.insights} />

              <section className={`${card} overflow-hidden`}>
                <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center gap-3">
                  <IconBadge icon={Table2} tone="navy" size="sm" />
                  <h2 className="font-black text-lg">الجدول التفصيلي</h2>
                  <span className="text-sm font-bold text-[var(--muted)]">{fmt(sortedGenericRows.length)} صف</span>
                  {g.dupCount > 0 && <span className="text-xs font-extrabold bg-[var(--rose-soft)] text-[var(--rose)] rounded-lg px-2.5 py-1">{fmt(g.dupCount)} مكرر ملوّن بالأحمر</span>}
                </div>
                <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead className="sticky top-0 z-10">
                      <tr className="bg-[var(--navy)] text-white text-right">
                        {sheet.headers.map((h, i) => (
                          <th key={h} className="px-4 py-3">
                            <button onClick={() => setSort((so) => so?.col === i ? { col: i, dir: so.dir === 1 ? -1 : 1 } : { col: i, dir: 1 })}
                              className="flex items-center gap-1.5 font-extrabold whitespace-nowrap hover:text-[var(--gold)]">
                              {h}
                              <ArrowUpDown className={`w-3.5 h-3.5 ${sort?.col === i ? 'text-[var(--gold)]' : 'opacity-50'}`} />
                              {sort?.col === i && <span className="text-xs">{sort.dir === 1 ? '↑' : '↓'}</span>}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedGenericRows.map(({ r, i }) => {
                        const isDup = g.dupSet.has(i);
                        return (
                          <tr key={i} className={`border-t border-[var(--line)] ${isDup ? 'bg-[var(--rose-soft)] text-[var(--rose)]' : 'hover:bg-slate-50'}`}>
                            {r.map((c, j) => (
                              <td key={j} className={`px-4 py-2.5 font-semibold whitespace-nowrap max-w-[260px] overflow-hidden text-ellipsis ${j === g.valIdx ? 'font-black text-[var(--teal)]' : ''} ${cellText(c).trim() === '' ? 'text-amber-600' : ''}`}>
                                {typeof c === 'number' ? fmt(c) : cellText(c) || '—'}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                      {!sortedGenericRows.length && (
                        <tr><td colSpan={sheet.headers.length} className="px-5 py-8 text-center font-bold text-[var(--muted)]">لا توجد صفوف مطابقة للفلاتر.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <SaveProjectBox name={saveName} onName={setSaveName} projectId={projectId} saving={saving} sizeKb={sheetSizeKb} onSave={() => void saveProject()} />
            </div>
          )}

          {/* ============ REP DETAIL ============ */}
          {stage === 'rep' && sheet && isSales && s && repDetail && repDetail.stat && (
            <div className="mt-8 space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={() => { setSelectedRep(null); setStage('dashboard'); }} className={btnGhost}>
                  <ArrowRight className="w-5 h-5" /> رجوع لصفحة المدير
                </button>
                <div className="flex items-center gap-3 min-w-0">
                  <IconBadge icon={User} tone="navy" size="lg" />
                  <div className="min-w-0">
                    <div className="text-2xl font-black [overflow-wrap:anywhere]">{repDetail.stat.name}</div>
                    <div className="text-sm font-bold text-[var(--muted)] flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 shrink-0" /> {repDetail.stat.region}
                    </div>
                  </div>
                </div>
              </div>

              <section className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <Kpi icon={Sigma} label="مبيعاته" value={fmt(repDetail.stat.sales)} tone="navy" />
                <Kpi icon={Wallet} label="محصله" value={fmt(repDetail.stat.collected)} tone="teal" />
                <Kpi icon={AlertTriangle} label="متبقيه" value={fmt(repDetail.stat.remaining)} tone="rose" />
                <Kpi icon={Target} label="نسبة هدفه" value={pct(repDetail.stat.targetPct)} sub={repDetail.stat.target ? `الهدف ${fmt(repDetail.stat.target)}` : undefined} tone="gold" />
                <Kpi icon={Users} label="عدد عملائه" value={fmt(repDetail.stat.clients)} sub={`${fmt(repDetail.stat.ops)} عملية`} tone="purple" />
                <Kpi icon={Calculator} label="متوسط فاتورته" value={fmt(repDetail.stat.avgInvoice)} tone="teal" />
              </section>

              {repDetail.daily.length > 1 && (
                <section className={`${card} p-5 sm:p-6`}>
                  <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={TrendingUp} tone="teal" size="sm" /> مبيعاته عبر الوقت</h2>
                  <div dir="ltr" className="mt-4 h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={repDetail.daily} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
                        <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fontFamily: 'Cairo' }} tickMargin={8} interval="preserveStartEnd" />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} width={72} />
                        <Tooltip formatter={(v: number) => [fmt(v), sheet.headers[salesCols.sales]]} />
                        <Line type="monotone" dataKey="total" stroke="#0F766E" strokeWidth={3} dot={{ r: 3.5, fill: '#C69A4B', strokeWidth: 0 }} activeDot={{ r: 5 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              )}

              <div className="grid lg:grid-cols-2 gap-6">
                {repDetail.topClients.length > 0 && (
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={Users} tone="navy" size="sm" /> أعلى عملائه</h2>
                    <div className="mt-5"><MiniBars data={repDetail.topClients} tone="navy" /></div>
                  </section>
                )}
                {repDetail.topProducts.length > 0 && (
                  <section className={`${card} p-5 sm:p-6`}>
                    <h2 className="font-black text-lg flex items-center gap-2.5"><IconBadge icon={BarChart3} tone="gold" size="sm" /> أكثر منتجاته مبيعا</h2>
                    <div className="mt-5"><MiniBars data={repDetail.topProducts} tone="gold" /></div>
                  </section>
                )}
              </div>

              <section className={`${card} overflow-hidden`}>
                <h2 className="px-5 py-4 font-black text-lg border-b border-[var(--line)] flex items-center gap-2.5">
                  <IconBadge icon={Table2} tone="teal" size="sm" /> جدول عملياته ({fmt(repDetail.rows.length)})
                </h2>
                <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead className="sticky top-0 z-10">
                      <tr className="bg-[var(--navy)] text-white text-right">
                        {sheet.headers.map((h) => <th key={h} className="px-4 py-3 font-extrabold whitespace-nowrap">{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {repDetail.rows.map(({ r, i }) => (
                        <tr key={i} className="border-t border-[var(--line)] hover:bg-slate-50">
                          {r.map((c, j) => (
                            <td key={j} className={`px-4 py-2.5 font-semibold whitespace-nowrap max-w-[260px] overflow-hidden text-ellipsis ${j === salesCols.sales ? 'font-black text-[var(--teal)]' : ''}`}>
                              {typeof c === 'number' ? fmt(c) : cellText(c) || <span className="text-slate-300">—</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                      {!repDetail.rows.length && (
                        <tr><td colSpan={sheet.headers.length} className="px-5 py-8 text-center font-bold text-[var(--muted)]">لا توجد عمليات لهذا المندوب بالفلاتر الحالية.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* ============ PIVOT TABLE ============ */}
          {stage === 'pivot' && sheet && pivotConfig && (
            <>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button onClick={() => setStage('dashboard')} className={btnGhost}>
                  <ArrowRight className="w-5 h-5" /> رجوع للوحة التحليل
                </button>
                <span className="text-sm font-bold text-[var(--muted)] [overflow-wrap:anywhere]">
                  البيانات من شيت «{sheet.name}» · {fmt(sheet.rows.length)} صف · {KIND_META[kind].label}
                </span>
              </div>
              <PivotStudio
                sheet={sheet} cols={cols} config={pivotConfig} onConfig={setPivotConfig}
                pivots={pivots} projectId={projectId}
                onSavePivot={savePivot}
                onLoadPivot={(c) => setPivotConfig(JSON.parse(JSON.stringify(c)) as PivotConfig)}
                onDeletePivot={deletePivot}
                onDuplicatePivot={duplicatePivot}
                onOpenPerson={(name, col) => openPerson(name, {
                  personIdx: col,
                  valueIdx: pivotConfig.values.find((v) => v.col >= 0)?.col ?? picks.value,
                  dateIdx: picks.date >= 0 ? picks.date : cols.find((c) => c.type === 'date')?.index ?? -1,
                  catIdx: picks.category,
                }, 'pivot')}
                onEmail={(data, pivotSheet) => { setPersonReport(null); setPivotReport({ data, sheet: pivotSheet }); setStage('report'); }}
              />
            </>
          )}

          {/* ============ PERSON FILE ============ */}
          {stage === 'person' && sheet && personCtx && selectedPerson && (
            <PersonFile
              sheet={sheet} name={selectedPerson} ctx={personCtx}
              onBack={() => setStage(personBack)}
              onReport={(rd) => { setPersonReport(rd); setStage('report'); }}
            />
          )}

          {/* ============ REPORT ============ */}
          {stage === 'report' && sheet && (personReport || pivotReport) && (
            <ReportView
              data={(personReport || pivotReport?.data)!}
              sheet={pivotReport && !personReport ? pivotReport.sheet : sheet}
              onBack={() => setStage(personReport ? 'person' : 'pivot')}
            />
          )}
          {stage === 'report' && sheet && !personReport && !pivotReport && (
            <ManagerReport sheet={sheet} cols={cols} picks={picks} kind={kind}
              onBack={() => setStage('dashboard')} />
          )}
          <ContactFooter lang={lang} />
        </main>
      </div>
      )}

      {/* تأكيد تسجيل الخروج */}
      {logoutConfirm && stage !== 'welcome' && (
        <div className="fixed inset-0 overflow-y-auto bg-black/55 z-50 pt-[max(1rem,var(--safe-area-inset-top))] pb-6">
          <div className="min-h-full flex items-center justify-center px-4">
            <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-md p-6 sm:p-8 border-t-8 border-[var(--rose)] text-center">
              <div className="flex justify-center"><BrandLogo className="w-36 sm:w-44" /></div>
              <div className="mt-3 flex items-center justify-center gap-3">
                <IconBadge icon={LogOut} tone="rose" />
                <h2 className="font-black text-xl sm:text-2xl text-[var(--navy)]">
                  {lang === 'ar' ? 'هل أنت متأكد من تسجيل الخروج؟' : 'Are you sure you want to log out?'}
                </h2>
              </div>
              <p className="mt-3 text-sm font-semibold text-[var(--muted)] leading-7">
                {lang === 'ar'
                  ? 'لو دوست نعم هتخرج فورا لشاشة البداية وتتمسح جلسة الشغل الحالية من الصفحة، ومش هتفتح النظام تاني إلا بعد تسجيل الدخول من جديد.'
                  : 'If you tap Yes, you will leave immediately to the start screen, the current work session will be cleared from this page, and the system will only open again after signing in.'}
              </p>
              <div className="mt-6 space-y-3">
                <button onClick={logout}
                  className="flex items-center justify-center gap-2.5 w-full bg-[var(--rose)] text-white font-extrabold rounded-2xl px-6 py-4 text-lg hover:brightness-105 hover:-translate-y-0.5 hover:shadow-xl transition-all">
                  <LogOut className="w-6 h-6" /> {lang === 'ar' ? 'نعم، تسجيل الخروج' : 'Yes, log out'}
                </button>
                <button onClick={() => setLogoutConfirm(false)} className={`${btnTeal} w-full text-lg py-4`}>
                  <CheckCircle2 className="w-6 h-6" /> {lang === 'ar' ? 'لا، البقاء في النظام' : 'No, stay in the system'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


export default App;
