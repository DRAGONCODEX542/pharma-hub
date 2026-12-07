import React, { useState } from 'react';
import {
  DollarSign,
  Package,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  Sparkles,
  X,
  Pill
} from 'lucide-react';
import HospitalPharmacyStock from './HospitalPharmacyStock';

const SERVICE_CATEGORIES = ['All', 'Consultation', 'Lab Test', 'Imaging', 'Nursing Procedure', 'Surgery', 'Ward Bed', 'Other'];
const SUPPLY_CATEGORIES = ['All', 'Consumable', 'Surgical Tool', 'Sterile Pack', 'PPE & Hygiene', 'Ward Linen & Beds', 'Oxygen & Gases'];

export default function SuppliesAndServicesTab({
  servicesCatalog = [],
  suppliesCatalog = [],
  supplyLogs = [],
  medicines = [],
  currency = 'KSh',
  authFetch,
  showToast,
  onRefresh,
  onRefreshMedicines
}) {
  const [subTab, setSubTab] = useState('services'); // 'services' | 'supplies' | 'pharmacy_stock'
  const [serviceCat, setServiceCat] = useState('All');
  const [supplyCat, setSupplyCat] = useState('All');
  const [searchQ, setSearchQ] = useState('');

  // Add Service Modal
  const [showAddService, setShowAddService] = useState(false);
  const [svcForm, setSvcForm] = useState({
    service_name: '', category: 'Surgery', specialty_tag: 'All', price: '', insurance_covered: true, description: ''
  });

  // Add Supply Modal
  const [showAddSupply, setShowAddSupply] = useState(false);
  const [supForm, setSupForm] = useState({
    item_name: '', category: 'Consumable', unit: 'pack', quantity: 20, min_alert_level: 10, unit_cost: 0, location: 'Central Hospital Store', sterilization_status: 'N/A'
  });

  // Adjust / Issue Supply Modal
  const [adjustItem, setAdjustItem] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    action: 'issue_department', quantity: 1, target_department: 'Operating Theatre', sterilization_status: '', notes: ''
  });

  const handleCreateService = async (e) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/hospital/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(svcForm)
      });
      if (res.ok) {
        showToast('Hospital service added to Pricing Tariff!', 'success');
        setShowAddService(false);
        setSvcForm({ service_name: '', category: 'Surgery', specialty_tag: 'All', price: '', insurance_covered: true, description: '' });
        if (onRefresh) onRefresh();
      }
    } catch {
      showToast('Failed to add service', 'error');
    }
  };

  const handleUpdateServicePrice = async (svc, newPrice) => {
    try {
      const res = await authFetch(`/api/hospital/services/${svc.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ price: Number(newPrice) })
      });
      if (res.ok) {
        showToast(`Updated ${svc.service_name} price`, 'success');
        if (onRefresh) onRefresh();
      }
    } catch {
      showToast('Error updating price', 'error');
    }
  };

  const handleDeleteService = async (id) => {
    try {
      const res = await authFetch(`/api/hospital/services/${id}`, { method: 'DELETE' });
      if (res.ok && onRefresh) onRefresh();
    } catch {}
  };

  const handleCreateSupply = async (e) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/hospital/supplies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(supForm)
      });
      if (res.ok) {
        showToast('Non-drug hospital supply item added!', 'success');
        setShowAddSupply(false);
        setSupForm({ item_name: '', category: 'Consumable', unit: 'pack', quantity: 20, min_alert_level: 10, unit_cost: 0, location: 'Central Hospital Store', sterilization_status: 'N/A' });
        if (onRefresh) onRefresh();
      }
    } catch {
      showToast('Failed to add supply', 'error');
    }
  };

  const handleAdjustSupply = async (e) => {
    e.preventDefault();
    if (!adjustItem) return;
    try {
      const res = await authFetch(`/api/hospital/supplies/${adjustItem.id}/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adjustForm)
      });
      if (res.ok) {
        showToast(`Updated ${adjustItem.item_name} stock`, 'success');
        setAdjustItem(null);
        if (onRefresh) onRefresh();
      }
    } catch {
      showToast('Error adjusting supply stock', 'error');
    }
  };

  const lowSupplies = suppliesCatalog.filter(s => s.quantity <= (s.min_alert_level || 10));
  const lowPharmacyMeds = medicines.filter(m => Number(m.total_packs || 0) <= Number(m.min_stock_alert || 10));

  return (
    <div className="space-y-5">
      {/* Top Switcher Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm">
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 lg:pb-0">
          <button
            type="button"
            onClick={() => setSubTab('services')}
            className={`px-4 py-2 rounded-2xl font-bold text-xs flex items-center space-x-1.5 transition shrink-0 ${
              subTab === 'services' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Service Pricing Tariff (Charge Master)</span>
            <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px]">{servicesCatalog.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('supplies')}
            className={`px-4 py-2 rounded-2xl font-bold text-xs flex items-center space-x-1.5 transition shrink-0 ${
              subTab === 'supplies' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Hospital Supplies &amp; Surgical Tools Stock</span>
            {lowSupplies.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">{lowSupplies.length} Low</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('pharmacy_stock')}
            className={`px-4 py-2 rounded-2xl font-bold text-xs flex items-center space-x-1.5 transition shrink-0 ${
              subTab === 'pharmacy_stock' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Pill className="w-3.5 h-3.5" />
            <span>Pharmacy Stock &amp; Pricing</span>
            <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px]">{medicines.length}</span>
            {lowPharmacyMeds.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">{lowPharmacyMeds.length} Low</span>
            )}
          </button>
        </div>

        {subTab !== 'pharmacy_stock' && (
          <div className="flex items-center space-x-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search..."
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>
            {subTab === 'services' ? (
              <button onClick={() => setShowAddService(true)} className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center space-x-1">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Service / Surgery</span>
              </button>
            ) : (
              <button onClick={() => setShowAddSupply(true)} className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center space-x-1">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Supply / Surgical Tool</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3. PHARMACY STOCK, BATCH RECEIVING & PRICING */}
      {subTab === 'pharmacy_stock' && (
        <HospitalPharmacyStock
          medicines={medicines}
          currency={currency}
          authFetch={authFetch}
          onRefreshMedicines={onRefreshMedicines}
          showToast={showToast}
        />
      )}

      {/* 1. HOSPITAL SERVICE PRICING TARIFF */}
      {subTab === 'services' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {SERVICE_CATEGORIES.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setServiceCat(c)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  serviceCat === c ? 'bg-amber-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                }`}
              >{c}</button>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[10px] border-b border-slate-100 dark:border-white/5">
                <tr>
                  <th className="py-3 px-4">Service / Surgery / Test</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Specialty Tag</th>
                  <th className="py-3 px-4">Insurance / SHA</th>
                  <th className="py-3 px-4 text-right">Fee ({currency})</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {servicesCatalog
                  .filter(s => (serviceCat === 'All' || s.category === serviceCat) && (!searchQ.trim() || s.service_name.toLowerCase().includes(searchQ.toLowerCase())))
                  .map(svc => (
                    <tr key={svc.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                      <td className="py-3 px-4">
                        <p className="font-black text-slate-900 dark:text-white">{svc.service_name}</p>
                        {svc.description && <p className="text-[10px] text-slate-400">{svc.description}</p>}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">{svc.category}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-500">{svc.specialty_tag || 'All'}</td>
                      <td className="py-3 px-4">
                        <span className={`text-[10px] font-bold ${svc.insurance_covered ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {svc.insurance_covered ? '✓ Eligible' : 'Cash Only'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <input
                          type="number"
                          defaultValue={svc.price}
                          onBlur={e => {
                            if (Number(e.target.value) !== Number(svc.price)) {
                              handleUpdateServicePrice(svc, e.target.value);
                            }
                          }}
                          className="w-28 text-right px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-mono font-bold"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button onClick={() => handleDeleteService(svc.id)} className="text-rose-500 hover:text-rose-700 p-1" title="Remove">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. HOSPITAL NON-DRUG SUPPLIES & SURGICAL TOOLS STORE */}
      {subTab === 'supplies' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {SUPPLY_CATEGORIES.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setSupplyCat(c)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  supplyCat === c ? 'bg-teal-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                }`}
              >{c}</button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[10px] border-b border-slate-100 dark:border-white/5">
                  <tr>
                    <th className="py-3 px-4">Item / Surgical Tool</th>
                    <th className="py-3 px-4">Category & Location</th>
                    <th className="py-3 px-4 text-center">Stock</th>
                    <th className="py-3 px-4 text-center">Sterilization</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {suppliesCatalog
                    .filter(s => (supplyCat === 'All' || s.category === supplyCat) && (!searchQ.trim() || s.item_name.toLowerCase().includes(searchQ.toLowerCase())))
                    .map(sup => {
                      const isLow = sup.quantity <= (sup.min_alert_level || 10);
                      return (
                        <tr key={sup.id}>
                          <td className="py-3 px-4">
                            <p className="font-black text-slate-900 dark:text-white">{sup.item_name}</p>
                            <p className="text-[10px] text-slate-400">Alert below {sup.min_alert_level} {sup.unit}s</p>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-700 dark:text-teal-300">{sup.category}</span>
                            <span className="block text-[10px] text-slate-400 mt-0.5">{sup.location}</span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`font-black text-sm ${isLow ? 'text-rose-600' : 'text-emerald-600'}`}>
                              {sup.quantity} <span className="text-[10px] font-normal">{sup.unit}</span>
                            </span>
                            {isLow && <span className="block text-[9px] font-bold text-rose-500">LOW STOCK</span>}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              sup.sterilization_status === 'Sterile' ? 'bg-emerald-500/15 text-emerald-600' :
                              sup.sterilization_status === 'Needs Autoclave' ? 'bg-amber-500/15 text-amber-600' :
                              'bg-slate-100 dark:bg-slate-800 text-slate-400'
                            }`}>{sup.sterilization_status || 'N/A'}</span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustItem(sup);
                                setAdjustForm({
                                  action: 'issue_department',
                                  quantity: 1,
                                  target_department: 'Operating Theatre',
                                  sterilization_status: sup.sterilization_status || 'N/A',
                                  notes: ''
                                });
                              }}
                              className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-[11px]"
                            >
                              Issue / Restock
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {/* Supply Movement Logs */}
            <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-4 space-y-3">
              <h4 className="font-black text-xs text-slate-900 dark:text-white uppercase">Recent Store Issue & Restock Log</h4>
              <div className="space-y-2 max-h-[450px] overflow-y-auto text-xs">
                {supplyLogs.map(log => (
                  <div key={log.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-white/5 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{log.item_name}</p>
                      <p className="text-[10px] text-slate-500">{log.target_department} &bull; By {log.staff_name}</p>
                    </div>
                    <span className={`font-mono font-black ${log.quantity_change >= 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {log.quantity_change >= 0 ? `+${log.quantity_change}` : log.quantity_change}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add Service */}
      {showAddService && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleCreateService} className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-slate-200 dark:border-white/10 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-black text-base text-slate-900 dark:text-white">Add Service / Surgery to Tariff</h3>
              <button type="button" onClick={() => setShowAddService(false)}><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block font-bold mb-1">Service / Procedure Name *</label>
              <input type="text" required placeholder="e.g. Appendectomy Surgery / Knee X-Ray" value={svcForm.service_name} onChange={e => setSvcForm({ ...svcForm, service_name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">Category</label>
                <select value={svcForm.category} onChange={e => setSvcForm({ ...svcForm, category: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10">
                  {SERVICE_CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Price ({currency}) *</label>
                <input type="number" required placeholder="1500" value={svcForm.price} onChange={e => setSvcForm({ ...svcForm, price: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setShowAddService(false)} className="px-4 py-2 rounded-xl text-slate-500 font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-amber-600 text-white font-bold">Save Tariff</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add Supply */}
      {showAddSupply && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleCreateSupply} className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-slate-200 dark:border-white/10 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-black text-base text-slate-900 dark:text-white">Add Non-Drug Supply / Surgical Tool</h3>
              <button type="button" onClick={() => setShowAddSupply(false)}><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block font-bold mb-1">Item / Surgical Tool Name *</label>
              <input type="text" required placeholder="e.g. Surgical Scissors Set / Tissues Box" value={supForm.item_name} onChange={e => setSupForm({ ...supForm, item_name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">Category</label>
                <select value={supForm.category} onChange={e => setSupForm({ ...supForm, category: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10">
                  {SUPPLY_CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Unit</label>
                <input type="text" value={supForm.unit} onChange={e => setSupForm({ ...supForm, unit: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              </div>
              <div>
                <label className="block font-bold mb-1">Opening Qty</label>
                <input type="number" value={supForm.quantity} onChange={e => setSupForm({ ...supForm, quantity: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              </div>
              <div>
                <label className="block font-bold mb-1">Sterilization Status</label>
                <select value={supForm.sterilization_status} onChange={e => setSupForm({ ...supForm, sterilization_status: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10">
                  <option value="N/A">N/A (Disposable)</option>
                  <option value="Sterile">Sterile (Ready)</option>
                  <option value="Needs Autoclave">Needs Autoclave</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setShowAddSupply(false)} className="px-4 py-2 rounded-xl text-slate-500 font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white font-bold">Save Supply Item</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Adjust / Issue Supply */}
      {adjustItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleAdjustSupply} className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-slate-200 dark:border-white/10 space-y-3 text-xs">
            <h3 className="font-black text-base text-slate-900 dark:text-white">Manage Store Stock: {adjustItem.item_name}</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">Action</label>
                <select value={adjustForm.action} onChange={e => setAdjustForm({ ...adjustForm, action: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold">
                  <option value="issue_department">Issue to Department (-)</option>
                  <option value="restock">Restock Store (+)</option>
                  <option value="autoclave_done">Update Sterilization Only</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Quantity ({adjustItem.unit})</label>
                <input type="number" min="0" value={adjustForm.quantity} onChange={e => setAdjustForm({ ...adjustForm, quantity: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
              </div>
              <div>
                <label className="block font-bold mb-1">Department / Ward</label>
                <input type="text" value={adjustForm.target_department} onChange={e => setAdjustForm({ ...adjustForm, target_department: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              </div>
              <div>
                <label className="block font-bold mb-1">Sterilization Status</label>
                <select value={adjustForm.sterilization_status} onChange={e => setAdjustForm({ ...adjustForm, sterilization_status: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10">
                  <option value="N/A">N/A</option>
                  <option value="Sterile">Sterile</option>
                  <option value="Needs Autoclave">Needs Autoclave</option>
                  <option value="In Use">In Use</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setAdjustItem(null)} className="px-4 py-2 rounded-xl text-slate-500 font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white font-bold">Confirm Update</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
