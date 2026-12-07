// ── HOSPITAL MANAGEMENT SYSTEM (HMS) MODULAR API ROUTES ──────────────────────

const DEFAULT_HOSPITAL_SERVICES = [
  { service_name: 'General OPD Consultation (MO)', category: 'Consultation', specialty_tag: 'General Practitioner', price: 500, description: 'Standard general doctor outpatient consultation' },
  { service_name: 'Specialist Consultation (Cardio/Peds/OBGYN/Surg)', category: 'Consultation', specialty_tag: 'Specialist', price: 1500, description: 'Specialist physician or surgeon consultation' },
  { service_name: 'Emergency / Casualty Triage & Stabilization', category: 'Consultation', specialty_tag: 'Emergency Medicine', price: 1000, description: 'Acute ER triage & emergency physician evaluation' },
  { service_name: 'Full Blood Count (CBC)', category: 'Lab Test', specialty_tag: 'All', price: 800, description: 'Complete hematology panel' },
  { service_name: 'Malaria Rapid Diagnostic / Blood Slide', category: 'Lab Test', specialty_tag: 'All', price: 350, description: 'Malaria antigen & microscopy test' },
  { service_name: 'Urinalysis & Microscopy', category: 'Lab Test', specialty_tag: 'All', price: 400, description: 'Dipstick and urine sediment exam' },
  { service_name: 'Random / Fasting Blood Sugar', category: 'Lab Test', specialty_tag: 'All', price: 300, description: 'Glucometer / venous glucose' },
  { service_name: 'Lipid Profile & Troponin I (Cardiac Panel)', category: 'Lab Test', specialty_tag: 'Cardiologist', price: 2500, description: 'Cholesterol + acute cardiac troponin' },
  { service_name: '12-Lead ECG Recording & Interpretation', category: 'Imaging', specialty_tag: 'Cardiologist', price: 1200, description: 'Electrocardiogram tracing' },
  { service_name: 'Echocardiogram (Echo)', category: 'Imaging', specialty_tag: 'Cardiologist', price: 4500, description: 'Transthoracic cardiac ultrasound' },
  { service_name: 'Chest X-Ray (PA/Lateral)', category: 'Imaging', specialty_tag: 'All', price: 1500, description: 'Digital radiography' },
  { service_name: 'Obstetric / Abdominal Ultrasound', category: 'Imaging', specialty_tag: 'OB/GYN', price: 2000, description: 'Diagnostic ultrasound scan' },
  { service_name: 'IV Cannulation & Fluid Administration', category: 'Nursing Procedure', specialty_tag: 'All', price: 600, description: 'IV line insertion and infusion setup' },
  { service_name: 'Sterile Wound Dressing & Cleaning', category: 'Nursing Procedure', specialty_tag: 'All', price: 500, description: 'Antiseptic wound dressing change' },
  { service_name: 'Nebulization Session', category: 'Nursing Procedure', specialty_tag: 'All', price: 400, description: 'Bronchodilator nebulizer therapy' },
  { service_name: 'Minor Surgery / Suturing / Incision & Drainage', category: 'Surgery', specialty_tag: 'General Surgeon', price: 3500, description: 'Local anaesthesia minor theatre procedure' },
  { service_name: 'Major Theatre Surgery Package', category: 'Surgery', specialty_tag: 'General Surgeon', price: 25000, description: 'Operating theatre, anaesthesia & surgical team' },
  { service_name: 'Normal Delivery / Maternity Package', category: 'Surgery', specialty_tag: 'OB/GYN', price: 10000, description: 'Labour ward delivery and immediate postnatal care' },
  { service_name: 'Dental Tooth Extraction', category: 'Surgery', specialty_tag: 'Dentist', price: 1500, description: 'Simple tooth extraction under local anaesthesia' },
  { service_name: 'General Ward Admission (Per Day)', category: 'Ward Bed', specialty_tag: 'All', price: 2500, description: 'Daily inpatient ward bed & nursing care' },
  { service_name: 'ICU Critical Care Bed (Per Day)', category: 'Ward Bed', specialty_tag: 'ICU', price: 12000, description: '1:1 intensive care monitoring & ventilator bed' }
];

const DEFAULT_HOSPITAL_SUPPLIES = [
  { item_name: 'Facial Tissues & Couch Roll', category: 'Consumable', unit: 'pack', quantity: 60, min_alert_level: 15, unit_cost: 180, location: 'Central Store', sterilization_status: 'N/A' },
  { item_name: 'Absorbent Cotton Wool (500g)', category: 'Consumable', unit: 'roll', quantity: 35, min_alert_level: 10, unit_cost: 350, location: 'Triage & OPD Store', sterilization_status: 'N/A' },
  { item_name: 'Latex Examination Gloves (Box of 100)', category: 'PPE & Hygiene', unit: 'box', quantity: 40, min_alert_level: 10, unit_cost: 650, location: 'Central Store', sterilization_status: 'N/A' },
  { item_name: 'Sterile Surgical Gloves (Size 7.5)', category: 'Sterile Pack', unit: 'pair', quantity: 50, min_alert_level: 15, unit_cost: 120, location: 'Theatre Store', sterilization_status: 'Sterile' },
  { item_name: 'Disposable Syringes 5ml + Needle', category: 'Consumable', unit: 'box', quantity: 25, min_alert_level: 8, unit_cost: 800, location: 'Injection & Ward Store', sterilization_status: 'Sterile' },
  { item_name: 'IV Cannula 20G (Pink)', category: 'Consumable', unit: 'piece', quantity: 100, min_alert_level: 25, unit_cost: 65, location: 'ER & Ward Store', sterilization_status: 'Sterile' },
  { item_name: 'Sterile Gauze Swabs (Pack of 100)', category: 'Consumable', unit: 'pack', quantity: 30, min_alert_level: 10, unit_cost: 420, location: 'Dressing Room', sterilization_status: 'Sterile' },
  { item_name: 'Surgical Scalpel Blades #15', category: 'Surgical Tool', unit: 'box', quantity: 12, min_alert_level: 4, unit_cost: 900, location: 'Operating Theatre', sterilization_status: 'Sterile' },
  { item_name: 'Absorbable Sutures (Vicryl 2-0)', category: 'Consumable', unit: 'pack', quantity: 24, min_alert_level: 6, unit_cost: 450, location: 'Operating Theatre', sterilization_status: 'Sterile' },
  { item_name: 'Minor Surgery Instrument Set (Forceps, Scissors, Needle Holder)', category: 'Surgical Tool', unit: 'set', quantity: 8, min_alert_level: 3, unit_cost: 6500, location: 'Autoclave / Theatre', sterilization_status: 'Sterile' },
  { item_name: 'Medical Oxygen Cylinder (10L)', category: 'Oxygen & Gases', unit: 'cylinder', quantity: 6, min_alert_level: 2, unit_cost: 4500, location: 'ICU & Casualty', sterilization_status: 'N/A' },
  { item_name: '3-Ply Surgical Face Masks (Box of 50)', category: 'PPE & Hygiene', unit: 'box', quantity: 45, min_alert_level: 10, unit_cost: 350, location: 'Central Store', sterilization_status: 'N/A' },
  { item_name: 'Alcohol Hand Sanitizer (500ml)', category: 'PPE & Hygiene', unit: 'bottle', quantity: 28, min_alert_level: 8, unit_cost: 400, location: 'OPD & Wards', sterilization_status: 'N/A' }
];

export function registerHospitalRoutes(app, { db, getAuthUser }) {
  // Helper: ensure hospital defaults (service tariff + non-drug supplies) exist for an org
  function ensureHospitalDefaults(orgId) {
    try {
      const svcCount = db.prepare('SELECT COUNT(*) as cnt FROM hospital_services_catalog WHERE organization_id = ?').get(orgId)?.cnt || 0;
      if (svcCount === 0) {
        const insSvc = db.prepare(`
          INSERT INTO hospital_services_catalog (organization_id, service_name, category, specialty_tag, price, description)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const s of DEFAULT_HOSPITAL_SERVICES) {
          insSvc.run(orgId, s.service_name, s.category, s.specialty_tag, s.price, s.description);
        }
      }
      const supCount = db.prepare('SELECT COUNT(*) as cnt FROM hospital_supplies WHERE organization_id = ?').get(orgId)?.cnt || 0;
      if (supCount === 0) {
        const insSup = db.prepare(`
          INSERT INTO hospital_supplies (organization_id, item_name, category, unit, quantity, min_alert_level, unit_cost, location, sterilization_status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const item of DEFAULT_HOSPITAL_SUPPLIES) {
          insSup.run(orgId, item.item_name, item.category, item.unit, item.quantity, item.min_alert_level, item.unit_cost, item.location, item.sterilization_status);
        }
      }
    } catch (e) {
      console.warn('ensureHospitalDefaults warning:', e.message);
    }
  }

  // Helper: lookup staff member in org by 4-digit PIN
  function findStaffByPin(orgId, pin) {
    if (!pin || !String(pin).trim()) return null;
    const cleanPin = String(pin).trim();
    return db.prepare(`
      SELECT id, name, email, role, staff_title, specialty, department, pin_code, is_active
      FROM users
      WHERE (organization_id = ? OR id = ?) AND pin_code = ? AND is_active != 0
      LIMIT 1
    `).get(orgId, orgId, cleanPin);
  }

  // Helper: deduct medicine stock FEFO & log sale row when Walk-in / Hospital Pharmacy order is paid
  function recordPharmacySaleAndDeductStock(orgId, { customer_name, customer_phone, payment_method, prescribing_doctor, prescription_number, items }) {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    const receiptNumber = `REC-${today}-${rand}`;
    const subtotal = items.reduce((s, it) => s + Number(it.total_price || (Number(it.unit_price || 0) * Number(it.quantity || 1))), 0);
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const saleRes = db.prepare(`
      INSERT INTO sales (
        receipt_number, customer_name, customer_phone, payment_method,
        prescribing_doctor, prescription_number, subtotal, discount, tax, total, created_at, user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)
    `).run(
      receiptNumber,
      customer_name || 'Walk-in Customer',
      customer_phone || '',
      (payment_method || 'cash').toLowerCase(),
      prescribing_doctor || '',
      prescription_number || '',
      subtotal,
      subtotal,
      nowStr,
      orgId
    );
    const saleId = saleRes.lastInsertRowid;

    const insertItemStmt = db.prepare(`
      INSERT INTO sale_items (
        sale_id, medicine_id, batch_id, unit_type, quantity, unit_price, total_price, dosage_instruction
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateBatchStmt = db.prepare('UPDATE batches SET packs_available = ?, loose_units_available = ? WHERE id = ?');

    for (const item of items) {
      const medId = item.medicine_id || item.drug_id || null;
      let primaryBatchId = null;

      if (medId) {
        const med = db.prepare('SELECT id, units_per_pack, units_per_strip FROM medicines WHERE id = ?').get(medId);
        if (med) {
          const batches = db.prepare(`
            SELECT * FROM batches
            WHERE medicine_id = ? AND status = 'active' AND (packs_available > 0 OR loose_units_available > 0) AND (user_id = ? OR user_id = -1)
            ORDER BY expiry_date ASC
          `).all(med.id, orgId);

          const unitsPerPack = med.units_per_pack || 100;
          const unitsPerStrip = med.units_per_strip || 10;
          const unitType = item.unit_type || 'unit';
          const qty = Number(item.quantity || 1);
          let unitsNeeded = unitType === 'pack' ? qty * unitsPerPack : unitType === 'strip' ? qty * unitsPerStrip : qty;

          for (const b of batches) {
            if (unitsNeeded <= 0) break;
            if (!primaryBatchId) primaryBatchId = b.id;
            const totalBatchUnits = (b.packs_available * unitsPerPack) + b.loose_units_available;
            if (totalBatchUnits <= 0) continue;
            const deductUnits = Math.min(unitsNeeded, totalBatchUnits);
            const remaining = totalBatchUnits - deductUnits;
            unitsNeeded -= deductUnits;
            updateBatchStmt.run(Math.floor(remaining / unitsPerPack), remaining % unitsPerPack, b.id);
          }

          insertItemStmt.run(
            saleId,
            med.id,
            primaryBatchId,
            item.unit_type || 'unit',
            Number(item.quantity || 1),
            Number(item.unit_price || 0),
            Number(item.total_price || (Number(item.unit_price || 0) * Number(item.quantity || 1))),
            item.dosage || item.instructions || ''
          );
        }
      }
    }
    return { saleId, receiptNumber };
  }

  // Helper: attach a tariff service charge to a visit
  function addVisitCharge(orgId, visitId, patientId, { service_id, service_name, category, quantity = 1, unit_price = 0, ordered_by = 'Staff' }) {
    const qty = Math.max(1, Number(quantity || 1));
    const unitP = Number(unit_price || 0);
    db.prepare(`
      INSERT INTO hospital_visit_charges (
        organization_id, visit_id, patient_id, service_id, service_name, category, quantity, unit_price, total_price, ordered_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(orgId, visitId, patientId, service_id || null, service_name, category || 'Service', qty, unitP, qty * unitP, ordered_by);
  }

  // ── 1. PATIENTS ─────────────────────────────────────────────────────────────
  app.get('/api/hospital/patients', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      ensureHospitalDefaults(orgId);
      const search = req.query.q ? req.query.q.trim() : '';

      let query = 'SELECT * FROM hospital_patients WHERE (organization_id = ? OR organization_id = 1)';
      const params = [orgId];

      if (search) {
        query += ' AND (full_name LIKE ? OR opd_number LIKE ? OR phone LIKE ? OR national_id LIKE ?)';
        params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
      }

      query += ' ORDER BY created_at DESC LIMIT 80';
      const patients = db.prepare(query).all(...params);
      res.json({ patients });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/patients', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      ensureHospitalDefaults(orgId);
      const {
        full_name, age, gender, phone, national_id, address,
        emergency_contact, insurance_provider, insurance_policy_no,
        blood_group, allergies
      } = req.body;

      if (!full_name || !full_name.trim()) {
        return res.status(400).json({ error: 'Patient full name is required' });
      }

      const countRow = db.prepare('SELECT COUNT(*) as cnt FROM hospital_patients WHERE organization_id = ?').get(orgId);
      const opdNumber = `HOSP-${new Date().getFullYear()}-${String((countRow?.cnt || 0) + 1).padStart(4, '0')}`;

      const result = db.prepare(`
        INSERT INTO hospital_patients (
          organization_id, opd_number, full_name, age, gender, phone,
          national_id, address, emergency_contact, insurance_provider,
          insurance_policy_no, blood_group, allergies
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        orgId, opdNumber, full_name.trim(), age ? Number(age) : null,
        gender || 'Other', phone || '', national_id || '', address || '',
        emergency_contact || '', insurance_provider || 'Cash',
        insurance_policy_no || '', blood_group || '', allergies || ''
      );

      const newPatient = db.prepare('SELECT * FROM hospital_patients WHERE id = ?').get(result.lastInsertRowid);
      res.status(201).json({ message: 'Patient registered successfully', patient: newPatient });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 2. APPOINTMENTS / RESERVATIONS ──────────────────────────────────────────
  app.get('/api/hospital/appointments', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const appointments = db.prepare(`
        SELECT * FROM hospital_appointments
        WHERE organization_id = ? OR organization_id = 1
        ORDER BY appointment_date ASC, appointment_time ASC
      `).all(orgId);
      res.json({ appointments });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/appointments', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { patient_id, patient_name, phone, department, doctor_name, specialty, appointment_date, appointment_time, reason } = req.body;
      if (!patient_name || !appointment_date) {
        return res.status(400).json({ error: 'Patient name and appointment date are required' });
      }
      const resIns = db.prepare(`
        INSERT INTO hospital_appointments (
          organization_id, patient_id, patient_name, phone, department, doctor_name, specialty, appointment_date, appointment_time, reason, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'reserved')
      `).run(orgId, patient_id || null, patient_name.trim(), phone || '', department || 'OPD', doctor_name || '', specialty || 'General Practitioner', appointment_date, appointment_time || '09:00', reason || '');
      res.status(201).json({ success: true, id: resIns.lastInsertRowid });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/hospital/appointments/:id', (req, res) => {
    try {
      const { status } = req.body;
      db.prepare('UPDATE hospital_appointments SET status = ? WHERE id = ?').run(status || 'checked_in', req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 3. QUEUE & VISITS ───────────────────────────────────────────────────────
  app.get('/api/hospital/queue', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const stage = req.query.stage;

      let sql = `
        SELECT v.*, p.full_name as patient_name, p.opd_number, p.age, p.gender, p.phone,
               p.insurance_provider, p.blood_group, p.allergies
        FROM hospital_visits v
        JOIN hospital_patients p ON v.patient_id = p.id
        WHERE (v.organization_id = ? OR v.organization_id = 1) AND v.status != 'discharged'
      `;
      const params = [orgId];
      if (stage) {
        sql += ' AND v.stage = ?';
        params.push(stage);
      }
      sql += ` ORDER BY 
        CASE v.triage_priority WHEN 'emergency' THEN 1 WHEN 'critical' THEN 1 WHEN 'urgent' THEN 2 ELSE 3 END ASC,
        v.visit_date DESC`;

      const visits = db.prepare(sql).all(...params);
      res.json({ queue: visits });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/visits', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      ensureHospitalDefaults(orgId);
      const {
        patient_id, initial_stage = 'doctor', priority = 'normal',
        assigned_doctor, assigned_specialty = 'General Practitioner',
        consultation_service_id, consultation_fee, ward_bed
      } = req.body;

      if (!patient_id) return res.status(400).json({ error: 'patient_id is required' });

      const result = db.prepare(`
        INSERT INTO hospital_visits (
          organization_id, patient_id, stage, triage_priority, assigned_doctor, assigned_specialty, ward_bed
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(orgId, patient_id, initial_stage, priority, assigned_doctor || null, assigned_specialty || 'General Practitioner', ward_bed || null);

      const visitId = result.lastInsertRowid;

      // Auto-add Consultation fee from Hospital Service Pricing Tariff (except direct pharmacy-only walk-in referral)
      if (initial_stage !== 'pharmacy') {
        let svc = null;
        if (consultation_service_id) {
          svc = db.prepare('SELECT * FROM hospital_services_catalog WHERE id = ?').get(consultation_service_id);
        } else {
          const isSpec = assigned_specialty && assigned_specialty !== 'General Practitioner' && assigned_specialty !== 'General Practice';
          svc = db.prepare(`
            SELECT * FROM hospital_services_catalog
            WHERE (organization_id = ? OR organization_id = 1) AND category = 'Consultation' AND is_active = 1
              AND (specialty_tag = ? OR specialty_tag = ?)
            ORDER BY id ASC LIMIT 1
          `).get(orgId, assigned_specialty || 'General Practitioner', isSpec ? 'Specialist' : 'General Practitioner');
        }
        const fee = consultation_fee !== undefined ? Number(consultation_fee) : Number(svc?.price || 500);
        const svcName = svc?.service_name || `${assigned_specialty || 'General OPD'} Consultation`;
        addVisitCharge(orgId, visitId, patient_id, {
          service_id: svc?.id || null,
          service_name: svcName,
          category: 'Consultation',
          quantity: 1,
          unit_price: fee,
          ordered_by: user?.name || 'OPD Reception'
        });
      } else {
        // Direct-to-Pharmacy referral prescription
        const prescRes = db.prepare(`
          INSERT INTO hospital_prescriptions (
            organization_id, visit_id, patient_id, prescribing_doctor
          ) VALUES (?, ?, ?, ?)
        `).run(orgId, visitId, patient_id, 'OPD Reception Direct');

        db.prepare(`
          INSERT INTO hospital_prescription_items (
            prescription_id, medicine_id, medicine_name, dosage,
            frequency, duration_days, quantity, instructions
          ) VALUES (?, NULL, 'Direct Pharmacy Consultation / Refill', 'As requested', 'As directed', 1, 1, 'Patient routed directly from Reception OPD')
        `).run(prescRes.lastInsertRowid);
      }

      const newVisit = db.prepare(`
        SELECT v.*, p.full_name as patient_name, p.opd_number, p.age, p.gender, p.phone
        FROM hospital_visits v
        JOIN hospital_patients p ON v.patient_id = p.id
        WHERE v.id = ?
      `).get(visitId);

      res.status(201).json({ message: 'Patient queued', visit: newVisit });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 4. NURSING TRIAGE & SPECIALTY CARE (Triage / Ward / ICU / Theatre / ER) ─
  app.put('/api/hospital/visits/:id/triage', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const visitId = req.params.id;
      const {
        bp_systolic, bp_diastolic, pulse_rate, temperature,
        weight_kg, spo2, blood_sugar, triage_priority,
        triage_notes, next_stage = 'doctor', assigned_doctor, assigned_specialty,
        ward_bed, nursing_care_json, ordered_services = [], supplies_used = []
      } = req.body;

      db.prepare(`
        UPDATE hospital_visits
        SET bp_systolic = ?, bp_diastolic = ?, pulse_rate = ?, temperature = ?,
            weight_kg = ?, spo2 = ?, blood_sugar = ?, triage_priority = ?,
            triage_notes = ?, stage = ?, assigned_doctor = coalesce(?, assigned_doctor),
            assigned_specialty = coalesce(?, assigned_specialty),
            ward_bed = coalesce(?, ward_bed),
            nursing_care_json = coalesce(?, nursing_care_json)
        WHERE id = ?
      `).run(
        bp_systolic ? Number(bp_systolic) : null,
        bp_diastolic ? Number(bp_diastolic) : null,
        pulse_rate ? Number(pulse_rate) : null,
        temperature ? Number(temperature) : null,
        weight_kg ? Number(weight_kg) : null,
        spo2 ? Number(spo2) : null,
        blood_sugar ? Number(blood_sugar) : null,
        triage_priority || 'normal',
        triage_notes || '',
        next_stage,
        assigned_doctor || null,
        assigned_specialty || null,
        ward_bed || null,
        nursing_care_json ? (typeof nursing_care_json === 'string' ? nursing_care_json : JSON.stringify(nursing_care_json)) : null,
        visitId
      );

      const visit = db.prepare('SELECT patient_id FROM hospital_visits WHERE id = ?').get(visitId);
      if (visit) {
        if (Array.isArray(ordered_services)) {
          for (const svc of ordered_services) {
            addVisitCharge(orgId, visitId, visit.patient_id, {
              service_id: svc.id || svc.service_id,
              service_name: svc.service_name,
              category: svc.category || 'Nursing Procedure',
              quantity: svc.quantity || 1,
              unit_price: svc.price || svc.unit_price || 0,
              ordered_by: user?.name || 'Nurse Station'
            });
          }
        }
        if (Array.isArray(supplies_used)) {
          for (const su of supplies_used) {
            const qtyUsed = Math.max(1, Number(su.quantity || 1));
            const supRow = db.prepare('SELECT * FROM hospital_supplies WHERE id = ?').get(su.supply_id);
            if (supRow) {
              db.prepare('UPDATE hospital_supplies SET quantity = MAX(0, quantity - ?), updated_at = datetime("now") WHERE id = ?').run(qtyUsed, supRow.id);
              db.prepare(`
                INSERT INTO hospital_supply_logs (organization_id, supply_id, item_name, action, quantity_change, target_department, staff_name, notes)
                VALUES (?, ?, ?, 'issue_department', ?, ?, ?, ?)
              `).run(orgId, supRow.id, supRow.item_name, -qtyUsed, su.department || 'Nursing Station', user?.name || 'Nurse', `Used for visit #${visitId}`);
            }
          }
        }
      }

      res.json({ message: 'Vitals & nursing triage saved successfully' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/hospital/visits/:id/nursing-care', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const visitId = req.params.id;
      const {
        nursing_care_json, ward_bed, next_stage,
        ordered_services = [], supplies_used = [],
        bp_systolic, bp_diastolic, pulse_rate, temperature, spo2, blood_sugar
      } = req.body;

      db.prepare(`
        UPDATE hospital_visits
        SET nursing_care_json = ?,
            ward_bed = coalesce(?, ward_bed),
            stage = coalesce(?, stage),
            bp_systolic = coalesce(?, bp_systolic),
            bp_diastolic = coalesce(?, bp_diastolic),
            pulse_rate = coalesce(?, pulse_rate),
            temperature = coalesce(?, temperature),
            spo2 = coalesce(?, spo2),
            blood_sugar = coalesce(?, blood_sugar)
        WHERE id = ?
      `).run(
        typeof nursing_care_json === 'string' ? nursing_care_json : JSON.stringify(nursing_care_json || {}),
        ward_bed || null,
        next_stage || null,
        bp_systolic ? Number(bp_systolic) : null,
        bp_diastolic ? Number(bp_diastolic) : null,
        pulse_rate ? Number(pulse_rate) : null,
        temperature ? Number(temperature) : null,
        spo2 ? Number(spo2) : null,
        blood_sugar ? Number(blood_sugar) : null,
        visitId
      );

      const visit = db.prepare('SELECT patient_id FROM hospital_visits WHERE id = ?').get(visitId);
      if (visit) {
        if (Array.isArray(ordered_services)) {
          for (const svc of ordered_services) {
            addVisitCharge(orgId, visitId, visit.patient_id, {
              service_id: svc.id || svc.service_id,
              service_name: svc.service_name,
              category: svc.category || 'Nursing Procedure',
              quantity: svc.quantity || 1,
              unit_price: svc.price || svc.unit_price || 0,
              ordered_by: user?.name || 'Ward/Specialty Nurse'
            });
          }
        }
        if (Array.isArray(supplies_used)) {
          for (const su of supplies_used) {
            const qtyUsed = Math.max(1, Number(su.quantity || 1));
            const supRow = db.prepare('SELECT * FROM hospital_supplies WHERE id = ?').get(su.supply_id);
            if (supRow) {
              db.prepare('UPDATE hospital_supplies SET quantity = MAX(0, quantity - ?), updated_at = datetime("now") WHERE id = ?').run(qtyUsed, supRow.id);
              db.prepare(`
                INSERT INTO hospital_supply_logs (organization_id, supply_id, item_name, action, quantity_change, target_department, staff_name, notes)
                VALUES (?, ?, ?, 'issue_department', ?, ?, ?, ?)
              `).run(orgId, supRow.id, supRow.item_name, -qtyUsed, su.department || 'Ward/Theatre', user?.name || 'Nurse', `Clinical care visit #${visitId}`);
            }
          }
        }
      }

      res.json({ success: true, message: 'Nursing clinical chart & consumables logged' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 5. DOCTOR SPECIALTY CONSULTATION & SERVICE/LAB/SURGERY ORDERS ───────────
  app.put('/api/hospital/visits/:id/consultation', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const visitId = req.params.id;
      const {
        doctor_notes, diagnosis, next_stage = 'pharmacy',
        assigned_specialty, clinical_assessment_json, ward_bed,
        ordered_services = []
      } = req.body;

      db.prepare(`
        UPDATE hospital_visits
        SET doctor_notes = ?, diagnosis = ?, stage = ?,
            assigned_doctor = coalesce(?, assigned_doctor),
            assigned_specialty = coalesce(?, assigned_specialty),
            clinical_assessment_json = coalesce(?, clinical_assessment_json),
            ward_bed = coalesce(?, ward_bed)
        WHERE id = ?
      `).run(
        doctor_notes || '',
        diagnosis || '',
        next_stage,
        user?.name || 'Dr. On Duty',
        assigned_specialty || null,
        clinical_assessment_json ? (typeof clinical_assessment_json === 'string' ? clinical_assessment_json : JSON.stringify(clinical_assessment_json)) : null,
        ward_bed || null,
        visitId
      );

      const visit = db.prepare('SELECT patient_id FROM hospital_visits WHERE id = ?').get(visitId);
      if (visit && Array.isArray(ordered_services)) {
        for (const svc of ordered_services) {
          addVisitCharge(orgId, visitId, visit.patient_id, {
            service_id: svc.id || svc.service_id,
            service_name: svc.service_name,
            category: svc.category || 'Service',
            quantity: svc.quantity || 1,
            unit_price: svc.price || svc.unit_price || 0,
            ordered_by: user?.name || 'Doctor'
          });

          if (svc.category === 'Lab Test' || svc.category === 'Imaging') {
            db.prepare(`
              INSERT INTO hospital_lab_orders (
                organization_id, visit_id, patient_id, test_name, clinical_indication, ordered_by
              ) VALUES (?, ?, ?, ?, ?, ?)
            `).run(orgId, visitId, visit.patient_id, svc.service_name, diagnosis || 'Clinical workup', user?.name || 'Doctor');
          }
        }
      }

      res.json({ message: 'Doctor consultation & ordered services saved' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 6. ELECTRONIC PRESCRIPTIONS & SHARED-PC PHARMACIST PIN + RETURNS ────────
  app.post('/api/hospital/prescriptions', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      let { visit_id, patient_id, items, prescribing_doctor } = req.body;

      if (!visit_id || !patient_id) {
        return res.status(400).json({ error: 'visit_id and patient_id are required' });
      }

      if (!Array.isArray(items) || items.length === 0) {
        items = [{
          medicine_name: 'Pharmacist Medication Review / Consultation',
          dosage: 'As evaluated',
          frequency: 'As directed',
          duration_days: 1,
          quantity: 1,
          instructions: 'Pharmacist to review patient symptoms, discuss options and dispense'
        }];
      }

      const prescRes = db.prepare(`
        INSERT INTO hospital_prescriptions (
          organization_id, visit_id, patient_id, prescribing_doctor
        ) VALUES (?, ?, ?, ?)
      `).run(orgId, visit_id, patient_id, prescribing_doctor || user?.name || 'Dr. On Duty');

      const prescriptionId = prescRes.lastInsertRowid;

      const itemStmt = db.prepare(`
        INSERT INTO hospital_prescription_items (
          prescription_id, medicine_id, medicine_name, dosage,
          frequency, duration_days, quantity, instructions
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const it of items) {
        itemStmt.run(
          prescriptionId,
          it.medicine_id || null,
          it.medicine_name || it.medication_name || 'Generic Medicine',
          it.dosage || '1 tab',
          it.frequency || 'TID (3x daily)',
          it.duration_days ? Number(it.duration_days) : 5,
          it.quantity ? Number(it.quantity) : 1,
          it.instructions || ''
        );
      }

      db.prepare('UPDATE hospital_visits SET stage = "pharmacy" WHERE id = ?').run(visit_id);

      res.status(201).json({
        message: 'Prescription transmitted to Hospital Pharmacy POS in real time',
        prescription_id: prescriptionId
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/hospital/prescriptions/pending', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;

      const prescriptions = db.prepare(`
        SELECT pr.*, pr.prescribing_doctor as doctor_name,
               p.full_name as patient_name, p.opd_number, p.age, p.gender, p.phone,
               p.insurance_provider, v.diagnosis, v.doctor_notes, v.assigned_specialty
        FROM hospital_prescriptions pr
        JOIN hospital_patients p ON pr.patient_id = p.id
        JOIN hospital_visits v ON pr.visit_id = v.id
        WHERE (pr.organization_id = ? OR pr.organization_id = 1) AND pr.status = 'pending'
        ORDER BY pr.created_at DESC
      `).all(orgId);

      const getItems = db.prepare(`
        SELECT pi.*, pi.medicine_name as medication_name,
               m.pack_price, m.unit_price, m.units_per_pack, m.total_packs, m.stock_boxes,
               m.brand_name, m.strength
        FROM hospital_prescription_items pi
        LEFT JOIN medicines m ON pi.medicine_id = m.id
        WHERE pi.prescription_id = ?
      `);

      res.json({
        prescriptions: prescriptions.map(p => ({ ...p, items: getItems.all(p.id) }))
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Dispense prescription -> requires Pharmacist PIN attribution & creates Cashier pharmacy order
  app.put('/api/hospital/prescriptions/:id/dispense', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const prescId = req.params.id;
      const { items, pin_code } = req.body || {};

      let staffMember = null;
      if (pin_code) {
        staffMember = findStaffByPin(orgId, pin_code);
        if (!staffMember) {
          return res.status(401).json({ error: 'Invalid Pharmacist PIN code. Please check your 4-digit staff PIN.' });
        }
      } else {
        staffMember = user;
      }

      const presc = db.prepare(`
        SELECT pr.*, p.full_name as patient_name, p.phone as patient_phone, p.opd_number
        FROM hospital_prescriptions pr
        LEFT JOIN hospital_patients p ON pr.patient_id = p.id
        WHERE pr.id = ?
      `).get(prescId);
      if (!presc) return res.status(404).json({ error: 'Prescription not found' });

      const ticketNo = presc.ticket_number || `RX-${String(prescId).padStart(4, '0')}`;

      db.prepare(`
        UPDATE hospital_prescriptions
        SET status = 'dispensed', dispensed_at = datetime('now'),
            served_by_staff_id = ?, served_by_name = ?, ticket_number = ?
        WHERE id = ?
      `).run(staffMember?.id || user?.id || 1, staffMember?.name || user?.name || 'Pharmacist', ticketNo, prescId);

      let finalItems = [];
      if (Array.isArray(items) && items.length > 0) {
        db.prepare('DELETE FROM hospital_prescription_items WHERE prescription_id = ?').run(prescId);
        const insStmt = db.prepare(`
          INSERT INTO hospital_prescription_items (
            prescription_id, medicine_id, medicine_name, dosage,
            frequency, duration_days, quantity, instructions, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'dispensed')
        `);
        for (const it of items) {
          const qty = it.quantity ? Number(it.quantity) : 1;
          const unitP = Number(it.unit_price || 50);
          insStmt.run(
            prescId,
            it.medicine_id || null,
            it.medicine_name || it.medication_name || 'Dispensed Medicine',
            it.dosage || 'As directed',
            it.frequency || 'As directed',
            it.duration_days ? Number(it.duration_days) : 5,
            qty,
            it.instructions || '',
            'dispensed'
          );
          finalItems.push({ ...it, quantity: qty, unit_price: unitP, total_price: qty * unitP });
        }
      } else {
        db.prepare('UPDATE hospital_prescription_items SET status = "dispensed" WHERE prescription_id = ?').run(prescId);
        const existingItems = db.prepare('SELECT * FROM hospital_prescription_items WHERE prescription_id = ?').all(prescId);
        finalItems = existingItems.map(it => ({ ...it, unit_price: 50, total_price: 50 * (it.quantity || 1) }));
      }

      const medTotal = finalItems.reduce((s, it) => s + Number(it.total_price || (Number(it.unit_price || 50) * Number(it.quantity || 1))), 0);

      // Upsert linked hospital_pharmacy_orders row for unified Cashier tracking & Return fail-safe
      const existingOrder = db.prepare('SELECT id FROM hospital_pharmacy_orders WHERE prescription_id = ?').get(prescId);
      if (existingOrder) {
        db.prepare(`
          UPDATE hospital_pharmacy_orders
          SET items_json = ?, total_amount = ?, served_by_staff_id = ?, served_by_name = ?, status = 'awaiting_cashier'
          WHERE id = ?
        `).run(JSON.stringify(finalItems), medTotal, staffMember?.id || user?.id || 1, staffMember?.name || user?.name || 'Pharmacist', existingOrder.id);
      } else {
        db.prepare(`
          INSERT INTO hospital_pharmacy_orders (
            organization_id, ticket_number, order_type, visit_id, prescription_id,
            patient_name, patient_phone, items_json, total_amount,
            served_by_staff_id, served_by_name, status
          ) VALUES (?, ?, 'prescription', ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_cashier')
        `).run(
          orgId, ticketNo, presc.visit_id, prescId,
          presc.patient_name || 'OPD Patient', presc.patient_phone || '',
          JSON.stringify(finalItems), medTotal,
          staffMember?.id || user?.id || 1, staffMember?.name || user?.name || 'Pharmacist'
        );
      }

      // Log staff activity for HR accountability
      try {
        db.prepare(`
          INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
          VALUES (?, 'hospital', ?, ?, ?, 'rx_dispensed', ?)
        `).run(orgId, String(staffMember?.id || user?.id || 1), staffMember?.name || user?.name || 'Pharmacist', staffMember?.specialty || 'Hospital Pharmacist', `Ticket ${ticketNo}`);
      } catch (e) {}

      if (presc.visit_id) {
        db.prepare('UPDATE hospital_visits SET stage = "billing", status = "pending_payment" WHERE id = ?').run(presc.visit_id);
      }

      res.json({
        success: true,
        ticket_number: ticketNo,
        served_by_name: staffMember?.name || user?.name || 'Pharmacist',
        message: `Dispensed by ${staffMember?.name || 'Pharmacist'} & sent to Cashier`
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Walk-In / Shared-PC Pharmacist Send-to-Cashier (Customer Name & Phone OPTIONAL!)
  app.post('/api/hospital/pharmacy-orders', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const {
        order_type = 'walk_in',
        visit_id = null,
        prescription_id = null,
        patient_name = '',
        patient_phone = '',
        items = [],
        pin_code
      } = req.body;

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Cannot send an empty order to cashier' });
      }
      if (!pin_code || !String(pin_code).trim()) {
        return res.status(400).json({ error: 'Pharmacist personal PIN code is required to stamp & send this order' });
      }

      const staffMember = findStaffByPin(orgId, pin_code);
      if (!staffMember) {
        return res.status(401).json({ error: 'Invalid Pharmacist PIN code. Staff PIN not recognized in this hospital.' });
      }

      const countToday = db.prepare("SELECT COUNT(*) as cnt FROM hospital_pharmacy_orders WHERE organization_id = ? AND date(created_at) = date('now')").get(orgId)?.cnt || 0;
      const ticketNumber = `PH-${String(countToday + 1).padStart(3, '0')}`;
      const normalizedItems = items.map(it => {
        const qty = Number(it.quantity || 1);
        const price = Number(it.unit_price || 0);
        return {
          ...it,
          medicine_name: it.medicine_name || it.name || it.drug_name || 'Medication',
          quantity: qty,
          unit_price: price,
          total_price: Number(it.total_price || (qty * price))
        };
      });
      const totalAmount = normalizedItems.reduce((s, it) => s + Number(it.total_price || 0), 0);
      const displayCustomer = patient_name && patient_name.trim() ? patient_name.trim() : `Walk-In #${ticketNumber}`;

      const ins = db.prepare(`
        INSERT INTO hospital_pharmacy_orders (
          organization_id, ticket_number, order_type, visit_id, prescription_id,
          patient_name, patient_phone, items_json, total_amount,
          served_by_staff_id, served_by_name, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_cashier')
      `).run(
        orgId, ticketNumber, order_type, visit_id, prescription_id,
        displayCustomer, patient_phone ? patient_phone.trim() : '',
        JSON.stringify(normalizedItems), totalAmount,
        staffMember.id, staffMember.name
      );

      // Log attendance/activity
      try {
        db.prepare(`
          INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
          VALUES (?, 'hospital', ?, ?, ?, 'sent_to_cashier', ?)
        `).run(orgId, String(staffMember.id), staffMember.name, staffMember.specialty || staffMember.staff_title || 'Pharmacist', `Walk-in ${ticketNumber}`);
      } catch (e) {}

      res.status(201).json({
        success: true,
        order_id: ins.lastInsertRowid,
        ticket_number: ticketNumber,
        served_by_name: staffMember.name,
        message: `Order ${ticketNumber} stamped to ${staffMember.name} & sent to Cashier!`
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/hospital/pharmacy-orders', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const rows = db.prepare(`
        SELECT * FROM hospital_pharmacy_orders
        WHERE organization_id = ? OR organization_id = 1
        ORDER BY created_at DESC LIMIT 100
      `).all(orgId).map(r => {
        let items = [];
        try { items = JSON.parse(r.items_json || '[]'); } catch (e) {}
        return { ...r, items };
      });

      res.json({
        awaiting_cashier: rows.filter(r => r.status === 'awaiting_cashier'),
        returned_to_pharmacist: rows.filter(r => r.status === 'returned_to_pharmacist'),
        paid_recent: rows.filter(r => r.status === 'paid').slice(0, 25)
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Fail-Safe: Cashier sends order BACK to the pharmacist who created it
  app.put('/api/hospital/pharmacy-orders/:id/return-to-pharmacist', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orderId = req.params.id;
      const { reason = 'Customer requested quantity/price revision at cashier' } = req.body || {};

      const order = db.prepare('SELECT * FROM hospital_pharmacy_orders WHERE id = ?').get(orderId);
      if (!order) return res.status(404).json({ error: 'Pharmacy order not found' });

      db.prepare(`
        UPDATE hospital_pharmacy_orders
        SET status = 'returned_to_pharmacist', return_reason = ?, returned_by_name = ?, returned_at = datetime('now')
        WHERE id = ?
      `).run(reason, user?.name || 'Cashier', orderId);

      if (order.prescription_id) {
        db.prepare(`
          UPDATE hospital_prescriptions
          SET status = 'returned_to_pharmacist', return_reason = ?, returned_by_name = ?, returned_at = datetime('now')
          WHERE id = ?
        `).run(reason, user?.name || 'Cashier', order.prescription_id);
      }
      if (order.visit_id) {
        db.prepare('UPDATE hospital_visits SET stage = "pharmacy" WHERE id = ?').run(order.visit_id);
      }

      res.json({
        success: true,
        message: `Order ${order.ticket_number} returned to ${order.served_by_name} for revision`
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Strict Unlock Check for Returned Orders (Original Pharmacist PIN OR Logged Admin Override)
  app.post('/api/hospital/pharmacy-orders/:id/unlock', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const orderId = req.params.id;
      const { pin_code, admin_override = false, override_reason = '' } = req.body || {};

      const order = db.prepare('SELECT * FROM hospital_pharmacy_orders WHERE id = ?').get(orderId);
      if (!order) return res.status(404).json({ error: 'Order not found' });
      if (!pin_code) return res.status(400).json({ error: 'PIN code is required to unlock this returned order' });

      const enteredStaff = findStaffByPin(orgId, pin_code);
      if (!enteredStaff) {
        return res.status(401).json({ error: 'Unrecognized PIN code' });
      }

      const isOriginalPharmacist = Number(enteredStaff.id) === Number(order.served_by_staff_id);
      const isAdminAccount = enteredStaff.role === 'admin' || enteredStaff.role === 'superadmin';

      if (!isOriginalPharmacist) {
        if (admin_override && isAdminAccount) {
          if (!override_reason.trim()) {
            return res.status(400).json({ error: 'Please state a reason for Admin emergency override' });
          }
          // Audit log admin override
          try {
            db.prepare(`
              INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
              VALUES (?, 'hospital', ?, ?, 'Administrator', 'admin_order_override', ?)
            `).run(orgId, String(enteredStaff.id), enteredStaff.name, `Ticket ${order.ticket_number}: ${override_reason.trim()}`);
          } catch (e) {}
        } else {
          return res.status(403).json({
            error: `Locked to ${order.served_by_name}. Only ${order.served_by_name}'s personal PIN can edit this returned order (or use Admin Emergency Override).`,
            locked_to: order.served_by_name
          });
        }
      }

      let items = [];
      try { items = JSON.parse(order.items_json || '[]'); } catch (e) {}

      res.json({
        success: true,
        order: { ...order, items },
        unlocked_by: enteredStaff.name,
        used_admin_override: !isOriginalPharmacist && admin_override
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Resubmit Revised Order back to Cashier
  app.put('/api/hospital/pharmacy-orders/:id/resubmit', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const orderId = req.params.id;
      const { items = [], pin_code, admin_override = false, override_reason = '' } = req.body || {};

      const order = db.prepare('SELECT * FROM hospital_pharmacy_orders WHERE id = ?').get(orderId);
      if (!order) return res.status(404).json({ error: 'Order not found' });
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Select at least one medication before sending back to Cashier' });
      }

      const enteredStaff = findStaffByPin(orgId, pin_code);
      if (!enteredStaff) return res.status(401).json({ error: 'Invalid PIN code' });

      const isOriginal = Number(enteredStaff.id) === Number(order.served_by_staff_id);
      const isAdmin = enteredStaff.role === 'admin' || enteredStaff.role === 'superadmin';
      if (!isOriginal && !(admin_override && isAdmin)) {
        return res.status(403).json({ error: `Only ${order.served_by_name} (or Admin override) can resubmit this order` });
      }

      const normalized = items.map(it => {
        const qty = Math.max(1, Number(it.quantity || 1));
        const unitP = Number(it.unit_price || 0);
        return { ...it, quantity: qty, unit_price: unitP, total_price: qty * unitP };
      });
      const newTotal = normalized.reduce((s, it) => s + it.total_price, 0);

      db.prepare(`
        UPDATE hospital_pharmacy_orders
        SET items_json = ?, total_amount = ?, status = 'awaiting_cashier',
            override_by_admin_name = ?, override_reason = ?
        WHERE id = ?
      `).run(
        JSON.stringify(normalized),
        newTotal,
        !isOriginal ? enteredStaff.name : null,
        !isOriginal ? override_reason : null,
        orderId
      );

      if (order.prescription_id) {
        db.prepare('UPDATE hospital_prescriptions SET status = "dispensed", override_by_admin_name = ?, override_reason = ? WHERE id = ?')
          .run(!isOriginal ? enteredStaff.name : null, !isOriginal ? override_reason : null, order.prescription_id);
        db.prepare('DELETE FROM hospital_prescription_items WHERE prescription_id = ?').run(order.prescription_id);
        const insItem = db.prepare(`
          INSERT INTO hospital_prescription_items (
            prescription_id, medicine_id, medicine_name, dosage, frequency, duration_days, quantity, instructions, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'dispensed')
        `);
        for (const it of normalized) {
          insItem.run(order.prescription_id, it.medicine_id || null, it.medicine_name || it.name, it.dosage || 'As directed', it.frequency || 'As directed', it.duration_days || 5, it.quantity, it.instructions || '');
        }
      }
      if (order.visit_id) {
        db.prepare('UPDATE hospital_visits SET stage = "billing", status = "pending_payment" WHERE id = ?').run(order.visit_id);
      }

      res.json({
        success: true,
        message: `Revised order ${order.ticket_number} (${newTotal.toLocaleString()}) sent back to Cashier!`
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Fast Cashier Checkout for Walk-In Pharmacy Orders (with or without customer name)
  app.post('/api/hospital/pharmacy-orders/:id/pay', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const orderId = req.params.id;
      const { payment_method = 'Cash', reference_code = '', skip_sale_record = false, items: overrideItems } = req.body || {};

      const order = db.prepare('SELECT * FROM hospital_pharmacy_orders WHERE id = ?').get(orderId);
      if (!order) return res.status(404).json({ error: 'Pharmacy order not found' });

      let items = [];
      try { items = Array.isArray(overrideItems) && overrideItems.length > 0 ? overrideItems : JSON.parse(order.items_json || '[]'); } catch (e) {}

      let saleInfo = { receiptNumber: order.ticket_number };
      if (!skip_sale_record) {
        saleInfo = recordPharmacySaleAndDeductStock(orgId, {
          customer_name: order.patient_name || `Walk-In #${order.ticket_number}`,
          customer_phone: order.patient_phone || '',
          payment_method,
          prescribing_doctor: order.served_by_name,
          prescription_number: order.ticket_number,
          items
        });
      }

      const finalTotal = items.reduce((s, it) => s + Number(it.total_price || (Number(it.unit_price || 0) * Number(it.quantity || 1))), 0);
      db.prepare(`
        UPDATE hospital_pharmacy_orders
        SET items_json = ?, total_amount = ?, status = 'paid', payment_method = ?, reference_code = ?, cashier_name = ?, paid_at = datetime('now')
        WHERE id = ?
      `).run(JSON.stringify(items), finalTotal || order.total_amount, payment_method, reference_code, user?.name || 'Cashier', orderId);

      if (order.prescription_id) {
        db.prepare('UPDATE hospital_prescriptions SET status = "dispensed" WHERE id = ?').run(order.prescription_id);
      }
      if (order.visit_id) {
        db.prepare('UPDATE hospital_visits SET stage = "completed", status = "discharged", discharged_at = datetime("now") WHERE id = ?').run(order.visit_id);
      }

      res.json({
        success: true,
        receipt_number: saleInfo.receiptNumber,
        ticket_number: order.ticket_number,
        total_amount: order.total_amount,
        served_by_name: order.served_by_name,
        cashier_name: user?.name || 'Cashier',
        items
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 7. LAB ORDERS ───────────────────────────────────────────────────────────
  app.post('/api/hospital/lab-orders', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { visit_id, patient_id, test_name, clinical_indication, price = 0 } = req.body;
      if (!visit_id || !patient_id || !test_name) {
        return res.status(400).json({ error: 'visit_id, patient_id, and test_name are required' });
      }

      const result = db.prepare(`
        INSERT INTO hospital_lab_orders (
          organization_id, visit_id, patient_id, test_name, clinical_indication, ordered_by
        ) VALUES (?, ?, ?, ?, ?, ?)
      `).run(orgId, visit_id, patient_id, test_name, clinical_indication || '', user?.name || 'Doctor');

      if (Number(price) > 0) {
        addVisitCharge(orgId, visit_id, patient_id, {
          service_name: test_name,
          category: 'Lab Test',
          quantity: 1,
          unit_price: Number(price),
          ordered_by: user?.name || 'Doctor'
        });
      }

      db.prepare('UPDATE hospital_visits SET stage = "lab" WHERE id = ?').run(visit_id);
      res.status(201).json({ message: 'Lab test ordered', lab_order_id: result.lastInsertRowid });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/hospital/lab-orders', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const orders = db.prepare(`
        SELECT lo.*, p.full_name as patient_name, p.opd_number, p.gender, p.age
        FROM hospital_lab_orders lo
        JOIN hospital_patients p ON lo.patient_id = p.id
        WHERE lo.organization_id = ? OR lo.organization_id = 1
        ORDER BY lo.created_at DESC LIMIT 60
      `).all(orgId);
      res.json({ lab_orders: orders });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/hospital/lab-orders/:id/result', (req, res) => {
    try {
      const orderId = req.params.id;
      const { result_summary } = req.body;
      db.prepare(`
        UPDATE hospital_lab_orders
        SET result_summary = ?, status = 'completed', completed_at = datetime('now')
        WHERE id = ?
      `).run(result_summary || 'Normal / Negative', orderId);

      const order = db.prepare('SELECT visit_id FROM hospital_lab_orders WHERE id = ?').get(orderId);
      if (order?.visit_id) {
        db.prepare('UPDATE hospital_visits SET stage = "doctor" WHERE id = ?').run(order.visit_id);
      }
      res.json({ message: 'Lab result submitted and patient routed back to doctor' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 8. CASHIER & ITEMIZED PATIENT BILLING (TARIFF + PHARMACY + INSURANCE) ───
  app.get('/api/hospital/billing/pending', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;

      const visits = db.prepare(`
        SELECT v.*, p.full_name as patient_name, p.opd_number, p.phone as patient_phone,
               p.insurance_provider, p.insurance_policy_no, p.blood_group
        FROM hospital_visits v
        JOIN hospital_patients p ON v.patient_id = p.id
        WHERE (v.organization_id = ? OR v.organization_id = 1)
          AND (v.stage = 'billing' OR v.status = 'pending_payment')
          AND v.status != 'discharged'
        ORDER BY v.visit_date DESC LIMIT 60
      `).all(orgId);

      const getMedItems = db.prepare(`
        SELECT i.*, p.prescribing_doctor as doctor_name, p.served_by_name, p.ticket_number, p.id as presc_id
        FROM hospital_prescription_items i
        JOIN hospital_prescriptions p ON i.prescription_id = p.id
        WHERE p.visit_id = ? AND i.status = 'dispensed'
      `);
      const getCharges = db.prepare('SELECT * FROM hospital_visit_charges WHERE visit_id = ? ORDER BY id ASC');
      const getLinkedOrder = db.prepare('SELECT * FROM hospital_pharmacy_orders WHERE visit_id = ? ORDER BY id DESC LIMIT 1');

      const result = visits.map(v => {
        const items = getMedItems.all(v.id);
        const itemizedMeds = items.map(it => {
          let price = 50;
          try {
            const medName = it.medicine_name || '';
            const med = db.prepare(`
              SELECT m.unit_price, m.pack_price
              FROM medicines m
              LEFT JOIN molecules mol ON m.molecule_id = mol.id
              WHERE m.id = ? OR m.brand_name LIKE ? OR mol.name LIKE ?
              LIMIT 1
            `).get(it.medicine_id || -1, `%${medName}%`, `%${medName}%`);
            if (med?.unit_price) price = Number(med.unit_price);
            else if (med?.pack_price) price = Number(med.pack_price);
          } catch (e) {}
          return {
            ...it,
            medication_name: it.medicine_name || 'Medicine',
            unit_price: price,
            total_price: price * (it.quantity || 1)
          };
        });

        const charges = getCharges.all(v.id);
        const linkedOrder = getLinkedOrder.get(v.id);
        const consultationFee = charges.filter(c => c.category === 'Consultation').reduce((s, c) => s + Number(c.total_price || 0), 0) || (charges.length === 0 ? 500 : 0);
        const servicesTotal = charges.filter(c => c.category !== 'Consultation').reduce((s, c) => s + Number(c.total_price || 0), 0);
        const drugTotal = itemizedMeds.reduce((sum, it) => sum + (it.total_price || 0), 0);
        const grossTotal = consultationFee + servicesTotal + drugTotal;

        return {
          ...v,
          items: itemizedMeds,
          visit_charges: charges,
          pharmacy_order_id: linkedOrder?.id || null,
          pharmacy_ticket: linkedOrder?.ticket_number || items[0]?.ticket_number || null,
          served_by_pharmacist: linkedOrder?.served_by_name || items[0]?.served_by_name || null,
          consultation_fee: consultationFee,
          services_total: servicesTotal,
          drug_total: drugTotal,
          total_amount: grossTotal
        };
      });

      // Also fetch standalone Walk-In pharmacy tickets awaiting cashier
      const walkinOrders = db.prepare(`
        SELECT * FROM hospital_pharmacy_orders
        WHERE (organization_id = ? OR organization_id = 1)
          AND order_type = 'walk_in' AND status = 'awaiting_cashier'
        ORDER BY created_at DESC LIMIT 50
      `).all(orgId).map(o => {
        let items = [];
        try { items = JSON.parse(o.items_json || '[]'); } catch (e) {}
        return { ...o, items };
      });

      res.json({ billing_queue: result, walkin_orders: walkinOrders });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/visits/:id/charges', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const visitId = req.params.id;
      const { service_id, service_name, category = 'Service', quantity = 1, unit_price = 0 } = req.body;
      const visit = db.prepare('SELECT patient_id FROM hospital_visits WHERE id = ?').get(visitId);
      if (!visit) return res.status(404).json({ error: 'Visit not found' });

      addVisitCharge(orgId, visitId, visit.patient_id, {
        service_id, service_name, category, quantity, unit_price, ordered_by: user?.name || 'Cashier'
      });
      res.status(201).json({ success: true, message: 'Service charge added to bill' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/billing/pay', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const {
        visit_id, payment_method = 'Cash', amount_paid = 0,
        insurance_covered_amount = 0, insurance_coverage_pct = 0, reference_code = ''
      } = req.body;

      if (!visit_id) return res.status(400).json({ error: 'visit_id is required' });

      const visit = db.prepare(`
        SELECT v.*, p.full_name as patient_name, p.phone as patient_phone, p.opd_number,
               p.insurance_provider, p.insurance_policy_no
        FROM hospital_visits v
        JOIN hospital_patients p ON v.patient_id = p.id
        WHERE v.id = ?
      `).get(visit_id);

      db.prepare(`
        UPDATE hospital_visits
        SET stage = 'completed', status = 'discharged',
            insurance_coverage_pct = ?,
            discharged_at = datetime('now'),
            triage_notes = COALESCE(triage_notes, '') || ' | Paid: ' || ? || ' (' || ? || ')'
        WHERE id = ?
      `).run(Number(insurance_coverage_pct || 0), String(amount_paid || '0'), payment_method, visit_id);

      // Auto-create Insurance Receivable Claim for the Accountant module when insurance covers part/all of bill
      const insAmt = Number(insurance_covered_amount || 0);
      if (insAmt > 0 && visit) {
        const ptPaid = Number(amount_paid || 0);
        db.prepare(`
          INSERT INTO hospital_insurance_claims (
            organization_id, visit_id, patient_id, patient_name, opd_number,
            insurance_provider, policy_no, gross_bill, patient_paid, claim_amount, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')
        `).run(
          orgId, visit_id, visit.patient_id, visit.patient_name || 'OPD Patient', visit.opd_number || '',
          visit.insurance_provider && visit.insurance_provider !== 'Cash' ? visit.insurance_provider : (payment_method || 'SHA / NHIF'),
          visit.insurance_policy_no || '', ptPaid + insAmt, ptPaid, insAmt
        );
      }

      db.prepare("UPDATE hospital_visit_charges SET status = 'paid' WHERE visit_id = ?").run(visit_id);
      db.prepare(`
        UPDATE hospital_pharmacy_orders
        SET status = 'paid', payment_method = ?, reference_code = ?, cashier_name = ?, paid_at = datetime('now')
        WHERE visit_id = ? AND status = 'awaiting_cashier'
      `).run(payment_method, reference_code, user?.name || 'Cashier', visit_id);

      // Deduct stock & record drug sale if visit had dispensed prescription meds
      try {
        const medItems = db.prepare(`
          SELECT i.* FROM hospital_prescription_items i
          JOIN hospital_prescriptions p ON i.prescription_id = p.id
          WHERE p.visit_id = ? AND i.status = 'dispensed' AND i.medicine_id IS NOT NULL
        `).all(visit_id);
        if (medItems.length > 0) {
          const enriched = medItems.map(it => {
            const m = db.prepare('SELECT unit_price, pack_price FROM medicines WHERE id = ?').get(it.medicine_id);
            const uPrice = Number(m?.unit_price || m?.pack_price || 50);
            return { ...it, unit_type: 'unit', unit_price: uPrice, total_price: uPrice * (it.quantity || 1) };
          });
          recordPharmacySaleAndDeductStock(orgId, {
            customer_name: visit?.patient_name || 'OPD Patient',
            customer_phone: visit?.patient_phone || '',
            payment_method,
            prescribing_doctor: visit?.assigned_doctor || 'Hospital Doctor',
            prescription_number: visit?.opd_number || `OPD-${visit_id}`,
            items: enriched
          });
        }
      } catch (e) {}

      res.json({
        success: true,
        insurance_covered_amount: Number(insurance_covered_amount || 0),
        message: 'Payment settled and patient discharged!'
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 9. SERVICE PRICING TARIFF (CHARGE MASTER) ───────────────────────────────
  app.get('/api/hospital/services', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      ensureHospitalDefaults(orgId);
      const services = db.prepare(`
        SELECT * FROM hospital_services_catalog
        WHERE (organization_id = ? OR organization_id = 1) AND is_active = 1
        ORDER BY category ASC, service_name ASC
      `).all(orgId);
      res.json({ services });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/services', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { service_name, category = 'Consultation', specialty_tag = 'All', price = 0, insurance_covered = 1, description = '' } = req.body;
      if (!service_name || !service_name.trim()) return res.status(400).json({ error: 'Service name is required' });

      const ins = db.prepare(`
        INSERT INTO hospital_services_catalog (organization_id, service_name, category, specialty_tag, price, insurance_covered, description)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(orgId, service_name.trim(), category, specialty_tag, Number(price || 0), insurance_covered ? 1 : 0, description);
      res.status(201).json({ success: true, id: ins.lastInsertRowid });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/hospital/services/:id', (req, res) => {
    try {
      const { service_name, category, specialty_tag, price, insurance_covered, description } = req.body;
      db.prepare(`
        UPDATE hospital_services_catalog
        SET service_name = COALESCE(?, service_name),
            category = COALESCE(?, category),
            specialty_tag = COALESCE(?, specialty_tag),
            price = COALESCE(?, price),
            insurance_covered = COALESCE(?, insurance_covered),
            description = COALESCE(?, description)
        WHERE id = ?
      `).run(service_name || null, category || null, specialty_tag || null, price !== undefined ? Number(price) : null, insurance_covered !== undefined ? (insurance_covered ? 1 : 0) : null, description !== undefined ? description : null, req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/hospital/services/:id', (req, res) => {
    try {
      db.prepare('UPDATE hospital_services_catalog SET is_active = 0 WHERE id = ?').run(req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 10. HOSPITAL SUPPLIES & SURGICAL STORE (NON-DRUG STOCK) ─────────────────
  app.get('/api/hospital/supplies', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      ensureHospitalDefaults(orgId);
      const supplies = db.prepare(`
        SELECT * FROM hospital_supplies
        WHERE organization_id = ? OR organization_id = 1
        ORDER BY category ASC, item_name ASC
      `).all(orgId);
      const logs = db.prepare(`
        SELECT * FROM hospital_supply_logs
        WHERE organization_id = ? OR organization_id = 1
        ORDER BY created_at DESC LIMIT 40
      `).all(orgId);
      res.json({ supplies, logs });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/supplies', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const {
        item_name, category = 'Consumable', unit = 'pack', quantity = 0,
        min_alert_level = 10, unit_cost = 0, location = 'Central Hospital Store', sterilization_status = 'N/A'
      } = req.body;
      if (!item_name || !item_name.trim()) return res.status(400).json({ error: 'Item name is required' });

      const ins = db.prepare(`
        INSERT INTO hospital_supplies (organization_id, item_name, category, unit, quantity, min_alert_level, unit_cost, location, sterilization_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(orgId, item_name.trim(), category, unit, Number(quantity || 0), Number(min_alert_level || 10), Number(unit_cost || 0), location, sterilization_status);

      db.prepare(`
        INSERT INTO hospital_supply_logs (organization_id, supply_id, item_name, action, quantity_change, target_department, staff_name, notes)
        VALUES (?, ?, ?, 'restock', ?, ?, ?, 'Initial stock added')
      `).run(orgId, ins.lastInsertRowid, item_name.trim(), Number(quantity || 0), location, user?.name || 'Admin');

      res.status(201).json({ success: true, id: ins.lastInsertRowid });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/supplies/:id/adjust', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const supplyId = req.params.id;
      const { action = 'issue_department', quantity = 1, target_department = 'General Ward', sterilization_status, notes = '' } = req.body;

      const sup = db.prepare('SELECT * FROM hospital_supplies WHERE id = ?').get(supplyId);
      if (!sup) return res.status(404).json({ error: 'Supply item not found' });

      const qty = Math.max(0, Number(quantity || 0));
      let newQty = sup.quantity;
      let delta = 0;

      if (action === 'restock') {
        newQty = sup.quantity + qty;
        delta = qty;
      } else if (action === 'issue_department') {
        newQty = Math.max(0, sup.quantity - qty);
        delta = -qty;
      }

      db.prepare(`
        UPDATE hospital_supplies
        SET quantity = ?, sterilization_status = COALESCE(?, sterilization_status), updated_at = datetime('now')
        WHERE id = ?
      `).run(newQty, sterilization_status || null, supplyId);

      db.prepare(`
        INSERT INTO hospital_supply_logs (organization_id, supply_id, item_name, action, quantity_change, target_department, staff_name, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(orgId, supplyId, sup.item_name, action, delta, target_department, user?.name || 'Staff', notes);

      res.json({ success: true, new_quantity: newQty });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 11. HR MODULE, ATTENDANCE, DUTY ROSTER ("TIMETABLE") & PAYROLL ──────────
  app.get('/api/hospital/hr/overview', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const monthKey = req.query.month || new Date().toISOString().slice(0, 7);
      const todayStr = new Date().toISOString().slice(0, 10);

      const staff = db.prepare(`
        SELECT id, name, email, phone, role, staff_title, specialty, department, monthly_salary, is_active,
               (pin_code IS NOT NULL AND pin_code != '') as has_pin
        FROM users WHERE organization_id = ? OR id = ? ORDER BY id ASC
      `).all(orgId, orgId);

      const todayLogs = db.prepare(`
        SELECT * FROM staff_shift_logs
        WHERE (organization_id = ? OR organization_id = 1) AND date(created_at) = date('now')
        ORDER BY created_at DESC
      `).all(orgId);

      const roster = db.prepare(`
        SELECT * FROM hospital_roster
        WHERE organization_id = ? OR organization_id = 1
        ORDER BY shift_date ASC
      `).all(orgId);

      const payroll = db.prepare(`
        SELECT * FROM hospital_payroll
        WHERE (organization_id = ? OR organization_id = 1) AND month_key = ?
      `).all(orgId, monthKey);

      // Patient flow census
      const reservedToday = db.prepare("SELECT COUNT(*) as cnt FROM hospital_appointments WHERE (organization_id = ? OR organization_id = 1) AND appointment_date = ? AND status = 'reserved'").get(orgId, todayStr)?.cnt || 0;
      const checkedInToday = db.prepare("SELECT COUNT(*) as cnt FROM hospital_visits WHERE (organization_id = ? OR organization_id = 1) AND date(visit_date) = date('now')").get(orgId)?.cnt || 0;
      const activeInHospital = db.prepare("SELECT COUNT(*) as cnt FROM hospital_visits WHERE (organization_id = ? OR organization_id = 1) AND status != 'discharged' AND stage != 'completed'").get(orgId)?.cnt || 0;
      const checkedOutToday = db.prepare("SELECT COUNT(*) as cnt FROM hospital_visits WHERE (organization_id = ? OR organization_id = 1) AND status = 'discharged' AND date(COALESCE(discharged_at, visit_date)) = date('now')").get(orgId)?.cnt || 0;

      res.json({
        staff,
        today_logs: todayLogs,
        roster,
        payroll,
        month_key: monthKey,
        today: todayStr,
        patient_census: {
          reserved_today: reservedToday,
          checked_in_today: checkedInToday,
          active_in_hospital: activeInHospital,
          checked_out_today: checkedOutToday
        }
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/hr/clock', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { pin_code, staff_id, action = 'clock_in', station_device = 'Hospital Terminal' } = req.body || {};

      let target = null;
      if (pin_code) {
        target = findStaffByPin(orgId, pin_code);
        if (!target) return res.status(401).json({ error: 'Invalid staff PIN code' });
      } else if (staff_id) {
        target = db.prepare('SELECT * FROM users WHERE id = ? AND (organization_id = ? OR id = ?)').get(staff_id, orgId, orgId);
      } else {
        target = user;
      }
      if (!target) return res.status(404).json({ error: 'Staff member not found' });

      db.prepare(`
        INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
        VALUES (?, 'hospital', ?, ?, ?, ?, ?)
      `).run(orgId, String(target.id), target.name, target.specialty || target.staff_title || target.role || 'Staff', action, station_device);

      res.json({ success: true, staff_name: target.name, action, timestamp: new Date().toISOString() });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/hospital/hr/roster', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { staff_id, staff_name, department = '', specialty = '', shift_date, shift_type, notes = '' } = req.body;
      if (!staff_id || !shift_date || !shift_type) {
        return res.status(400).json({ error: 'staff_id, shift_date, and shift_type are required' });
      }

      db.prepare(`
        INSERT INTO hospital_roster (organization_id, staff_id, staff_name, department, specialty, shift_date, shift_type, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(organization_id, staff_id, shift_date)
        DO UPDATE SET shift_type = excluded.shift_type, department = excluded.department, specialty = excluded.specialty, notes = excluded.notes
      `).run(orgId, staff_id, staff_name || 'Staff', department, specialty, shift_date, shift_type, notes);

      res.json({ success: true, message: 'Roster shift saved' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/hr/roster/copy-previous', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { current_week_start } = req.body;
      if (!current_week_start) return res.status(400).json({ error: 'current_week_start required' });

      const start = new Date(current_week_start);
      const prevStart = new Date(start.getTime() - 7 * 86400000);
      const prevEnd = new Date(start.getTime() - 86400000);
      const prevRows = db.prepare(`
        SELECT * FROM hospital_roster
        WHERE organization_id = ? AND shift_date >= ? AND shift_date <= ?
      `).all(orgId, prevStart.toISOString().slice(0, 10), prevEnd.toISOString().slice(0, 10));

      const upsert = db.prepare(`
        INSERT INTO hospital_roster (organization_id, staff_id, staff_name, department, specialty, shift_date, shift_type, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(organization_id, staff_id, shift_date)
        DO UPDATE SET shift_type = excluded.shift_type
      `);

      for (const r of prevRows) {
        const nextDate = new Date(new Date(r.shift_date).getTime() + 7 * 86400000).toISOString().slice(0, 10);
        upsert.run(orgId, r.staff_id, r.staff_name, r.department, r.specialty, nextDate, r.shift_type, r.notes || '');
      }

      res.json({ success: true, copied: prevRows.length });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/hospital/hr/payroll', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { staff_id, month_key, base_salary = 0, allowances = 0, deductions = 0, status = 'pending', payment_method = 'Bank / M-Pesa', notes = '' } = req.body;
      if (!staff_id || !month_key) return res.status(400).json({ error: 'staff_id and month_key required' });

      const netPay = Math.max(0, Number(base_salary) + Number(allowances) - Number(deductions));
      const paidAt = status === 'paid' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null;

      db.prepare(`
        INSERT INTO hospital_payroll (organization_id, staff_id, month_key, base_salary, allowances, deductions, net_pay, status, payment_method, paid_at, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(organization_id, staff_id, month_key)
        DO UPDATE SET base_salary = excluded.base_salary, allowances = excluded.allowances, deductions = excluded.deductions,
                      net_pay = excluded.net_pay, status = excluded.status, payment_method = excluded.payment_method,
                      paid_at = excluded.paid_at, notes = excluded.notes
      `).run(orgId, staff_id, month_key, Number(base_salary), Number(allowances), Number(deductions), netPay, status, payment_method, paidAt, notes);

      db.prepare('UPDATE users SET monthly_salary = ? WHERE id = ?').run(Number(base_salary), staff_id);

      res.json({ success: true, net_pay: netPay });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 12. HOSPITAL STATS & ADMIN COMMAND CENTER SUMMARY ───────────────────────
  app.get('/api/hospital/stats', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;

      const totalPatients = db.prepare('SELECT COUNT(*) as count FROM hospital_patients WHERE organization_id = ? OR organization_id = 1').get(orgId)?.count || 0;
      const todayVisits = db.prepare("SELECT COUNT(*) as count FROM hospital_visits WHERE (organization_id = ? OR organization_id = 1) AND date(visit_date) = date('now')").get(orgId)?.count || 0;
      const activeQueue = db.prepare("SELECT COUNT(*) as count FROM hospital_visits WHERE (organization_id = ? OR organization_id = 1) AND stage != 'completed' AND status != 'discharged'").get(orgId)?.count || 0;
      const dispensedCount = db.prepare("SELECT COUNT(*) as count FROM hospital_prescriptions WHERE (organization_id = ? OR organization_id = 1) AND status = 'dispensed'").get(orgId)?.count || 0;

      res.json({
        total_patients: totalPatients,
        today_visits: todayVisits,
        active_queue: activeQueue,
        dispensed_prescriptions: dispensedCount
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/hospital/admin/summary', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      ensureHospitalDefaults(orgId);
      const monthKey = new Date().toISOString().slice(0, 7);

      const staff = db.prepare(`
        SELECT id, name, email, role, staff_title, specialty, department, monthly_salary, is_active,
               (pin_code IS NOT NULL AND pin_code != '') as has_pin
        FROM users WHERE organization_id = ? OR id = ? ORDER BY id ASC
      `).all(orgId, orgId);

      const todayLogs = db.prepare(`
        SELECT * FROM staff_shift_logs
        WHERE (organization_id = ? OR organization_id = 1) AND date(created_at) = date('now')
      `).all(orgId);

      const todayPharmOrders = db.prepare(`
        SELECT * FROM hospital_pharmacy_orders
        WHERE (organization_id = ? OR organization_id = 1) AND date(created_at) = date('now')
      `).all(orgId);

      const todayVisits = db.prepare(`
        SELECT * FROM hospital_visits
        WHERE (organization_id = ? OR organization_id = 1) AND date(visit_date) = date('now')
      `).all(orgId);

      const todayCharges = db.prepare(`
        SELECT * FROM hospital_visit_charges
        WHERE (organization_id = ? OR organization_id = 1) AND date(created_at) = date('now') AND status = 'paid'
      `).all(orgId);

      const consultationRev = todayCharges.filter(c => c.category === 'Consultation').reduce((s, c) => s + Number(c.total_price || 0), 0);
      const servicesRev = todayCharges.filter(c => c.category !== 'Consultation').reduce((s, c) => s + Number(c.total_price || 0), 0);
      const pharmacyRev = todayPharmOrders.filter(o => o.status === 'paid').reduce((s, o) => s + Number(o.total_amount || 0), 0);

      const lowSupplies = db.prepare(`
        SELECT * FROM hospital_supplies
        WHERE (organization_id = ? OR organization_id = 1) AND quantity <= min_alert_level
      `).all(orgId);

      const returnedOrdersCount = db.prepare(`
        SELECT COUNT(*) as cnt FROM hospital_pharmacy_orders
        WHERE (organization_id = ? OR organization_id = 1) AND status = 'returned_to_pharmacist'
      `).get(orgId)?.cnt || 0;

      const payrollRows = db.prepare(`
        SELECT * FROM hospital_payroll WHERE (organization_id = ? OR organization_id = 1) AND month_key = ?
      `).all(orgId, monthKey);

      const staffPerformance = staff.map(s => {
        const logsForStaff = todayLogs.filter(l => String(l.staff_id) === String(s.id));
        const clockedIn = logsForStaff.some(l => l.action === 'clock_in');
        const rxServed = todayPharmOrders.filter(o => Number(o.served_by_staff_id) === Number(s.id)).length;
        const consultsDone = todayVisits.filter(v => (v.assigned_doctor || '').toLowerCase() === (s.name || '').toLowerCase() && v.diagnosis).length;
        const payRow = payrollRows.find(p => Number(p.staff_id) === Number(s.id));
        return {
          ...s,
          clocked_in_today: clockedIn,
          last_activity: logsForStaff[0]?.created_at || null,
          rx_served_today: rxServed,
          consults_done_today: consultsDone,
          payroll_status: payRow?.status || 'pending'
        };
      });

      res.json({
        revenue_today: {
          consultation: consultationRev,
          services_and_surgeries: servicesRev,
          pharmacy: pharmacyRev,
          total: consultationRev + servicesRev + pharmacyRev
        },
        staff_performance: staffPerformance,
        low_supplies: lowSupplies,
        returned_orders_count: returnedOrdersCount,
        today_visits_count: todayVisits.length
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 13. COMPREHENSIVE ACCOUNTANT & FINANCE MODULE ───────────────────────────
  app.get('/api/hospital/accounting/dashboard', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const monthKey = req.query.month || new Date().toISOString().slice(0, 7);

      // 1. Clinical Revenue by Department (for month + all-time/today)
      const paidCharges = db.prepare(`
        SELECT * FROM hospital_visit_charges
        WHERE (organization_id = ? OR organization_id = 1) AND status = 'paid'
          AND strftime('%Y-%m', created_at) = ?
      `).all(orgId, monthKey);

      const paidPharmOrders = db.prepare(`
        SELECT * FROM hospital_pharmacy_orders
        WHERE (organization_id = ? OR organization_id = 1) AND status = 'paid'
          AND strftime('%Y-%m', COALESCE(paid_at, created_at)) = ?
      `).all(orgId, monthKey);

      const directSales = db.prepare(`
        SELECT * FROM sales
        WHERE (user_id = ? OR user_id = 1)
          AND strftime('%Y-%m', created_at) = ?
      `).all(orgId, monthKey);

      const consultationRev = paidCharges.filter(c => c.category === 'Consultation').reduce((s, c) => s + Number(c.total_price || 0), 0);
      const labImagingRev = paidCharges.filter(c => ['Lab Test', 'Imaging'].includes(c.category)).reduce((s, c) => s + Number(c.total_price || 0), 0);
      const surgeryProcedureRev = paidCharges.filter(c => ['Surgery', 'Nursing Procedure'].includes(c.category)).reduce((s, c) => s + Number(c.total_price || 0), 0);
      const wardBedRev = paidCharges.filter(c => c.category === 'Ward Bed').reduce((s, c) => s + Number(c.total_price || 0), 0);

      // Combine direct POS pharmacy sales + hospital cashier pharmacy orders without double-counting
      const pharmOrdersRev = paidPharmOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
      const directSalesRev = directSales.reduce((s, x) => s + Number(x.total || 0), 0);
      const pharmacyRev = Math.max(pharmOrdersRev, directSalesRev);

      const totalRevenue = consultationRev + labImagingRev + surgeryProcedureRev + wardBedRev + pharmacyRev;

      // Payment channel breakdown (today + month)
      const channelMap = { Cash: 0, 'M-Pesa': 0, 'SHA / Insurance': 0, Other: 0 };
      for (const o of paidPharmOrders) {
        const m = (o.payment_method || 'Cash').toLowerCase();
        if (m.includes('mpesa') || m.includes('m-pesa')) channelMap['M-Pesa'] += Number(o.total_amount || 0);
        else if (m.includes('sha') || m.includes('nhif') || m.includes('insur')) channelMap['SHA / Insurance'] += Number(o.total_amount || 0);
        else if (m.includes('cash')) channelMap.Cash += Number(o.total_amount || 0);
        else channelMap.Other += Number(o.total_amount || 0);
      }

      // Today's expected Cashier Cash vs M-Pesa for Cash Drawer Reconciliation
      const todayOrders = db.prepare(`
        SELECT * FROM hospital_pharmacy_orders
        WHERE (organization_id = ? OR organization_id = 1) AND status = 'paid'
          AND date(COALESCE(paid_at, created_at)) = date('now')
      `).all(orgId);
      const todayDirectSales = db.prepare(`
        SELECT * FROM sales WHERE (user_id = ? OR user_id = 1) AND date(created_at) = date('now')
      `).all(orgId);

      let expectedCashToday = 0;
      let expectedMpesaToday = 0;
      for (const s of [...todayOrders, ...todayDirectSales]) {
        const amt = Number(s.total_amount ?? s.total ?? 0);
        const m = (s.payment_method || 'cash').toLowerCase();
        if (m.includes('mpesa') || m.includes('m-pesa')) expectedMpesaToday += amt;
        else if (m.includes('cash')) expectedCashToday += amt;
      }

      // 2. Payroll Summary for Month
      const staffRows = db.prepare(`
        SELECT id, name, role, staff_title, specialty, department, monthly_salary
        FROM users WHERE organization_id = ? OR id = ? ORDER BY id ASC
      `).all(orgId, orgId);
      const payrollRows = db.prepare(`
        SELECT * FROM hospital_payroll
        WHERE (organization_id = ? OR organization_id = 1) AND month_key = ?
      `).all(orgId, monthKey);

      const payrollDetailed = staffRows.map(st => {
        const pr = payrollRows.find(p => Number(p.staff_id) === Number(st.id));
        const base = Number(pr?.base_salary ?? st.monthly_salary ?? 0);
        const allow = Number(pr?.allowances ?? 0);
        const ded = Number(pr?.deductions ?? 0);
        const net = pr ? Number(pr.net_pay) : Math.max(0, base + allow - ded);
        return {
          staff_id: st.id,
          name: st.name,
          role_label: st.specialty || st.staff_title || st.role,
          department: st.department || 'General',
          base_salary: base,
          allowances: allow,
          deductions: ded,
          net_pay: net,
          status: pr?.status || 'pending',
          payment_method: pr?.payment_method || 'Bank / M-Pesa',
          paid_at: pr?.paid_at || null,
          notes: pr?.notes || ''
        };
      });

      const payrollPaidTotal = payrollDetailed.filter(p => p.status === 'paid').reduce((s, p) => s + p.net_pay, 0);
      const payrollPendingTotal = payrollDetailed.filter(p => p.status !== 'paid').reduce((s, p) => s + p.net_pay, 0);

      // 3. Operating Expenses
      const expenses = db.prepare(`
        SELECT * FROM hospital_expenses
        WHERE (organization_id = ? OR organization_id = 1)
        ORDER BY expense_date DESC, id DESC LIMIT 100
      `).all(orgId);
      const monthExpensesTotal = expenses
        .filter(e => (e.expense_date || e.created_at || '').startsWith(monthKey))
        .reduce((s, e) => s + Number(e.amount || 0), 0);

      // 4. Vendor / Supplier Bills (Accounts Payable)
      const vendorBills = db.prepare(`
        SELECT * FROM hospital_vendor_bills
        WHERE (organization_id = ? OR organization_id = 1)
        ORDER BY created_at DESC LIMIT 100
      `).all(orgId);
      const unpaidVendorTotal = vendorBills
        .filter(b => b.status !== 'paid')
        .reduce((s, b) => s + Math.max(0, Number(b.total_amount || 0) - Number(b.amount_paid || 0)), 0);

      // 5. "What Was Bought" Unified Purchase Audit Feed (Drug Batches + Non-Drug Supply Restocks + Vendor Bills)
      const supplyRestocks = db.prepare(`
        SELECT l.*, s.unit, s.unit_cost, s.category
        FROM hospital_supply_logs l
        LEFT JOIN hospital_supplies s ON l.supply_id = s.id
        WHERE (l.organization_id = ? OR l.organization_id = 1) AND l.action = 'restock'
        ORDER BY l.created_at DESC LIMIT 50
      `).all(orgId).map(r => ({
        id: `sup-${r.id}`,
        source: 'Hospital Supplies Store',
        item_name: r.item_name,
        category: r.category || 'Consumable / Tool',
        quantity_label: `+${r.quantity_change} ${r.unit || 'units'}`,
        estimated_cost: Number(r.quantity_change || 0) * Number(r.unit_cost || 0),
        buyer_or_vendor: r.staff_name || 'Store Keeper',
        date: r.created_at
      }));

      const drugBatchesBought = db.prepare(`
        SELECT b.*, m.brand_name, mol.name as molecule_name, m.strength
        FROM batches b
        JOIN medicines m ON b.medicine_id = m.id
        LEFT JOIN molecules mol ON m.molecule_id = mol.id
        WHERE b.user_id = ? OR b.user_id = -1
        ORDER BY b.id DESC LIMIT 40
      `).all(orgId).map(b => ({
        id: `batch-${b.id}`,
        source: 'Pharmacy Drug Purchase',
        item_name: `${b.brand_name || b.molecule_name} (${b.batch_number})`,
        category: 'Pharmaceuticals',
        quantity_label: `${b.packs_received} packs`,
        estimated_cost: Number(b.packs_received || 0) * Number(b.cost_price_per_pack || 0),
        buyer_or_vendor: b.supplier || 'Wholesale Distributor',
        date: b.received_date
      }));

      const billPurchases = vendorBills.map(vb => ({
        id: `bill-${vb.id}`,
        source: 'Supplier Invoice (AP)',
        item_name: vb.items_bought || vb.invoice_ref || vb.category,
        category: vb.category,
        quantity_label: vb.status.toUpperCase(),
        estimated_cost: Number(vb.total_amount || 0),
        buyer_or_vendor: vb.vendor_name,
        date: vb.created_at
      }));

      const purchasesFeed = [...billPurchases, ...supplyRestocks, ...drugBatchesBought]
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

      // 6. Insurance Claims & Receivables
      const claims = db.prepare(`
        SELECT * FROM hospital_insurance_claims
        WHERE (organization_id = ? OR organization_id = 1)
        ORDER BY created_at DESC LIMIT 80
      `).all(orgId);
      const pendingClaimsTotal = claims.filter(c => c.status !== 'settled').reduce((s, c) => s + Number(c.claim_amount || 0), 0);

      // 7. Reconciliations
      const reconciliations = db.prepare(`
        SELECT * FROM hospital_cash_reconciliations
        WHERE (organization_id = ? OR organization_id = 1)
        ORDER BY recon_date DESC, id DESC LIMIT 30
      `).all(orgId);

      // 8. P&L & Tax Summary
      const totalOutflows = payrollPaidTotal + monthExpensesTotal;
      const netProfit = totalRevenue - totalOutflows;
      const taxSummary = {
        taxable_pharmacy_sales: pharmacyRev,
        exempt_clinical_services: consultationRev + labImagingRev + surgeryProcedureRev + wardBedRev,
        estimated_withholding_on_payroll: Math.round(payrollPaidTotal * 0.05),
        recorded_input_expenses: monthExpensesTotal
      };

      res.json({
        month_key: monthKey,
        pnl: {
          total_revenue: totalRevenue,
          consultation_rev: consultationRev,
          lab_imaging_rev: labImagingRev,
          surgery_procedure_rev: surgeryProcedureRev,
          ward_bed_rev: wardBedRev,
          pharmacy_rev: pharmacyRev,
          payroll_paid: payrollPaidTotal,
          payroll_pending: payrollPendingTotal,
          operating_expenses: monthExpensesTotal,
          total_outflows: totalOutflows,
          net_profit: netProfit,
          unpaid_vendor_bills: unpaidVendorTotal,
          pending_insurance_claims: pendingClaimsTotal
        },
        payment_channels: channelMap,
        today_drawer: {
          expected_cash: expectedCashToday,
          expected_mpesa: expectedMpesaToday
        },
        payroll: payrollDetailed,
        expenses,
        vendor_bills: vendorBills,
        purchases_feed: purchasesFeed,
        insurance_claims: claims,
        reconciliations,
        tax_summary: taxSummary
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/accounting/expenses', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { category = 'Operating Expense', description, amount, payment_source = 'Cash Drawer', voucher_no = '', expense_date } = req.body;
      if (!description || !amount) return res.status(400).json({ error: 'Description and amount are required' });

      const ins = db.prepare(`
        INSERT INTO hospital_expenses (organization_id, category, description, amount, payment_source, voucher_no, recorded_by, expense_date)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(orgId, category, description.trim(), Number(amount), payment_source, voucher_no, user?.name || 'Accountant', expense_date || new Date().toISOString().slice(0, 10));

      res.status(201).json({ success: true, id: ins.lastInsertRowid });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/hospital/accounting/expenses/:id', (req, res) => {
    try {
      db.prepare('DELETE FROM hospital_expenses WHERE id = ?').run(req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/accounting/vendor-bills', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { vendor_name, category = 'Drug & Medical Supplier', invoice_ref = '', items_bought = '', total_amount, due_date = '', notes = '' } = req.body;
      if (!vendor_name || !total_amount) return res.status(400).json({ error: 'Vendor name and total amount required' });

      const ins = db.prepare(`
        INSERT INTO hospital_vendor_bills (organization_id, vendor_name, category, invoice_ref, items_bought, total_amount, due_date, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(orgId, vendor_name.trim(), category, invoice_ref, items_bought, Number(total_amount), due_date, notes);

      res.status(201).json({ success: true, id: ins.lastInsertRowid });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/hospital/accounting/vendor-bills/:id/pay', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const billId = req.params.id;
      const { payment_method = 'Bank Transfer' } = req.body || {};

      const bill = db.prepare('SELECT * FROM hospital_vendor_bills WHERE id = ?').get(billId);
      if (!bill) return res.status(404).json({ error: 'Vendor bill not found' });

      db.prepare(`
        UPDATE hospital_vendor_bills
        SET status = 'paid', amount_paid = total_amount, payment_method = ?, paid_at = datetime('now')
        WHERE id = ?
      `).run(payment_method, billId);

      // Log corresponding expense outflow automatically
      db.prepare(`
        INSERT INTO hospital_expenses (organization_id, category, description, amount, payment_source, voucher_no, recorded_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(orgId, bill.category || 'Supplier Payment', `Paid ${bill.vendor_name}: ${bill.items_bought || bill.invoice_ref || 'Supplier Bill'}`, bill.total_amount, payment_method, bill.invoice_ref || `AP-${billId}`, user?.name || 'Accountant');

      res.json({ success: true, message: `Paid ${bill.vendor_name} bill!` });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/hospital/accounting/claims/:id/settle', (req, res) => {
    try {
      const { settlement_ref = '' } = req.body || {};
      db.prepare(`
        UPDATE hospital_insurance_claims
        SET status = 'settled', settlement_ref = ?, settled_at = datetime('now')
        WHERE id = ?
      `).run(settlement_ref, req.params.id);
      res.json({ success: true, message: 'Insurance claim marked as settled' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/accounting/reconciliations', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { recon_date, expected_cash = 0, actual_cash = 0, expected_mpesa = 0, actual_mpesa = 0, bank_deposited = 0, notes = '' } = req.body;
      const variance = (Number(actual_cash) + Number(actual_mpesa)) - (Number(expected_cash) + Number(expected_mpesa));

      const ins = db.prepare(`
        INSERT INTO hospital_cash_reconciliations (
          organization_id, recon_date, expected_cash, actual_cash, expected_mpesa, actual_mpesa, bank_deposited, variance, reconciled_by, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(orgId, recon_date || new Date().toISOString().slice(0, 10), Number(expected_cash), Number(actual_cash), Number(expected_mpesa), Number(actual_mpesa), Number(bank_deposited), variance, user?.name || 'Accountant', notes);

      res.status(201).json({ success: true, id: ins.lastInsertRowid, variance });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/hr/payroll/pay-all', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const { month_key = new Date().toISOString().slice(0, 7), payment_method = 'Bank EFT / M-Pesa Bulk' } = req.body || {};

      const staffRows = db.prepare('SELECT id, name, monthly_salary FROM users WHERE organization_id = ? OR id = ?').all(orgId, orgId);
      let paidCount = 0;
      const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');

      for (const s of staffRows) {
        const existing = db.prepare('SELECT * FROM hospital_payroll WHERE organization_id = ? AND staff_id = ? AND month_key = ?').get(orgId, s.id, month_key);
        const base = Number(existing?.base_salary ?? s.monthly_salary ?? 0);
        const allow = Number(existing?.allowances ?? 0);
        const ded = Number(existing?.deductions ?? 0);
        const net = Math.max(0, base + allow - ded);

        if ((!existing || existing.status !== 'paid') && net > 0) {
          db.prepare(`
            INSERT INTO hospital_payroll (organization_id, staff_id, month_key, base_salary, allowances, deductions, net_pay, status, payment_method, paid_at, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, 'Bulk payroll run by Accountant')
            ON CONFLICT(organization_id, staff_id, month_key)
            DO UPDATE SET status = 'paid', payment_method = excluded.payment_method, paid_at = excluded.paid_at, net_pay = excluded.net_pay
          `).run(orgId, s.id, month_key, base, allow, ded, net, payment_method, nowStr);
          paidCount++;
        }
      }

      res.json({ success: true, paid_count: paidCount, message: `Settled salaries for ${paidCount} staff members!` });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ============================================================================
  // HOSPITAL PHARMACY STOCK ALERTS & INTEGRATED STOCK RECEIVING + AP SYNC
  // ============================================================================
  app.get('/api/hospital/pharmacy/stock-alerts', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;

      const lowStock = db.prepare(`
        SELECT m.id, m.brand_name, mol.name as molecule_name, m.strength,
               COALESCE(pmp.min_stock_alert, m.min_stock_alert, 10) as effective_min_alert,
               COALESCE(SUM(b.packs_available), 0) as total_packs
        FROM medicines m
        JOIN molecules mol ON m.molecule_id = mol.id
        LEFT JOIN pharmacy_medicine_prices pmp ON pmp.medicine_id = m.id AND pmp.user_id = ?
        LEFT JOIN batches b ON m.id = b.medicine_id AND b.status = 'active' AND b.user_id = ?
        GROUP BY m.id
        HAVING COALESCE(SUM(b.packs_available), 0) <= effective_min_alert
        ORDER BY total_packs ASC, m.brand_name ASC
        LIMIT 30
      `).all(orgId, orgId);

      const expiringBatches = db.prepare(`
        SELECT b.id, b.medicine_id, b.batch_number, b.supplier, b.packs_available, b.expiry_date, b.cost_price_per_pack,
               m.brand_name, m.strength, mol.name as molecule_name,
               CAST(julianday(b.expiry_date) - julianday('now') AS INTEGER) as days_left
        FROM batches b
        JOIN medicines m ON b.medicine_id = m.id
        LEFT JOIN molecules mol ON m.molecule_id = mol.id
        WHERE b.user_id = ? AND b.status = 'active' AND b.packs_available > 0
          AND julianday(b.expiry_date) - julianday('now') <= 90
        ORDER BY b.expiry_date ASC
        LIMIT 30
      `).all(orgId);

      const recentBatches = db.prepare(`
        SELECT b.id, b.medicine_id, b.batch_number, b.supplier, b.packs_received, b.packs_available,
               b.cost_price_per_pack, b.expiry_date, b.received_date,
               m.brand_name, m.strength
        FROM batches b
        JOIN medicines m ON b.medicine_id = m.id
        WHERE b.user_id = ?
        ORDER BY b.id DESC
        LIMIT 15
      `).all(orgId);

      res.json({
        low_stock: lowStock,
        expiring_soon: expiringBatches.filter(b => b.days_left >= 0),
        expired: expiringBatches.filter(b => b.days_left < 0),
        recent_batches: recentBatches
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/hospital/pharmacy/receive-stock', (req, res) => {
    try {
      const user = getAuthUser(req);
      const orgId = user?.organization_id || user?.id || 1;
      const {
        medicine_id, batch_number, supplier = '', cost_price_per_pack = 0,
        packs_received, manufacture_date = null, expiry_date,
        pack_price, strip_price, unit_price, min_stock_alert,
        allow_strip_sales = true, allow_unit_sales = true,
        record_ap_bill = false, invoice_ref = '', due_date = ''
      } = req.body;

      if (!medicine_id || !batch_number || !expiry_date || packs_received == null || Number(packs_received) <= 0) {
        return res.status(400).json({ error: 'Medicine, batch number, positive packs received, and expiry date are required.' });
      }

      const med = db.prepare('SELECT id, brand_name, units_per_pack, units_per_strip FROM medicines WHERE id = ?').get(Number(medicine_id));
      if (!med) return res.status(404).json({ error: 'Medicine not found.' });

      const cleanBatch = String(batch_number).trim();
      const existingBatch = db.prepare(`
        SELECT id, packs_available, packs_received
        FROM batches
        WHERE medicine_id = ? AND LOWER(batch_number) = LOWER(?) AND status = 'active' AND user_id = ?
      `).get(Number(medicine_id), cleanBatch, orgId);

      let batchId;
      let isToppedUp = false;
      if (existingBatch) {
        isToppedUp = true;
        batchId = existingBatch.id;
        db.prepare(`
          UPDATE batches
          SET packs_received = packs_received + ?,
              packs_available = packs_available + ?,
              cost_price_per_pack = CASE WHEN ? > 0 THEN ? ELSE cost_price_per_pack END,
              supplier = COALESCE(NULLIF(?, ''), supplier),
              expiry_date = COALESCE(?, expiry_date)
          WHERE id = ?
        `).run(Number(packs_received), Number(packs_received), Number(cost_price_per_pack), Number(cost_price_per_pack), supplier, expiry_date, batchId);
      } else {
        const ins = db.prepare(`
          INSERT INTO batches (
            medicine_id, batch_number, supplier, cost_price_per_pack,
            packs_received, packs_available, loose_units_available,
            manufacture_date, expiry_date, received_date, status, user_id
          ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'active', ?)
        `).run(
          Number(medicine_id), cleanBatch, supplier, Number(cost_price_per_pack || 0),
          Number(packs_received), Number(packs_received), manufacture_date || null, expiry_date,
          new Date().toISOString().slice(0, 10), orgId
        );
        batchId = ins.lastInsertRowid;
      }

      // Sync retail & wholesale prices to pharmacy_medicine_prices scoped to orgId
      if (pack_price != null && Number(pack_price) > 0) {
        db.prepare(`
          INSERT INTO pharmacy_medicine_prices (
            user_id, medicine_id, pack_price, strip_price, unit_price, wholesale_pack_price, min_stock_alert, allow_strip_sales, allow_unit_sales, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id, medicine_id) DO UPDATE SET
            pack_price = excluded.pack_price,
            strip_price = COALESCE(excluded.strip_price, strip_price),
            unit_price = COALESCE(excluded.unit_price, unit_price),
            wholesale_pack_price = CASE WHEN excluded.wholesale_pack_price > 0 THEN excluded.wholesale_pack_price ELSE wholesale_pack_price END,
            min_stock_alert = COALESCE(excluded.min_stock_alert, min_stock_alert),
            allow_strip_sales = excluded.allow_strip_sales,
            allow_unit_sales = excluded.allow_unit_sales,
            updated_at = excluded.updated_at
        `).run(
          orgId,
          Number(medicine_id),
          Number(pack_price),
          strip_price != null && strip_price !== '' ? Number(strip_price) : null,
          unit_price != null && unit_price !== '' ? Number(unit_price) : null,
          Number(cost_price_per_pack || 0) > 0 ? Number(cost_price_per_pack) : null,
          min_stock_alert != null ? Number(min_stock_alert) : 10,
          allow_strip_sales ? 1 : 0,
          allow_unit_sales ? 1 : 0,
          new Date().toISOString()
        );
      }

      // Optional Accountant Accounts Payable (Supplier Bill) auto-sync
      let apBillId = null;
      const totalPurchaseCost = Number(packs_received) * Number(cost_price_per_pack || 0);
      if (record_ap_bill && totalPurchaseCost > 0) {
        const billIns = db.prepare(`
          INSERT INTO hospital_vendor_bills (organization_id, vendor_name, category, invoice_ref, items_bought, total_amount, due_date, notes)
          VALUES (?, ?, 'Drug & Medical Supplier', ?, ?, ?, ?, ?)
        `).run(
          orgId,
          (supplier || 'Pharmaceutical Supplier').trim(),
          invoice_ref || `GRN-${cleanBatch}`,
          `${med.brand_name} x ${packs_received} packs (Batch ${cleanBatch})`,
          totalPurchaseCost,
          due_date || '',
          `Auto-logged from Hospital Pharmacy Stock Intake by ${user?.name || 'Pharmacist'}`
        );
        apBillId = billIns.lastInsertRowid;
      }

      res.status(201).json({
        success: true,
        batch_id: batchId,
        isToppedUp,
        ap_bill_id: apBillId,
        message: `${isToppedUp ? 'Topped up' : 'Received'} ${packs_received} packs of ${med.brand_name} (Batch ${cleanBatch})${apBillId ? ' & logged Supplier Bill for Accountant' : ''}.`
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
