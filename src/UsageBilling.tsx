import React, { useEffect, useMemo, useState } from 'react';
import {
  Wallet, Receipt, Banknote, ListChecks, Trophy, CircleDollarSign, Settings, Save,
  CheckCircle2, AlertTriangle, Clock, Ban, Search, Smartphone, RefreshCw, Crown, Pause, Play,
} from 'lucide-react';

/* ================= نظام المحاسبة بالاستخدام =================
   كل استخدام فعلي لميزة = سجل في usage_log بالمبلغ وإجمالي المستحق بعده.
   أسعار الميزات وتفعيل/إيقاف المحاسبة في usage_pricing (يعدّلها الأدمن).
   طلبات سداد المستحق بإنستاباي في usage_payments — اعتماد الأدمن يصفّر المستحق
   (المستحق = إجمالي المحسوب − إجمالي طلبات السداد المعتمدة).
   السوبر أدمن accordixsupport@gmail.com لا يُحسب عليه أي مبلغ. */

export type UsageFeatureId =
  | 'upload' | 'dashboard' | 'personFile' | 'pivot'
  | 'managerReport' | 'excelExport' | 'pdfExport' | 'emailExport';

export const SUPER_ADMIN_EMAIL = 'accordixsupport@gmail.com';
export const USAGE_INSTAPAY = '01203488137';

export const USAGE_FEATURES: { id: UsageFeatureId; label: string; defaultPrice: number }[] = [
  { id: 'upload', label: 'رفع ملف إكسل', defaultPrice: 5 },
  { id: 'dashboard', label: 'فتح داشبورد', defaultPrice: 2 },
  { id: 'personFile', label: 'ملف الشخص', defaultPrice: 3 },
  { id: 'pivot', label: 'Pivot Table', defaultPrice: 5 },
  { id: 'managerReport', label: 'تقرير المدير والمناديب', defaultPrice: 10 },
  { id: 'excelExport', label: 'تصدير Excel', defaultPrice: 3 },
  { id: 'pdfExport', label: 'تصدير PDF', defaultPrice: 5 },
  { id: 'emailExport', label: 'إرسال إيميل', defaultPrice: 5 },
];
export const usageLabel = (id: string) => USAGE_FEATURES.find((f) => f.id === id)?.label || id;

export interface UsagePricing {
  enabled: boolean;
  prices: Record<UsageFeatureId, number>;
  updatedAt: string;
  updatedBy: string;
}
export const DEFAULT_USAGE_PRICING: UsagePricing = {
  enabled: true,
  prices: Object.fromEntries(USAGE_FEATURES.map((f) => [f.id, f.defaultPrice])) as Record<UsageFeatureId, number>,
  updatedAt: '',
  updatedBy: '',
};

export interface UsageUser { id: string; name: string; username: string; email?: string }
export interface UsageLogValue {
  userId: string; username: string; name: string; email: string;
  feature: UsageFeatureId; featureLabel: string; amount: number;
  totalDueAfter: number; at: string;
}
export interface UsagePaymentValue {
  userId: string; username: string; name: string; email: string;
  amount: number; method: string; instapayNumber: string; reference: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string; decidedAt: string; decidedBy: string; note: string;
}
interface Rec<T> { id: string; value: T; created_at: string; updated_at: string }

export const isSuperAdmin = (username?: string | null) =>
  !!username && username.trim().toLowerCase() === SUPER_ADMIN_EMAIL;

export const fmtMoney = (n: number) =>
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

export interface UsageData {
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

export function usageDueFor(data: Pick<UsageData, 'logs' | 'payments'>, user: UsageUser): number {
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
export function UsageWallet({ user, instapayNumber }: { user: UsageUser; instapayNumber?: string }) {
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
export function UsageAdmin() {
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
