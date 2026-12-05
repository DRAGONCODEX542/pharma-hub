import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  DollarSign,
  Copy,
  UserCheck,
  BedDouble,
  LogIn,
  LogOut
} from 'lucide-react';

const SHIFT_TYPES = ['Morning', 'Afternoon', 'Night', 'Full Day', 'On-Call', 'OFF', 'Leave'];

const SHIFT_COLORS = {
  Morning: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  Afternoon: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  Night: 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  'Full Day': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'On-Call': 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
  OFF: 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-white/10',
  Leave: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
};

function getMondayOfWeek(offsetWeeks = 0) {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1) + offsetWeeks * 7;
  const mon = new Date(d.setDate(diff));
  mon.setHours(0, 0, 0, 0);
  return mon;
}

export default function HRAndRosterTab({ authFetch, showToast, currency = 'KSh' }) {
  const [subTab, setSubTab] = useState('roster'); // 'roster' | 'attendance' | 'payroll'
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthKey, setMonthKey] = useState(new Date().toISOString().slice(0, 7));
  const [overview, setOverview] = useState({
    staff: [],
    today_logs: [],
    roster: [],
    payroll: [],
    patient_census: { reserved_today: 0, checked_in_today: 0, active_in_hospital: 0, checked_out_today: 0 }
  });
  const [pinClockInput, setPinClockInput] = useState('');
  const [editingPayrollStaff, setEditingPayrollStaff] = useState(null);
  const [payrollForm, setPayrollForm] = useState({ base_salary: 0, allowances: 0, deductions: 0, payment_method: 'Bank / M-Pesa', status: 'paid', notes: '' });

  const fetchHR = async () => {
    try {
      const res = await authFetch(`/api/hospital/hr/overview?month=${encodeURIComponent(monthKey)}`);
      if (res.ok) {
        const data = await res.json();
        setOverview(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchHR();
  }, [monthKey]);

  const weekDays = useMemo(() => {
    const mon = getMondayOfWeek(weekOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon.getTime() + i * 86400000);
      return {
        iso: d.toISOString().slice(0, 10),
        short: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
      };
    });
  }, [weekOffset]);

  // Smart Coverage Analyzer for the selected week
  const coverageAlerts = useMemo(() => {
    const alerts = [];
    for (const day of weekDays) {
      const dayShifts = overview.roster.filter(r => r.shift_date === day.iso && !['OFF', 'Leave'].includes(r.shift_type));
      if (dayShifts.length === 0) {
        alerts.push(`${day.short}: No staff scheduled yet`);
        continue;
      }
      const hasDoc = dayShifts.some(r => {
        const s = overview.staff.find(st => Number(st.id) === Number(r.staff_id));
        return s && ['doctor', 'doctor_general', 'doctor_specialist'].includes(s.role);
      });
      const hasPharm = dayShifts.some(r => {
        const s = overview.staff.find(st => Number(st.id) === Number(r.staff_id));
        return s && s.role === 'pharmacist';
      });
      if (!hasDoc) alerts.push(`${day.short}: Missing Doctor on roster`);
      if (!hasPharm) alerts.push(`${day.short}: Missing Pharmacist on roster`);
    }
    return alerts;
  }, [weekDays, overview.roster, overview.staff]);

  const handleAssignShift = async (staff, dateIso, nextShift) => {
    try {
      const res = await authFetch('/api/hospital/hr/roster', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staff_id: staff.id,
          staff_name: staff.name,
          department: staff.department || staff.specialty || staff.staff_title,
          specialty: staff.specialty || '',
          shift_date: dateIso,
          shift_type: nextShift
        })
      });
      if (res.ok) {
        fetchHR();
      }
    } catch {
      showToast('Error updating roster shift', 'error');
    }
  };

  const handleCopyPrevWeek = async () => {
    try {
      const res = await authFetch('/api/hospital/hr/roster/copy-previous', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_week_start: weekDays[0].iso })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Copied ${data.copied || 0} shifts from previous week!`, 'success');
        fetchHR();
      }
    } catch {
      showToast('Failed to copy previous week', 'error');
    }
  };

  const handlePinClock = async (actionType) => {
    if (!pinClockInput.trim()) {
      showToast('Enter staff 4-digit PIN to clock in/out', 'error');
      return;
    }
    try {
      const res = await authFetch('/api/hospital/hr/clock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin_code: pinClockInput.trim(), action: actionType })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`${data.staff_name} ${actionType === 'clock_in' ? 'Clocked IN' : 'Clocked OUT'}!`, 'success');
        setPinClockInput('');
        fetchHR();
      } else {
        showToast(data.error || 'Invalid PIN', 'error');
      }
    } catch {
      showToast('Clock error', 'error');
    }
  };

  const handleSavePayroll = async (e) => {
    e.preventDefault();
    if (!editingPayrollStaff) return;
    try {
      const res = await authFetch('/api/hospital/hr/payroll', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staff_id: editingPayrollStaff.id,
          month_key: monthKey,
          ...payrollForm
        })
      });
      if (res.ok) {
        showToast(`Payroll updated for ${editingPayrollStaff.name}`, 'success');
        setEditingPayrollStaff(null);
        fetchHR();
      }
    } catch {
      showToast('Failed to save payroll', 'error');
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Live Hospital Patient Census & Attendance KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Reserved Today (Appts)</span>
          <span className="text-2xl font-black text-blue-600 mt-1 block">{overview.patient_census.reserved_today}</span>
        </div>
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Checked-In Today</span>
          <span className="text-2xl font-black text-emerald-600 mt-1 block">{overview.patient_census.checked_in_today}</span>
        </div>
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Active in Hospital Now</span>
          <span className="text-2xl font-black text-amber-600 mt-1 block">{overview.patient_census.active_in_hospital}</span>
        </div>
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Checked-Out / Discharged</span>
          <span className="text-2xl font-black text-purple-600 mt-1 block">{overview.patient_census.checked_out_today}</span>
        </div>
      </div>

      {/* Sub-Tabs + PIN Attendance Terminal */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm">
        <div className="flex items-center space-x-2 overflow-x-auto">
          {[
            { id: 'roster', label: 'Staff Duty Roster (Timetable)', icon: Calendar },
            { id: 'attendance', label: 'Daily Attendance & Clock-In', icon: Clock },
            { id: 'payroll', label: 'Payroll & Salary Status', icon: DollarSign }
          ].map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-4 py-2 rounded-2xl font-bold text-xs flex items-center space-x-1.5 transition shrink-0 ${
                  subTab === t.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Fast PIN Clock-In / Clock-Out Bar */}
        <div className="flex items-center space-x-2">
          <input
            type="password"
            maxLength="4"
            placeholder="Staff PIN"
            value={pinClockInput}
            onChange={e => setPinClockInput(e.target.value)}
            className="w-24 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs font-mono font-bold text-center"
          />
          <button
            type="button"
            onClick={() => handlePinClock('clock_in')}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center space-x-1"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Clock In</span>
          </button>
          <button
            type="button"
            onClick={() => handlePinClock('clock_out')}
            className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center space-x-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Clock Out</span>
          </button>
        </div>
      </div>

      {/* 1. SMART DUTY ROSTER TIMETABLE */}
      {subTab === 'roster' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <button onClick={() => setWeekOffset(w => w - 1)} className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold">&larr; Prev Week</button>
              <button onClick={() => setWeekOffset(0)} className="px-3 py-1.5 rounded-xl bg-blue-500/10 text-blue-600 text-xs font-bold">This Week</button>
              <button onClick={() => setWeekOffset(w => w + 1)} className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold">Next Week &rarr;</button>
            </div>
            <button
              type="button"
              onClick={handleCopyPrevWeek}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center space-x-1.5 shadow-sm"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Previous Week Timetable</span>
            </button>
          </div>

          {coverageAlerts.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 space-y-1">
              <div className="flex items-center space-x-1.5 font-black">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Smart Roster Coverage Insights ({coverageAlerts.length})</span>
              </div>
              <p className="text-[11px]">{coverageAlerts.slice(0, 4).join(' • ')}{coverageAlerts.length > 4 ? ` (+${coverageAlerts.length - 4} more)` : ''}</p>
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[10px] border-b border-slate-100 dark:border-white/5">
                <tr>
                  <th className="py-3 px-4 min-w-[180px]">Staff & Specialty</th>
                  {weekDays.map(d => (
                    <th key={d.iso} className={`py-3 px-2 text-center min-w-[110px] ${d.iso === todayIso ? 'bg-blue-500/10 text-blue-600' : ''}`}>
                      {d.short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {overview.staff.map(s => (
                  <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-4">
                      <p className="font-black text-slate-900 dark:text-white">{s.name}</p>
                      <p className="text-[10px] text-blue-600 font-bold">{s.specialty || s.staff_title || s.role}</p>
                    </td>
                    {weekDays.map(d => {
                      const entry = overview.roster.find(r => Number(r.staff_id) === Number(s.id) && r.shift_date === d.iso);
                      const val = entry?.shift_type || '';
                      return (
                        <td key={d.iso} className="py-2 px-1.5 text-center">
                          <select
                            value={val}
                            onChange={e => handleAssignShift(s, d.iso, e.target.value)}
                            className={`w-full px-1.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                              val ? (SHIFT_COLORS[val] || 'bg-slate-100') : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-white/10'
                            }`}
                          >
                            <option value="">+ Assign</option>
                            {SHIFT_TYPES.map(st => <option key={st} value={st}>{st}</option>)}
                          </select>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. TODAY'S ATTENDANCE & LOGIN STATUS */}
      {subTab === 'attendance' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 space-y-3">
            <h4 className="font-black text-sm text-slate-900 dark:text-white">Today's Staff Attendance Status ({todayIso})</h4>
            <div className="space-y-2">
              {overview.staff.map(s => {
                const logs = overview.today_logs.filter(l => String(l.staff_id) === String(s.id));
                const latest = logs[0];
                const isClockedIn = latest?.action === 'clock_in' || logs.some(l => l.action === 'clock_in');
                const scheduledShift = overview.roster.find(r => Number(r.staff_id) === Number(s.id) && r.shift_date === todayIso)?.shift_type;
                return (
                  <div key={s.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-white/5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-black text-slate-900 dark:text-white">{s.name}</p>
                      <p className="text-[11px] text-slate-500">{s.specialty || s.staff_title || s.role} {scheduledShift ? `• Roster: ${scheduledShift}` : ''}</p>
                    </div>
                    <div className="text-right">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                        scheduledShift === 'OFF' || scheduledShift === 'Leave'
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-600'
                          : isClockedIn
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : 'bg-rose-500/15 text-rose-600'
                      }`}>
                        {scheduledShift === 'OFF' || scheduledShift === 'Leave' ? scheduledShift : isClockedIn ? 'Present / Logged In' : 'Not Clocked In'}
                      </span>
                      {latest && <p className="text-[10px] text-slate-400 mt-0.5">{new Date(latest.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 space-y-3">
            <h4 className="font-black text-sm text-slate-900 dark:text-white">Live Staff Activity Audit Stream (Today)</h4>
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {overview.today_logs.map(l => (
                <div key={l.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-xs flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{l.staff_name} <span className="text-blue-600">({l.action})</span></p>
                    <p className="text-[10px] text-slate-500">{l.staff_role} &bull; {l.station_device}</p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">{new Date(l.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              ))}
              {overview.today_logs.length === 0 && (
                <p className="text-xs text-slate-400 py-8 text-center">No staff clock-in or pharmacy terminal actions recorded yet today.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. PAYROLL & SALARY PAYMENT STATUS */}
      {subTab === 'payroll' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-black text-sm text-slate-900 dark:text-white">Monthly Staff Payroll ({monthKey})</h4>
            <input
              type="month"
              value={monthKey}
              onChange={e => setMonthKey(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold"
            />
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[10px] border-b border-slate-100 dark:border-white/5">
                <tr>
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Role / Specialty</th>
                  <th className="py-3 px-4 text-right">Base Salary</th>
                  <th className="py-3 px-4 text-right">Net Pay</th>
                  <th className="py-3 px-4 text-center">Payment Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {overview.staff.map(s => {
                  const payRow = overview.payroll.find(p => Number(p.staff_id) === Number(s.id));
                  const base = payRow?.base_salary ?? s.monthly_salary ?? 0;
                  const net = payRow?.net_pay ?? base;
                  const isPaid = payRow?.status === 'paid';
                  return (
                    <tr key={s.id}>
                      <td className="py-3 px-4 font-black text-slate-900 dark:text-white">{s.name}</td>
                      <td className="py-3 px-4 text-slate-500">{s.specialty || s.staff_title || s.role}</td>
                      <td className="py-3 px-4 text-right font-mono">{currency} {Number(base).toLocaleString()}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">{currency} {Number(net).toLocaleString()}</td>
                      <td className="py-3 px-4 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                          isPaid ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'
                        }`}>
                          {isPaid ? `Paid (${payRow.paid_at?.slice(0, 10) || 'Yes'})` : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPayrollStaff(s);
                            setPayrollForm({
                              base_salary: base,
                              allowances: payRow?.allowances || 0,
                              deductions: payRow?.deductions || 0,
                              payment_method: payRow?.payment_method || 'Bank / M-Pesa',
                              status: payRow?.status || 'paid',
                              notes: payRow?.notes || ''
                            });
                          }}
                          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px]"
                        >
                          Manage / Pay
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payroll Edit Modal */}
      {editingPayrollStaff && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleSavePayroll} className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-slate-200 dark:border-white/10 space-y-4 text-xs">
            <h3 className="font-black text-base text-slate-900 dark:text-white">Payroll: {editingPayrollStaff.name} ({monthKey})</h3>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold mb-1">Base Salary</label>
                <input type="number" value={payrollForm.base_salary} onChange={e => setPayrollForm({ ...payrollForm, base_salary: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              </div>
              <div>
                <label className="block font-bold mb-1">Allowances</label>
                <input type="number" value={payrollForm.allowances} onChange={e => setPayrollForm({ ...payrollForm, allowances: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              </div>
              <div>
                <label className="block font-bold mb-1">Deductions</label>
                <input type="number" value={payrollForm.deductions} onChange={e => setPayrollForm({ ...payrollForm, deductions: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">Payment Status</label>
                <select value={payrollForm.status} onChange={e => setPayrollForm({ ...payrollForm, status: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold">
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Method</label>
                <input type="text" value={payrollForm.payment_method} onChange={e => setPayrollForm({ ...payrollForm, payment_method: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setEditingPayrollStaff(null)} className="px-4 py-2 rounded-xl text-slate-500 font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold">Save Payroll</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
