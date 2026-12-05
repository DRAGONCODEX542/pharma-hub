import React, { useState, useEffect, useMemo } from 'react';
import {
  Stethoscope,
  Activity,
  Pill,
  Search,
  Plus,
  Check,
  AlertTriangle,
  Thermometer,
  FlaskConical,
  Bed,
  Send,
  X,
  ClipboardCheck,
  Package,
  Eye,
  HeartPulse
} from 'lucide-react';
import {
  DOCTOR_SPECIALTIES,
  NURSE_SPECIALTIES,
  getDoctorProfile,
  getNurseProfile
} from '../../data/hospitalClinicalProfiles';

export default function ClinicalWorkspace({
  mode = 'doctor', // 'doctor' | 'nurse'
  queue = [],
  medicines = [],
  servicesCatalog = [],
  suppliesCatalog = [],
  staffList = [],
  activeOperator,
  isAdmin = false,
  currency = 'KSh',
  authFetch,
  showToast,
  onCompleted
}) {
  const defaultSpec = mode === 'doctor'
    ? getDoctorProfile(activeOperator?.specialty).id
    : getNurseProfile(activeOperator?.specialty).id;

  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState(defaultSpec);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [queueFilter, setQueueFilter] = useState(mode === 'doctor' ? 'doctor' : 'triage');
  const [showPharmDrawer, setShowPharmDrawer] = useState(false);
  const [pharmSearch, setPharmSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Sync specialty when operator switches
  useEffect(() => {
    setSelectedSpecialtyId(
      mode === 'doctor'
        ? getDoctorProfile(activeOperator?.specialty).id
        : getNurseProfile(activeOperator?.specialty).id
    );
  }, [activeOperator?.specialty, mode]);

  const profile = useMemo(() => (
    mode === 'doctor' ? getDoctorProfile(selectedSpecialtyId) : getNurseProfile(selectedSpecialtyId)
  ), [mode, selectedSpecialtyId]);

  // Filtered patient list for left column
  const visibleQueue = useMemo(() => {
    if (queueFilter === 'all') return queue.filter(q => q.stage !== 'completed' && q.status !== 'discharged');
    if (mode === 'nurse' && queueFilter === 'ward_icu') {
      return queue.filter(q => ['ward', 'theatre', 'icu', 'doctor'].includes(q.stage) && q.status !== 'discharged');
    }
    return queue.filter(q => q.stage === queueFilter);
  }, [queue, queueFilter, mode]);

  // Auto-select first patient if none selected or selected left queue
  useEffect(() => {
    if (visibleQueue.length > 0 && (!selectedVisit || !visibleQueue.some(v => v.id === selectedVisit.id))) {
      setSelectedVisit(visibleQueue[0]);
    } else if (visibleQueue.length === 0) {
      setSelectedVisit(null);
    }
  }, [visibleQueue]);

  // ── Shared Single-Screen Form States ──
  const [diagnosis, setDiagnosis] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');
  const [clinicalFields, setClinicalFields] = useState({});
  const [checkedItems, setCheckedItems] = useState({});
  const [orderedServices, setOrderedServices] = useState([]);
  const [serviceFilterCat, setServiceFilterCat] = useState('All');
  const [nextStage, setNextStage] = useState('pharmacy');
  const [wardBed, setWardBed] = useState('');
  const [prescriptionItems, setPrescriptionItems] = useState([
    { medicine_id: '', medicine_name: '', dosage: '1 tab', frequency: 'TID (3x daily)', duration_days: 5, quantity: 15, instructions: 'Take after meals' }
  ]);

  // Nurse vitals + supplies state
  const [vitals, setVitals] = useState({
    bp_systolic: 120, bp_diastolic: 80, pulse_rate: 72,
    temperature: 36.6, weight_kg: 68, spo2: 98, blood_sugar: 5.5,
    triage_priority: 'normal', triage_notes: '',
    assigned_specialty: 'General Practitioner', assigned_doctor: ''
  });
  const [suppliesUsed, setSuppliesUsed] = useState([]);

  // Reset / hydrate form when switching selected patient
  useEffect(() => {
    if (!selectedVisit) return;
    setDiagnosis(selectedVisit.diagnosis || '');
    setDoctorNotes(selectedVisit.doctor_notes || '');
    setWardBed(selectedVisit.ward_bed || '');

    let parsedDoc = {};
    try {
      if (selectedVisit.clinical_assessment_json) parsedDoc = JSON.parse(selectedVisit.clinical_assessment_json);
    } catch (e) {}
    let parsedNurse = {};
    try {
      if (selectedVisit.nursing_care_json) parsedNurse = JSON.parse(selectedVisit.nursing_care_json);
    } catch (e) {}

    if (mode === 'doctor') {
      setClinicalFields(parsedDoc.fields || {});
      setCheckedItems(parsedDoc.checklist || {});
    } else {
      setClinicalFields(parsedNurse.fields || {});
      setCheckedItems(parsedNurse.checklist || {});
    }

    setVitals({
      bp_systolic: selectedVisit.bp_systolic || 120,
      bp_diastolic: selectedVisit.bp_diastolic || 80,
      pulse_rate: selectedVisit.pulse_rate || 72,
      temperature: selectedVisit.temperature || 36.6,
      weight_kg: selectedVisit.weight_kg || 68,
      spo2: selectedVisit.spo2 || 98,
      blood_sugar: selectedVisit.blood_sugar || 5.5,
      triage_priority: selectedVisit.triage_priority || 'normal',
      triage_notes: selectedVisit.triage_notes || '',
      assigned_specialty: selectedVisit.assigned_specialty || 'General Practitioner',
      assigned_doctor: selectedVisit.assigned_doctor || ''
    });
    setOrderedServices([]);
    setSuppliesUsed([]);
    setPrescriptionItems([
      { medicine_id: '', medicine_name: '', dosage: '1 tab', frequency: 'TID (3x daily)', duration_days: 5, quantity: 15, instructions: 'Take after meals' }
    ]);
  }, [selectedVisit?.id, mode]);

  const toggleCheck = (label) => {
    setCheckedItems(prev => ({ ...prev, [label]: !prev[label] }));
  };

  const handleAddServiceOrder = (svc) => {
    if (!svc) return;
    setOrderedServices(prev => {
      const idx = prev.findIndex(s => s.id === svc.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { ...svc, quantity: 1 }];
    });
    showToast(`Added ${svc.service_name} (${currency} ${Number(svc.price).toLocaleString()})`, 'success');
  };

  const handleAddSupplyUsed = (sup) => {
    if (!sup) return;
    setSuppliesUsed(prev => {
      const idx = prev.findIndex(s => s.supply_id === sup.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { supply_id: sup.id, item_name: sup.item_name, unit: sup.unit, quantity: 1, department: profile.department }];
    });
  };

  const handleAddMedFromDrawer = (med) => {
    const emptyIdx = prescriptionItems.findIndex(it => !it.medicine_name.trim());
    const newItem = {
      medicine_id: med.id,
      medicine_name: med.brand_name || med.molecule_name,
      dosage: med.strength || '1 tab',
      frequency: 'TID (3x daily)',
      duration_days: 5,
      quantity: 15,
      instructions: 'Take after meals'
    };
    if (emptyIdx >= 0) {
      const copy = [...prescriptionItems];
      copy[emptyIdx] = newItem;
      setPrescriptionItems(copy);
    } else {
      setPrescriptionItems(prev => [...prev, newItem]);
    }
    showToast(`Added ${newItem.medicine_name} to E-Prescription`, 'success');
  };

  const handleRxFieldChange = (idx, field, value) => {
    const copy = [...prescriptionItems];
    copy[idx] = { ...copy[idx], [field]: value };
    if (field === 'medicine_name' && value) {
      const q = value.trim().toLowerCase();
      const match = medicines.find(m =>
        (m.brand_name && m.brand_name.toLowerCase() === q) ||
        (m.molecule_name && m.molecule_name.toLowerCase() === q)
      );
      if (match) {
        copy[idx].medicine_id = match.id;
        if (match.strength) copy[idx].dosage = match.strength;
      } else {
        copy[idx].medicine_id = '';
      }
    }
    setPrescriptionItems(copy);
  };

  // Submit Doctor Single-Screen Consultation
  const handleDoctorSubmit = async (e) => {
    e.preventDefault();
    if (!selectedVisit) return;
    setSubmitting(true);
    try {
      const assessmentPayload = {
        specialty: profile.id,
        department: profile.department,
        checklist: checkedItems,
        fields: clinicalFields,
        completed_by: activeOperator?.name || 'Doctor',
        completed_at: new Date().toISOString()
      };

      const consultRes = await authFetch(`/api/hospital/visits/${selectedVisit.id}/consultation`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          diagnosis,
          doctor_notes: doctorNotes || clinicalFields.management_plan || '',
          assigned_specialty: profile.id,
          clinical_assessment_json: assessmentPayload,
          ward_bed: wardBed || null,
          next_stage: nextStage,
          ordered_services: orderedServices
        })
      });

      if (!consultRes.ok) {
        const err = await consultRes.json();
        showToast(err.error || 'Failed to save consultation', 'error');
        setSubmitting(false);
        return;
      }

      // If sending to pharmacy (or ward with meds), transmit e-prescription
      const validRx = prescriptionItems.filter(it => (it.medicine_name || '').trim() !== '');
      if (nextStage === 'pharmacy' || validRx.length > 0) {
        const itemsToSend = validRx.length > 0 ? validRx : [{
          medicine_id: null,
          medicine_name: 'Pharmacist Medication Review & OTC Selection',
          dosage: 'As evaluated',
          frequency: 'As directed',
          duration_days: 1,
          quantity: 1,
          instructions: `Referred from ${profile.id}. Dx: ${diagnosis || 'OPD'}`
        }];

        await authFetch('/api/hospital/prescriptions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visit_id: selectedVisit.id,
            patient_id: selectedVisit.patient_id,
            prescribing_doctor: `${activeOperator?.name || 'Dr. On Duty'} (${profile.id})`,
            items: itemsToSend
          })
        });
      }

      // If routing directly to billing, ensure status is pending_payment
      if (nextStage === 'billing') {
        await authFetch(`/api/hospital/visits/${selectedVisit.id}/consultation`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ diagnosis, doctor_notes: doctorNotes, next_stage: 'billing' })
        });
      }

      showToast(`Consultation saved for ${selectedVisit.patient_name}! Routed to ${nextStage.toUpperCase()}.`, 'success');
      if (onCompleted) onCompleted();
    } catch (err) {
      showToast('Error saving doctor consultation', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Nurse Single-Screen Assessment & Care
  const handleNurseSubmit = async (e, targetNextStage = 'doctor') => {
    if (e) e.preventDefault();
    if (!selectedVisit) return;
    setSubmitting(true);
    try {
      const carePayload = {
        nursing_specialty: profile.id,
        department: profile.department,
        checklist: checkedItems,
        fields: clinicalFields,
        recorded_by: activeOperator?.name || 'Nurse',
        recorded_at: new Date().toISOString()
      };

      const isTriageFlow = selectedVisit.stage === 'triage' || targetNextStage === 'doctor';
      const endpoint = isTriageFlow
        ? `/api/hospital/visits/${selectedVisit.id}/triage`
        : `/api/hospital/visits/${selectedVisit.id}/nursing-care`;

      const res = await authFetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...vitals,
          ward_bed: wardBed || null,
          next_stage: targetNextStage,
          nursing_care_json: carePayload,
          ordered_services: orderedServices,
          supplies_used: suppliesUsed
        })
      });

      if (res.ok) {
        showToast(
          `Nursing care saved for ${selectedVisit.patient_name}${suppliesUsed.length ? ` (${suppliesUsed.length} supply items deducted from store)` : ''}!`,
          'success'
        );
        if (onCompleted) onCompleted();
      } else {
        showToast('Failed to save nursing record', 'error');
      }
    } catch {
      showToast('Error saving nursing care', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const doctorsOnStaff = staffList.filter(s => ['doctor', 'doctor_general', 'doctor_specialist'].includes(s.role));
  const filteredPharmMeds = medicines.filter(m => {
    const q = pharmSearch.toLowerCase().trim();
    if (!q) return true;
    return (m.brand_name || '').toLowerCase().includes(q) || (m.molecule_name || '').toLowerCase().includes(q);
  });

  const filteredServices = servicesCatalog.filter(s => {
    if (serviceFilterCat === 'All') return s.category !== 'Consultation';
    return s.category === serviceFilterCat;
  });

  return (
    <div className="relative space-y-4">
      {/* Top Clinical Workspace Header */}
      <div className={`p-4 rounded-3xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
        mode === 'doctor'
          ? 'bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-transparent border-blue-500/20'
          : 'bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent border-emerald-500/20'
      }`}>
        <div className="flex items-start sm:items-center space-x-3">
          <div className={`w-10 h-10 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-md ${
            mode === 'doctor' ? 'bg-blue-600' : 'bg-emerald-600'
          }`}>
            {mode === 'doctor' ? <Stethoscope className="w-5 h-5" /> : <HeartPulse className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h3 className="font-black text-slate-900 dark:text-white text-sm">
                {profile.label}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10">
                {profile.department}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{profile.summary}</p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {/* Specialty Workspace Selector (Admin or multi-role clinician) */}
          {(isAdmin || !activeOperator?.specialty) && (
            <select
              value={selectedSpecialtyId}
              onChange={e => setSelectedSpecialtyId(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 font-bold text-slate-800 dark:text-white"
              title="Switch Clinical Specialty Template"
            >
              {(mode === 'doctor' ? DOCTOR_SPECIALTIES : NURSE_SPECIALTIES).map(sp => (
                <option key={sp.id} value={sp.id}>{sp.id} Workspace</option>
              ))}
            </select>
          )}

          {/* Hidden / Collapsible Live Pharmacy Stock Reader Button */}
          <button
            type="button"
            onClick={() => setShowPharmDrawer(!showPharmDrawer)}
            className={`px-3.5 py-2 rounded-xl font-bold text-xs flex items-center space-x-1.5 transition shadow-sm ${
              showPharmDrawer
                ? 'bg-purple-600 text-white'
                : 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 border border-purple-500/30 hover:bg-purple-50 dark:hover:bg-purple-950/30'
            }`}
          >
            <Pill className="w-3.5 h-3.5" />
            <span>{showPharmDrawer ? 'Close Pharmacy Stock' : 'Check Pharmacy Stock'}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-purple-500/15 text-[10px]">{medicines.length}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Slide-Over Pharmacy Formulary Reader */}
      {showPharmDrawer && (
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border-2 border-purple-500/30 shadow-xl space-y-3 animate-fade-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Eye className="w-4 h-4 text-purple-600" />
              <h4 className="font-black text-xs text-slate-900 dark:text-white">
                In-House Pharmacy Formulary Live Stock Reader (Read-Only Check)
              </h4>
            </div>
            <button onClick={() => setShowPharmDrawer(false)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search hospital pharmacy formulary by brand or generic molecule..."
              value={pharmSearch}
              onChange={e => setPharmSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
            {filteredPharmMeds.slice(0, 30).map(med => {
              const packs = med.total_packs ?? med.stock_boxes ?? 0;
              return (
                <div key={med.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-white/5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white truncate">{med.brand_name || med.molecule_name}</p>
                    <p className="text-[10px] text-slate-500 truncate">{med.molecule_name} {med.strength || ''}</p>
                    <span className={`text-[10px] font-bold ${packs > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                      {packs > 0 ? `${packs} packs in stock` : 'Out of stock'} &bull; {currency} {med.unit_price || med.pack_price || 50}
                    </span>
                  </div>
                  {mode === 'doctor' && selectedVisit && (
                    <button
                      type="button"
                      onClick={() => handleAddMedFromDrawer(med)}
                      className="px-2 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[10px] shrink-0"
                    >
                      + Rx
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Split Single-Screen Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Patient Queue List */}
        <div className="lg:col-span-4 space-y-3 bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm">
          <div className="flex items-center justify-between">
            <h4 className="font-black text-xs text-slate-900 dark:text-white uppercase tracking-wider">
              Patient Queue ({visibleQueue.length})
            </h4>
            <div className="flex items-center space-x-1 text-[10px]">
              {mode === 'doctor' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setQueueFilter('doctor')}
                    className={`px-2 py-1 rounded-lg font-bold ${queueFilter === 'doctor' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                  >Waiting</button>
                  <button
                    type="button"
                    onClick={() => setQueueFilter('all')}
                    className={`px-2 py-1 rounded-lg font-bold ${queueFilter === 'all' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                  >All Active</button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setQueueFilter('triage')}
                    className={`px-2 py-1 rounded-lg font-bold ${queueFilter === 'triage' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                  >Triage</button>
                  <button
                    type="button"
                    onClick={() => setQueueFilter('ward_icu')}
                    className={`px-2 py-1 rounded-lg font-bold ${queueFilter === 'ward_icu' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                  >Ward/Theatre</button>
                  <button
                    type="button"
                    onClick={() => setQueueFilter('all')}
                    className={`px-2 py-1 rounded-lg font-bold ${queueFilter === 'all' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                  >All</button>
                </>
              )}
            </div>
          </div>

          <div className="space-y-2 max-h-[650px] overflow-y-auto pr-1">
            {visibleQueue.map(v => {
              const isSelected = selectedVisit?.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVisit(v)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition ${
                    isSelected
                      ? (mode === 'doctor'
                        ? 'bg-blue-500/10 border-blue-500 shadow-sm'
                        : 'bg-emerald-500/10 border-emerald-500 shadow-sm')
                      : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-white/5 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-blue-500">{v.opd_number}</span>
                      <h5 className="font-black text-slate-900 dark:text-white text-sm">{v.patient_name}</h5>
                      <p className="text-[11px] text-slate-500">{v.gender}, {v.age || '?'} yrs &bull; {v.insurance_provider || 'Cash'}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                      v.triage_priority === 'critical' || v.triage_priority === 'emergency' ? 'bg-rose-500 text-white' :
                      v.triage_priority === 'urgent' ? 'bg-amber-500 text-white' :
                      'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}>
                      {v.triage_priority || 'normal'}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                    <span>Stage: <strong className="uppercase">{v.stage}</strong></span>
                    {v.assigned_specialty && <span className="text-indigo-500 font-bold">{v.assigned_specialty}</span>}
                  </div>
                </button>
              );
            })}

            {visibleQueue.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-400">
                No patients in this filter. Switch filter to "All" or check Reception OPD.
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Single-Screen Comprehensive Clinical Form */}
        <div className="lg:col-span-8">
          {!selectedVisit ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 text-slate-400">
              {mode === 'doctor' ? <Stethoscope className="w-10 h-10 mx-auto opacity-30 text-blue-500 mb-2" /> : <Activity className="w-10 h-10 mx-auto opacity-30 text-emerald-500 mb-2" />}
              <p className="font-bold text-sm">Select a patient from the queue to open their single-screen chart</p>
              <p className="text-xs mt-1">All vitals, specialty findings, lab/surgery orders, and prescriptions are right here.</p>
            </div>
          ) : mode === 'doctor' ? (
            /* ── DOCTOR SINGLE-SCREEN SPECIALTY WORKSPACE ── */
            <form onSubmit={handleDoctorSubmit} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm p-5 sm:p-6 space-y-5 text-xs">
              {/* Patient Header + Vitals Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-white/5">
                <div>
                  <div className="flex items-center space-x-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-lg bg-blue-500/15 text-blue-600 font-mono font-black text-[11px]">{selectedVisit.opd_number}</span>
                    <h3 className="font-black text-slate-900 dark:text-white text-lg">{selectedVisit.patient_name}</h3>
                    {selectedVisit.allergies && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 font-bold text-[10px]">
                        ⚠ Allergy: {selectedVisit.allergies}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500 mt-0.5">
                    {selectedVisit.gender}, {selectedVisit.age} yrs &bull; Insurance: <strong>{selectedVisit.insurance_provider || 'Cash'}</strong>
                    {selectedVisit.triage_notes && ` • Triage: ${selectedVisit.triage_notes}`}
                  </p>
                </div>

                <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-2xl border border-slate-200 dark:border-white/5 text-[11px]">
                  <span>BP <strong>{selectedVisit.bp_systolic || 120}/{selectedVisit.bp_diastolic || 80}</strong></span>
                  <span>&bull;</span>
                  <span>HR <strong>{selectedVisit.pulse_rate || 72}</strong></span>
                  <span>&bull;</span>
                  <span>Temp <strong>{selectedVisit.temperature || 36.6}°C</strong></span>
                  <span>&bull;</span>
                  <span>SpO2 <strong>{selectedVisit.spo2 || 98}%</strong></span>
                </div>
              </div>

              {/* 1. Specialty Quick Exam Checkboxes */}
              <div className="space-y-2">
                <label className="font-black text-slate-700 dark:text-slate-300 uppercase text-[10px] tracking-wider flex items-center space-x-1.5">
                  <ClipboardCheck className="w-3.5 h-3.5 text-blue-500" />
                  <span>{profile.id} Quick Findings Checklist</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {profile.checklist.map(item => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleCheck(item)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-[11px] border transition flex items-center space-x-1.5 ${
                        checkedItems[item]
                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {checkedItems[item] && <Check className="w-3 h-3" />}
                      <span>{item}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Specialty Clinical Assessment Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {profile.fields.map(f => (
                  <div key={f.key} className={f.type === 'textarea' ? 'md:col-span-2' : ''}>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">{f.label}</label>
                    {f.type === 'textarea' ? (
                      <textarea
                        rows="2"
                        placeholder={f.placeholder}
                        value={clinicalFields[f.key] || ''}
                        onChange={e => setClinicalFields({ ...clinicalFields, [f.key]: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                      />
                    ) : (
                      <input
                        type="text"
                        placeholder={f.placeholder}
                        value={clinicalFields[f.key] || ''}
                        onChange={e => setClinicalFields({ ...clinicalFields, [f.key]: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* Diagnosis & Clinical Notes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Final Working Diagnosis *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Unstable Angina / Malaria / Acute URTI"
                    value={diagnosis}
                    onChange={e => setDiagnosis(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-blue-50/50 dark:bg-slate-800 border border-blue-200 dark:border-blue-500/30 font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Doctor Summary Notes</label>
                  <input
                    type="text"
                    placeholder="Additional clinical remarks..."
                    value={doctorNotes}
                    onChange={e => setDoctorNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* 3. Order Labs, Imaging, Surgeries & Ward Procedures (Auto-Billed via Tariff) */}
              <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-500/20 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <FlaskConical className="w-4 h-4 text-indigo-600" />
                    <span className="font-extrabold text-slate-900 dark:text-white">Order Labs, Imaging, Surgeries & Procedures (Auto-Adds to Patient Bill)</span>
                  </div>
                  <select
                    value={serviceFilterCat}
                    onChange={e => setServiceFilterCat(e.target.value)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-white/10 font-bold text-[11px]"
                  >
                    {['All', 'Lab Test', 'Imaging', 'Nursing Procedure', 'Surgery', 'Ward Bed'].map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {filteredServices.map(svc => (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => handleAddServiceOrder(svc)}
                      className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-white/10 hover:border-indigo-500 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition"
                    >
                      + {svc.service_name} <span className="text-indigo-600">({currency} {Number(svc.price).toLocaleString()})</span>
                    </button>
                  ))}
                </div>

                {orderedServices.length > 0 && (
                  <div className="pt-2 border-t border-indigo-200/60 dark:border-white/10 flex flex-wrap gap-2">
                    {orderedServices.map((s, i) => (
                      <span key={i} className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[11px] font-bold">
                        <span>{s.service_name} x{s.quantity} ({currency} {(s.price * s.quantity).toLocaleString()})</span>
                        <button type="button" onClick={() => setOrderedServices(orderedServices.filter((_, idx) => idx !== i))}>
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. In-House Pharmacy E-Prescription Builder */}
              <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-slate-800/80 border border-blue-200 dark:border-blue-500/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Pill className="w-4 h-4 text-blue-600" />
                    <span className="font-extrabold text-slate-900 dark:text-white">In-House Pharmacy E-Prescription</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrescriptionItems([...prescriptionItems, { medicine_id: '', medicine_name: '', dosage: '1 tab', frequency: 'TID (3x daily)', duration_days: 5, quantity: 15, instructions: 'Take after meals' }])}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] flex items-center space-x-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Medicine</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {prescriptionItems.map((item, idx) => {
                    const trimmed = (item.medicine_name || '').trim().toLowerCase();
                    const med = medicines.find(m =>
                      (item.medicine_id && String(m.id) === String(item.medicine_id)) ||
                      (m.brand_name && m.brand_name.toLowerCase() === trimmed) ||
                      (m.molecule_name && m.molecule_name.toLowerCase() === trimmed)
                    );
                    const avail = med ? (med.total_packs ?? med.stock_boxes ?? 0) : null;

                    return (
                      <div key={idx} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <div className="sm:col-span-5">
                          <input
                            type="text"
                            list="clinical-formulary-datalist"
                            placeholder="Type drug name or open Pharmacy Stock..."
                            value={item.medicine_name}
                            onChange={e => handleRxFieldChange(idx, 'medicine_name', e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold"
                          />
                          {med && (
                            <span className={`text-[10px] font-bold block mt-0.5 ${avail > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                              {avail > 0 ? `✓ ${avail} packs in pharmacy` : '⚠ Out of stock'} • {currency} {med.unit_price || med.pack_price || 50}
                            </span>
                          )}
                        </div>
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            placeholder="Dosage"
                            value={item.dosage}
                            onChange={e => handleRxFieldChange(idx, 'dosage', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <select
                            value={item.frequency}
                            onChange={e => handleRxFieldChange(idx, 'frequency', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10"
                          >
                            <option value="OD (Once daily)">OD</option>
                            <option value="BD (2x daily)">BD</option>
                            <option value="TID (3x daily)">TID</option>
                            <option value="QID (4x daily)">QID</option>
                            <option value="PRN">PRN</option>
                            <option value="Stat">Stat</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <input
                            type="number"
                            min="1"
                            placeholder="Qty"
                            value={item.quantity}
                            onChange={e => handleRxFieldChange(idx, 'quantity', Number(e.target.value))}
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold"
                          />
                        </div>
                        <div className="sm:col-span-1 text-right">
                          {prescriptionItems.length > 1 && (
                            <button type="button" onClick={() => setPrescriptionItems(prescriptionItems.filter((_, i) => i !== idx))} className="text-rose-500 p-1">
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <datalist id="clinical-formulary-datalist">
                    {medicines.map(m => (
                      <option key={m.id} value={m.brand_name || m.molecule_name}>
                        {m.strength || ''} • {m.total_packs ?? m.stock_boxes ?? 0} packs • {currency} {m.unit_price || m.pack_price || 50}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>

              {/* 5. Disposition & Submit */}
              <div className="pt-3 border-t border-slate-100 dark:border-white/5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-2 flex-wrap gap-y-2">
                  <span className="font-bold text-slate-600 dark:text-slate-400">Next Patient Step:</span>
                  <select
                    value={nextStage}
                    onChange={e => setNextStage(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white border border-slate-200 dark:border-white/10"
                  >
                    <option value="pharmacy">Send to Hospital Pharmacy</option>
                    <option value="lab">Send to Lab / Diagnostics</option>
                    <option value="ward">Admit to Inpatient Ward</option>
                    <option value="theatre">Schedule Operating Theatre</option>
                    <option value="billing">Send Direct to Cashier</option>
                  </select>
                  {(nextStage === 'ward' || nextStage === 'theatre') && (
                    <input
                      type="text"
                      placeholder="Ward / Bed No. (e.g. Ward B Bed 4)"
                      value={wardBed}
                      onChange={e => setWardBed(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold shadow-lg shadow-blue-500/20 flex items-center justify-center space-x-2"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Saving...' : 'Complete & Transmit'}</span>
                </button>
              </div>
            </form>
          ) : (
            /* ── NURSE SINGLE-SCREEN SPECIALTY WORKSPACE ── */
            <form onSubmit={e => handleNurseSubmit(e, 'doctor')} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm p-5 sm:p-6 space-y-5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-white/5">
                <div>
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-600 font-mono font-black text-[11px]">{selectedVisit.opd_number}</span>
                  <h3 className="font-black text-slate-900 dark:text-white text-lg mt-0.5">{selectedVisit.patient_name}</h3>
                  <p className="text-slate-500">{selectedVisit.gender}, {selectedVisit.age} yrs &bull; Current Stage: <strong className="uppercase">{selectedVisit.stage}</strong> {selectedVisit.ward_bed ? `• Bed: ${selectedVisit.ward_bed}` : ''}</p>
                </div>
                {selectedVisit.diagnosis && (
                  <div className="px-3 py-1.5 rounded-xl bg-blue-500/10 text-blue-600 font-bold">
                    Dx: {selectedVisit.diagnosis}
                  </div>
                )}
              </div>

              {/* 1. Vitals Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'BP Sys (mmHg)', key: 'bp_systolic' },
                  { label: 'BP Dia (mmHg)', key: 'bp_diastolic' },
                  { label: 'Pulse (bpm)', key: 'pulse_rate' },
                  { label: 'Temp (°C)', key: 'temperature', step: '0.1' },
                  { label: 'SpO2 (%)', key: 'spo2' },
                  { label: 'Weight (kg)', key: 'weight_kg', step: '0.1' },
                  { label: 'Blood Sugar', key: 'blood_sugar', step: '0.1' }
                ].map(v => (
                  <div key={v.key}>
                    <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">{v.label}</label>
                    <input
                      type="number"
                      step={v.step || '1'}
                      value={vitals[v.key]}
                      onChange={e => setVitals({ ...vitals, [v.key]: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold"
                    />
                  </div>
                ))}
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">Acuity Level</label>
                  <select
                    value={vitals.triage_priority}
                    onChange={e => setVitals({ ...vitals, triage_priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent</option>
                    <option value="critical">Critical / ER</option>
                  </select>
                </div>
              </div>

              {/* 2. Nurse Specialty Checklists & Chart Fields */}
              <div className="space-y-2">
                <label className="font-black text-slate-700 dark:text-slate-300 uppercase text-[10px] tracking-wider">{profile.id} Safety & Care Checklist</label>
                <div className="flex flex-wrap gap-2">
                  {profile.checklist.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCheck(c)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-[11px] border transition flex items-center space-x-1.5 ${
                        checkedItems[c] ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {checkedItems[c] && <Check className="w-3 h-3" />}
                      <span>{c}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {profile.fields.map(f => (
                  <div key={f.key} className={f.type === 'textarea' ? 'md:col-span-2' : ''}>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">{f.label}</label>
                    {f.type === 'textarea' ? (
                      <textarea
                        rows="2"
                        placeholder={f.placeholder}
                        value={clinicalFields[f.key] || ''}
                        onChange={e => setClinicalFields({ ...clinicalFields, [f.key]: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10"
                      />
                    ) : (
                      <input
                        type="text"
                        placeholder={f.placeholder}
                        value={clinicalFields[f.key] || ''}
                        onChange={e => setClinicalFields({ ...clinicalFields, [f.key]: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10"
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* 3. Consumables & Surgical Tools Used (Deducts from Hospital Supplies Store!) */}
              <div className="p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-500/20 space-y-2.5">
                <div className="flex items-center space-x-2">
                  <Package className="w-4 h-4 text-teal-600" />
                  <span className="font-extrabold text-slate-900 dark:text-white">Hospital Supplies & Surgical Tools Used (Deducts from Hospital Store)</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {suppliesCatalog.map(sup => (
                    <button
                      key={sup.id}
                      type="button"
                      onClick={() => handleAddSupplyUsed(sup)}
                      className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-white/10 text-[11px] font-bold text-slate-700 dark:text-slate-200"
                    >
                      + {sup.item_name} <span className="text-teal-600">({sup.quantity} {sup.unit})</span>
                    </button>
                  ))}
                </div>
                {suppliesUsed.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {suppliesUsed.map((su, idx) => (
                      <span key={idx} className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-teal-600 text-white text-[11px] font-bold">
                        <span>{su.item_name} x{su.quantity}</span>
                        <button type="button" onClick={() => setSuppliesUsed(suppliesUsed.filter((_, i) => i !== idx))}><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. Nursing Procedures Performed (Auto-Billed via Tariff) */}
              <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-500/20 space-y-2">
                <span className="font-extrabold text-slate-900 dark:text-white block">Nursing Procedures / Ward Bed Fees (Adds to Patient Bill)</span>
                <div className="flex flex-wrap gap-1.5">
                  {servicesCatalog.filter(s => ['Nursing Procedure', 'Ward Bed'].includes(s.category)).map(svc => (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => handleAddServiceOrder(svc)}
                      className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-white/10 text-[11px] font-bold"
                    >
                      + {svc.service_name} ({currency} {Number(svc.price).toLocaleString()})
                    </button>
                  ))}
                </div>
                {orderedServices.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {orderedServices.map((s, i) => (
                      <span key={i} className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-amber-600 text-white text-[11px] font-bold">
                        <span>{s.service_name} x{s.quantity}</span>
                        <button type="button" onClick={() => setOrderedServices(orderedServices.filter((_, idx) => idx !== i))}><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 5. Assign Doctor Specialty / Ward Bed & Route */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Route to Doctor Specialty</label>
                  <select
                    value={vitals.assigned_specialty}
                    onChange={e => setVitals({ ...vitals, assigned_specialty: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold"
                  >
                    {DOCTOR_SPECIALTIES.map(d => <option key={d.id} value={d.id}>{d.id}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Assign Specific Doctor (Optional)</label>
                  <select
                    value={vitals.assigned_doctor}
                    onChange={e => setVitals({ ...vitals, assigned_doctor: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10"
                  >
                    <option value="">Any Available Doctor</option>
                    {doctorsOnStaff.map(d => <option key={d.id} value={d.name}>{d.name} ({d.specialty || 'MO'})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Ward / Bed Allocation</label>
                  <input
                    type="text"
                    placeholder="e.g. ICU Bed 1 / Ward A-4"
                    value={wardBed}
                    onChange={e => setWardBed(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-white/5 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleNurseSubmit(null, selectedVisit.stage)}
                  className="px-4 py-2.5 rounded-2xl bg-slate-800 dark:bg-slate-700 text-white font-bold"
                >
                  Save Nursing Chart (Keep in Ward/Station)
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleNurseSubmit(null, 'pharmacy')}
                  className="px-4 py-2.5 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-bold"
                >
                  Send to Pharmacy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold shadow-lg shadow-emerald-500/20"
                >
                  {submitting ? 'Saving...' : 'Save & Forward to Doctor →'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
