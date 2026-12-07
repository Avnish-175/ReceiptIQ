import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bell, CreditCard, DollarSign, Receipt, ShieldCheck, Upload } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';

const demoMonthlySpending = [
  { month: 'Jul', amount: 420 },
  { month: 'Aug', amount: 580 },
  { month: 'Sep', amount: 390 },
  { month: 'Oct', amount: 710 },
  { month: 'Nov', amount: 640 },
  { month: 'Dec', amount: 515 },
];

const demoCategorySpending = [
  { name: 'Groceries', value: 1240, color: '#10b981' },
  { name: 'Electronics', value: 890, color: '#6366f1' },
  { name: 'Dining', value: 520, color: '#f59e0b' },
  { name: 'Utilities', value: 605, color: '#0ea5e9' },
];

const demoRecentPurchases = [
  { id: 1, merchant: 'Whole Foods Market', date: '2026-12-05', total: '$84.20', category: 'Groceries' },
  { id: 2, merchant: 'Best Buy', date: '2026-12-02', total: '$249.99', category: 'Electronics' },
  { id: 3, merchant: 'Blue Bottle Coffee', date: '2026-12-01', total: '$14.50', category: 'Dining' },
];

const demoReminders = [
  { id: 1, title: 'Sony Headphones Return Window', due: 'In 5 days' },
  { id: 2, title: 'Laptop Extended Warranty Check', due: 'In 14 days' },
];

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  const stats = [
    { label: 'Total Spending (Demo)', value: '$3,255.00', icon: DollarSign, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Purchases (Demo)', value: '24', icon: CreditCard, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Saved Receipts (Demo)', value: '18', icon: Receipt, color: 'text-sky-600 bg-sky-50' },
    { label: 'Expiring Warranties (Demo)', value: '3', icon: ShieldCheck, color: 'text-amber-600 bg-amber-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome, {user?.name || 'there'}
          </h2>
          <p className="text-sm text-slate-500">
            Here is your purchase overview. Charts below show labeled demo previews until Phase 2 data is added.
          </p>
        </div>
        <Link
          to="/receipts"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
        >
          <Upload className="h-4 w-4" />
          Upload Receipt
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{stat.label}</span>
              <div className={`rounded-xl p-2 ${stat.color}`}>
                <stat.icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">Monthly Spending</h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              Demo Preview
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={demoMonthlySpending}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip />
                <Bar dataKey="amount" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">By Category</h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              Demo Preview
            </span>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={demoCategorySpending}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={3}
                >
                  {demoCategorySpending.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            {demoCategorySpending.map((cat) => (
              <div key={cat.name} className="flex items-center gap-2 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                <span>{cat.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Purchases & Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">Recent Purchases (Demo)</h3>
            <Link to="/purchases" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {demoRecentPurchases.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{p.merchant}</p>
                  <p className="text-xs text-slate-500">
                    {p.date} · {p.category}
                  </p>
                </div>
                <span className="text-sm font-semibold text-slate-900">{p.total}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">Upcoming Reminders (Demo)</h3>
            <Link to="/reminders" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
              Manage
            </Link>
          </div>
          <div className="space-y-3">
            {demoReminders.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5">
                <div className="flex items-center gap-3">
                  <Bell className="h-4 w-4 text-amber-600" />
                  <span className="text-sm font-medium text-slate-800">{r.title}</span>
                </div>
                <span className="text-xs font-medium text-slate-500">{r.due}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
