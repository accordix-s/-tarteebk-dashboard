import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, Users, CreditCard, Wallet, Bell, History, Settings, Crown, ShieldCheck,
  Package, User, Receipt, BarChart3, Plus, Pencil, Trash2, Eye, Search, Download, RefreshCw,
  CheckCircle2, AlertTriangle, X, CalendarDays, BadgeCheck, Banknote, Smartphone,
  CircleDollarSign, FileText, Send, Pause, Play, Ban, Save, Database, KeyRound, Phone, Mail,
  Clock, Archive, Landmark, UserCheck, UserX, CalendarPlus, ListChecks, Globe,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell as RCell, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts';
import { UsageWallet, UsageAdmin } from './UsageBilling';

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

export default function ManagementSystem({ currentSubId, onDataChanged, upgradeMonths }: {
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
