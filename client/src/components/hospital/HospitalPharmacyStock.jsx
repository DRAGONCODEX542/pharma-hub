import React, { useState, useEffect, useMemo } from 'react';
import {
  Package, Plus, Edit3, AlertTriangle, Calendar, Search, CheckCircle,
  TrendingUp, Receipt, RefreshCw, X, Sparkles, DollarSign
} from 'lucide-react';

export default function HospitalPharmacyStock({
  medicines = [],
  currency = 'KSh',
  authFetch,
  onRefreshMedicines,
  showToast
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'low' | 'rx' | 'otc'
  const [alerts, setAlerts] = useState({ low_stock: [], expiring_soon: [], expired: [], recent_batches: [] });
  const [showAlertsDetail, setShowAlertsDetail] = useState(false);

  // Receive Stock / Add Batch Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [batchForm, setBatchForm] = useState({
    medicine_id: '',
    batch_number: '',
    supplier: '',
    packs_received: '10',
    cost_price_per_pack: '',
    expiry_date: '',
    manufacture_date: '',
    pack_price: '',
    strip_price: '',
    unit_price: '',
    min_stock_alert: '10',
    allow_strip_sales: true,
    allow_unit_sales: true,
    record_ap_bill: true,
    invoice_ref: '',
    due_date: ''
  });

  // Adjust Price Modal
  const [priceModalMed, setPriceModalMed] = useState(null);
  const [priceSubmitting, setPriceSubmitting] = useState(false);
  const [priceForm, setPriceForm] = useState({
    pack_price: '',
    strip_price: '',
    unit_price: '',
    wholesale_pack_price: '',
    min_stock_alert: '10',
    allow_strip_sales: true,
    allow_unit_sales: true
  });

  // Quick Add New Medicine Modal
  const [newMedModalOpen, setNewMedModalOpen] = useState(false);
  const [newMedSubmitting, setNewMedSubmitting] = useState(false);
  const [newMedForm, setNewMedForm] = useState({
    brand_name: '',
    molecule_name: '',
    strength: '',
    dosage_form: 'Tablet',
    category: 'Prescription',
    manufacturer: '',
    barcode: '',
    units_per_pack: '100',
    units_per_strip: '10',
    pack_price: '',
    wholesale_pack_price: '',
    min_stock_alert: '10',
    batch_number: '',
    expiry_date: '',
    packs_received: '',
    supplier: ''
  });

  const fetchAlerts = async () => {
    try {
      const res = await authFetch('/api/hospital/pharmacy/stock-alerts');
      if (res.ok) {
        const data = await res.json();
        setAlerts(data || { low_stock: [], expiring_soon: [], expired: [], recent_batches: [] });
      }
    } catch (e) {
      // Non-fatal if offline or no alerts
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [medicines.length]);

  const filteredMedicines = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return (medicines || []).filter((m) => {
      if (filterMode === 'low' && Number(m.total_packs || 0) > Number(m.min_stock_alert || 10)) return false;
      if (filterMode === 'rx' && m.category !== 'Prescription' && !m.is_prescription_required) return false;
      if (filterMode === 'otc' && (m.category === 'Prescription' || m.is_prescription_required)) return false;
      if (!q) return true;
      return (
        (m.brand_name || '').toLowerCase().includes(q) ||
        (m.molecule_name || '').toLowerCase().includes(q) ||
        (m.manufacturer || '').toLowerCase().includes(q) ||
        (m.barcode || '').toLowerCase().includes(q)
      );
    });
  }, [medicines, searchTerm, filterMode]);

  const selectedBatchMed = useMemo(
    () => medicines.find((m) => String(m.id) === String(batchForm.medicine_id)) || null,
    [medicines, batchForm.medicine_id]
  );

  const openReceiveModal = (med = null) => {
    const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    setBatchForm({
      medicine_id: med ? String(med.id) : (medicines[0] ? String(medicines[0].id) : ''),
      batch_number: '',
      supplier: med?.supplier_tags && med.supplier_tags !== 'Direct Distributor' ? med.supplier_tags.split(',')[0].trim() : '',
      packs_received: '10',
      cost_price_per_pack: med?.wholesale_pack_price ? String(med.wholesale_pack_price) : (med?.avg_cost_price ? String(Math.round(med.avg_cost_price)) : ''),
      expiry_date: defaultExpiry,
      manufacture_date: '',
      pack_price: med?.pack_price ? String(med.pack_price) : '',
      strip_price: med?.strip_price ? String(med.strip_price) : '',
      unit_price: med?.unit_price ? String(med.unit_price) : '',
      min_stock_alert: med?.min_stock_alert ? String(med.min_stock_alert) : '10',
      allow_strip_sales: med ? med.allow_strip_sales !== 0 : true,
      allow_unit_sales: med ? med.allow_unit_sales !== 0 : true,
      record_ap_bill: true,
      invoice_ref: '',
      due_date: ''
    });
    setBatchModalOpen(true);
  };

  const handleBatchMedChange = (medId) => {
    const med = medicines.find((m) => String(m.id) === String(medId));
    setBatchForm((prev) => ({
      ...prev,
      medicine_id: medId,
      pack_price: med?.pack_price ? String(med.pack_price) : prev.pack_price,
      strip_price: med?.strip_price ? String(med.strip_price) : '',
      unit_price: med?.unit_price ? String(med.unit_price) : '',
      cost_price_per_pack: med?.wholesale_pack_price ? String(med.wholesale_pack_price) : '',
      min_stock_alert: med?.min_stock_alert ? String(med.min_stock_alert) : '10',
      allow_strip_sales: med ? med.allow_strip_sales !== 0 : true,
      allow_unit_sales: med ? med.allow_unit_sales !== 0 : true
    }));
  };

  const autoCalculateBatchPrices = () => {
    const med = selectedBatchMed;
    const cost = Number(batchForm.cost_price_per_pack || 0);
    const pack = Number(batchForm.pack_price || 0) || (cost > 0 ? Math.ceil((cost * 1.35) / 5) * 5 : 0);
    if (!pack) return;
    const upp = Number(med?.units_per_pack || 100);
    const ups = Number(med?.units_per_strip || 10);
    const unit = upp > 0 ? Math.max(1, Math.ceil(pack / upp)) : 0;
    const stripsPerPack = upp > 0 && ups > 0 ? upp / ups : 1;
    const strip = stripsPerPack > 0 ? Math.max(1, Math.ceil(pack / stripsPerPack)) : 0;
    setBatchForm((prev) => ({
      ...prev,
      pack_price: String(pack),
      strip_price: strip ? String(strip) : prev.strip_price,
      unit_price: unit ? String(unit) : prev.unit_price
    }));
  };

  const handleSubmitBatch = async (e) => {
    e.preventDefault();
    if (!batchForm.medicine_id || !batchForm.batch_number.trim() || !batchForm.expiry_date || !Number(batchForm.packs_received)) {
      showToast?.('Medicine, batch number, packs received, and expiry date are required.', 'error');
      return;
    }
    setBatchSubmitting(true);
    try {
      const res = await authFetch('/api/hospital/pharmacy/receive-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...batchForm,
          medicine_id: Number(batchForm.medicine_id),
          packs_received: Number(batchForm.packs_received),
          cost_price_per_pack: Number(batchForm.cost_price_per_pack || 0),
          pack_price: batchForm.pack_price ? Number(batchForm.pack_price) : null,
          strip_price: batchForm.strip_price ? Number(batchForm.strip_price) : null,
          unit_price: batchForm.unit_price ? Number(batchForm.unit_price) : null,
          min_stock_alert: Number(batchForm.min_stock_alert || 10)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to receive stock');
      showToast?.(data.message || 'Stock received & pricing updated!', 'success');
      setBatchModalOpen(false);
      await onRefreshMedicines?.();
      await fetchAlerts();
    } catch (err) {
      showToast?.(err.message || 'Failed to receive stock', 'error');
    } finally {
      setBatchSubmitting(false);
    }
  };

  const openPriceModal = (med) => {
    setPriceModalMed(med);
    setPriceForm({
      pack_price: String(med.pack_price || ''),
      strip_price: med.strip_price != null ? String(med.strip_price) : '',
      unit_price: med.unit_price != null ? String(med.unit_price) : '',
      wholesale_pack_price: med.wholesale_pack_price != null ? String(med.wholesale_pack_price) : (med.avg_cost_price ? String(Math.round(med.avg_cost_price)) : ''),
      min_stock_alert: String(med.min_stock_alert || 10),
      allow_strip_sales: med.allow_strip_sales !== 0,
      allow_unit_sales: med.allow_unit_sales !== 0
    });
  };

  const autoCalcModalPrices = () => {
    if (!priceModalMed) return;
    const pack = Number(priceForm.pack_price || 0);
    if (!pack) return;
    const upp = Number(priceModalMed.units_per_pack || 100);
    const ups = Number(priceModalMed.units_per_strip || 10);
    const unit = upp > 0 ? Math.max(1, Math.ceil(pack / upp)) : 0;
    const stripsPerPack = upp > 0 && ups > 0 ? upp / ups : 1;
    const strip = stripsPerPack > 0 ? Math.max(1, Math.ceil(pack / stripsPerPack)) : 0;
    setPriceForm((prev) => ({
      ...prev,
      strip_price: strip ? String(strip) : prev.strip_price,
      unit_price: unit ? String(unit) : prev.unit_price
    }));
  };

  const handleSubmitPrice = async (e) => {
    e.preventDefault();
    if (!priceModalMed || !priceForm.pack_price || Number(priceForm.pack_price) <= 0) {
      showToast?.('Valid pack price is required.', 'error');
      return;
    }
    setPriceSubmitting(true);
    try {
      const res = await authFetch(`/api/medicines/${priceModalMed.id}/price`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pack_price: Number(priceForm.pack_price),
          strip_price: priceForm.strip_price !== '' ? Number(priceForm.strip_price) : null,
          unit_price: priceForm.unit_price !== '' ? Number(priceForm.unit_price) : null,
          wholesale_pack_price: priceForm.wholesale_pack_price !== '' ? Number(priceForm.wholesale_pack_price) : null,
          min_stock_alert: Number(priceForm.min_stock_alert || 10),
          allow_strip_sales: priceForm.allow_strip_sales,
          allow_unit_sales: priceForm.allow_unit_sales
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update price');
      showToast?.(`Pricing updated for ${priceModalMed.brand_name}`, 'success');
      setPriceModalMed(null);
      await onRefreshMedicines?.();
    } catch (err) {
      showToast?.(err.message || 'Failed to update price', 'error');
    } finally {
      setPriceSubmitting(false);
    }
  };

  const handleSubmitNewMedicine = async (e) => {
    e.preventDefault();
    if (!newMedForm.brand_name.trim() || !newMedForm.pack_price) {
      showToast?.('Brand name and pack price are required.', 'error');
      return;
    }
    setNewMedSubmitting(true);
    try {
      const hasInitialBatch = newMedForm.batch_number.trim() && newMedForm.expiry_date && Number(newMedForm.packs_received) > 0;
      const res = await authFetch('/api/medicines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand_name: newMedForm.brand_name.trim(),
          molecule_name: newMedForm.molecule_name.trim() || newMedForm.brand_name.trim(),
          strength: newMedForm.strength.trim(),
          dosage_form: newMedForm.dosage_form,
          category: newMedForm.category,
          is_prescription_required: newMedForm.category === 'Prescription',
          manufacturer: newMedForm.manufacturer.trim(),
          barcode: newMedForm.barcode.trim() || null,
          units_per_pack: Number(newMedForm.units_per_pack) || 100,
          units_per_strip: Number(newMedForm.units_per_strip) || 10,
          pack_price: Number(newMedForm.pack_price),
          wholesale_pack_price: newMedForm.wholesale_pack_price ? Number(newMedForm.wholesale_pack_price) : null,
          min_stock_alert: Number(newMedForm.min_stock_alert) || 10,
          initial_batch: hasInitialBatch
            ? {
                batch_number: newMedForm.batch_number.trim(),
                expiry_date: newMedForm.expiry_date,
                packs_received: Number(newMedForm.packs_received),
                cost_price_per_pack: Number(newMedForm.wholesale_pack_price || 0),
                supplier: newMedForm.supplier.trim()
              }
            : null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add medicine');
      showToast?.(`Added ${newMedForm.brand_name} to Hospital Formulary!`, 'success');
      setNewMedModalOpen(false);
      setNewMedForm({
        brand_name: '', molecule_name: '', strength: '', dosage_form: 'Tablet', category: 'Prescription',
        manufacturer: '', barcode: '', units_per_pack: '100', units_per_strip: '10',
        pack_price: '', wholesale_pack_price: '', min_stock_alert: '10',
        batch_number: '', expiry_date: '', packs_received: '', supplier: ''
      });
      await onRefreshMedicines?.();
      await fetchAlerts();
    } catch (err) {
      showToast?.(err.message || 'Failed to add medicine', 'error');
    } finally {
      setNewMedSubmitting(false);
    }
  };

  const batchMarginPct = useMemo(() => {
    const cost = Number(batchForm.cost_price_per_pack || 0);
    const sell = Number(batchForm.pack_price || 0);
    if (cost <= 0 || sell <= 0) return null;
    return (((sell - cost) / sell) * 100).toFixed(1);
  }, [batchForm.cost_price_per_pack, batchForm.pack_price]);

  const priceMarginPct = useMemo(() => {
    const cost = Number(priceForm.wholesale_pack_price || 0);
    const sell = Number(priceForm.pack_price || 0);
    if (cost <= 0 || sell <= 0) return null;
    return (((sell - cost) / sell) * 100).toFixed(1);
  }, [priceForm.wholesale_pack_price, priceForm.pack_price]);

  const lowCount = alerts.low_stock?.length || 0;
  const expCount = (alerts.expiring_soon?.length || 0) + (alerts.expired?.length || 0);

  return (
    <div className="space-y-4">
      {/* Stock & FEFO Alerts Strip */}
      {(lowCount > 0 || expCount > 0) && (
        <div className="rounded-3xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/25 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                FEFO &amp; Reorder Alerts:
              </span>
              {lowCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterMode(filterMode === 'low' ? 'all' : 'low')}
                  className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200 hover:opacity-90"
                >
                  {lowCount} Low / Out of Stock
                </button>
              )}
              {alerts.expired?.length > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-red-600 text-white">
                  {alerts.expired.length} Expired Batches
                </span>
              )}
              {alerts.expiring_soon?.length > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-amber-200 text-amber-900 dark:bg-amber-900/60 dark:text-amber-100">
                  {alerts.expiring_soon.length} Expiring ≤90 Days
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowAlertsDetail((v) => !v)}
              className="text-xs font-bold text-amber-800 dark:text-amber-300 underline"
            >
              {showAlertsDetail ? 'Hide Details' : 'View Expiring & Recent Batches'}
            </button>
          </div>

          {showAlertsDetail && (
            <div className="mt-3 pt-3 border-t border-amber-200/70 dark:border-amber-800/40 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-white/80 dark:bg-slate-900/70 rounded-2xl p-3 space-y-1.5">
                <div className="font-bold text-slate-700 dark:text-slate-200">Expiring / Expired Batches (FEFO)</div>
                {[...(alerts.expired || []), ...(alerts.expiring_soon || [])].slice(0, 6).map((b) => (
                  <div key={b.id} className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <span className="truncate font-semibold">{b.brand_name} <span className="text-slate-400">({b.batch_number})</span></span>
                    <span className={`font-bold px-2 py-0.5 rounded-full text-[10px] ${
                      b.days_left < 0 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {b.days_left < 0 ? 'EXPIRED' : `${b.days_left}d left`} · {b.packs_available} pk
                    </span>
                  </div>
                ))}
                {expCount === 0 && <div className="text-slate-400">No batches expiring within 90 days.</div>}
              </div>
              <div className="bg-white/80 dark:bg-slate-900/70 rounded-2xl p-3 space-y-1.5">
                <div className="font-bold text-slate-700 dark:text-slate-200">Recently Received Batches</div>
                {(alerts.recent_batches || []).slice(0, 6).map((b) => (
                  <div key={b.id} className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <span className="truncate font-semibold">{b.brand_name} <span className="text-slate-400">({b.batch_number})</span></span>
                    <span className="text-emerald-700 dark:text-emerald-300 font-bold">+{b.packs_received} pk · {b.received_date}</span>
                  </div>
                ))}
                {(alerts.recent_batches || []).length === 0 && <div className="text-slate-400">No batches received yet.</div>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Controls & Formulary Table */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-blue-600" />
              Hospital Pharmacy Formulary, Stock Intake &amp; Pricing ({filteredMedicines.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Receive new supplier batches, update wholesale/retail pack, strip &amp; unit prices, and sync invoices to Accountant AP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openReceiveModal(null)}
              className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-emerald-600/20"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Receive Stock (Add Batch)</span>
            </button>
            <button
              type="button"
              onClick={() => setNewMedModalOpen(true)}
              className="px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>+ New Medicine</span>
            </button>
            <button
              type="button"
              onClick={() => { onRefreshMedicines?.(); fetchAlerts(); }}
              className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
              title="Refresh stock"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50/70 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search brand, molecule, manufacturer, or barcode..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {[
              { id: 'all', label: 'All Meds' },
              { id: 'low', label: `Low Stock (${lowCount})` },
              { id: 'rx', label: 'Rx' },
              { id: 'otc', label: 'OTC' }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition ${
                  filterMode === f.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">Brand &amp; Molecule</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Stock Level</th>
                <th className="py-3 px-4">Nearest Expiry</th>
                <th className="py-3 px-4">Cost / Pack</th>
                <th className="py-3 px-4">Retail Pricing (Pack / Strip / Unit)</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredMedicines.slice(0, 80).map((m) => {
                const isLow = Number(m.total_packs || 0) <= Number(m.min_stock_alert || 10);
                const cost = Number(m.wholesale_pack_price || m.avg_cost_price || 0);
                const margin = cost > 0 && m.pack_price > 0 ? (((m.pack_price - cost) / m.pack_price) * 100).toFixed(0) : null;
                return (
                  <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{m.brand_name} {m.strength}</div>
                      <div className="text-[11px] text-slate-400">{m.molecule_name} · {m.dosage_form || 'Unit'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        m.category === 'Prescription' || m.is_prescription_required
                          ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                      }`}>
                        {m.category || (m.is_prescription_required ? 'Rx' : 'OTC')}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`font-extrabold ${isLow ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {m.total_packs} packs
                      </span>
                      {Number(m.total_loose_units) > 0 && (
                        <span className="text-[10px] text-slate-400 block">+{m.total_loose_units} loose</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {m.nearest_expiry ? (
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          {m.nearest_expiry}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-700 dark:text-slate-300">
                        {cost > 0 ? `${currency} ${Number(cost).toLocaleString()}` : '—'}
                      </div>
                      {margin !== null && (
                        <span className={`text-[10px] font-bold ${Number(margin) >= 20 ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {margin}% margin
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-extrabold text-slate-900 dark:text-white">
                        {currency} {Number(m.pack_price || 0).toLocaleString()} <span className="text-[10px] font-normal text-slate-400">/pack</span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {m.strip_price ? `Strip: ${currency} ${m.strip_price}` : ''}
                        {m.strip_price && m.unit_price ? ' · ' : ''}
                        {m.unit_price ? `Unit: ${currency} ${m.unit_price}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openReceiveModal(m)}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Receive
                        </button>
                        <button
                          type="button"
                          onClick={() => openPriceModal(m)}
                          className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" /> Price
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredMedicines.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No medicines match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* RECEIVE STOCK / ADD BATCH MODAL (SPACIOUS FEFO DUAL-PRICING DESIGN) */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[94vh] overflow-y-auto rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden">
            {/* Soft Emerald Gradient Header */}
            <div className="px-7 pt-6 pb-4 bg-gradient-to-r from-emerald-50/90 via-teal-50/50 to-white dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900 flex items-start justify-between border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  INVENTORY INTAKE &amp; DUAL PRICING
                </p>
                <h4 className="font-black text-xl text-slate-900 dark:text-white mt-0.5">
                  Receive Stock Batch (FEFO)
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setBatchModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitBatch} className="p-6 sm:p-7 space-y-5 text-sm">
              {/* Medicine Selector with inline + Add New Medicine */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Select Medicine / Product *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setBatchModalOpen(false);
                      setNewMedModalOpen(true);
                    }}
                    className="px-3 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200/70 dark:border-emerald-800/50 transition"
                  >
                    + Add New Medicine
                  </button>
                </div>
                <select
                  value={batchForm.medicine_id}
                  onChange={(e) => handleBatchMedChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                >
                  <option value="">-- Choose from Pharmacy Formulary ({medicines.length} Medicines) --</option>
                  {medicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.brand_name} {m.strength} ({m.molecule_name}) — Stock: {m.total_packs} pk
                    </option>
                  ))}
                </select>
              </div>

              {/* Batch / Expiry / Packs / Supplier 2x2 Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">Batch / Lot Number *</label>
                  <input
                    type="text"
                    placeholder="e.g. B-2026-X8"
                    value={batchForm.batch_number}
                    onChange={(e) => setBatchForm({ ...batchForm, batch_number: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">Expiry Date *</label>
                  <input
                    type="date"
                    value={batchForm.expiry_date}
                    onChange={(e) => setBatchForm({ ...batchForm, expiry_date: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">Packs Received *</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 50"
                    value={batchForm.packs_received}
                    onChange={(e) => setBatchForm({ ...batchForm, packs_received: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">Supplier / Wholesaler</label>
                  <input
                    type="text"
                    placeholder="e.g. Meds Wholesalers Ltd"
                    value={batchForm.supplier}
                    onChange={(e) => setBatchForm({ ...batchForm, supplier: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Set Wholesaler Cost & Retail Selling Price Card */}
              <div className="p-5 rounded-3xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h5 className="font-extrabold text-sm text-slate-900 dark:text-white">
                      Set Wholesaler Cost &amp; Retail Selling Price
                    </h5>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Lock in your profit margin for this batch
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {batchMarginPct !== null && (
                      <span className={`px-3 py-1 rounded-full text-xs font-black ${
                        Number(batchMarginPct) >= 20 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {batchMarginPct}% Margin
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={autoCalculateBatchPrices}
                      className="px-3.5 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-xs flex items-center gap-1 transition"
                    >
                      <span>⚡ Auto-Calculate</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                      Wholesale Buying Cost ({currency})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 500"
                      value={batchForm.cost_price_per_pack}
                      onChange={(e) => setBatchForm({ ...batchForm, cost_price_per_pack: e.target.value })}
                      className="w-full px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                      Retail Selling Pack Price ({currency}) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 850"
                      value={batchForm.pack_price}
                      onChange={(e) => setBatchForm({ ...batchForm, pack_price: e.target.value })}
                      className="w-full px-4 py-3 rounded-2xl bg-emerald-50/50 dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 font-bold text-sm text-emerald-800 dark:text-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                      Price per Strip ({currency})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 85"
                      value={batchForm.strip_price}
                      onChange={(e) => setBatchForm({ ...batchForm, strip_price: e.target.value })}
                      className="w-full px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                      Single Pill / Unit ({currency})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 10"
                      value={batchForm.unit_price}
                      onChange={(e) => setBatchForm({ ...batchForm, unit_price: e.target.value })}
                      className="w-full px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={batchForm.allow_strip_sales}
                      onChange={(e) => setBatchForm({ ...batchForm, allow_strip_sales: e.target.checked })}
                      className="w-4 h-4 rounded accent-blue-600"
                    />
                    <span>Allow Blister Strip Dispensing (+ Strip)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={batchForm.allow_unit_sales}
                      onChange={(e) => setBatchForm({ ...batchForm, allow_unit_sales: e.target.checked })}
                      className="w-4 h-4 rounded accent-blue-600"
                    />
                    <span>Allow Loose Pill Dispensing (+ 1)</span>
                  </label>
                </div>
              </div>

              {/* Accountant AP Auto-Sync */}
              <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/50 space-y-2.5 text-xs">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="inline-flex items-center gap-2 font-bold text-indigo-900 dark:text-indigo-200">
                    <input
                      type="checkbox"
                      checked={batchForm.record_ap_bill}
                      onChange={(e) => setBatchForm({ ...batchForm, record_ap_bill: e.target.checked })}
                      className="w-4 h-4 rounded accent-indigo-600"
                    />
                    <Receipt className="w-4 h-4 text-indigo-600" />
                    <span>Also record Supplier Invoice in Accountant Accounts Payable</span>
                  </span>
                  {Number(batchForm.packs_received) > 0 && Number(batchForm.cost_price_per_pack) > 0 && (
                    <span className="font-black text-indigo-700 dark:text-indigo-300">
                      Total: {currency} {(Number(batchForm.packs_received) * Number(batchForm.cost_price_per_pack)).toLocaleString()}
                    </span>
                  )}
                </label>

                {batchForm.record_ap_bill && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <input
                      type="text"
                      placeholder="Supplier Invoice / GRN Ref (optional)"
                      value={batchForm.invoice_ref}
                      onChange={(e) => setBatchForm({ ...batchForm, invoice_ref: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 text-xs"
                    />
                    <input
                      type="date"
                      title="Payment Due Date"
                      value={batchForm.due_date}
                      onChange={(e) => setBatchForm({ ...batchForm, due_date: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 text-xs"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={batchSubmitting}
                className="w-full py-4 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 disabled:opacity-50 transition"
              >
                <span>{batchSubmitting ? 'Saving Stock Intake...' : 'Complete Stock Intake & Save Prices'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ADJUST MEDICINE PRICING MODAL */}
      {priceModalMed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h4 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-blue-600" />
                  Adjust Pricing — {priceModalMed.brand_name}
                </h4>
                <p className="text-[11px] text-slate-500">{priceModalMed.molecule_name} · {priceModalMed.units_per_pack} units/pack</p>
              </div>
              <button type="button" onClick={() => setPriceModalMed(null)} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPrice} className="space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={autoCalcModalPrices}
                  className="px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold text-[11px]"
                >
                  Auto-calc Strip &amp; Unit from Pack
                </button>
                {priceMarginPct !== null && (
                  <span className={`px-2.5 py-0.5 rounded-full font-black text-[11px] ${
                    Number(priceMarginPct) >= 20 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    Profit Margin: {priceMarginPct}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Retail Pack Price ({currency}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={priceForm.pack_price}
                    onChange={(e) => setPriceForm({ ...priceForm, pack_price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 font-extrabold"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Wholesale Cost / Pack</label>
                  <input
                    type="number"
                    step="0.01"
                    value={priceForm.wholesale_pack_price}
                    onChange={(e) => setPriceForm({ ...priceForm, wholesale_pack_price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Strip Price ({currency})</label>
                  <input
                    type="number"
                    step="0.01"
                    value={priceForm.strip_price}
                    onChange={(e) => setPriceForm({ ...priceForm, strip_price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Unit / Pill Price ({currency})</label>
                  <input
                    type="number"
                    step="0.01"
                    value={priceForm.unit_price}
                    onChange={(e) => setPriceForm({ ...priceForm, unit_price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div className="col-span-2">
                  <label className="font-bold text-slate-500 block mb-1">Low Stock Reorder Alert (Packs)</label>
                  <input
                    type="number"
                    min="0"
                    value={priceForm.min_stock_alert}
                    onChange={(e) => setPriceForm({ ...priceForm, min_stock_alert: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={priceForm.allow_strip_sales}
                    onChange={(e) => setPriceForm({ ...priceForm, allow_strip_sales: e.target.checked })}
                  />
                  <span>Allow Strip Sales</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={priceForm.allow_unit_sales}
                    onChange={(e) => setPriceForm({ ...priceForm, allow_unit_sales: e.target.checked })}
                  />
                  <span>Allow Loose Unit Sales</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setPriceModalMed(null)}
                  className="px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={priceSubmitting}
                  className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-extrabold"
                >
                  {priceSubmitting ? 'Saving...' : 'Save Pricing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK ADD NEW MEDICINE MODAL */}
      {newMedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h4 className="font-black text-base text-slate-900 dark:text-white">Register New Medicine in Hospital Formulary</h4>
              <button type="button" onClick={() => setNewMedModalOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitNewMedicine} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Brand Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Augmentin 625mg"
                    value={newMedForm.brand_name}
                    onChange={(e) => setNewMedForm({ ...newMedForm, brand_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Generic / Molecule</label>
                  <input
                    type="text"
                    placeholder="e.g. Amoxicillin + Clavulanic Acid"
                    value={newMedForm.molecule_name}
                    onChange={(e) => setNewMedForm({ ...newMedForm, molecule_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Strength</label>
                  <input
                    type="text"
                    placeholder="e.g. 625mg / 500ml"
                    value={newMedForm.strength}
                    onChange={(e) => setNewMedForm({ ...newMedForm, strength: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Category</label>
                  <select
                    value={newMedForm.category}
                    onChange={(e) => setNewMedForm({ ...newMedForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="Prescription">Prescription (Rx)</option>
                    <option value="OTC">Over the Counter (OTC)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Wholesale Cost / Pack ({currency})</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newMedForm.wholesale_pack_price}
                    onChange={(e) => setNewMedForm({ ...newMedForm, wholesale_pack_price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Retail Pack Price ({currency}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newMedForm.pack_price}
                    onChange={(e) => setNewMedForm({ ...newMedForm, pack_price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Units Per Pack</label>
                  <input
                    type="number"
                    value={newMedForm.units_per_pack}
                    onChange={(e) => setNewMedForm({ ...newMedForm, units_per_pack: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Units Per Strip</label>
                  <input
                    type="number"
                    value={newMedForm.units_per_strip}
                    onChange={(e) => setNewMedForm({ ...newMedForm, units_per_strip: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="font-bold text-slate-700 dark:text-slate-200">Initial Opening Batch (Optional)</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    placeholder="Batch #"
                    value={newMedForm.batch_number}
                    onChange={(e) => setNewMedForm({ ...newMedForm, batch_number: e.target.value })}
                    className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                  <input
                    type="number"
                    placeholder="Packs"
                    value={newMedForm.packs_received}
                    onChange={(e) => setNewMedForm({ ...newMedForm, packs_received: e.target.value })}
                    className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                  <input
                    type="date"
                    value={newMedForm.expiry_date}
                    onChange={(e) => setNewMedForm({ ...newMedForm, expiry_date: e.target.value })}
                    className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                  <input
                    type="text"
                    placeholder="Supplier"
                    value={newMedForm.supplier}
                    onChange={(e) => setNewMedForm({ ...newMedForm, supplier: e.target.value })}
                    className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setNewMedModalOpen(false)} className="px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">
                  Cancel
                </button>
                <button type="submit" disabled={newMedSubmitting} className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-extrabold">
                  {newMedSubmitting ? 'Saving...' : 'Save Medicine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
