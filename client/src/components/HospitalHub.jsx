import React, { useState, useEffect, useMemo } from 'react';
import {
  HeartPulse,
  UserPlus,
  Users,
  Stethoscope,
  Activity,
  Pill,
  Clock,
  CheckCircle2,
  Search,
  Plus,
  ChevronRight,
  Calendar,
  FileText,
  Building,
  RefreshCw,
  Check,
  X,
  DollarSign,
  CreditCard,
  Printer,
  LogOut,
  Sun,
  Moon,
  AlertTriangle,
  Building2,
  ShoppingCart,
  Shield,
  Package,
  RotateCcw,
  KeyRound,
  Lock,
  Calculator
} from 'lucide-react';
import SoloPOS from './SoloPOS';
import HospitalPharmacyStock from './hospital/HospitalPharmacyStock';
import {
  DOCTOR_SPECIALTIES,
  NURSE_SPECIALTIES,
  HOSPITAL_ROLE_PRESETS,
  HOSPITAL_SIDEBAR_MODULES,
  getVisibleTabsForRole,
  getEffectiveVisibleTabs,
  getDefaultTabForRole,
  normalizeHospitalRole
} from '../data/hospitalClinicalProfiles';
import ClinicalWorkspace from './hospital/ClinicalWorkspace';
import HRAndRosterTab from './hospital/HRAndRosterTab';
import SuppliesAndServicesTab from './hospital/SuppliesAndServicesTab';
import AdminCommandCenter from './hospital/AdminCommandCenter';
import AccountingTab from './hospital/AccountingTab';

export { HOSPITAL_ROLE_PRESETS };

export default function HospitalHub({
  currentUser,
  authFetch,
  showToast,
  isDarkMode,
  setIsDarkMode,
  handleLogout,
  handleSwitchAccountType,
  setShowSubscriptionModal
}) {
  const facilityOrgId = currentUser?.organization_id || currentUser?.id || 1;
  const lockStorageKey = `hosp_station_locked_${facilityOrgId}`;
  const opStorageKey = `hosp_station_operator_${facilityOrgId}`;

  // Persisted Workstation Lock & Active Staff Operator (hospital stays logged into PC!)
  const [isStationLocked, setIsStationLocked] = useState(() => {
    try { return localStorage.getItem(lockStorageKey) === 'true'; } catch { return false; }
  });

  const [activeOperator, setActiveOperator] = useState(() => {
    try {
      const savedOp = localStorage.getItem(opStorageKey);
      if (savedOp) return JSON.parse(savedOp);
    } catch {}
    return currentUser;
  });

  useEffect(() => {
    if (currentUser && !isStationLocked && !localStorage.getItem(opStorageKey)) {
      setActiveOperator(currentUser);
    }
  }, [currentUser?.id]);

  // Station Lock Screen PIN Pad states
  const [lockPinInput, setLockPinInput] = useState('');
  const [lockAdminMode, setLockAdminMode] = useState(false);
  const [lockAdminPassword, setLockAdminPassword] = useState('');
  const [unlockingStation, setUnlockingStation] = useState(false);
  const [isAdminPreviewing, setIsAdminPreviewing] = useState(false);

  const isHospitalAdmin = ['admin', 'superadmin'].includes(activeOperator?.role);
  const visibleTabIds = useMemo(() => getEffectiveVisibleTabs(activeOperator), [activeOperator]);

  const [activeTab, setActiveTab] = useState(() => getDefaultTabForRole(activeOperator?.role || currentUser?.role, activeOperator || currentUser));
  const [loading, setLoading] = useState(false);

  // Switch active tab automatically when activeOperator or their allowed tabs change
  useEffect(() => {
    if (activeOperator && !visibleTabIds.includes(activeTab)) {
      setActiveTab(getDefaultTabForRole(activeOperator?.role, activeOperator));
    }
  }, [activeOperator, visibleTabIds]);

  // Core Data States
  const [queue, setQueue] = useState([]);
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [pendingPrescriptions, setPendingPrescriptions] = useState([]);
  const [billingQueue, setBillingQueue] = useState([]);
  const [walkinOrders, setWalkinOrders] = useState([]);
  const [returnedOrders, setReturnedOrders] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [servicesCatalog, setServicesCatalog] = useState([]);
  const [suppliesCatalog, setSuppliesCatalog] = useState([]);
  const [supplyLogs, setSupplyLogs] = useState([]);
  const [hospitalStats, setHospitalStats] = useState({
    total_patients: 0,
    today_visits: 0,
    active_queue: 0,
    dispensed_prescriptions: 0
  });

  // Filter & Search states
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedCheckInSpec, setSelectedCheckInSpec] = useState('General Practitioner');

  // Dual-mode Hospital Pharmacy states
  const [pharmacySubTab, setPharmacySubTab] = useState('prescriptions'); // 'prescriptions' | 'pos' | 'sent' | 'returned' | 'stock'
  const [sentToCashierOrders, setSentToCashierOrders] = useState([]);
  const [posLoadedCart, setPosLoadedCart] = useState(null);
  const [posLoadedCustomer, setPosLoadedCustomer] = useState(null);
  const [activeLoadedPrescription, setActiveLoadedPrescription] = useState(null);
  const [activeReturnedOrder, setActiveReturnedOrder] = useState(null); // { order, pin_code, admin_override, override_reason }
  const [cashTendered, setCashTendered] = useState('');
  const [dispenseAgreements, setDispenseAgreements] = useState({});

  // Modals
  const [showNewPatientModal, setShowNewPatientModal] = useState(false);
  const [showAppointmentModal, setShowAppointmentModal] = useState(false);
  const [submittingPatient, setSubmittingPatient] = useState(false);
  const [showBillingModal, setShowBillingModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [showWorkspaceModal, setShowWorkspaceModal] = useState(false);
  const [showOperatorSwitchModal, setShowOperatorSwitchModal] = useState(false);
  const [switchPinInput, setSwitchPinInput] = useState('');

  // Shared-Computer Pharmacist PIN Attribution Prompt Modal
  const [pinActionModal, setPinActionModal] = useState(null); // { type: 'presc' | 'walkin', data: ... }
  const [pharmacistPinInput, setPharmacistPinInput] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);

  // Cashier Return-to-Pharmacist Reason Modal
  const [returnReasonModal, setReturnReasonModal] = useState(null); // { orderId, ticket, patientName }
  const [returnReasonText, setReturnReasonText] = useState('');

  // Pharmacist Returned-Order Unlock & Redo Modal
  const [unlockOrderModal, setUnlockOrderModal] = useState(null); // returned order row
  const [unlockPin, setUnlockPin] = useState('');
  const [unlockAdminOverride, setUnlockAdminOverride] = useState(false);
  const [unlockOverrideReason, setUnlockOverrideReason] = useState('');
  const [editingReturnedOrder, setEditingReturnedOrder] = useState(null); // { order, items, pin_code, admin_override, override_reason }

  // Selected Billing / Receipt
  const [selectedVisitForBilling, setSelectedVisitForBilling] = useState(null);
  const [receiptData, setReceiptData] = useState(null);

  // Forms
  const [newPatientForm, setNewPatientForm] = useState({
    full_name: '', age: '', gender: 'Male', phone: '',
    national_id: '', address: '', emergency_contact: '',
    insurance_provider: 'Cash', insurance_policy_no: '',
    blood_group: 'O+', allergies: '',
    initial_stage: 'doctor', assigned_specialty: 'General Practitioner'
  });

  const [appointmentForm, setAppointmentForm] = useState({
    patient_name: '', phone: '', department: 'OPD', specialty: 'General Practitioner',
    doctor_name: '', appointment_date: new Date().toISOString().slice(0, 10),
    appointment_time: '09:00', reason: ''
  });

  const [paymentForm, setPaymentForm] = useState({
    payment_method: 'Cash', reference_code: '', insurance_coverage_pct: 0, amount_paid: ''
  });

  const [staffForm, setStaffForm] = useState({
    name: '', email: '', phone: '', role: 'doctor',
    staff_title: 'Hospital Doctor', specialty: 'General Practitioner',
    department: 'Outpatient (OPD)', monthly_salary: 0, password: '', pin_code: '',
    allowed_departments: getVisibleTabsForRole('doctor')
  });

  const [facilitySettings, setFacilitySettings] = useState({
    name: currentUser?.pharmacy_name || 'Metropolitan Hospital',
    mfl_code: 'MFL-29481',
    address: currentUser?.address || 'Nairobi, Kenya',
    phone: currentUser?.phone || '+254 700 000 000',
    currency: currentUser?.currency_symbol || 'KSh'
  });

  const curr = facilitySettings.currency || 'KSh';

  // --- API DATA FETCHERS ---
  const fetchQueue = async () => {
    try {
      setLoading(true);
      const res = await authFetch('/api/hospital/queue');
      if (res.ok) {
        const data = await res.json();
        setQueue(data.queue || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchPatients = async (query = '') => {
    try {
      const res = await authFetch(`/api/hospital/patients${query ? `?q=${encodeURIComponent(query)}` : ''}`);
      if (res.ok) {
        const data = await res.json();
        setPatients(data.patients || []);
      }
    } catch (e) {}
  };

  const fetchAppointments = async () => {
    try {
      const res = await authFetch('/api/hospital/appointments');
      if (res.ok) {
        const data = await res.json();
        setAppointments(data.appointments || []);
      }
    } catch (e) {}
  };

  const fetchPendingPrescriptions = async () => {
    try {
      const res = await authFetch('/api/hospital/prescriptions/pending');
      if (res.ok) {
        const data = await res.json();
        setPendingPrescriptions(data.prescriptions || []);
      }
    } catch (e) {}
  };

  const fetchPharmacyOrders = async () => {
    try {
      const res = await authFetch('/api/hospital/pharmacy-orders');
      if (res.ok) {
        const data = await res.json();
        setReturnedOrders(data.returned_to_pharmacist || []);
        setSentToCashierOrders(data.sent_to_cashier || []);
      }
    } catch (e) {}
  };

  const fetchBillingQueue = async () => {
    try {
      const res = await authFetch('/api/hospital/billing/pending');
      if (res.ok) {
        const data = await res.json();
        setBillingQueue(data.billing_queue || []);
        setWalkinOrders(data.walkin_orders || []);
      }
    } catch (e) {}
  };

  const fetchMedicines = async () => {
    try {
      const res = await authFetch('/api/medicines');
      if (res.ok) {
        const data = await res.json();
        setMedicines(Array.isArray(data) ? data : data.medicines || []);
      }
    } catch (e) {}
  };

  const fetchStaff = async () => {
    try {
      const res = await authFetch('/api/organization/staff');
      if (res.ok) {
        const data = await res.json();
        setStaffList(data.staff || []);
      }
    } catch (e) {}
  };

  const fetchServicesAndSupplies = async () => {
    try {
      const [sRes, supRes] = await Promise.all([
        authFetch('/api/hospital/services'),
        authFetch('/api/hospital/supplies')
      ]);
      if (sRes.ok) {
        const sData = await sRes.json();
        setServicesCatalog(sData.services || []);
      }
      if (supRes.ok) {
        const supData = await supRes.json();
        setSuppliesCatalog(supData.supplies || []);
        setSupplyLogs(supData.logs || []);
      }
    } catch (e) {}
  };

  const fetchHospitalStats = async () => {
    try {
      const res = await authFetch('/api/hospital/stats');
      if (res.ok) {
        const data = await res.json();
        setHospitalStats(data);
      }
    } catch (e) {}
  };

  const refreshAllHospitalData = () => {
    fetchQueue();
    fetchPatients();
    fetchAppointments();
    fetchMedicines();
    fetchHospitalStats();
    fetchPendingPrescriptions();
    fetchPharmacyOrders();
    fetchBillingQueue();
    fetchStaff();
    fetchServicesAndSupplies();
  };

  useEffect(() => {
    refreshAllHospitalData();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      fetchQueue();
      fetchPendingPrescriptions();
      fetchPharmacyOrders();
      fetchHospitalStats();
      if (activeTab === 'billing') fetchBillingQueue();
    }, 10000);
    return () => clearInterval(timer);
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'pharmacy') {
      fetchPendingPrescriptions();
      fetchPharmacyOrders();
    }
    if (activeTab === 'billing') fetchBillingQueue();
    if (activeTab === 'staff') fetchStaff();
    if (activeTab === 'supplies_services') fetchServicesAndSupplies();
  }, [activeTab]);

  // --- ACTIONS ---

  // Lock Workstation (Staff logs out of shared terminal while hospital account stays connected)
  const handleLockStation = async () => {
    try {
      if (activeOperator?.name) {
        await authFetch('/api/auth/station-logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            staff_id: activeOperator.id,
            staff_name: activeOperator.name,
            staff_role: activeOperator.specialty || activeOperator.staff_title || activeOperator.role
          })
        }).catch(() => {});
      }
    } finally {
      try {
        localStorage.setItem(lockStorageKey, 'true');
        localStorage.removeItem(opStorageKey);
      } catch {}
      setLockPinInput('');
      setLockAdminPassword('');
      setLockAdminMode(false);
      setIsAdminPreviewing(false);
      setIsStationLocked(true);
      showToast('Station locked — enter staff PIN to unlock', 'info');
    }
  };

  // Unlock Workstation via Staff PIN (or Primary Admin Password fallback)
  const handleUnlockStation = async (e) => {
    if (e) e.preventDefault();
    if (!lockAdminMode && !lockPinInput.trim()) {
      showToast('Enter your 4-digit staff PIN', 'error');
      return;
    }
    if (lockAdminMode && !lockAdminPassword.trim()) {
      showToast('Enter facility administrator password', 'error');
      return;
    }
    setUnlockingStation(true);
    try {
      const payload = lockAdminMode
        ? { target_staff_id: 'admin', admin_password: lockAdminPassword.trim() }
        : { pin: lockPinInput.trim() };

      const res = await authFetch('/api/auth/station-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.operator) {
        try {
          localStorage.setItem(lockStorageKey, 'false');
          localStorage.setItem(opStorageKey, JSON.stringify(data.operator));
        } catch {}
        setActiveOperator(data.operator);
        setActiveTab(getDefaultTabForRole(data.operator.role, data.operator));
        setIsStationLocked(false);
        setLockPinInput('');
        setLockAdminPassword('');
        setLockAdminMode(false);
        showToast(`Welcome, ${data.operator.name} (${data.operator.specialty || data.operator.staff_title})`, 'success');
      } else {
        showToast(data.error || 'Incorrect PIN or credentials', 'error');
        setLockPinInput('');
      }
    } catch {
      showToast('Failed to unlock workstation', 'error');
    } finally {
      setUnlockingStation(false);
    }
  };

  // Switch active station operator via 4-digit PIN (while already unlocked)
  const handleSwitchOperatorByPin = async (e) => {
    e.preventDefault();
    if (!switchPinInput.trim()) return;
    try {
      const res = await authFetch('/api/auth/station-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: switchPinInput.trim() })
      });
      const data = await res.json();
      if (res.ok && data.operator) {
        try {
          localStorage.setItem(lockStorageKey, 'false');
          localStorage.setItem(opStorageKey, JSON.stringify(data.operator));
        } catch {}
        setActiveOperator(data.operator);
        setActiveTab(getDefaultTabForRole(data.operator.role, data.operator));
        setIsAdminPreviewing(false);
        setShowOperatorSwitchModal(false);
        setSwitchPinInput('');
        showToast(`Switched station to ${data.operator.name} (${data.operator.specialty || data.operator.staff_title})`, 'success');
      } else {
        showToast(data.error || 'PIN not recognized', 'error');
      }
    } catch {
      showToast('Failed to switch terminal operator', 'error');
    }
  };

  // 1. Register New Patient
  const handleRegisterPatient = async (e) => {
    e.preventDefault();
    if (!newPatientForm.full_name.trim()) {
      showToast('Patient full name is required', 'error');
      return;
    }
    setSubmittingPatient(true);
    try {
      const res = await authFetch('/api/hospital/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPatientForm)
      });
      const data = await res.json();
      if (res.ok && data.patient) {
        const targetStage = newPatientForm.initial_stage || 'doctor';
        setShowNewPatientModal(false);
        await authFetch('/api/hospital/visits', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patient_id: data.patient.id,
            initial_stage: targetStage,
            assigned_specialty: newPatientForm.assigned_specialty || 'General Practitioner'
          })
        });
        refreshAllHospitalData();
        showToast(`Registered ${data.patient.full_name} (${data.patient.opd_number}) → Queued to ${targetStage.toUpperCase()}`, 'success');
        setNewPatientForm({
          full_name: '', age: '', gender: 'Male', phone: '',
          national_id: '', address: '', emergency_contact: '',
          insurance_provider: 'Cash', insurance_policy_no: '',
          blood_group: 'O+', allergies: '',
          initial_stage: 'doctor', assigned_specialty: 'General Practitioner'
        });
      } else {
        showToast(data.error || 'Failed to register patient', 'error');
      }
    } catch {
      showToast('Error connecting to hospital server', 'error');
    } finally {
      setSubmittingPatient(false);
    }
  };

  // 2. Check-In Existing Patient
  const handleCheckInPatient = async (patientId, targetStage = 'doctor', specialty = selectedCheckInSpec) => {
    try {
      const res = await authFetch('/api/hospital/visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: patientId,
          initial_stage: targetStage,
          assigned_specialty: specialty
        })
      });
      if (res.ok) {
        showToast(`Patient queued for ${targetStage === 'pharmacy' ? 'Pharmacy' : targetStage === 'triage' ? 'Nurse Triage' : `${specialty} Clinic`}`, 'success');
        refreshAllHospitalData();
      }
    } catch {
      showToast('Error checking in patient', 'error');
    }
  };

  // Book Appointment / Reservation
  const handleCreateAppointment = async (e) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/hospital/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(appointmentForm)
      });
      if (res.ok) {
        showToast('Patient reservation booked!', 'success');
        setShowAppointmentModal(false);
        setAppointmentForm({
          patient_name: '', phone: '', department: 'OPD', specialty: 'General Practitioner',
          doctor_name: '', appointment_date: new Date().toISOString().slice(0, 10),
          appointment_time: '09:00', reason: ''
        });
        fetchAppointments();
      }
    } catch {
      showToast('Failed to book reservation', 'error');
    }
  };

  const handleCheckInAppointment = async (appt) => {
    try {
      // Register patient quick record or check in
      const pRes = await authFetch('/api/hospital/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: appt.patient_name, phone: appt.phone })
      });
      const pData = await pRes.json();
      if (pRes.ok && pData.patient) {
        await authFetch('/api/hospital/visits', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patient_id: pData.patient.id,
            initial_stage: 'doctor',
            assigned_specialty: appt.specialty || 'General Practitioner',
            assigned_doctor: appt.doctor_name || null
          })
        });
        await authFetch(`/api/hospital/appointments/${appt.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'checked_in' })
        });
        showToast(`${appt.patient_name} checked in from reservation!`, 'success');
        refreshAllHospitalData();
      }
    } catch {
      showToast('Error checking in appointment', 'error');
    }
  };

  // Pharmacist Agreed Items helpers
  const getPrescriptionAgreedItems = (presc) => {
    if (dispenseAgreements[presc.id]) return dispenseAgreements[presc.id];
    return (presc.items || []).map(it => {
      const stockMatch = medicines.find(m =>
        (it.medicine_id && String(m.id) === String(it.medicine_id)) ||
        (m.brand_name && m.brand_name.toLowerCase() === ((it.medicine_name || it.medication_name) || '').toLowerCase()) ||
        (m.molecule_name && m.molecule_name.toLowerCase() === ((it.medicine_name || it.medication_name) || '').toLowerCase())
      );
      const unitPrice = Number(stockMatch?.unit_price || stockMatch?.pack_price || 50);
      return {
        ...it,
        medicine_name: it.medicine_name || it.medication_name || 'Medicine',
        selected: true,
        dispense_qty: Number(it.quantity || 1),
        unit_price: unitPrice
      };
    });
  };

  const togglePrescriptionItem = (prescId, itemIdx) => {
    const presc = pendingPrescriptions.find(p => p.id === prescId);
    if (!presc) return;
    const current = [...getPrescriptionAgreedItems(presc)];
    current[itemIdx] = { ...current[itemIdx], selected: !current[itemIdx].selected };
    setDispenseAgreements({ ...dispenseAgreements, [prescId]: current });
  };

  const updatePrescriptionItemQty = (prescId, itemIdx, newQty) => {
    const presc = pendingPrescriptions.find(p => p.id === prescId);
    if (!presc) return;
    const current = [...getPrescriptionAgreedItems(presc)];
    current[itemIdx] = { ...current[itemIdx], dispense_qty: Math.max(1, Number(newQty) || 1) };
    setDispenseAgreements({ ...dispenseAgreements, [prescId]: current });
  };

  const addExtraItemToPrescription = (prescId, medicineId) => {
    const presc = pendingPrescriptions.find(p => p.id === prescId);
    if (!presc) return;
    const med = medicines.find(m => String(m.id) === String(medicineId));
    if (!med) return;
    const current = [...getPrescriptionAgreedItems(presc)];
    current.push({
      medicine_id: med.id,
      medicine_name: med.brand_name || med.molecule_name,
      dosage: med.strength || '1 dose',
      frequency: 'As needed',
      duration_days: 5,
      quantity: 1,
      dispense_qty: 1,
      unit_price: Number(med.unit_price || med.pack_price || 50),
      instructions: 'Added during pharmacist consultation',
      selected: true
    });
    setDispenseAgreements({ ...dispenseAgreements, [prescId]: current });
  };

  // Trigger Pharmacist PIN Prompt before Sending Doctor Rx OR Walk-In Order to Cashier
  const requestPharmacistPinForPrescription = (presc) => {
    const agreedItems = getPrescriptionAgreedItems(presc).filter(it => it.selected !== false);
    if (agreedItems.length === 0) {
      showToast('Select at least one medication before sending to Cashier', 'error');
      return;
    }
    setPharmacistPinInput('');
    setPinActionModal({ type: 'presc', presc, agreedItems });
  };

  const requestPharmacistPinForWalkIn = async (walkInPayload) => {
    // If revising a Cashier-returned order inside Walk-In POS, directly resubmit using its unlocked PIN!
    if (activeReturnedOrder) {
      try {
        const res = await authFetch(`/api/hospital/pharmacy-orders/${activeReturnedOrder.order.id}/resubmit`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: walkInPayload.items,
            pin_code: activeReturnedOrder.pin_code,
            admin_override: activeReturnedOrder.admin_override,
            override_reason: activeReturnedOrder.override_reason
          })
        });
        const data = await res.json();
        if (res.ok) {
          showToast(data.message, 'success');
          if (walkInPayload.onSuccessClear) walkInPayload.onSuccessClear();
          setActiveReturnedOrder(null);
          setPosLoadedCart(null);
          setPosLoadedCustomer(null);
          setPharmacySubTab('returned');
          refreshAllHospitalData();
        } else {
          showToast(data.error || 'Failed to resubmit revised order', 'error');
        }
      } catch {
        showToast('Error resubmitting revised order', 'error');
      }
      return;
    }

    setPharmacistPinInput('');
    setPinActionModal({ type: 'walkin', walkInPayload });
  };

  // Load unlocked returned order into Walk-In POS Pharmacy counter (with current items or clean slate)
  const handleLoadReturnedOrderIntoPOS = (unlockedData, startFresh = false) => {
    const mappedItems = startFresh ? [] : (unlockedData.items || unlockedData.order?.items || []).map(it => {
      const drug = medicines.find(m =>
        (it.medicine_id && String(m.id) === String(it.medicine_id)) ||
        (m.brand_name && m.brand_name.toLowerCase() === ((it.medicine_name || it.name) || '').toLowerCase()) ||
        (m.molecule_name && m.molecule_name.toLowerCase() === ((it.medicine_name || it.name) || '').toLowerCase())
      );
      return {
        drugId: drug?.id || it.medicine_id || Math.floor(Math.random() * 10000),
        name: drug?.brand_name || it.medicine_name || it.name || 'Medication',
        dosage: drug?.strength || it.dosage || '',
        unitType: it.unit_type || 'unit',
        unitPrice: Number(it.unit_price || drug?.unit_price || drug?.pack_price || 50),
        quantity: Number(it.quantity || 1),
        maxStock: Number(drug?.total_packs ?? drug?.stock_boxes ?? 999)
      };
    });

    setPosLoadedCart(mappedItems);
    setPosLoadedCustomer({
      name: unlockedData.order?.patient_name || '',
      phone: unlockedData.order?.patient_phone || ''
    });
    setActiveLoadedPrescription(null);
    setActiveReturnedOrder({
      order: unlockedData.order,
      pin_code: unlockedData.pin_code,
      admin_override: unlockedData.admin_override,
      override_reason: unlockedData.override_reason
    });
    setEditingReturnedOrder(null);
    setPharmacySubTab('pos');
    showToast(
      startFresh
        ? `Opened fresh Walk-In POS cart to remake ${unlockedData.order.ticket_number}!`
        : `Loaded ${unlockedData.order.ticket_number} into Walk-In POS for full editing!`,
      'success'
    );
  };

  const handleConfirmPharmacistPinSubmit = async (e) => {
    e.preventDefault();
    if (!pinActionModal || !pharmacistPinInput.trim()) {
      showToast('Enter your 4-digit Pharmacist PIN', 'error');
      return;
    }
    setPinSubmitting(true);
    try {
      if (pinActionModal.type === 'presc') {
        const { presc, agreedItems } = pinActionModal;
        const res = await authFetch(`/api/hospital/prescriptions/${presc.id}/dispense`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pin_code: pharmacistPinInput.trim(),
            items: agreedItems.map(it => ({
              medicine_id: it.medicine_id || null,
              medicine_name: it.medicine_name || it.medication_name,
              dosage: it.dosage || '1 tab',
              frequency: it.frequency || 'TID',
              duration_days: it.duration_days || 5,
              quantity: Number(it.dispense_qty || it.quantity || 1),
              unit_price: Number(it.unit_price || 50),
              instructions: it.instructions || ''
            }))
          })
        });
        const data = await res.json();
        if (res.ok) {
          showToast(data.message || 'Sent to Cashier!', 'success');
          setPinActionModal(null);
          refreshAllHospitalData();
        } else {
          showToast(data.error || 'Invalid Pharmacist PIN', 'error');
        }
      } else if (pinActionModal.type === 'walkin') {
        const { walkInPayload } = pinActionModal;
        if (activeLoadedPrescription?.id) {
          const res = await authFetch(`/api/hospital/prescriptions/${activeLoadedPrescription.id}/dispense`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              pin_code: pharmacistPinInput.trim(),
              items: (walkInPayload.items || []).map(it => ({
                medicine_id: it.drug_id || it.medicine_id || null,
                medicine_name: it.medicine_name || it.name,
                dosage: it.dosage || '1 dose',
                frequency: 'As directed',
                duration_days: 5,
                quantity: Number(it.quantity || 1),
                unit_price: Number(it.unit_price || 50),
                instructions: it.dosage || ''
              }))
            })
          });
          const data = await res.json();
          if (res.ok) {
            showToast(data.message || 'Prescription basket sent to Cashier!', 'success');
            if (walkInPayload.onSuccessClear) walkInPayload.onSuccessClear();
            setActiveLoadedPrescription(null);
            setPosLoadedCart(null);
            setPosLoadedCustomer(null);
            setPinActionModal(null);
            refreshAllHospitalData();
          } else {
            showToast(data.error || 'Invalid Pharmacist PIN', 'error');
          }
        } else {
          const res = await authFetch('/api/hospital/pharmacy-orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              order_type: 'walk_in',
              patient_name: walkInPayload.customer_name || '',
              patient_phone: walkInPayload.customer_phone || '',
              items: walkInPayload.items,
              pin_code: pharmacistPinInput.trim()
            })
          });
          const data = await res.json();
          if (res.ok) {
            showToast(data.message, 'success');
            if (walkInPayload.onSuccessClear) walkInPayload.onSuccessClear();
            setPinActionModal(null);
            refreshAllHospitalData();
          } else {
            showToast(data.error || 'Invalid Pharmacist PIN', 'error');
          }
        }
      }
    } catch {
      showToast('Failed to send order to Cashier', 'error');
    } finally {
      setPinSubmitting(false);
    }
  };

  // Load into POS Counter for immediate payment
  const handleLoadPrescriptionIntoPOS = (presc) => {
    const agreedItems = getPrescriptionAgreedItems(presc).filter(it => it.selected !== false);
    const loadedItems = agreedItems.map(it => {
      const drug = medicines.find(m =>
        (it.medicine_id && String(m.id) === String(it.medicine_id)) ||
        (m.brand_name && m.brand_name.toLowerCase() === ((it.medicine_name || it.medication_name) || '').toLowerCase()) ||
        (m.molecule_name && m.molecule_name.toLowerCase() === ((it.medicine_name || it.medication_name) || '').toLowerCase())
      );
      return {
        drugId: drug?.id || it.medicine_id || Math.floor(Math.random() * 10000),
        name: drug?.brand_name || it.medicine_name || 'Prescribed Medicine',
        dosage: drug?.strength || it.dosage || '',
        unitType: 'unit',
        unitPrice: Number(it.unit_price || drug?.unit_price || drug?.pack_price || 50),
        quantity: Number(it.dispense_qty || it.quantity || 1),
        maxStock: Number(drug?.total_packs ?? drug?.stock_boxes ?? 999)
      };
    });
    setPosLoadedCart(loadedItems);
    setPosLoadedCustomer({ name: `${presc.patient_name} (${presc.opd_number})`, phone: presc.phone || '' });
    setActiveLoadedPrescription(presc);
    setPharmacySubTab('pos');
  };

  // Cashier Fail-Safe: Return Order Back to Pharmacist
  const handleConfirmReturnToPharmacist = async (e) => {
    e.preventDefault();
    if (!returnReasonModal?.orderId) return;
    try {
      const res = await authFetch(`/api/hospital/pharmacy-orders/${returnReasonModal.orderId}/return-to-pharmacist`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: returnReasonText.trim() || 'Customer requested quantity/medication adjustment at Cashier' })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message, 'success');
        setReturnReasonModal(null);
        setReturnReasonText('');
        refreshAllHospitalData();
      } else {
        showToast(data.error || 'Unable to return order', 'error');
      }
    } catch {
      showToast('Error returning order to pharmacist', 'error');
    }
  };

  // Pharmacist Unlock & Redo Returned Order
  const handleUnlockReturnedOrder = async (e) => {
    e.preventDefault();
    if (!unlockOrderModal) return;
    try {
      const res = await authFetch(`/api/hospital/pharmacy-orders/${unlockOrderModal.id}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin_code: unlockPin.trim(),
          admin_override: unlockAdminOverride,
          override_reason: unlockOverrideReason.trim()
        })
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setEditingReturnedOrder({
          order: data.order,
          items: (data.order.items || []).map(it => ({ ...it, selected: true })),
          pin_code: unlockPin.trim(),
          admin_override: unlockAdminOverride,
          override_reason: unlockOverrideReason.trim()
        });
        setUnlockOrderModal(null);
        setUnlockPin('');
        setUnlockAdminOverride(false);
        setUnlockOverrideReason('');
      } else {
        showToast(data.error || 'Access denied', 'error');
      }
    } catch {
      showToast('Unlock verification failed', 'error');
    }
  };

  const handleResubmitReturnedOrder = async () => {
    if (!editingReturnedOrder) return;
    const activeItems = editingReturnedOrder.items.filter(it => it.selected !== false);
    if (activeItems.length === 0) {
      showToast('Keep at least 1 item to resend to Cashier', 'error');
      return;
    }
    try {
      const res = await authFetch(`/api/hospital/pharmacy-orders/${editingReturnedOrder.order.id}/resubmit`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: activeItems,
          pin_code: editingReturnedOrder.pin_code,
          admin_override: editingReturnedOrder.admin_override,
          override_reason: editingReturnedOrder.override_reason
        })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message, 'success');
        setEditingReturnedOrder(null);
        refreshAllHospitalData();
      } else {
        showToast(data.error || 'Failed to resubmit order', 'error');
      }
    } catch {
      showToast('Error resubmitting revised order', 'error');
    }
  };

  // Cashier Settle OPD Visit (with Insurance / SHA Coverage Split)
  const handleSettleBilling = async (e) => {
    e.preventDefault();
    if (!selectedVisitForBilling) return;
    const gross = Number(selectedVisitForBilling.total_amount || 0);
    const covPct = Math.min(100, Math.max(0, Number(paymentForm.insurance_coverage_pct || 0)));
    const insAmt = Math.round(gross * (covPct / 100));
    const patientPaid = Math.max(0, gross - insAmt);

    try {
      const res = await authFetch('/api/hospital/billing/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visit_id: selectedVisitForBilling.id,
          payment_method: paymentForm.payment_method,
          reference_code: paymentForm.reference_code,
          insurance_coverage_pct: covPct,
          insurance_covered_amount: insAmt,
          amount_paid: patientPaid
        })
      });
      if (res.ok) {
        showToast('Payment settled! Patient discharged cleanly.', 'success');
        setShowBillingModal(false);
        setReceiptData({
          ...selectedVisitForBilling,
          payment_method: paymentForm.payment_method,
          reference_code: paymentForm.reference_code,
          insurance_covered_amount: insAmt,
          patient_paid_amount: patientPaid,
          cashier_name: activeOperator?.name || 'Cashier',
          paid_at: new Date().toLocaleString()
        });
        setShowReceiptModal(true);
        refreshAllHospitalData();
      } else {
        showToast('Failed to settle billing', 'error');
      }
    } catch {
      showToast('Error processing payment', 'error');
    }
  };

  // Fast Cashier Checkout for Anonymous / Walk-In Pharmacy Tickets
  const handleSettleWalkInOrder = async (order, method = 'Cash') => {
    try {
      const res = await authFetch(`/api/hospital/pharmacy-orders/${order.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment_method: method })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Ticket ${order.ticket_number} paid (${method})!`, 'success');
        setReceiptData({
          patient_name: order.patient_name || `Walk-In #${order.ticket_number}`,
          opd_number: order.ticket_number,
          total_amount: order.total_amount,
          patient_paid_amount: order.total_amount,
          insurance_covered_amount: 0,
          payment_method: method,
          served_by_pharmacist: order.served_by_name,
          cashier_name: activeOperator?.name || 'Cashier',
          items: order.items,
          paid_at: new Date().toLocaleString()
        });
        setShowReceiptModal(true);
        refreshAllHospitalData();
      } else {
        showToast(data.error || 'Payment failed', 'error');
      }
    } catch {
      showToast('Error settling walk-in ticket', 'error');
    }
  };

  // Add or Update Hospital Staff (Admin / HR)
  const handleSaveStaff = async (e) => {
    e.preventDefault();
    if (!staffForm.name || !staffForm.email) {
      showToast('Staff name and email are required', 'error');
      return;
    }
    try {
      const url = editingStaffId ? `/api/organization/staff/${editingStaffId}` : '/api/organization/staff';
      const method = editingStaffId ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: staffForm.name,
          email: staffForm.email,
          phone: staffForm.phone,
          role: staffForm.role,
          staff_title: staffForm.staff_title,
          specialty: staffForm.specialty,
          department: staffForm.department,
          monthly_salary: Number(staffForm.monthly_salary || 0),
          password: staffForm.password || undefined,
          pin_code: staffForm.pin_code || undefined,
          allowed_departments: Array.isArray(staffForm.allowed_departments) && staffForm.allowed_departments.length > 0
            ? staffForm.allowed_departments
            : getVisibleTabsForRole(staffForm.role),
          permissions: ['hospital', 'pos']
        })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(editingStaffId ? 'Staff profile updated!' : 'Hospital staff member created!', 'success');
        setShowAddStaffModal(false);
        setEditingStaffId(null);
        setStaffForm({
          name: '', email: '', phone: '', role: 'doctor',
          staff_title: 'Hospital Doctor', specialty: 'General Practitioner',
          department: 'Outpatient (OPD)', monthly_salary: 0, password: '', pin_code: '',
          allowed_departments: getVisibleTabsForRole('doctor')
        });
        fetchStaff();
      } else {
        showToast(data.error || 'Failed to save staff', 'error');
      }
    } catch {
      showToast('Error saving staff member', 'error');
    }
  };

  const filteredPatients = useMemo(() => {
    if (!patientSearch.trim()) return patients;
    const q = patientSearch.toLowerCase();
    return patients.filter(p =>
      (p.full_name || '').toLowerCase().includes(q) ||
      (p.opd_number || '').toLowerCase().includes(q) ||
      (p.phone || '').includes(q)
    );
  }, [patients, patientSearch]);

  const triageWaiting = queue.filter(q => q.stage === 'triage');
  const doctorWaiting = queue.filter(q => q.stage === 'doctor');
  const totalCashierBadge = billingQueue.length + walkinOrders.length;
  const totalPharmacyBadge = pendingPrescriptions.length + returnedOrders.length;

  const allNavTabs = [
    { id: 'admin_command', label: 'Admin Command Center', icon: Shield, badge: null },
    { id: 'reception', label: 'Reception & OPD', icon: UserPlus, badge: queue.length > 0 ? queue.length : null },
    { id: 'triage', label: 'Nursing Station', icon: Activity, badge: triageWaiting.length > 0 ? triageWaiting.length : null, badgeColor: 'bg-emerald-500' },
    { id: 'doctor', label: 'Doctor Clinic (EHR)', icon: Stethoscope, badge: doctorWaiting.length > 0 ? doctorWaiting.length : null, badgeColor: 'bg-blue-500' },
    { id: 'pharmacy', label: 'Hospital Pharmacy', icon: Pill, badge: totalPharmacyBadge > 0 ? totalPharmacyBadge : null, badgeColor: returnedOrders.length > 0 ? 'bg-rose-500' : 'bg-purple-500' },
    { id: 'billing', label: 'Cashier & Billing', icon: DollarSign, badge: totalCashierBadge > 0 ? totalCashierBadge : null, badgeColor: 'bg-amber-500' },
    { id: 'accounting', label: 'Accounting & Finance', icon: Calculator, badge: null },
    { id: 'supplies_services', label: 'Services & Supplies Store', icon: Package, badge: null },
    { id: 'hr', label: 'HR & Duty Roster', icon: Calendar, badge: null },
    { id: 'staff', label: 'Staff Directory', icon: Users, badge: null },
    { id: 'settings', label: 'Hospital Settings', icon: Building, badge: null }
  ];

  const navTabs = allNavTabs.filter(t => visibleTabIds.includes(t.id));

  // WORKSTATION STAFF LOCK SCREEN (Hospital facility remains connected to PC; staff unlocks via personal PIN)
  if (isStationLocked) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-300 ${
        isDarkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-gradient-to-br from-slate-100 via-blue-50 to-cyan-50 text-slate-900'
      }`}>
        <div className="w-full max-w-md rounded-3xl p-7 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200 dark:border-blue-500/20 shadow-2xl space-y-6 text-center">
          <div className="space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 via-cyan-500 to-sky-400 text-white flex items-center justify-center mx-auto shadow-lg shadow-blue-500/30">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-black tracking-tight">{facilitySettings.name}</h2>
            <p className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
              {facilitySettings.mfl_code} &bull; Terminal Locked
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              This hospital workstation stays connected. Enter your personal 4-digit staff PIN to open only your assigned modules.
            </p>
          </div>

          <form onSubmit={handleUnlockStation} className="space-y-4">
            {!lockAdminMode ? (
              <>
                <input
                  type="password"
                  maxLength="4"
                  autoFocus
                  placeholder="••••"
                  value={lockPinInput}
                  onChange={e => setLockPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border-2 border-blue-500/30 focus:border-blue-500 outline-none text-center font-mono text-3xl font-black tracking-[0.6em]"
                />

                {/* Touch-friendly Numeric Keypad */}
                <div className="grid grid-cols-3 gap-2 text-base font-black">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', '⌫'].map(key => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        if (key === 'Clear') setLockPinInput('');
                        else if (key === '⌫') setLockPinInput(p => p.slice(0, -1));
                        else if (lockPinInput.length < 4) setLockPinInput(p => p + key);
                      }}
                      className="py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition text-sm"
                    >
                      {key}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <input
                type="password"
                autoFocus
                placeholder="Enter Facility Admin Password"
                value={lockAdminPassword}
                onChange={e => setLockAdminPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-sm text-center font-bold"
              />
            )}

            <button
              type="submit"
              disabled={unlockingStation}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-black text-sm shadow-lg shadow-blue-500/25 transition"
            >
              {unlockingStation ? 'Verifying Credentials...' : lockAdminMode ? 'Unlock as Administrator →' : 'Unlock My Workspace →'}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={() => {
                setLockAdminMode(!lockAdminMode);
                setLockPinInput('');
                setLockAdminPassword('');
              }}
              className="text-blue-600 dark:text-blue-400 font-bold hover:underline"
            >
              {lockAdminMode ? '← Back to Staff PIN Pad' : 'Admin Password Unlock'}
            </button>

            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem(lockStorageKey);
                  localStorage.removeItem(opStorageKey);
                } catch {}
                handleLogout();
              }}
              className="text-rose-500 font-bold hover:underline"
            >
              Disconnect Facility PC
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex h-screen font-sans overflow-hidden transition-colors duration-300 ${
      isDarkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-[#f5f7fb] text-slate-900'
    }`}>
      {/* 1. ROLE-FOCUSED HOSPITAL HUB SIDEBAR */}
      <aside className={`hidden md:flex flex-col w-64 shrink-0 transition-colors duration-300 shadow-2xl h-screen sticky top-0 z-30 ${
        isDarkMode ? 'bg-[#0c0f17] border-r border-blue-500/20' : 'bg-white border-r border-slate-200'
      }`}>
        <div className={`p-5 border-b ${isDarkMode ? 'border-blue-500/15' : 'border-slate-200'}`}>
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-cyan-500 to-sky-400 flex items-center justify-center text-white font-black shadow-lg shadow-blue-500/30">
              <HeartPulse className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className={`text-sm font-black truncate tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                {facilitySettings.name}
              </h2>
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Hospital Hub (HIS)
              </span>
            </div>
          </div>
        </div>

        <div className={`px-5 py-2.5 border-b flex items-center justify-between text-xs font-semibold ${
          isDarkMode ? 'bg-blue-500/5 border-blue-500/10' : 'bg-slate-50 border-slate-200'
        }`}>
          <span className="text-slate-500 dark:text-slate-400 text-[11px]">Base: {curr}</span>
          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-white/10"
            title="Toggle Theme"
          >
            {isDarkMode ? <Sun className="w-3.5 h-3.5 text-blue-400" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold text-xs transition apple-spring ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-md shadow-blue-500/20'
                    : isDarkMode
                    ? 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </div>
                {tab.badge !== null && tab.badge > 0 && (
                  <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full text-white ${tab.badgeColor || 'bg-blue-500'}`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className={`p-3 border-t space-y-1.5 ${isDarkMode ? 'border-blue-500/15 bg-blue-950/20' : 'border-slate-200 bg-slate-50/70'}`}>
          <div className="p-2.5 rounded-xl bg-white dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.06]">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Staff</p>
              <button
                type="button"
                onClick={() => setShowOperatorSwitchModal(true)}
                className="text-[10px] font-black text-blue-600 hover:underline flex items-center space-x-0.5"
              >
                <KeyRound className="w-2.5 h-2.5" />
                <span>Switch PIN</span>
              </button>
            </div>
            <p className="text-xs font-black truncate text-slate-800 dark:text-slate-200 mt-0.5">{activeOperator?.name || 'Administrator'}</p>
            <p className="text-[10px] text-blue-600 dark:text-blue-400 font-bold truncate">
              {activeOperator?.specialty || activeOperator?.staff_title || activeOperator?.role}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLockStation}
            className="w-full flex items-center justify-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-black bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 border border-amber-500/30 transition"
            title="Log out your staff session and lock this workstation for the next person (keeps hospital connected)"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Log Out & Lock Station</span>
          </button>

          {isHospitalAdmin && (
            <>
              <button
                onClick={() => setShowWorkspaceModal(true)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10"
              >
                <div className="flex items-center space-x-2">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Switch Hub / Portal</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => {
                  try {
                    localStorage.removeItem(lockStorageKey);
                    localStorage.removeItem(opStorageKey);
                  } catch {}
                  handleLogout();
                }}
                className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect Facility PC</span>
              </button>
            </>
          )}
        </div>
      </aside>

      {/* 2. MAIN WORKSPACE */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className={`h-16 px-4 md:px-6 border-b flex items-center justify-between shrink-0 ${
          isDarkMode ? 'bg-[#0c0f17] border-blue-500/15' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center space-x-3">
            <div>
              <h1 className="text-base md:text-lg font-black capitalize text-slate-900 dark:text-white">
                {navTabs.find(t => t.id === activeTab)?.label || activeTab.replace('_', ' ')}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {facilitySettings.mfl_code} &bull; Role-Focused Hospital Information & Pharmacy System
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleLockStation}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center space-x-1"
              title="Log out staff & lock workstation"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lock Station</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOperatorSwitchModal(true)}
              className="md:hidden px-2.5 py-1.5 rounded-xl bg-blue-500/10 text-blue-600 text-xs font-bold"
            >
              PIN Switch
            </button>

            <button
              onClick={() => {
                refreshAllHospitalData();
                showToast('Synced live hospital records', 'success');
              }}
              className="p-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Refresh"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {activeTab === 'reception' && (
              <button
                onClick={() => setShowNewPatientModal(true)}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md flex items-center space-x-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Register Patient</span>
              </button>
            )}

            {(activeTab === 'staff' || activeTab === 'hr') && isHospitalAdmin && (
              <button
                onClick={() => {
                  setEditingStaffId(null);
                  setShowAddStaffModal(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md flex items-center space-x-1.5"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Staff</span>
              </button>
            )}
          </div>
        </header>

        {/* Mobile Nav */}
        <div className="md:hidden flex overflow-x-auto gap-1 p-2 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
          {navTabs.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                activeTab === t.id ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <main className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
          {/* ADMIN ALL-IN-ONE COMMAND CENTER */}
          {activeTab === 'admin_command' && (
            <AdminCommandCenter
              queue={queue}
              hospitalStats={hospitalStats}
              medicines={medicines}
              currency={curr}
              authFetch={authFetch}
              onNavigateTab={setActiveTab}
            />
          )}

          {/* RECEPTION & OPD + RESERVED APPOINTMENTS */}
          {activeTab === 'reception' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search patient by name, OPD number, or phone..."
                    value={patientSearch}
                    onChange={e => setPatientSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setShowAppointmentModal(true)}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-2xl shadow-sm flex items-center space-x-1.5"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Book Appointment</span>
                  </button>
                  <button
                    onClick={() => setShowNewPatientModal(true)}
                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-2xl shadow-sm flex items-center space-x-1.5"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>New Patient</span>
                  </button>
                </div>
              </div>

              {/* Reserved / Upcoming Appointments Strip */}
              {appointments.filter(a => a.status === 'reserved').length > 0 && (
                <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-3xl p-4 space-y-3">
                  <h4 className="font-black text-xs text-indigo-800 dark:text-indigo-300 uppercase tracking-wider">
                    Reserved Appointments Awaiting Check-In ({appointments.filter(a => a.status === 'reserved').length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {appointments.filter(a => a.status === 'reserved').map(a => (
                      <div key={a.id} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-black text-slate-900 dark:text-white">{a.patient_name}</p>
                          <p className="text-[10px] text-slate-500">{a.appointment_date} {a.appointment_time} &bull; {a.specialty}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCheckInAppointment(a)}
                          className="px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-[11px] shrink-0"
                        >
                          Check-In &rarr;
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Registered Patient Directory */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-black text-sm text-slate-900 dark:text-white">Registered Hospital Patients ({filteredPatients.length})</h3>
                  <div className="flex items-center space-x-2 text-xs">
                    <span className="text-slate-400">Check-In Clinic:</span>
                    <select
                      value={selectedCheckInSpec}
                      onChange={e => setSelectedCheckInSpec(e.target.value)}
                      className="px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold"
                    >
                      {DOCTOR_SPECIALTIES.map(sp => <option key={sp.id} value={sp.id}>{sp.id}</option>)}
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase font-black text-[10px]">
                      <tr>
                        <th className="py-3 px-4">OPD #</th>
                        <th className="py-3 px-4">Full Name</th>
                        <th className="py-3 px-4">Demographics</th>
                        <th className="py-3 px-4">Insurance</th>
                        <th className="py-3 px-4 text-right">Check-In Route</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {filteredPatients.map(p => (
                        <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                          <td className="py-3 px-4 font-mono font-bold text-blue-600">{p.opd_number}</td>
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{p.full_name}</td>
                          <td className="py-3 px-4 text-slate-500">{p.gender}, {p.age || '?'} yrs</td>
                          <td className="py-3 px-4">{p.insurance_provider || 'Cash'}</td>
                          <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                            <button onClick={() => handleCheckInPatient(p.id, 'triage')} className="px-2.5 py-1 bg-emerald-600 text-white font-bold rounded-lg text-[11px]">Triage</button>
                            <button onClick={() => handleCheckInPatient(p.id, 'doctor')} className="px-2.5 py-1 bg-blue-600 text-white font-bold rounded-lg text-[11px]">Doctor</button>
                            <button onClick={() => handleCheckInPatient(p.id, 'pharmacy')} className="px-2.5 py-1 bg-purple-600 text-white font-bold rounded-lg text-[11px]">Pharmacy</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* NURSING STATION (SINGLE-SCREEN SPECIALTY WORKSPACE) */}
          {activeTab === 'triage' && (
            <ClinicalWorkspace
              mode="nurse"
              queue={queue}
              medicines={medicines}
              servicesCatalog={servicesCatalog}
              suppliesCatalog={suppliesCatalog}
              staffList={staffList}
              activeOperator={activeOperator}
              isAdmin={isHospitalAdmin}
              currency={curr}
              authFetch={authFetch}
              showToast={showToast}
              onCompleted={refreshAllHospitalData}
            />
          )}

          {/* DOCTOR CLINIC (SINGLE-SCREEN SPECIALTY WORKSPACE) */}
          {activeTab === 'doctor' && (
            <ClinicalWorkspace
              mode="doctor"
              queue={queue}
              medicines={medicines}
              servicesCatalog={servicesCatalog}
              suppliesCatalog={suppliesCatalog}
              staffList={staffList}
              activeOperator={activeOperator}
              isAdmin={isHospitalAdmin}
              currency={curr}
              authFetch={authFetch}
              showToast={showToast}
              onCompleted={refreshAllHospitalData}
            />
          )}

          {/* HOSPITAL PHARMACY (SHARED PC PIN + WALK-IN + RETURN FAIL-SAFE) */}
          {activeTab === 'pharmacy' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-2.5 rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm">
                <div className="flex items-center space-x-1.5 w-full overflow-x-auto pb-1 sm:pb-0">
                  <button
                    type="button"
                    onClick={() => setPharmacySubTab('prescriptions')}
                    className={`px-4 py-2.5 rounded-2xl font-bold text-xs flex items-center space-x-2 shrink-0 ${
                      pharmacySubTab === 'prescriptions' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Doctor Rx Queue</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-black">{pendingPrescriptions.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPharmacySubTab('pos')}
                    className={`px-4 py-2.5 rounded-2xl font-bold text-xs flex items-center space-x-2 shrink-0 ${
                      pharmacySubTab === 'pos' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Walk-In POS (Shared PC)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPharmacySubTab('sent')}
                    className={`px-4 py-2.5 rounded-2xl font-bold text-xs flex items-center space-x-2 shrink-0 ${
                      pharmacySubTab === 'sent' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Sent to Cashier</span>
                    {sentToCashierOrders.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-black">{sentToCashierOrders.length}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPharmacySubTab('returned')}
                    className={`px-4 py-2.5 rounded-2xl font-bold text-xs flex items-center space-x-2 shrink-0 ${
                      pharmacySubTab === 'returned' ? 'bg-rose-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Returned from Cashier</span>
                    {returnedOrders.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black animate-pulse">{returnedOrders.length}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPharmacySubTab('stock')}
                    className={`px-4 py-2.5 rounded-2xl font-bold text-xs flex items-center space-x-2 shrink-0 ${
                      pharmacySubTab === 'stock' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Pill className="w-3.5 h-3.5" />
                    <span>Stock, Receiving &amp; Pricing ({medicines.length})</span>
                  </button>
                </div>
              </div>

              {/* SUB-TAB 1: DOCTOR RX QUEUE */}
              {pharmacySubTab === 'prescriptions' && (
                <div className="space-y-4">
                  {pendingPrescriptions.map(presc => {
                    const agreedItems = getPrescriptionAgreedItems(presc);
                    const selectedAgreedItems = agreedItems.filter(it => it.selected !== false);
                    const agreedTotal = selectedAgreedItems.reduce((sum, it) =>
                      sum + (Number(it.unit_price || 50) * Number(it.dispense_qty || it.quantity || 1)), 0
                    );
                    return (
                      <div key={presc.id} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
                        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-white/5 pb-4">
                          <div>
                            <div className="flex items-center space-x-2 flex-wrap">
                              <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-black bg-blue-500/15 text-blue-600">{presc.opd_number}</span>
                              <h4 className="font-black text-slate-900 dark:text-white text-lg">{presc.patient_name}</h4>
                              <span className="text-xs text-slate-500">({presc.age} yrs &bull; {presc.gender})</span>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              Rx by <strong>{presc.prescribing_doctor || presc.doctor_name}</strong> {presc.diagnosis ? `• Dx: ${presc.diagnosis}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center space-x-2 w-full lg:w-auto">
                            <button
                              type="button"
                              onClick={() => handleLoadPrescriptionIntoPOS(presc)}
                              className="flex-1 lg:flex-none px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center space-x-1.5"
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                              <span>Edit Basket in POS &rarr;</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => requestPharmacistPinForPrescription(presc)}
                              className="flex-1 lg:flex-none px-4 py-2.5 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center space-x-1.5 shadow-md"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>Send to Cashier w/ PIN ({curr} {agreedTotal.toLocaleString()})</span>
                            </button>
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left">
                            <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 uppercase font-black text-[9px]">
                              <tr>
                                <th className="py-2 px-3">Dispense</th>
                                <th className="py-2 px-3">Medication</th>
                                <th className="py-2 px-3">Dosage</th>
                                <th className="py-2 px-3">Qty</th>
                                <th className="py-2 px-3">Subtotal</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                              {agreedItems.map((it, idx) => (
                                <tr key={idx} className={it.selected === false ? 'opacity-40' : ''}>
                                  <td className="py-2 px-3">
                                    <input type="checkbox" checked={it.selected !== false} onChange={() => togglePrescriptionItem(presc.id, idx)} className="w-4 h-4 rounded text-purple-600" />
                                  </td>
                                  <td className="py-2 px-3 font-bold">{it.medicine_name || it.medication_name}</td>
                                  <td className="py-2 px-3 text-slate-500">{it.dosage} &bull; {it.frequency}</td>
                                  <td className="py-2 px-3">
                                    <div className="flex items-center space-x-1">
                                      <button type="button" onClick={() => updatePrescriptionItemQty(presc.id, idx, Number(it.dispense_qty || it.quantity || 1) - 1)} className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 font-bold">-</button>
                                      <span className="w-6 text-center font-bold">{it.dispense_qty ?? it.quantity ?? 1}</span>
                                      <button type="button" onClick={() => updatePrescriptionItemQty(presc.id, idx, Number(it.dispense_qty || it.quantity || 1) + 1)} className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 font-bold">+</button>
                                    </div>
                                  </td>
                                  <td className="py-2 px-3 font-bold">{curr} {((Number(it.unit_price) || 50) * Number(it.dispense_qty || it.quantity || 1)).toLocaleString()}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
                          <select
                            onChange={e => {
                              if (e.target.value) {
                                addExtraItemToPrescription(presc.id, e.target.value);
                                e.target.value = '';
                              }
                            }}
                            defaultValue=""
                            className="text-xs px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold"
                          >
                            <option value="" disabled>+ Add OTC / substitute medication...</option>
                            {medicines.map(m => (
                              <option key={m.id} value={m.id}>{m.brand_name || m.molecule_name} ({curr} {m.unit_price || m.pack_price || 50})</option>
                            ))}
                          </select>
                          <span className="text-sm font-black text-purple-600">{curr} {agreedTotal.toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })}
                  {pendingPrescriptions.length === 0 && (
                    <div className="p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10">
                      No doctor prescriptions awaiting dispense.
                    </div>
                  )}
                </div>
              )}

              {/* SUB-TAB 2: WALK-IN POS WITH PIN SEND TO CASHIER (NO CUSTOMER NAME REQUIRED) */}
              {pharmacySubTab === 'pos' && (
                <div className="space-y-4">
                  {activeReturnedOrder ? (
                    <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-900 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-black text-sm text-rose-700 dark:text-rose-300">
                          Redoing Returned Order: {activeReturnedOrder.order.ticket_number} ({activeReturnedOrder.order.patient_name})
                        </p>
                        <p className="text-[11px] mt-0.5">
                          Unlocked for {activeReturnedOrder.order.served_by_name}
                          {activeReturnedOrder.order.return_reason ? ` • Cashier note: "${activeReturnedOrder.order.return_reason}"` : ''}.
                          Add, remove, or swap medicines below, then click <strong>Send Revised Order to Cashier</strong>!
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveReturnedOrder(null);
                          setPosLoadedCart([]);
                          setPosLoadedCustomer({ name: '', phone: '' });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-rose-600 font-bold shrink-0 border border-rose-500/20"
                      >
                        Cancel Revision
                      </button>
                    </div>
                  ) : activeLoadedPrescription ? (
                    <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-xs text-blue-900 dark:text-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-black text-sm text-blue-700 dark:text-blue-300">
                          Editing Doctor Rx Basket: {activeLoadedPrescription.patient_name} ({activeLoadedPrescription.opd_number})
                        </p>
                        <p className="text-[11px] mt-0.5">
                          Add OTC items or swap brands below, then click <strong>Send Rx Basket to Cashier</strong>. Only the Cashier can close the sale.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLoadedPrescription(null);
                          setPosLoadedCart([]);
                          setPosLoadedCustomer({ name: '', phone: '' });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-blue-600 font-bold shrink-0 border border-blue-500/20"
                      >
                        Cancel Rx Edit
                      </button>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-xs text-purple-800 dark:text-purple-200 flex items-center justify-between">
                      <span><strong>Shared Pharmacy Counter Mode (Cashier-Only Settlement):</strong> Build the basket and click <strong>Send to Cashier</strong> using your personal 4-digit Pharmacist PIN. Only the Cashier can close sales.</span>
                    </div>
                  )}
                  <SoloPOS
                    drugs={medicines}
                    currency={curr}
                    cashierOnlyMode={true}
                    onSendToCashier={requestPharmacistPinForWalkIn}
                    sendToCashierLabel={
                      activeReturnedOrder
                        ? `Send Revised ${activeReturnedOrder.order.ticket_number} to Cashier →`
                        : activeLoadedPrescription
                        ? `Send ${activeLoadedPrescription.opd_number} Rx Basket to Cashier →`
                        : null
                    }
                    showToast={showToast}
                    externalCart={posLoadedCart}
                    externalCustomer={posLoadedCustomer}
                  />
                </div>
              )}

              {/* SUB-TAB 3B: SENT TO CASHIER (LIVE TICKET TRACKER) */}
              {pharmacySubTab === 'sent' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-800 dark:text-indigo-200">
                    <strong>Awaiting Cashier Payment:</strong> These pharmacy baskets have been sent to Cashier &amp; Billing. Pharmacists cannot close sales directly; direct the patient to Cashier with their ticket number.
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {sentToCashierOrders.map(ord => (
                      <div key={ord.id} className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-600 font-mono font-black">{ord.ticket_number}</span>
                          <span className="font-black text-emerald-600">{curr} {Number(ord.total_amount).toLocaleString()}</span>
                        </div>
                        <div className="font-bold text-slate-900 dark:text-white">{ord.patient_name || 'Walk-in Patient'}</div>
                        <div className="text-[11px] text-slate-500">
                          Prepared by <strong>{ord.served_by_name}</strong> · {(ord.items || []).length} item(s)
                        </div>
                      </div>
                    ))}
                  </div>
                  {sentToCashierOrders.length === 0 && (
                    <div className="p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10">
                      No tickets currently waiting at Cashier.
                    </div>
                  )}
                </div>
              )}

              {/* SUB-TAB 3: RETURNED FROM CASHIER (PIN-LOCKED FAIL-SAFE) */}
              {pharmacySubTab === 'returned' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-800 dark:text-rose-300 flex items-center space-x-2">
                    <Lock className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>
                      <strong>Cashier-Returned Orders Fail-Safe:</strong> Orders sent back due to insufficient customer funds can <strong>only</strong> be unlocked & revised by the original pharmacist's PIN (or logged Admin Emergency Override).
                    </span>
                  </div>

                  {returnedOrders.map(ord => (
                    <div key={ord.id} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border-2 border-rose-500/30 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-rose-500/15 text-rose-600 font-mono font-black text-xs">{ord.ticket_number}</span>
                          <h4 className="font-black text-slate-900 dark:text-white">{ord.patient_name}</h4>
                          <span className="text-xs font-black text-amber-600">{curr} {Number(ord.total_amount).toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Locked to Pharmacist: <strong className="text-purple-600">{ord.served_by_name}</strong> &bull; Returned by {ord.returned_by_name || 'Cashier'}
                        </p>
                        {ord.return_reason && (
                          <p className="text-xs text-rose-600 font-semibold italic">Reason: "{ord.return_reason}"</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setUnlockOrderModal(ord);
                          setUnlockPin('');
                          setUnlockAdminOverride(false);
                          setUnlockOverrideReason('');
                        }}
                        className="px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center space-x-1.5 shrink-0 shadow-md"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Unlock w/ {ord.served_by_name}'s PIN & Redo</span>
                      </button>
                    </div>
                  ))}

                  {returnedOrders.length === 0 && (
                    <div className="p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10">
                      No returned orders from Cashier right now.
                    </div>
                  )}
                </div>
              )}

              {/* SUB-TAB 4: STOCK RECEIVING, PRICING & FORMULARY */}
              {pharmacySubTab === 'stock' && (
                <HospitalPharmacyStock
                  medicines={medicines}
                  currency={curr}
                  authFetch={authFetch}
                  onRefreshMedicines={fetchMedicines}
                  showToast={showToast}
                />
              )}
            </div>
          )}

          {/* CASHIER & BILLING (FAST WALK-IN TICKETS + OPD BILLS + RETURN FAIL-SAFE) */}
          {activeTab === 'billing' && (
            <div className="space-y-6">
              {/* SECTION A: FAST WALK-IN PHARMACY TICKETS (NO NAME REQUIRED!) */}
              {walkinOrders.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                    <Pill className="w-4 h-4 text-purple-600" />
                    <span>Fast Walk-In Pharmacy Cashier Queue ({walkinOrders.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {walkinOrders.map(ord => (
                      <div key={ord.id} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border-2 border-purple-500/20 shadow-sm space-y-3 text-xs">
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="px-2 py-0.5 rounded-lg bg-purple-500/15 text-purple-600 font-mono font-black">{ord.ticket_number}</span>
                            <h4 className="font-black text-slate-900 dark:text-white text-base mt-1">{ord.patient_name}</h4>
                            <p className="text-[10px] text-slate-400">
                              Served by: <strong className="text-purple-600">{ord.served_by_name}</strong> &bull; {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                          <span className="text-lg font-black text-emerald-600">{curr} {Number(ord.total_amount).toLocaleString()}</span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1 max-h-28 overflow-y-auto">
                          {(ord.items || []).map((it, idx) => (
                            <div key={idx} className="flex justify-between">
                              <span className="truncate">{it.medicine_name || it.name} x{it.quantity}</span>
                              <span className="font-mono font-bold">{curr} {Number(it.total_price || 0).toLocaleString()}</span>
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button type="button" onClick={() => handleSettleWalkInOrder(ord, 'Cash')} className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold">Pay Cash + Receipt</button>
                          <button type="button" onClick={() => handleSettleWalkInOrder(ord, 'M-Pesa')} className="py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold">Pay M-Pesa</button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setReturnReasonModal({ orderId: ord.id, ticket: ord.ticket_number, patientName: ord.patient_name, servedBy: ord.served_by_name });
                            setReturnReasonText('');
                          }}
                          className="w-full py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 font-bold flex items-center justify-center space-x-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Customer Short on Funds? Return to {ord.served_by_name}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION B: HOSPITAL OPD / INPATIENT ITEMIZED BILLS */}
              <div className="space-y-3">
                <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                  <DollarSign className="w-4 h-4 text-amber-500" />
                  <span>Hospital OPD & Surgical Patient Bills ({billingQueue.length})</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {billingQueue.map(bill => (
                    <div key={bill.id} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm space-y-3 text-xs">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="text-[10px] font-mono font-bold text-blue-500">{bill.opd_number}</span>
                          <h4 className="font-black text-slate-900 dark:text-white text-base">{bill.patient_name}</h4>
                          <p className="text-slate-400">Scheme: <strong>{bill.insurance_provider || 'Cash'}</strong></p>
                          {bill.served_by_pharmacist && (
                            <p className="text-[10px] text-purple-600 font-bold">Rx Served by: {bill.served_by_pharmacist}</p>
                          )}
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-600">Due</span>
                      </div>

                      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                        <div className="flex justify-between text-slate-500">
                          <span>Consultation:</span>
                          <span>{curr} {bill.consultation_fee?.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-slate-500">
                          <span>Labs / Surgeries / Procedures:</span>
                          <span>{curr} {(bill.services_total || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-slate-500">
                          <span>Pharmacy Meds ({bill.items?.length || 0}):</span>
                          <span>{curr} {bill.drug_total?.toLocaleString()}</span>
                        </div>
                        <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex justify-between font-black text-slate-900 dark:text-white text-sm">
                          <span>Total Due:</span>
                          <span className="text-amber-600">{curr} {bill.total_amount?.toLocaleString()}</span>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          setSelectedVisitForBilling(bill);
                          setCashTendered('');
                          setPaymentForm({
                            payment_method: bill.insurance_provider && bill.insurance_provider !== 'Cash' ? 'SHA / NHIF' : 'Cash',
                            reference_code: '',
                            insurance_coverage_pct: bill.insurance_provider && bill.insurance_provider !== 'Cash' ? 80 : 0,
                            amount_paid: bill.total_amount
                          });
                          setShowBillingModal(true);
                        }}
                        className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold flex items-center justify-center space-x-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Collect Payment & Print Receipt &rarr;</span>
                      </button>

                      {bill.pharmacy_order_id && (
                        <button
                          type="button"
                          onClick={() => {
                            setReturnReasonModal({
                              orderId: bill.pharmacy_order_id,
                              ticket: bill.pharmacy_ticket || bill.opd_number,
                              patientName: bill.patient_name,
                              servedBy: bill.served_by_pharmacist || 'Pharmacist'
                            });
                            setReturnReasonText('');
                          }}
                          className="w-full py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 font-bold flex items-center justify-center space-x-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Return Meds to {bill.served_by_pharmacist || 'Pharmacist'}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {billingQueue.length === 0 && walkinOrders.length === 0 && (
                  <div className="p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10">
                    No bills currently awaiting settlement at Cashier.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ACCOUNTANT & FINANCE CONTROL SUITE */}
          {activeTab === 'accounting' && (
            <AccountingTab
              authFetch={authFetch}
              showToast={showToast}
              currency={curr}
            />
          )}

          {/* SERVICES TARIFF & NON-DRUG SUPPLIES STORE */}
          {activeTab === 'supplies_services' && (
            <SuppliesAndServicesTab
              servicesCatalog={servicesCatalog}
              suppliesCatalog={suppliesCatalog}
              supplyLogs={supplyLogs}
              medicines={medicines}
              currency={curr}
              authFetch={authFetch}
              showToast={showToast}
              onRefresh={fetchServicesAndSupplies}
              onRefreshMedicines={fetchMedicines}
            />
          )}

          {/* HR MODULE & SMART DUTY ROSTER TIMETABLE */}
          {activeTab === 'hr' && (
            <HRAndRosterTab
              authFetch={authFetch}
              showToast={showToast}
              currency={curr}
            />
          )}

          {/* STAFF DIRECTORY */}
          {activeTab === 'staff' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white">Hospital Clinical & Administrative Staff</h3>
                  <p className="text-xs text-slate-500">Assign Doctor/Nurse Specialties, Salary & Personal 4-Digit Terminal PINs</p>
                </div>
                <button
                  onClick={() => {
                    setEditingStaffId(null);
                    setShowAddStaffModal(true);
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl flex items-center space-x-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Add Staff Member</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {staffList.map(s => (
                  <div key={s.id} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm space-y-3 text-xs">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-black text-slate-900 dark:text-white text-sm">{s.name}</h4>
                        <p className="text-blue-600 font-bold">{s.specialty || s.staff_title || s.role}</p>
                        {s.department && <p className="text-[10px] text-slate-400">{s.department}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStaffId(s.id);
                          const normRole = normalizeHospitalRole(s.role);
                          setStaffForm({
                            name: s.name,
                            email: s.email,
                            phone: s.phone || '',
                            role: normRole,
                            staff_title: s.staff_title || '',
                            specialty: s.specialty || 'General Practitioner',
                            department: s.department || '',
                            monthly_salary: s.monthly_salary || 0,
                            password: '',
                            pin_code: '',
                            allowed_departments: getEffectiveVisibleTabs(s)
                          });
                          setShowAddStaffModal(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px]"
                      >
                        Edit / Set PIN
                      </button>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-white/5 space-y-1.5 text-slate-500">
                      <p>Email: <span className="font-mono text-slate-700 dark:text-slate-300">{s.email}</span></p>
                      <p>PIN Status: <strong className={s.has_pin ? 'text-emerald-600' : 'text-rose-500'}>{s.has_pin ? '✓ Active (Unique)' : 'Not Set (Needed for Station Login)'}</strong></p>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {getEffectiveVisibleTabs(s).map(tid => {
                          const mod = HOSPITAL_SIDEBAR_MODULES.find(m => m.id === tid);
                          return (
                            <span key={tid} className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[9px] font-bold">
                              {mod?.label || tid}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HOSPITAL SETTINGS */}
          {activeTab === 'settings' && (
            <div className="max-w-3xl space-y-6">
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm space-y-4 text-xs">
                <h3 className="font-black text-base text-slate-900 dark:text-white">Hospital Facility Profile</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold mb-1">Facility Name</label>
                    <input type="text" value={facilitySettings.name} onChange={e => setFacilitySettings({ ...facilitySettings, name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">MFL Code</label>
                    <input type="text" value={facilitySettings.mfl_code} onChange={e => setFacilitySettings({ ...facilitySettings, mfl_code: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
                  </div>
                </div>
                <button onClick={() => showToast('Hospital settings updated', 'success')} className="px-4 py-2 bg-blue-600 text-white font-bold rounded-xl">
                  Save Settings
                </button>
              </div>
              <div className="p-6 rounded-3xl bg-slate-900 text-white border border-blue-500/20 flex items-center justify-between">
                <div>
                  <h4 className="font-black text-base">Hospital Enterprise Clinical & Pharmacy Suite</h4>
                  <p className="text-xs text-slate-400">Multi-specialty EHR, Pharmacy Shared-PC PIN Flow, HR Roster & Store included.</p>
                </div>
                <button onClick={() => setShowSubscriptionModal(true)} className="px-4 py-2 rounded-xl bg-blue-600 font-bold text-xs">Manage Plan</button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ══ MODALS ════════════════════════════════════════════════════════════════ */}

      {/* MODAL: NEW PATIENT REGISTRATION */}
      {showNewPatientModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-white/10 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-3">
              <h3 className="font-extrabold text-base">New Patient Registration</h3>
              <button onClick={() => setShowNewPatientModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleRegisterPatient} className="space-y-3 text-xs">
              <input type="text" required placeholder="Patient Full Name *" value={newPatientForm.full_name} onChange={e => setNewPatientForm({ ...newPatientForm, full_name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
              <div className="grid grid-cols-2 gap-3">
                <input type="number" required placeholder="Age *" value={newPatientForm.age} onChange={e => setNewPatientForm({ ...newPatientForm, age: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
                <select value={newPatientForm.gender} onChange={e => setNewPatientForm({ ...newPatientForm, gender: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10">
                  <option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option>
                </select>
                <input type="tel" placeholder="Phone Number" value={newPatientForm.phone} onChange={e => setNewPatientForm({ ...newPatientForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
                <select value={newPatientForm.insurance_provider} onChange={e => setNewPatientForm({ ...newPatientForm, insurance_provider: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10">
                  <option value="Cash">Cash / Self-Pay</option><option value="SHA / NHIF">SHA / NHIF</option><option value="Jubilee">Jubilee</option><option value="AAR">AAR</option>
                </select>
              </div>
              <input type="text" placeholder="Allergies (Optional)" value={newPatientForm.allergies} onChange={e => setNewPatientForm({ ...newPatientForm, allergies: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              <div>
                <label className="block font-bold mb-1">Route To Clinic / Specialty</label>
                <select value={newPatientForm.assigned_specialty} onChange={e => setNewPatientForm({ ...newPatientForm, assigned_specialty: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold mb-2">
                  {DOCTOR_SPECIALTIES.map(d => <option key={d.id} value={d.id}>{d.id}</option>)}
                </select>
                <div className="grid grid-cols-3 gap-2">
                  {[{ id: 'doctor', label: '🩺 Doctor Clinic' }, { id: 'triage', label: '🌡️ Nurse Triage' }, { id: 'pharmacy', label: '💊 Pharmacy' }].map(st => (
                    <button key={st.id} type="button" onClick={() => setNewPatientForm({ ...newPatientForm, initial_stage: st.id })} className={`py-2 rounded-xl font-bold border ${newPatientForm.initial_stage === st.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10'}`}>{st.label}</button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button type="button" onClick={() => setShowNewPatientModal(false)} className="px-4 py-2 rounded-xl text-slate-500 font-bold">Cancel</button>
                <button type="submit" disabled={submittingPatient} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold">{submittingPatient ? 'Saving...' : 'Register & Queue →'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: BOOK APPOINTMENT */}
      {showAppointmentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleCreateAppointment} className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-slate-200 dark:border-white/10 space-y-3 text-xs">
            <h3 className="font-black text-base">Book Reserved Patient Appointment</h3>
            <input type="text" required placeholder="Patient Name *" value={appointmentForm.patient_name} onChange={e => setAppointmentForm({ ...appointmentForm, patient_name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
            <input type="tel" placeholder="Phone Number" value={appointmentForm.phone} onChange={e => setAppointmentForm({ ...appointmentForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" required value={appointmentForm.appointment_date} onChange={e => setAppointmentForm({ ...appointmentForm, appointment_date: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              <input type="time" value={appointmentForm.appointment_time} onChange={e => setAppointmentForm({ ...appointmentForm, appointment_time: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
            </div>
            <select value={appointmentForm.specialty} onChange={e => setAppointmentForm({ ...appointmentForm, specialty: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold">
              {DOCTOR_SPECIALTIES.map(d => <option key={d.id} value={d.id}>{d.id}</option>)}
            </select>
            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setShowAppointmentModal(false)} className="px-4 py-2 text-slate-500 font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold">Save Reservation</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: SHARED-PC PHARMACIST PIN PROMPT */}
      {pinActionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleConfirmPharmacistPinSubmit} className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-6 border border-purple-500/30 shadow-2xl space-y-4 text-xs text-center">
            <div className="w-12 h-12 rounded-2xl bg-purple-500/15 text-purple-600 flex items-center justify-center mx-auto">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900 dark:text-white">Enter Your Pharmacist PIN</h3>
              <p className="text-slate-500 mt-1">Stamps this order with your name & timestamp before sending to the Cashier.</p>
            </div>
            <input
              type="password"
              maxLength="4"
              required
              autoFocus
              placeholder="••••"
              value={pharmacistPinInput}
              onChange={e => setPharmacistPinInput(e.target.value)}
              className="w-full py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-purple-500/30 text-center font-mono text-2xl font-black tracking-[0.5em]"
            />
            <div className="flex space-x-2">
              <button type="button" onClick={() => setPinActionModal(null)} className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">Cancel</button>
              <button type="submit" disabled={pinSubmitting} className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold">
                {pinSubmitting ? 'Verifying...' : 'Confirm & Send →'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CASHIER RETURN TO PHARMACIST REASON */}
      {returnReasonModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleConfirmReturnToPharmacist} className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-rose-500/30 space-y-4 text-xs">
            <h3 className="font-black text-base text-rose-600">Return Order {returnReasonModal.ticket} to Pharmacist</h3>
            <p className="text-slate-500">
              This will return the order to <strong>{returnReasonModal.servedBy}</strong> in Hospital Pharmacy. Only <strong>{returnReasonModal.servedBy}</strong> (with their PIN) can edit & resend it.
            </p>
            <textarea
              rows="2"
              placeholder="e.g. Customer only has KSh 400 — please revise quantities or remove second drug"
              value={returnReasonText}
              onChange={e => setReturnReasonText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10"
            />
            <div className="flex justify-end space-x-2">
              <button type="button" onClick={() => setReturnReasonModal(null)} className="px-4 py-2 rounded-xl text-slate-500 font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-rose-600 text-white font-bold">Return to Pharmacist</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: UNLOCK RETURNED ORDER WITH ORIGINAL PHARMACIST PIN (+ ADMIN OVERRIDE) */}
      {unlockOrderModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleUnlockReturnedOrder} className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-6 border border-rose-500/30 space-y-4 text-xs">
            <div className="text-center">
              <Lock className="w-8 h-8 text-rose-500 mx-auto mb-2" />
              <h3 className="font-black text-base">Order Locked to {unlockOrderModal.served_by_name}</h3>
              <p className="text-slate-500 mt-1">Enter {unlockOrderModal.served_by_name}'s 4-digit PIN to revise this returned order.</p>
            </div>
            <input
              type="password"
              maxLength="4"
              required
              autoFocus
              placeholder="••••"
              value={unlockPin}
              onChange={e => setUnlockPin(e.target.value)}
              className="w-full py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-center font-mono text-2xl font-black tracking-[0.5em]"
            />
            <label className="flex items-center space-x-2 text-[11px] font-bold text-amber-600 cursor-pointer">
              <input type="checkbox" checked={unlockAdminOverride} onChange={e => setUnlockAdminOverride(e.target.checked)} />
              <span>Original pharmacist off-shift? Use Hospital Admin Override</span>
            </label>
            {unlockAdminOverride && (
              <input
                type="text"
                required
                placeholder="Reason for Admin emergency override (logged)..."
                value={unlockOverrideReason}
                onChange={e => setUnlockOverrideReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-500/30"
              />
            )}
            <div className="flex space-x-2">
              <button type="button" onClick={() => setUnlockOrderModal(null)} className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">Cancel</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-bold">Unlock & Redo</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: REVISE & RESUBMIT UNLOCKED ORDER */}
      {editingReturnedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl p-6 border border-purple-500/30 space-y-4 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-black text-base">Revise Order {editingReturnedOrder.order.ticket_number}</h3>
              <button onClick={() => setEditingReturnedOrder(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {editingReturnedOrder.items.map((it, idx) => (
                <div key={idx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={it.selected !== false}
                      onChange={() => {
                        const copy = [...editingReturnedOrder.items];
                        copy[idx] = { ...copy[idx], selected: !copy[idx].selected };
                        setEditingReturnedOrder({ ...editingReturnedOrder, items: copy });
                      }}
                    />
                    <span className={it.selected === false ? 'line-through text-slate-400 font-bold' : 'font-bold'}>{it.medicine_name || it.name}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      min="1"
                      value={it.quantity}
                      onChange={e => {
                        const copy = [...editingReturnedOrder.items];
                        copy[idx] = { ...copy[idx], quantity: Math.max(1, Number(e.target.value)) };
                        setEditingReturnedOrder({ ...editingReturnedOrder, items: copy });
                      }}
                      className="w-16 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-center font-bold"
                    />
                    <span className="font-mono font-bold">{curr} {(Number(it.unit_price || 0) * Number(it.quantity || 1)).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-white/5">
              <div className="flex items-center justify-between">
                <span className="font-black text-sm text-purple-600">
                  Quick Total: {curr} {editingReturnedOrder.items.filter(i => i.selected !== false).reduce((s, i) => s + (Number(i.unit_price || 0) * Number(i.quantity || 1)), 0).toLocaleString()}
                </span>
                <button type="button" onClick={handleResubmitReturnedOrder} className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold">
                  Send Quick Revision &rarr;
                </button>
              </div>

              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                  Or open the full Walk-In POS Pharmacy area to swap drugs, pick cheaper brands, or remake the whole order:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoadReturnedOrderIntoPOS(editingReturnedOrder, false)}
                    className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center space-x-1"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Edit Items in Walk-In POS &rarr;</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadReturnedOrderIntoPOS(editingReturnedOrder, true)}
                    className="py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center justify-center space-x-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Remake Fresh Order in POS &rarr;</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CASHIER OPD BILL SETTLEMENT (WITH INSURANCE / SHA COVERAGE SPLIT) */}
      {showBillingModal && selectedVisitForBilling && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-white/10 space-y-4 my-8 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold text-blue-500">{selectedVisitForBilling.opd_number}</span>
                <h3 className="font-extrabold text-base">{selectedVisitForBilling.patient_name}</h3>
              </div>
              <button onClick={() => setShowBillingModal(false)}><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSettleBilling} className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-1.5">
                <div className="flex justify-between"><span>Consultation:</span><strong>{curr} {selectedVisitForBilling.consultation_fee?.toLocaleString()}</strong></div>
                <div className="flex justify-between"><span>Labs / Surgeries / Procedures:</span><strong>{curr} {(selectedVisitForBilling.services_total || 0).toLocaleString()}</strong></div>
                <div className="flex justify-between"><span>Pharmacy Meds:</span><strong>{curr} {selectedVisitForBilling.drug_total?.toLocaleString()}</strong></div>
                <div className="flex justify-between pt-2 border-t border-amber-500/20 font-black text-sm">
                  <span>Gross Total:</span><span>{curr} {selectedVisitForBilling.total_amount?.toLocaleString()}</span>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Insurance / SHA Coverage % ({paymentForm.insurance_coverage_pct}%)</label>
                <div className="flex items-center space-x-2">
                  {[0, 50, 80, 100].map(pct => (
                    <button key={pct} type="button" onClick={() => setPaymentForm({ ...paymentForm, insurance_coverage_pct: pct })} className={`flex-1 py-1.5 rounded-xl font-bold border ${Number(paymentForm.insurance_coverage_pct) === pct ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-200 dark:border-white/10'}`}>{pct}%</button>
                  ))}
                </div>
                <p className="mt-2 font-black text-emerald-600 text-sm">
                  Patient Pays: {curr} {Math.max(0, Math.round((selectedVisitForBilling.total_amount || 0) * (1 - (paymentForm.insurance_coverage_pct || 0) / 100))).toLocaleString()}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {['Cash', 'M-Pesa', 'SHA / NHIF'].map(m => (
                  <button key={m} type="button" onClick={() => setPaymentForm({ ...paymentForm, payment_method: m })} className={`py-2 rounded-xl font-bold border ${paymentForm.payment_method === m ? 'border-amber-500 bg-amber-500/15 text-amber-600' : 'border-slate-200 dark:border-white/10'}`}>{m}</button>
                ))}
              </div>

              {paymentForm.payment_method === 'M-Pesa' && (
                <input type="text" required placeholder="M-Pesa Ref Code (e.g. QKH839210)" value={paymentForm.reference_code} onChange={e => setPaymentForm({ ...paymentForm, reference_code: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-mono uppercase" />
              )}

              {paymentForm.payment_method === 'Cash' && (() => {
                const patientPays = Math.max(0, Math.round((selectedVisitForBilling.total_amount || 0) * (1 - (paymentForm.insurance_coverage_pct || 0) / 100)));
                const tenderedNum = Number(cashTendered || 0);
                const changeDue = tenderedNum > 0 ? tenderedNum - patientPays : 0;
                return (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-600 dark:text-slate-300">Cash Tendered ({curr})</span>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => setCashTendered(String(patientPays))} className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-700 font-bold text-[10px]">Exact</button>
                        <button type="button" onClick={() => setCashTendered(String(Math.ceil(patientPays / 500) * 500))} className="px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-700 font-bold text-[10px]">Round 500</button>
                        <button type="button" onClick={() => setCashTendered(String(Math.ceil(patientPays / 1000) * 1000))} className="px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-700 font-bold text-[10px]">Round 1k</button>
                      </div>
                    </div>
                    <input
                      type="number"
                      placeholder={`Enter cash received (Due: ${curr} ${patientPays.toLocaleString()})`}
                      value={cashTendered}
                      onChange={e => setCashTendered(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 font-bold"
                    />
                    {tenderedNum > 0 && (
                      <div className={`flex justify-between font-black text-xs pt-1 ${changeDue >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        <span>{changeDue >= 0 ? 'Change to Return:' : 'Short By:'}</span>
                        <span>{curr} {Math.abs(changeDue).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                );
              })()}

              <button type="submit" className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black">Confirm Payment & Print Receipt</button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PRINTABLE RECEIPT */}
      {showReceiptModal && receiptData && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-white/10 space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto text-xl">✓</div>
            <div>
              <h3 className="font-black text-base">{facilitySettings.name}</h3>
              <p className="text-xs text-slate-400">Official Payment Receipt &bull; {receiptData.paid_at}</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 text-xs text-left space-y-1.5 font-mono">
              <div className="flex justify-between"><span>Patient / Ticket:</span><strong>{receiptData.patient_name} ({receiptData.opd_number})</strong></div>
              {receiptData.served_by_pharmacist && <div className="flex justify-between"><span>Served By (Rx):</span><span>{receiptData.served_by_pharmacist}</span></div>}
              <div className="flex justify-between"><span>Cashier:</span><span>{receiptData.cashier_name || 'Cashier'}</span></div>
              <div className="flex justify-between"><span>Payment Method:</span><span>{receiptData.payment_method}</span></div>
              {receiptData.insurance_covered_amount > 0 && <div className="flex justify-between text-blue-600"><span>Insurance Covered:</span><span>{curr} {receiptData.insurance_covered_amount?.toLocaleString()}</span></div>}
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-white/10 font-black text-emerald-600 text-sm">
                <span>Total Paid:</span><span>{curr} {(receiptData.patient_paid_amount ?? receiptData.total_amount)?.toLocaleString()}</span>
              </div>
            </div>
            <div className="flex space-x-2">
              <button onClick={() => window.print()} className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 font-bold text-xs flex items-center justify-center space-x-1">
                <Printer className="w-3.5 h-3.5" /><span>Print</span>
              </button>
              <button onClick={() => { setShowReceiptModal(false); setReceiptData(null); }} className="flex-1 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs">Done</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT HOSPITAL STAFF (WITH SPECIALTY + SALARY + PIN) */}
      {showAddStaffModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-white/10 space-y-4 my-8 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-3">
              <h3 className="font-extrabold text-base">{editingStaffId ? 'Edit Staff Profile & PIN' : 'Add Hospital Staff Member'}</h3>
              <button onClick={() => setShowAddStaffModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveStaff} className="space-y-3">
              <input type="text" required placeholder="Full Name (e.g. Dr. Agnes Mutua)" value={staffForm.name} onChange={e => setStaffForm({ ...staffForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold" />
              <div className="grid grid-cols-2 gap-2">
                <input type="email" required disabled={!!editingStaffId} placeholder="Work Email *" value={staffForm.email} onChange={e => setStaffForm({ ...staffForm, email: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-mono" />
                <input type="tel" placeholder="Phone Number" value={staffForm.phone} onChange={e => setStaffForm({ ...staffForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
              </div>

              <div>
                <label className="block font-bold mb-1">Staff Role *</label>
                <select
                  value={staffForm.role}
                  onChange={e => {
                    const matched = HOSPITAL_ROLE_PRESETS.find(p => p.role === e.target.value);
                    const defSpec = e.target.value === 'doctor' ? DOCTOR_SPECIALTIES[0].id : e.target.value === 'nurse' ? NURSE_SPECIALTIES[0].id : matched?.title || '';
                    setStaffForm({
                      ...staffForm,
                      role: e.target.value,
                      staff_title: matched?.title || 'Staff',
                      specialty: defSpec,
                      allowed_departments: getVisibleTabsForRole(e.target.value)
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 font-bold"
                >
                  {HOSPITAL_ROLE_PRESETS.map(p => <option key={p.id} value={p.role}>{p.label}</option>)}
                </select>
              </div>

              {(staffForm.role === 'doctor' || staffForm.role === 'nurse') && (
                <div>
                  <label className="block font-bold mb-1 text-blue-600">
                    {staffForm.role === 'doctor' ? 'Doctor Medical Specialty *' : 'Nursing Specialty / Unit *'}
                  </label>
                  <select
                    value={staffForm.specialty}
                    onChange={e => {
                      const list = staffForm.role === 'doctor' ? DOCTOR_SPECIALTIES : NURSE_SPECIALTIES;
                      const found = list.find(sp => sp.id === e.target.value);
                      setStaffForm({
                        ...staffForm,
                        specialty: e.target.value,
                        department: found?.department || staffForm.department
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-blue-50 dark:bg-slate-800 border border-blue-500/30 font-bold"
                  >
                    {(staffForm.role === 'doctor' ? DOCTOR_SPECIALTIES : NURSE_SPECIALTIES).map(sp => (
                      <option key={sp.id} value={sp.id}>{sp.label}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold mb-1">Monthly Salary</label>
                  <input type="number" placeholder="0" value={staffForm.monthly_salary} onChange={e => setStaffForm({ ...staffForm, monthly_salary: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Password</label>
                  <input type="password" placeholder={editingStaffId ? '(unchanged)' : 'min 6 chars'} value={staffForm.password} onChange={e => setStaffForm({ ...staffForm, password: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10" />
                </div>
                <div>
                  <label className="block font-bold mb-1">4-Digit PIN</label>
                  <input type="password" maxLength="4" placeholder="1234" value={staffForm.pin_code} onChange={e => setStaffForm({ ...staffForm, pin_code: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-center font-mono font-bold" />
                </div>
              </div>

              {staffForm.role !== 'admin' && (
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700 dark:text-slate-200 text-[11px]">
                      Visible Sidebar Modules (Only What They Can See)
                    </label>
                    <span className="text-[10px] text-blue-600 font-bold">
                      {(staffForm.allowed_departments || []).length} selected
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {HOSPITAL_SIDEBAR_MODULES.filter(m => m.id !== 'admin_command').map(mod => {
                      const checked = (staffForm.allowed_departments || []).includes(mod.id);
                      return (
                        <label key={mod.id} className={`flex items-center space-x-1.5 px-2 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                          checked ? 'bg-blue-600/10 border-blue-500/40 text-blue-700 dark:text-blue-300 font-bold' : 'border-slate-200 dark:border-white/5 text-slate-500'
                        }`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const cur = staffForm.allowed_departments || [];
                              const next = cur.includes(mod.id)
                                ? cur.filter(id => id !== mod.id)
                                : [...cur, mod.id];
                              setStaffForm({ ...staffForm, allowed_departments: next });
                            }}
                            className="rounded text-blue-600"
                          />
                          <span className="truncate">{mod.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-2">
                <button type="button" onClick={() => setShowAddStaffModal(false)} className="px-4 py-2 text-slate-500 font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold">{editingStaffId ? 'Update Staff' : 'Create Staff Account →'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: SHARED WORKSTATION STAFF PIN SWITCH */}
      {showOperatorSwitchModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleSwitchOperatorByPin} className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-6 border border-blue-500/30 space-y-4 text-xs text-center">
            <KeyRound className="w-8 h-8 text-blue-600 mx-auto" />
            <div>
              <h3 className="font-black text-base">Switch Staff Station Operator</h3>
              <p className="text-slate-500 mt-1">Enter your personal 4-digit PIN to open your role-focused workspace (or Admin PIN for full view).</p>
            </div>
            <input
              type="password"
              maxLength="4"
              required
              autoFocus
              placeholder="••••"
              value={switchPinInput}
              onChange={e => setSwitchPinInput(e.target.value)}
              className="w-full py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-blue-500/30 text-center font-mono text-2xl font-black tracking-[0.5em]"
            />
            {isAdminPreviewing && (
              <button
                type="button"
                onClick={() => {
                  setActiveOperator(currentUser);
                  setIsAdminPreviewing(false);
                  setShowOperatorSwitchModal(false);
                  showToast(`Returned to Administrator (${currentUser.name})`, 'success');
                }}
                className="w-full py-2 rounded-xl bg-amber-500/15 text-amber-600 font-bold"
              >
                &larr; Exit Preview & Return to Admin ({currentUser.name})
              </button>
            )}
            {isHospitalAdmin && (
              <div className="text-left space-y-1 max-h-32 overflow-y-auto pt-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Admin Quick Role Preview:</p>
                <div className="flex flex-wrap gap-1">
                  {staffList.filter(s => s.id !== activeOperator?.id).slice(0, 6).map(s => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setActiveOperator(s);
                        setIsAdminPreviewing(true);
                        setShowOperatorSwitchModal(false);
                        showToast(`Previewing as ${s.name} (${s.specialty || s.role})`, 'info');
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold"
                    >
                      {s.name} ({s.specialty || s.role})
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="flex space-x-2">
              <button type="button" onClick={() => setShowOperatorSwitchModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">Cancel</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white font-bold">Switch Operator</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: WORKSPACE SWITCHER */}
      {showWorkspaceModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">Switch Active PharmaHub Portal</h3>
              <button onClick={() => setShowWorkspaceModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
              <button onClick={() => { setShowWorkspaceModal(false); handleSwitchAccountType('solo'); }} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-left hover:border-emerald-500">
                <div className="text-lg mb-1">💊</div><h4 className="font-bold">Solo Pharmacy</h4>
              </button>
              <button onClick={() => { setShowWorkspaceModal(false); handleSwitchAccountType('organization'); }} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-left hover:border-cyan-500">
                <div className="text-lg mb-1">🏢</div><h4 className="font-bold">Enterprise Hub</h4>
              </button>
              <button onClick={() => { setShowWorkspaceModal(false); handleSwitchAccountType('wholesale'); }} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-left hover:border-amber-500">
                <div className="text-lg mb-1">🏭</div><h4 className="font-bold">Wholesale Hub</h4>
              </button>
              <button onClick={() => setShowWorkspaceModal(false)} className="p-4 rounded-2xl border-2 border-blue-500 bg-blue-500/10 text-left">
                <div className="text-lg mb-1">🏥</div><h4 className="font-bold text-blue-500">Hospital Hub</h4>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
