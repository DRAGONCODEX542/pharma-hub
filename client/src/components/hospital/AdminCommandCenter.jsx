import React, { useState, useEffect } from 'react';
import {
  Shield,
  Users,
  DollarSign,
  Activity,
  Pill,
  AlertTriangle,
  Package,
  RefreshCw,
  ArrowUpRight,
  CheckCircle2,
  RotateCcw
} from 'lucide-react';

export default function AdminCommandCenter({
  queue = [],
  hospitalStats = {},
  medicines = [],
  currency = 'KSh',
  authFetch,
  onNavigateTab
}) {
  const [summary, setSummary] = useState({
    revenue_today: { consultation: 0, services_and_surgeries: 0, pharmacy: 0, total: 0 },
    staff_performance: [],
    low_supplies: [],
    returned_orders_count: 0,
    today_visits_count: 0
  });
  const [loading, setLoading] = useState(false);

  const fetchSummary = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/hospital/admin/summary');
      if (res.ok) {
        const data = await res.json();
        setSummary(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const lowDrugs = medicines.filter(m => (m.total_packs ?? m.stock_boxes ?? 0) <= (m.min_stock_alert || 5));

  const stageCounts = {
    triage: queue.filter(q => q.stage === 'triage').length,
    doctor: queue.filter(q => q.stage === 'doctor').length,
    lab: queue.filter(q => q.stage === 'lab').length,
    ward: queue.filter(q => ['ward', 'theatre', 'icu'].includes(q.stage)).length,
    pharmacy: queue.filter(q => q.stage === 'pharmacy').length,
    billing: queue.filter(q => q.stage === 'billing' || q.status === 'pending_payment').length
  };

  return (
    <div className="space-y-6">
      {/* Executive Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white border border-blue-500/30 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center">
            <Shield className="w-6 h-6 text-cyan-400" />
          </div>
          <div>
            <h3 className="font-black text-base">Hospital Admin All-in-One Command Center</h3>
            <p className="text-xs text-slate-300">Live clinical queues, staff attendance & accountability, daily revenue split, and critical store alerts in one place.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchSummary}
          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center space-x-1.5 self-start sm:self-center"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Live Telemetry</span>
        </button>
      </div>

      {/* Top Financial & Clinical Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Today's Total Revenue</span>
          <span className="text-2xl font-black text-emerald-600 mt-1 block">{currency} {summary.revenue_today.total.toLocaleString()}</span>
          <span className="text-[10px] text-slate-400 block mt-1">
            OPD: {currency} {summary.revenue_today.consultation.toLocaleString()} • Rx: {currency} {summary.revenue_today.pharmacy.toLocaleString()}
          </span>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Surgeries / Labs / Services</span>
          <span className="text-2xl font-black text-amber-600 mt-1 block">{currency} {summary.revenue_today.services_and_surgeries.toLocaleString()}</span>
          <button onClick={() => onNavigateTab('supplies_services')} className="text-[10px] text-amber-600 font-bold mt-1 flex items-center space-x-1">
            <span>Manage Price Tariff</span> <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Active Hospital Patients</span>
          <span className="text-2xl font-black text-blue-600 mt-1 block">{hospitalStats.active_queue || 0}</span>
          <span className="text-[10px] text-slate-400 block mt-1">{hospitalStats.today_visits || 0} visits today &bull; {hospitalStats.total_patients || 0} total OPD</span>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Critical Operational Alerts</span>
          <span className={`text-2xl font-black mt-1 block ${(summary.low_supplies.length + lowDrugs.length + summary.returned_orders_count) > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
            {summary.low_supplies.length + lowDrugs.length + summary.returned_orders_count}
          </span>
          <span className="text-[10px] text-slate-400 block mt-1">
            {lowDrugs.length} low drugs &bull; {summary.low_supplies.length} low supplies &bull; {summary.returned_orders_count} returned Rx
          </span>
        </div>
      </div>

      {/* Live Department Pipeline Health */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-black text-xs uppercase text-slate-700 dark:text-slate-300 tracking-wider">Live Patient Department Flow</h4>
          <span className="text-[11px] text-slate-400">Click any stage to jump directly</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Nurse Triage', count: stageCounts.triage, tab: 'triage', color: 'border-emerald-500/30 text-emerald-600' },
            { label: 'Doctor Clinic', count: stageCounts.doctor, tab: 'doctor', color: 'border-blue-500/30 text-blue-600' },
            { label: 'Lab / Imaging', count: stageCounts.lab, tab: 'doctor', color: 'border-indigo-500/30 text-indigo-600' },
            { label: 'Ward & Theatre', count: stageCounts.ward, tab: 'triage', color: 'border-teal-500/30 text-teal-600' },
            { label: 'Pharmacy Rx', count: stageCounts.pharmacy, tab: 'pharmacy', color: 'border-purple-500/30 text-purple-600' },
            { label: 'Cashier Billing', count: stageCounts.billing, tab: 'billing', color: 'border-amber-500/30 text-amber-600' }
          ].map(st => (
            <button
              key={st.label}
              type="button"
              onClick={() => onNavigateTab(st.tab)}
              className={`p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border ${st.color} text-left hover:scale-[1.02] transition`}
            >
              <span className="text-[10px] font-bold text-slate-500 block">{st.label}</span>
              <span className="text-xl font-black mt-0.5 block">{st.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Staff Performance, Attendance & Payroll Status Table */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
          <div>
            <h4 className="font-black text-sm text-slate-900 dark:text-white">All-in-One Staff Accountability & HR Status</h4>
            <p className="text-xs text-slate-500">Attendance today, specialties, patients/prescriptions served, and monthly salary status.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('hr')}
            className="px-3.5 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs"
          >
            Open Full HR & Roster &rarr;
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[10px]">
              <tr>
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Role & Specialty</th>
                <th className="py-3 px-4 text-center">Clocked In Today</th>
                <th className="py-3 px-4 text-center">Consults / Rx Served</th>
                <th className="py-3 px-4 text-center">PIN Configured</th>
                <th className="py-3 px-4 text-center">Payroll Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {summary.staff_performance.map(s => (
                <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                  <td className="py-3 px-4">
                    <p className="font-black text-slate-900 dark:text-white">{s.name}</p>
                    <p className="text-[10px] text-slate-400 font-mono">{s.email}</p>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-bold text-blue-600">{s.specialty || s.staff_title || s.role}</span>
                    {s.department && <span className="block text-[10px] text-slate-400">{s.department}</span>}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      s.clocked_in_today ? 'bg-emerald-500/15 text-emerald-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}>
                      {s.clocked_in_today ? 'Present Today' : 'Not Clocked In'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-mono font-bold">
                    {s.consults_done_today > 0 ? `${s.consults_done_today} Consults` : ''}
                    {s.rx_served_today > 0 ? `${s.consults_done_today > 0 ? ' • ' : ''}${s.rx_served_today} Rx` : ''}
                    {s.consults_done_today === 0 && s.rx_served_today === 0 && <span className="text-slate-400">—</span>}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className={`text-[10px] font-bold ${s.has_pin ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {s.has_pin ? '✓ Active' : 'Missing PIN'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      s.payroll_status === 'paid' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'
                    }`}>
                      {s.payroll_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Low Supplies & Returned Orders Alerts */}
      {(summary.low_supplies.length > 0 || lowDrugs.length > 0 || summary.returned_orders_count > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {summary.low_supplies.length > 0 && (
            <div className="p-4 rounded-3xl bg-rose-500/10 border border-rose-500/20 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-black text-rose-700 dark:text-rose-300 flex items-center space-x-1.5">
                  <Package className="w-4 h-4" />
                  <span>Low Hospital Consumables & Surgical Tools ({summary.low_supplies.length})</span>
                </span>
                <button onClick={() => onNavigateTab('supplies_services')} className="font-bold text-rose-600 underline">Restock</button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {summary.low_supplies.map(ls => (
                  <span key={ls.id} className="px-2 py-1 rounded-lg bg-white/80 dark:bg-slate-900 text-rose-600 font-bold text-[11px]">
                    {ls.item_name}: {ls.quantity} {ls.unit}
                  </span>
                ))}
              </div>
            </div>
          )}

          {summary.returned_orders_count > 0 && (
            <div className="p-4 rounded-3xl bg-amber-500/10 border border-amber-500/20 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-black text-amber-700 dark:text-amber-300 flex items-center space-x-1.5">
                  <RotateCcw className="w-4 h-4" />
                  <span>Cashier-Returned Pharmacy Orders ({summary.returned_orders_count})</span>
                </span>
                <button onClick={() => onNavigateTab('pharmacy')} className="font-bold text-amber-600 underline">Review in Pharmacy</button>
              </div>
              <p className="text-[11px] text-amber-700 dark:text-amber-400">
                Waiting for original pharmacist's PIN unlock (or Admin Emergency Override) to revise quantities.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
