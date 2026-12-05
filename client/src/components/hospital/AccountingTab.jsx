import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  DollarSign,
  Users,
  ShoppingBag,
  Receipt,
  ShieldCheck,
  Calculator,
  Download,
  Plus,
  CheckCircle2,
  CreditCard,
  Search,
  Trash2,
  Printer,
  RefreshCw,
  X
} from 'lucide-react';

export default function AccountingTab({ authFetch, showToast, currency = 'KSh' }) {
  const [subTab, setSubTab] = useState('overview'); // 'overview' | 'purchases' | 'payroll' | 'expenses' | 'claims' | 'reconcile'
  const [monthKey, setMonthKey] = useState(new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(false);
  const [purchaseSearch, setPurchaseSearch] = useState('');

  const [data, setData] = useState({
    pnl: {
      total_revenue: 0, consultation_rev: 0, lab_imaging_rev: 0,
      surgery_procedure_rev: 0, ward_bed_rev: 0, pharmacy_rev: 0,
      payroll_paid: 0, payroll_pending: 0, operating_expenses: 0,
      total_outflows: 0, net_profit: 0, unpaid_vendor_bills: 0, pending_insurance_claims: 0
    },
    payment_channels: { Cash: 0, 'M-Pesa': 0, 'SHA / Insurance': 0, Other: 0 },
    today_drawer: { expected_cash: 0, expected_mpesa: 0 },
    payroll: [],
    expenses: [],
    vendor_bills: [],
    purchases_feed: [],
    insurance_claims: [],
    reconciliations: [],
    tax_summary: { taxable_pharmacy_sales: 0, exempt_clinical_services: 0, estimated_withholding_on_payroll: 0, recorded_input_expenses: 0 }
  });

  // Modals & forms
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    category: 'Utilities & Electricity', description: '', amount: '', payment_source: 'Cash Drawer', voucher_no: '', expense_date: new Date().toISOString().slice(0, 10)
  });

  const [showVendorModal, setShowVendorModal] = useState(false);
  const [vendorForm, setVendorForm] = useState({
    vendor_name: '', category: 'Drug & Medical Supplier', invoice_ref: '', items_bought: '', total_amount: '', due_date: '', notes: ''
  });

  const [editingSalary, setEditingSalary] = useState(null);
  const [salaryForm, setSalaryForm] = useState({ base_salary: 0, allowances: 0, deductions: 0, payment_method: 'Bank EFT', status: 'paid', notes: '' });
  const [payslipPreview, setPayslipPreview] = useState(null);

  const [reconForm, setReconForm] = useState({
    recon_date: new Date().toISOString().slice(0, 10),
    actual_cash: '', actual_mpesa: '', bank_deposited: '', notes: ''
  });

  const fetchAccounting = async () => {
    setLoading(true);
    try {
      const res = await authFetch(`/api/hospital/accounting/dashboard?month=${encodeURIComponent(monthKey)}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounting();
  }, [monthKey]);

  // Export Monthly Financial Statement CSV
  const handleExportCSV = () => {
    const { pnl, tax_summary } = data;
    const rows = [
      ['Hospital & Pharmacy Financial Statement', monthKey],
      ['Category', `Amount (${currency})`],
      ['Consultations Revenue', pnl.consultation_rev],
      ['Labs & Imaging Revenue', pnl.lab_imaging_rev],
      ['Surgeries & Nursing Procedures Revenue', pnl.surgery_procedure_rev],
      ['Ward Beds Revenue', pnl.ward_bed_rev],
      ['Hospital Pharmacy Revenue', pnl.pharmacy_rev],
      ['TOTAL GROSS REVENUE', pnl.total_revenue],
      ['Staff Payroll Paid', pnl.payroll_paid],
      ['Operating Expenses & Paid Bills', pnl.operating_expenses],
      ['NET PROFIT / SURPLUS', pnl.net_profit],
      ['Pending Staff Salaries', pnl.payroll_pending],
      ['Unpaid Supplier Bills (AP)', pnl.unpaid_vendor_bills],
      ['Pending Insurance / SHA Claims (AR)', pnl.pending_insurance_claims],
      ['Taxable Pharmacy Sales', tax_summary.taxable_pharmacy_sales],
      ['Exempt Clinical Services', tax_summary.exempt_clinical_services]
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hospital-finance-${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported financial statement (${monthKey})`, 'success');
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/hospital/accounting/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(expenseForm)
      });
      if (res.ok) {
        showToast('Expense logged successfully', 'success');
        setShowExpenseModal(false);
        setExpenseForm({ category: 'Utilities & Electricity', description: '', amount: '', payment_source: 'Cash Drawer', voucher_no: '', expense_date: new Date().toISOString().slice(0, 10) });
        fetchAccounting();
      }
    } catch {
      showToast('Failed to record expense', 'error');
    }
  };

  const handleDeleteExpense = async (id) => {
    try {
      await authFetch(`/api/hospital/accounting/expenses/${id}`, { method: 'DELETE' });
      fetchAccounting();
    } catch {}
  };

  const handleSaveVendorBill = async (e) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/hospital/accounting/vendor-bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vendorForm)
      });
      if (res.ok) {
        showToast('Supplier bill recorded in Accounts Payable', 'success');
        setShowVendorModal(false);
        setVendorForm({ vendor_name: '', category: 'Drug & Medical Supplier', invoice_ref: '', items_bought: '', total_amount: '', due_date: '', notes: '' });
        fetchAccounting();
      }
    } catch {
      showToast('Error saving vendor bill', 'error');
    }
  };

  const handlePayVendorBill = async (bill) => {
    try {
      const res = await authFetch(`/api/hospital/accounting/vendor-bills/${bill.id}/pay`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment_method: 'Bank Transfer' })
      });
      if (res.ok) {
        showToast(`Paid ${bill.vendor_name} & logged expense!`, 'success');
        fetchAccounting();
      }
    } catch {
      showToast('Failed to mark bill paid', 'error');
    }
  };

  const handlePayIndividualStaff = async (e) => {
    e.preventDefault();
    if (!editingSalary) return;
    try {
      const res = await authFetch('/api/hospital/hr/payroll', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staff_id: editingSalary.staff_id,
          month_key: monthKey,
          ...salaryForm
        })
      });
      if (res.ok) {
        showToast(`Salary updated for ${editingSalary.name}`, 'success');
        setEditingSalary(null);
        fetchAccounting();
      }
    } catch {
      showToast('Error saving staff payment', 'error');
    }
  };

  const handlePayAllStaff = async () => {
    try {
      const res = await authFetch('/api/hospital/hr/payroll/pay-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month_key: monthKey, payment_method: 'Bank EFT / M-Pesa Bulk' })
      });
      const out = await res.json();
      if (res.ok) {
        showToast(out.message || 'Paid pending salaries!', 'success');
        fetchAccounting();
      }
    } catch {
      showToast('Failed to run bulk payroll', 'error');
    }
  };

  const handleSettleClaim = async (claim) => {
    try {
      const res = await authFetch(`/api/hospital/accounting/claims/${claim.id}/settle`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settlement_ref: `CLM-${claim.id}-PAID` })
      });
      if (res.ok) {
        showToast(`${claim.insurance_provider} claim marked settled!`, 'success');
        fetchAccounting();
      }
    } catch {
      showToast('Error settling claim', 'error');
    }
  };

  const handleSubmitReconciliation = async (e) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/hospital/accounting/reconciliations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recon_date: reconForm.recon_date,
          expected_cash: data.today_drawer.expected_cash,
          actual_cash: Number(reconForm.actual_cash || 0),
          expected_mpesa: data.today_drawer.expected_mpesa,
          actual_mpesa: Number(reconForm.actual_mpesa || 0),
          bank_deposited: Number(reconForm.bank_deposited || 0),
          notes: reconForm.notes
        })
      });
      if (res.ok) {
        showToast('Daily Cash & M-Pesa reconciliation saved!', 'success');
        setReconForm({ recon_date: new Date().toISOString().slice(0, 10), actual_cash: '', actual_mpesa: '', bank_deposited: '', notes: '' });
        fetchAccounting();
      }
    } catch {
      showToast('Failed to save reconciliation', 'error');
    }
  };

  const filteredPurchases = useMemo(() => {
    const q = purchaseSearch.toLowerCase().trim();
    if (!q) return data.purchases_feed;
    return data.purchases_feed.filter(p =>
      (p.item_name || '').toLowerCase().includes(q) ||
      (p.buyer_or_vendor || '').toLowerCase().includes(q) ||
      (p.source || '').toLowerCase().includes(q)
    );
  }, [data.purchases_feed, purchaseSearch]);

  const { pnl } = data;

  return (
    <div className="space-y-6">
      {/* Top Accountant Header & Month Selector */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 text-white border border-emerald-500/30 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
            <Calculator className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h3 className="font-black text-base">Accountant & Financial Control Suite</h3>
            <p className="text-xs text-slate-300">P&amp;L income statement, what's being bought, staff salary payouts, supplier bills, insurance claims &amp; tax.</p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={e => setMonthKey(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white"
          />
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center space-x-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export P&amp;L CSV</span>
          </button>
          <button
            type="button"
            onClick={fetchAccounting}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20"
            title="Refresh Finance"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex items-center space-x-1.5 overflow-x-auto bg-white dark:bg-slate-900 p-2 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm">
        {[
          { id: 'overview', label: 'P&L & Finance Summary', icon: TrendingUp },
          { id: 'purchases', label: "What's Bought & Supplier Bills (AP)", icon: ShoppingBag },
          { id: 'payroll', label: 'Pay Staff & Salaries', icon: Users },
          { id: 'expenses', label: 'Operating Expenses', icon: Receipt },
          { id: 'claims', label: 'Insurance / SHA Claims (AR)', icon: ShieldCheck },
          { id: 'reconcile', label: 'Cash Drawer & Tax Ready', icon: DollarSign }
        ].map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-2xl font-bold text-xs flex items-center space-x-1.5 shrink-0 transition ${
                subTab === t.id ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. P&L & EXECUTIVE FINANCE SUMMARY */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
              <span className="text-[10px] font-black uppercase text-slate-400 block">Total Revenue ({monthKey})</span>
              <span className="text-2xl font-black text-emerald-600 mt-1 block">{currency} {pnl.total_revenue.toLocaleString()}</span>
              <span className="text-[10px] text-slate-400">Hospital + Pharmacy combined</span>
            </div>
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
              <span className="text-[10px] font-black uppercase text-slate-400 block">Total Outflows (Payroll + Exp)</span>
              <span className="text-2xl font-black text-rose-600 mt-1 block">{currency} {pnl.total_outflows.toLocaleString()}</span>
              <span className="text-[10px] text-slate-400">Paid salaries + operating spend</span>
            </div>
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
              <span className="text-[10px] font-black uppercase text-slate-400 block">Net Profit / Surplus</span>
              <span className={`text-2xl font-black mt-1 block ${pnl.net_profit >= 0 ? 'text-blue-600' : 'text-rose-600'}`}>
                {currency} {pnl.net_profit.toLocaleString()}
              </span>
              <span className="text-[10px] text-slate-400">After payroll &amp; expenses</span>
            </div>
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
              <span className="text-[10px] font-black uppercase text-slate-400 block">Payables vs Receivables</span>
              <span className="text-sm font-black text-amber-600 mt-1 block">Owed to Vendors: {currency} {pnl.unpaid_vendor_bills.toLocaleString()}</span>
              <span className="text-sm font-black text-indigo-600 block">Insurance Claims: {currency} {pnl.pending_insurance_claims.toLocaleString()}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Departmental Income Statement */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 space-y-3 text-xs">
              <h4 className="font-black text-sm text-slate-900 dark:text-white">Revenue by Hospital Department</h4>
              <div className="space-y-2.5">
                {[
                  { name: 'Hospital Pharmacy (Rx + Walk-In)', amt: pnl.pharmacy_rev, color: 'bg-purple-500' },
                  { name: 'Doctor Consultations (OPD & Specialists)', amt: pnl.consultation_rev, color: 'bg-blue-500' },
                  { name: 'Surgeries & Nursing Procedures', amt: pnl.surgery_procedure_rev, color: 'bg-rose-500' },
                  { name: 'Lab Tests & Diagnostic Imaging', amt: pnl.lab_imaging_rev, color: 'bg-indigo-500' },
                  { name: 'Inpatient Ward & ICU Beds', amt: pnl.ward_bed_rev, color: 'bg-teal-500' }
                ].map(d => {
                  const pct = pnl.total_revenue > 0 ? Math.round((d.amt / pnl.total_revenue) * 100) : 0;
                  return (
                    <div key={d.name} className="space-y-1">
                      <div className="flex justify-between font-bold">
                        <span>{d.name}</span>
                        <span>{currency} {d.amt.toLocaleString()} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full ${d.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cashbook Channels & Quick Actions */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 space-y-4 text-xs">
              <h4 className="font-black text-sm text-slate-900 dark:text-white">Money In by Payment Channel</h4>
              <div className="grid grid-cols-2 gap-3">
                {Object.entries(data.payment_channels).map(([channel, amt]) => (
                  <div key={channel} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-white/5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">{channel}</span>
                    <span className="text-lg font-black text-slate-900 dark:text-white mt-0.5 block">{currency} {Number(amt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button onClick={() => setSubTab('payroll')} className="py-2.5 rounded-xl bg-blue-600 text-white font-bold">Pay Pending Salaries ({currency} {pnl.payroll_pending.toLocaleString()})</button>
                <button onClick={() => setSubTab('purchases')} className="py-2.5 rounded-xl bg-amber-600 text-white font-bold">Check Purchases &amp; Bills</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. WHAT'S BEING BOUGHT & ACCOUNTS PAYABLE (VENDOR BILLS) */}
      {subTab === 'purchases' && (
        <div className="space-y-5">
          {/* Unpaid Supplier Bills (Accounts Payable) */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-black text-sm text-slate-900 dark:text-white">Supplier Invoices &amp; Bills (Accounts Payable)</h4>
                <p className="text-xs text-slate-500">Record drug wholesalers, surgical suppliers, oxygen, utilities &amp; pay directly from here.</p>
              </div>
              <button onClick={() => setShowVendorModal(true)} className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center space-x-1.5 self-start">
                <Plus className="w-3.5 h-3.5" /><span>Add Supplier Bill</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Vendor / Supplier</th>
                    <th className="py-2.5 px-3">What Was Bought</th>
                    <th className="py-2.5 px-3">Invoice Ref &amp; Due</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {data.vendor_bills.map(vb => (
                    <tr key={vb.id}>
                      <td className="py-2.5 px-3 font-black">{vb.vendor_name} <span className="block text-[10px] font-normal text-slate-400">{vb.category}</span></td>
                      <td className="py-2.5 px-3">{vb.items_bought || '—'}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{vb.invoice_ref || 'No Ref'} {vb.due_date ? `• Due ${vb.due_date}` : ''}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">{currency} {Number(vb.total_amount).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${vb.status === 'paid' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-rose-500/15 text-rose-600'}`}>
                          {vb.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {vb.status !== 'paid' && (
                          <button onClick={() => handlePayVendorBill(vb)} className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px]">
                            Pay Bill
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {data.vendor_bills.length === 0 && (
                    <tr><td colSpan="6" className="py-6 text-center text-slate-400">No supplier invoices recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Audit Feed: Everything Bought Across Drugs & Hospital Store */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-black text-sm text-slate-900 dark:text-white">Complete Purchase &amp; Restock Audit ("What Was Bought")</h4>
                <p className="text-xs text-slate-500">Live view of pharmacy drug batches, hospital supplies/surgical restocks, and supplier bills.</p>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter item or vendor..."
                  value={purchaseSearch}
                  onChange={e => setPurchaseSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-[380px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Source</th>
                    <th className="py-2.5 px-3">Item / Stock Bought</th>
                    <th className="py-2.5 px-3">Qty / Status</th>
                    <th className="py-2.5 px-3">Vendor / Staff</th>
                    <th className="py-2.5 px-3 text-right">Est. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filteredPurchases.map(p => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{String(p.date || '').slice(0, 10)}</td>
                      <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 text-[10px] font-bold">{p.source}</span></td>
                      <td className="py-2.5 px-3 font-bold">{p.item_name}</td>
                      <td className="py-2.5 px-3">{p.quantity_label}</td>
                      <td className="py-2.5 px-3 text-slate-500">{p.buyer_or_vendor}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">{currency} {Number(p.estimated_cost || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. PAY STAFF & SALARIES (PAYROLL RUNNER) */}
      {subTab === 'payroll' && (
        <div className="space-y-4">
          <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <h4 className="font-black text-sm text-slate-900 dark:text-white">Staff Salaries &amp; Payroll Disbursement ({monthKey})</h4>
              <p className="text-slate-500">
                Paid: <strong className="text-emerald-600">{currency} {pnl.payroll_paid.toLocaleString()}</strong> &bull; Pending: <strong className="text-amber-600">{currency} {pnl.payroll_pending.toLocaleString()}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={handlePayAllStaff}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black flex items-center space-x-1.5 shadow-md"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Pay All Pending Staff Now</span>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[10px]">
                <tr>
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Role / Specialty</th>
                  <th className="py-3 px-4 text-right">Base</th>
                  <th className="py-3 px-4 text-right">Allowances</th>
                  <th className="py-3 px-4 text-right">Deductions</th>
                  <th className="py-3 px-4 text-right">Net Pay</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {data.payroll.map(pr => (
                  <tr key={pr.staff_id}>
                    <td className="py-3 px-4 font-black">{pr.name}</td>
                    <td className="py-3 px-4 text-slate-500">{pr.role_label}</td>
                    <td className="py-3 px-4 text-right font-mono">{currency} {pr.base_salary.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-600">+{pr.allowances.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right font-mono text-rose-500">-{pr.deductions.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right font-mono font-black">{currency} {pr.net_pay.toLocaleString()}</td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${pr.status === 'paid' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>
                        {pr.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSalary(pr);
                          setSalaryForm({
                            base_salary: pr.base_salary,
                            allowances: pr.allowances,
                            deductions: pr.deductions,
                            payment_method: pr.payment_method || 'Bank EFT',
                            status: 'paid',
                            notes: pr.notes || ''
                          });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold text-[11px]"
                      >
                        Edit / Pay
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayslipPreview(pr)}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-[11px]"
                      >
                        Payslip
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. OPERATING EXPENSES & PETTY CASH */}
      {subTab === 'expenses' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-black text-sm text-slate-900 dark:text-white">Operating Expenses &amp; Petty Cash Ledger</h4>
            <button onClick={() => setShowExpenseModal(true)} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center space-x-1.5">
              <Plus className="w-3.5 h-3.5" /><span>Record Expense</span>
            </button>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[10px]">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Source / Voucher</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {data.expenses.map(ex => (
                  <tr key={ex.id}>
                    <td className="py-3 px-4 font-mono text-slate-500">{ex.expense_date}</td>
                    <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 font-bold text-[10px]">{ex.category}</span></td>
                    <td className="py-3 px-4 font-bold">{ex.description}</td>
                    <td className="py-3 px-4 text-slate-500">{ex.payment_source} {ex.voucher_no ? `(#${ex.voucher_no})` : ''}</td>
                    <td className="py-3 px-4 text-right font-mono font-black text-rose-600">{currency} {Number(ex.amount).toLocaleString()}</td>
                    <td className="py-3 px-4 text-right">
                      <button onClick={() => handleDeleteExpense(ex.id)} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
                {data.expenses.length === 0 && (
                  <tr><td colSpan="6" className="py-8 text-center text-slate-400">No expenses logged yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. INSURANCE / SHA CLAIMS (ACCOUNTS RECEIVABLE) */}
      {subTab === 'claims' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 space-y-4">
          <div>
            <h4 className="font-black text-sm text-slate-900 dark:text-white">Insurance &amp; SHA / NHIF Claims Register (Accounts Receivable)</h4>
            <p className="text-xs text-slate-500">Automatically populated whenever Cashier settles a visit with Insurance/SHA coverage split.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[10px]">
                <tr>
                  <th className="py-3 px-4">Patient &amp; OPD</th>
                  <th className="py-3 px-4">Insurer / Policy</th>
                  <th className="py-3 px-4 text-right">Gross Bill</th>
                  <th className="py-3 px-4 text-right">Patient Co-Pay</th>
                  <th className="py-3 px-4 text-right">Claim Receivable</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {data.insurance_claims.map(cl => (
                  <tr key={cl.id}>
                    <td className="py-3 px-4 font-bold">{cl.patient_name} <span className="block font-mono text-[10px] text-blue-500">{cl.opd_number}</span></td>
                    <td className="py-3 px-4">{cl.insurance_provider} {cl.policy_no ? `(${cl.policy_no})` : ''}</td>
                    <td className="py-3 px-4 text-right font-mono">{currency} {Number(cl.gross_bill).toLocaleString()}</td>
                    <td className="py-3 px-4 text-right font-mono">{currency} {Number(cl.patient_paid).toLocaleString()}</td>
                    <td className="py-3 px-4 text-right font-mono font-black text-indigo-600">{currency} {Number(cl.claim_amount).toLocaleString()}</td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${cl.status === 'settled' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>
                        {cl.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {cl.status !== 'settled' && (
                        <button onClick={() => handleSettleClaim(cl)} className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px]">
                          Mark Settled
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {data.insurance_claims.length === 0 && (
                  <tr><td colSpan="7" className="py-8 text-center text-slate-400">No insurance claims generated yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. CASH DRAWER RECONCILIATION & TAX COMPLIANCE */}
      {subTab === 'reconcile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          {/* Cash & M-Pesa Drawer Reconciliation */}
          <form onSubmit={handleSubmitReconciliation} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 space-y-4">
            <h4 className="font-black text-sm text-slate-900 dark:text-white">Daily Cash Drawer &amp; M-Pesa Till Reconciliation</h4>
            <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 space-y-1">
              <div className="flex justify-between"><span>System Expected Cash Today:</span><strong>{currency} {data.today_drawer.expected_cash.toLocaleString()}</strong></div>
              <div className="flex justify-between"><span>System Expected M-Pesa Today:</span><strong>{currency} {data.today_drawer.expected_mpesa.toLocaleString()}</strong></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Physical Cash Counted *</label>
                <input type="number" required value={reconForm.actual_cash} onChange={e => setReconForm({ ...reconForm, actual_cash: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Actual M-Pesa Till Balance *</label>
                <input type="number" required value={reconForm.actual_mpesa} onChange={e => setReconForm({ ...reconForm, actual_mpesa: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Deposited to Bank</label>
                <input type="number" value={reconForm.bank_deposited} onChange={e => setReconForm({ ...reconForm, bank_deposited: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              </div>
              <div>
                <label className="block font-bold mb-1">Date</label>
                <input type="date" value={reconForm.recon_date} onChange={e => setReconForm({ ...reconForm, recon_date: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              </div>
            </div>
            <input type="text" placeholder="Reconciliation notes (e.g. Verified with evening cashier)" value={reconForm.notes} onChange={e => setReconForm({ ...reconForm, notes: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-black">Save Sign-Off Reconciliation</button>

            {data.reconciliations.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-white/5 space-y-1.5 max-h-40 overflow-y-auto">
                {data.reconciliations.map(r => (
                  <div key={r.id} className="flex justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span>{r.recon_date} &bull; {r.reconciled_by}</span>
                    <span className={`font-black ${r.variance === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                      Var: {currency} {Number(r.variance).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* Healthcare Tax & Compliance Classification Summary */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 space-y-4">
            <h4 className="font-black text-sm text-slate-900 dark:text-white">Healthcare Tax &amp; Statutory Summary ({monthKey})</h4>
            <p className="text-slate-500">Separates medical-exempt clinical services from retail/pharmacy sales and deductible operating expenditures.</p>
            <div className="space-y-2.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <div className="flex justify-between"><span>Pharmacy Sales (Tax-Classified):</span><strong>{currency} {data.tax_summary.taxable_pharmacy_sales.toLocaleString()}</strong></div>
              <div className="flex justify-between"><span>Clinical &amp; Surgical Services (VAT-Exempt):</span><strong>{currency} {data.tax_summary.exempt_clinical_services.toLocaleString()}</strong></div>
              <div className="flex justify-between"><span>Deductible Operating Expenses:</span><strong>{currency} {data.tax_summary.recorded_input_expenses.toLocaleString()}</strong></div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-white/10 text-amber-600">
                <span>Est. Payroll Statutory Withholding (5%):</span><strong>{currency} {data.tax_summary.estimated_withholding_on_payroll.toLocaleString()}</strong>
              </div>
            </div>
            <button type="button" onClick={handleExportCSV} className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black">
              Download Tax-Ready Financial Statement (CSV)
            </button>
          </div>
        </div>
      )}

      {/* MODAL: ADD OPERATING EXPENSE */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleSaveExpense} className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-slate-200 dark:border-white/10 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-black text-base">Record Operating Expense</h3>
              <button type="button" onClick={() => setShowExpenseModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <select value={expenseForm.category} onChange={e => setExpenseForm({ ...expenseForm, category: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold">
              {['Utilities & Electricity', 'Rent & Facility', 'Equipment Maintenance', 'Drug & Supplier Restock', 'Petty Cash', 'Transport & Ambulance Fuel', 'Tax / Regulatory License', 'Other'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input type="text" required placeholder="Expense Description *" value={expenseForm.description} onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" required placeholder={`Amount (${currency}) *`} value={expenseForm.amount} onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
              <select value={expenseForm.payment_source} onChange={e => setExpenseForm({ ...expenseForm, payment_source: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10">
                <option value="Cash Drawer">Cash Drawer</option><option value="M-Pesa Till">M-Pesa Till</option><option value="Bank Account">Bank Account</option><option value="Petty Cash">Petty Cash</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" placeholder="Voucher / Receipt #" value={expenseForm.voucher_no} onChange={e => setExpenseForm({ ...expenseForm, voucher_no: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              <input type="date" value={expenseForm.expense_date} onChange={e => setExpenseForm({ ...expenseForm, expense_date: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-rose-600 text-white font-black">Save Expense</button>
          </form>
        </div>
      )}

      {/* MODAL: ADD SUPPLIER BILL (AP) */}
      {showVendorModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleSaveVendorBill} className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-slate-200 dark:border-white/10 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-black text-base">Add Supplier Invoice / Bill</h3>
              <button type="button" onClick={() => setShowVendorModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <input type="text" required placeholder="Vendor / Supplier Name *" value={vendorForm.vendor_name} onChange={e => setVendorForm({ ...vendorForm, vendor_name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
            <input type="text" placeholder="Items Bought (e.g. 50 Boxes Gloves + Amoxicillin)" value={vendorForm.items_bought} onChange={e => setVendorForm({ ...vendorForm, items_bought: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" required placeholder={`Total Bill (${currency}) *`} value={vendorForm.total_amount} onChange={e => setVendorForm({ ...vendorForm, total_amount: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
              <input type="text" placeholder="Invoice Ref #" value={vendorForm.invoice_ref} onChange={e => setVendorForm({ ...vendorForm, invoice_ref: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
            </div>
            <input type="date" value={vendorForm.due_date} onChange={e => setVendorForm({ ...vendorForm, due_date: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-600 text-white font-black">Save Supplier Bill</button>
          </form>
        </div>
      )}

      {/* MODAL: PAY / EDIT INDIVIDUAL STAFF SALARY */}
      {editingSalary && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handlePayIndividualStaff} className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-slate-200 dark:border-white/10 space-y-3 text-xs">
            <h3 className="font-black text-base">Pay Salary: {editingSalary.name} ({monthKey})</h3>
            <div className="grid grid-cols-3 gap-2">
              <div><label className="block font-bold mb-1">Base Salary</label><input type="number" value={salaryForm.base_salary} onChange={e => setSalaryForm({ ...salaryForm, base_salary: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" /></div>
              <div><label className="block font-bold mb-1">Allowances / Comm.</label><input type="number" value={salaryForm.allowances} onChange={e => setSalaryForm({ ...salaryForm, allowances: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" /></div>
              <div><label className="block font-bold mb-1">Tax / Deductions</label><input type="number" value={salaryForm.deductions} onChange={e => setSalaryForm({ ...salaryForm, deductions: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={salaryForm.status} onChange={e => setSalaryForm({ ...salaryForm, status: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold">
                <option value="paid">Mark Paid</option><option value="pending">Keep Pending</option>
              </select>
              <input type="text" placeholder="Method (e.g. Bank EFT / M-Pesa)" value={salaryForm.payment_method} onChange={e => setSalaryForm({ ...salaryForm, payment_method: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
            </div>
            <p className="font-black text-emerald-600 text-sm">
              Net Pay: {currency} {Math.max(0, Number(salaryForm.base_salary) + Number(salaryForm.allowances) - Number(salaryForm.deductions)).toLocaleString()}
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setEditingSalary(null)} className="px-4 py-2 text-slate-500 font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold">Confirm &amp; Save</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: PRINTABLE PAYSLIP */}
      {payslipPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-6 border border-slate-200 dark:border-white/10 space-y-4 text-xs">
            <h3 className="font-black text-base text-center">Official Staff Payslip ({monthKey})</h3>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 space-y-1.5 font-mono">
              <div className="flex justify-between"><span>Employee:</span><strong>{payslipPreview.name}</strong></div>
              <div className="flex justify-between"><span>Role:</span><span>{payslipPreview.role_label}</span></div>
              <div className="flex justify-between"><span>Base Salary:</span><span>{currency} {payslipPreview.base_salary.toLocaleString()}</span></div>
              <div className="flex justify-between text-emerald-600"><span>Allowances:</span><span>+{currency} {payslipPreview.allowances.toLocaleString()}</span></div>
              <div className="flex justify-between text-rose-500"><span>Deductions:</span><span>-{currency} {payslipPreview.deductions.toLocaleString()}</span></div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-white/10 font-black text-sm">
                <span>Net Pay:</span><span>{currency} {payslipPreview.net_pay.toLocaleString()}</span>
              </div>
              <div className="flex justify-between"><span>Status:</span><strong className="uppercase">{payslipPreview.status}</strong></div>
            </div>
            <div className="flex space-x-2">
              <button onClick={() => window.print()} className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 font-bold flex items-center justify-center space-x-1">
                <Printer className="w-3.5 h-3.5" /><span>Print</span>
              </button>
              <button onClick={() => setPayslipPreview(null)} className="flex-1 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
