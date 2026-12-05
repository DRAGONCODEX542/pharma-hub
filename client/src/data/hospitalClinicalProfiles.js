// ── HOSPITAL CLINICAL SPECIALTIES, NURSING PROFILES & RBAC MATRIX ───────────

export const DOCTOR_SPECIALTIES = [
  {
    id: 'General Practitioner',
    label: 'General Practitioner (OPD / Medical Officer)',
    department: 'Outpatient (OPD)',
    consultationCategory: 'General Practitioner',
    summary: 'Comprehensive primary care: HPI, review of systems, general exam, lab ordering, and e-prescribing.',
    checklist: ['Fever / Infection Screen', 'Hydration & General Appearance', 'Heart & Lung Auscultation', 'Abdominal Palpation'],
    fields: [
      { key: 'chief_complaint', label: 'Chief Complaint & Duration', type: 'text', placeholder: 'e.g. Productive cough & fever x 3 days' },
      { key: 'hpi', label: 'History of Present Illness (HPI)', type: 'textarea', placeholder: 'Onset, progression, relieving/aggravating factors, prior meds...' },
      { key: 'review_of_systems', label: 'Review of Systems (ROS)', type: 'text', placeholder: 'Respiratory, GI, GU, CNS negatives/positives...' },
      { key: 'physical_exam', label: 'Physical Examination Findings', type: 'textarea', placeholder: 'HEENT, chest clear/crepitations, abdomen soft/non-tender...' },
      { key: 'management_plan', label: 'Clinical Plan & Patient Advice', type: 'text', placeholder: 'Rest, hydration, warning signs, review in 5 days...' }
    ],
    quickTags: ['Lab Test', 'Nursing Procedure']
  },
  {
    id: 'Cardiologist',
    label: 'Cardiologist (Heart & Vascular)',
    department: 'Cardiology Clinic',
    consultationCategory: 'Specialist',
    summary: 'Cardiac risk stratification, chest pain/NYHA grading, cardiovascular exam, ECG/Echo & lipid panels.',
    checklist: ['Chest Pain / Angina', 'Orthopnea / PND', 'Pedal Edema', 'Heart Murmurs / S3-S4', 'JVP Raised', 'Peripheral Pulses Intact'],
    fields: [
      { key: 'cardiac_symptoms', label: 'Cardiac Symptoms & NYHA Class (I–IV)', type: 'text', placeholder: 'e.g. Exertional dyspnea NYHA Class II, palpitations...' },
      { key: 'cv_risk_factors', label: 'Cardiovascular Risk Factors', type: 'text', placeholder: 'Hypertension, DM, smoking, dyslipidemia, family Hx...' },
      { key: 'cardiac_exam', label: 'Cardiovascular Examination (Auscultation / JVP / Edema)', type: 'textarea', placeholder: 'S1/S2 heard, apex beat position, bilateral ankle edema...' },
      { key: 'ecg_echo_notes', label: 'ECG / Echocardiogram / Troponin Findings', type: 'textarea', placeholder: 'Sinus rhythm, LVH, EF %, ST segment changes...' },
      { key: 'bp_target_plan', label: 'Antihypertensive / Anticoagulation Plan', type: 'text', placeholder: 'Target BP <130/80, lifestyle salt restriction...' }
    ],
    quickTags: ['Imaging', 'Lab Test']
  },
  {
    id: 'Pediatrician',
    label: 'Pediatrician (Child & Adolescent Care)',
    department: 'Pediatrics',
    consultationCategory: 'Specialist',
    summary: 'Growth & percentile check, immunization audit, developmental milestones, and weight-based pediatric dosing.',
    checklist: ['Alert & Playful', 'Alert to Dehydration / Sunken Eyes', 'Immunizations Up-to-Date', 'No Respiratory Distress / Indrawing'],
    fields: [
      { key: 'growth_anthropometry', label: 'Growth & Anthropometry (Weight / MUAC / Height)', type: 'text', placeholder: 'e.g. Wt 14.2 kg (50th %ile), MUAC 13.5 cm green' },
      { key: 'immunization_feeding', label: 'Immunization & Feeding / Nutrition Status', type: 'text', placeholder: 'KEPI vaccines up to date, breastfeeding / solid intake...' },
      { key: 'pediatric_exam', label: 'Pediatric Exam (ENT, Chest, Fontanelle, Skin)', type: 'textarea', placeholder: 'Tympanic membranes, throat erythema, chest air entry...' },
      { key: 'weight_dose_note', label: 'Weight-Based Dosing Calculation (mg/kg)', type: 'text', placeholder: 'e.g. Amoxicillin 45mg/kg/day = 320mg BD' }
    ],
    quickTags: ['Lab Test', 'Nursing Procedure']
  },
  {
    id: 'OB/GYN',
    label: 'Obstetrician / Gynecologist (OB/GYN)',
    department: 'Maternity & Gynecology',
    consultationCategory: 'Specialist',
    summary: 'Antenatal care (ANC), LMP/gestational age, fetal heart rate, obstetric ultrasound & delivery planning.',
    checklist: ['Fetal Movements Present', 'No Vaginal Bleeding', 'No Pre-eclampsia Signs (Headache/Blurred Vision)', 'Fetal Heart Beat Confirmed'],
    fields: [
      { key: 'obstetric_hx', label: 'Gravida / Para / LMP / Gestational Age (Weeks)', type: 'text', placeholder: 'e.g. G2P1, LMP 14/04/2026, EGA 32 wks' },
      { key: 'anc_exam', label: 'Fundal Height, Lie, Presentation & Fetal Heart Rate', type: 'textarea', placeholder: 'SFH 32cm, longitudinal lie, cephalic, FHR 142 bpm regular' },
      { key: 'ultrasound_notes', label: 'Pelvic / Obstetric Ultrasound & Lab Notes', type: 'text', placeholder: 'Placenta fundal, AFI normal, Hb 11.8 g/dL...' },
      { key: 'delivery_plan', label: 'ANC Follow-Up / Delivery Plan', type: 'text', placeholder: 'Continue IFAS, repeat ANC in 2 wks / SVD plan...' }
    ],
    quickTags: ['Imaging', 'Surgery']
  },
  {
    id: 'General Surgeon',
    label: 'General Surgeon',
    department: 'Surgery & Theatre',
    consultationCategory: 'Specialist',
    summary: 'Surgical pathology workup, pre-op ASA fitness clearance, wound/abdominal exam & theatre booking.',
    checklist: ['Informed Consent Explained', 'NPO / Pre-Op Status Checked', 'Blood Group & CBC Reviewed', 'No Active Sepsis Contraindication'],
    fields: [
      { key: 'surgical_indication', label: 'Surgical Indication & Site', type: 'text', placeholder: 'e.g. Acute appendicitis / symptomatic inguinal hernia' },
      { key: 'local_exam', label: 'Focused Surgical Examination', type: 'textarea', placeholder: 'Tenderness, guarding, swelling size, reducible/irreducible...' },
      { key: 'preop_asa', label: 'Pre-Op Fitness / ASA Grade & Anaesthesia Plan', type: 'text', placeholder: 'ASA Grade I, GA / Spinal, Theatre Slot...' },
      { key: 'operative_plan', label: 'Procedure / Post-Op Follow-Up Plan', type: 'text', placeholder: 'Appendectomy / I&D, wound review Day 3...' }
    ],
    quickTags: ['Surgery', 'Imaging', 'Lab Test']
  },
  {
    id: 'Orthopedic Surgeon',
    label: 'Orthopedic & Trauma Surgeon',
    department: 'Orthopedics',
    consultationCategory: 'Specialist',
    summary: 'Musculoskeletal trauma, fracture alignment, neurovascular checks, casting & orthopedic surgery.',
    checklist: ['Distal Pulse Palpable', 'Capillary Refill < 2s', 'Sensation Intact', 'Open Wound Excluded / Dressed'],
    fields: [
      { key: 'injury_mechanism', label: 'Mechanism of Injury & Affected Limb/Joint', type: 'text', placeholder: 'e.g. Fall on outstretched hand (FOOSH), Right wrist' },
      { key: 'ortho_exam', label: 'Look / Feel / Move (ROM) & Neurovascular Status', type: 'textarea', placeholder: 'Swelling, deformity, tenderness, radial pulse strong...' },
      { key: 'xray_findings', label: 'X-Ray / Imaging Findings', type: 'text', placeholder: 'Distal radius fracture, minimal dorsal angulation...' },
      { key: 'immobilization_plan', label: 'Casting / Reduction / Fixation Plan', type: 'text', placeholder: 'Below-elbow POP slab, elevation, repeat X-ray in 1 wk...' }
    ],
    quickTags: ['Imaging', 'Surgery']
  },
  {
    id: 'Emergency Medicine',
    label: 'Emergency Medicine (A&E Physician)',
    department: 'Emergency / Casualty',
    consultationCategory: 'Emergency Medicine',
    summary: 'Rapid ABCDE stabilization, GCS scoring, trauma resuscitation, STAT meds & emergency disposition.',
    checklist: ['Airway Patent', 'Breathing Adequate', 'Circulation / IV Access Secured', 'Disability / GCS Assessed', 'Exposure Completed'],
    fields: [
      { key: 'abcde_primary', label: 'Primary Survey (ABCDE) & GCS Score (3–15)', type: 'text', placeholder: 'e.g. A-clear, B-SpO2 97%, C-2x 18G IV lines, GCS 15/15' },
      { key: 'resus_actions', label: 'STAT Resuscitation & Emergency Interventions', type: 'textarea', placeholder: '1L Normal Saline bolus, oxygen 4L/min, analgesia...' },
      { key: 'disposition', label: 'Emergency Disposition (Admit ICU / Ward / Discharge)', type: 'text', placeholder: 'Stabilized — transfer to Medical Ward / ICU Bed 2' }
    ],
    quickTags: ['Lab Test', 'Imaging', 'Nursing Procedure']
  },
  {
    id: 'Internal Medicine',
    label: 'Internal Medicine (Consultant Physician)',
    department: 'Internal Medicine',
    consultationCategory: 'Specialist',
    summary: 'Complex multi-system inpatient & chronic disease management (Diabetes, HTN, Renal, Infectious).',
    checklist: ['Renal & Liver Function Checked', 'Drug Interactions Reviewed', 'Glycemic / BP Trend Reviewed', 'Inpatient Admission Needed?'],
    fields: [
      { key: 'comorbidities', label: 'Active Chronic Conditions & Home Medications', type: 'text', placeholder: 'T2DM x 8 yrs on Metformin, CKD Stage 3...' },
      { key: 'multisystem_exam', label: 'Multi-System Physical Assessment', type: 'textarea', placeholder: 'CNS, CVS, Resp, Abdomen, Extremities...' },
      { key: 'inpatient_plan', label: 'Therapeutic & Monitoring Targets', type: 'text', placeholder: 'IV therapy, daily U&Es, HbA1c target < 7%...' }
    ],
    quickTags: ['Lab Test', 'Ward Bed']
  },
  {
    id: 'Dermatologist',
    label: 'Dermatologist (Skin & Allergy)',
    department: 'Dermatology',
    consultationCategory: 'Specialist',
    summary: 'Skin lesion morphology, distribution mapping, triggers & targeted topical/systemic regimens.',
    checklist: ['Distribution Mapped', 'Secondary Infection Checked', 'Allergy Triggers Screened'],
    fields: [
      { key: 'lesion_morphology', label: 'Lesion Type, Distribution & Duration', type: 'text', placeholder: 'e.g. Erythematous scaling plaques on extensor surfaces x 4 wks' },
      { key: 'derma_triggers', label: 'Pruritus / Pain / Exposure Triggers', type: 'text', placeholder: 'New soap, sunlight, systemic meds...' },
      { key: 'topical_regimen', label: 'Topical Application & Skin Care Counseling', type: 'textarea', placeholder: 'Apply thin layer BD x 14 days, fragrance-free emollient...' }
    ],
    quickTags: ['Lab Test']
  },
  {
    id: 'ENT Specialist',
    label: 'ENT Specialist (Ear, Nose & Throat)',
    department: 'ENT Clinic',
    consultationCategory: 'Specialist',
    summary: 'Otoscopy, rhinoscopy, tonsillar/laryngeal grading & minor ENT procedures.',
    checklist: ['Bilateral Otoscopy Done', 'Throat & Tonsils Graded', 'Cervical Nodes Palpated'],
    fields: [
      { key: 'ear_exam', label: 'Otoscopy & Hearing Assessment', type: 'text', placeholder: 'Right TM intact pearly grey; Left TM bulging/erythematous' },
      { key: 'nose_throat', label: 'Nasal Turbinates, Sinuses & Oropharynx Exam', type: 'textarea', placeholder: 'Tonsils Grade III with exudates, uvula midline...' },
      { key: 'ent_plan', label: 'ENT Procedure / Medication Plan', type: 'text', placeholder: 'Ear syringing / nasal steroid spray + antibiotic...' }
    ],
    quickTags: ['Nursing Procedure', 'Surgery']
  },
  {
    id: 'Ophthalmologist',
    label: 'Ophthalmologist (Eye Specialist)',
    department: 'Eye Clinic',
    consultationCategory: 'Specialist',
    summary: 'Visual acuity (OD/OS), slit-lamp anterior segment, intraocular pressure & eye drop therapy.',
    checklist: ['Visual Acuity Recorded (OD/OS)', 'Pupils Reactive (PERRLA)', 'Fluorescein Stain Checked'],
    fields: [
      { key: 'visual_acuity', label: 'Visual Acuity (Right Eye OD / Left Eye OS)', type: 'text', placeholder: 'OD: 6/6, OS: 6/18' },
      { key: 'ocular_exam', label: 'Slit Lamp / Anterior Segment / Fundoscopy / IOP', type: 'textarea', placeholder: 'Conjunctival injection, clear cornea, IOP 16 mmHg...' },
      { key: 'eye_plan', label: 'Ophthalmic Drops / Optical / Surgical Plan', type: 'text', placeholder: 'Antibiotic eye drops QID, avoid rubbing eyes...' }
    ],
    quickTags: ['Surgery']
  },
  {
    id: 'Psychiatrist',
    label: 'Psychiatrist / Mental Health Physician',
    department: 'Psychiatry & Counseling',
    consultationCategory: 'Specialist',
    summary: 'Mental Status Examination (MSE), safety risk screening, psychotherapy & psychiatric prescribing.',
    checklist: ['Safety & Self-Harm Screened', 'Insight & Judgment Assessed', 'Sleep & Appetite Reviewed'],
    fields: [
      { key: 'mse_summary', label: 'Mental Status Exam (Appearance, Mood, Affect, Thought)', type: 'textarea', placeholder: 'Well groomed, euthymic/anxious mood, coherent speech, no hallucinations...' },
      { key: 'risk_screening', label: 'Safety Screening & Psychosocial Stressors', type: 'text', placeholder: 'Denies SI/HI, strong family support...' },
      { key: 'therapy_plan', label: 'Psychotherapy & Medication Follow-Up Plan', type: 'text', placeholder: 'CBT weekly sessions, start low-dose SSRI, review in 2 wks...' }
    ],
    quickTags: ['Lab Test']
  },
  {
    id: 'Dentist',
    label: 'Dentist / Dental Surgeon',
    department: 'Dental Unit',
    consultationCategory: 'Specialist',
    summary: 'Dental charting, periodontal & caries assessment, extractions, fillings & prophylaxis.',
    checklist: ['Tooth Chart Number Identified', 'Local Anaesthesia Consent', 'Bleeding/Allergy Screened'],
    fields: [
      { key: 'tooth_chart', label: 'Tooth Chart Number(s) & Chief Dental Complaint', type: 'text', placeholder: 'e.g. Tooth #36 (Lower Left 1st Molar) throbbing pain' },
      { key: 'oral_exam', label: 'Oral & Periodontal Findings', type: 'textarea', placeholder: 'Deep carious cavity, percussion positive, localized gingival swelling...' },
      { key: 'dental_procedure', label: 'Dental Procedure Performed & Post-Op Care', type: 'text', placeholder: 'Simple extraction under 2% lignocaine, bite gauze 30 min...' }
    ],
    quickTags: ['Surgery', 'Imaging']
  }
];

export const NURSE_SPECIALTIES = [
  {
    id: 'Triage / OPD Nurse',
    label: 'Triage & Outpatient Nurse',
    department: 'OPD Triage Station',
    summary: 'Rapid vitals capture, ESI acuity tagging, allergy check, and routing to the right Doctor specialty.',
    checklist: ['Vitals Captured', 'Allergies Verified', 'Acuity Assigned', 'Doctor Specialty Selected'],
    fields: [
      { key: 'presenting_complaint', label: 'Chief Presenting Complaint', type: 'text', placeholder: 'e.g. High fever since yesterday, headache' },
      { key: 'pain_score', label: 'Pain Score (0–10) & Mobility', type: 'text', placeholder: 'e.g. Pain 4/10, walking unaided' }
    ]
  },
  {
    id: 'Ward / Inpatient Nurse',
    label: 'Ward / Inpatient Staff Nurse',
    department: 'Inpatient Medical-Surgical Ward',
    summary: 'Bed allocation, Medication Administration Record (MAR), fluid intake/output & wound dressing care.',
    checklist: ['Bed & Call Bell Checked', 'Scheduled Meds Given (MAR)', 'IV Site Patent / No Phlebitis', 'Wound Dressing Dry & Intact'],
    fields: [
      { key: 'mar_notes', label: 'Medication Administration Record (MAR — Meds Given & Time)', type: 'textarea', placeholder: 'e.g. Ceftriaxone 1g IV given at 10:00, Paracetamol 1g PO at 12:00...' },
      { key: 'fluid_io', label: 'Fluid Balance (Intake ml / Urine Output ml)', type: 'text', placeholder: 'e.g. Intake 1500ml IV+Oral / Output 1100ml' },
      { key: 'wound_ward_notes', label: 'Wound Care & Shift Nursing Handover Notes', type: 'textarea', placeholder: 'Patient comfortable, afebrile, mobilizing well...' }
    ]
  },
  {
    id: 'ICU / Critical Care Nurse',
    label: 'ICU / Critical Care Nurse',
    department: 'Intensive Care Unit (ICU)',
    summary: 'Continuous physiological monitoring, ventilator/O2 settings, vasoactive drip titration & hourly charting.',
    checklist: ['Airway / Ventilator Circuit Checked', 'Infusion Pumps Verified', 'Hourly Urine Output >0.5ml/kg/hr', 'DVT / Pressure Ulcer Prophylaxis'],
    fields: [
      { key: 'vent_oxygen', label: 'Oxygen / Ventilator Mode & FiO2 Settings', type: 'text', placeholder: 'e.g. CPAP / Non-rebreather mask 10L/min, SpO2 96%' },
      { key: 'infusions_drips', label: 'Continuous IV Infusions & Titration Rates', type: 'textarea', placeholder: 'e.g. Noradrenaline 4mcg/min, Maintenance Ringers Lactate 80ml/hr' },
      { key: 'neuro_icu_notes', label: 'Hourly GCS / Pupils / Critical Care Notes', type: 'textarea', placeholder: 'GCS E4V5M6, pupils 3mm reactive bilaterally...' }
    ]
  },
  {
    id: 'Theatre / Perioperative Nurse',
    label: 'Theatre / Scrub & Perioperative Nurse',
    department: 'Operating Theatre & PACU',
    summary: 'WHO Surgical Safety checklist, sterile instrument & swab counts, PACU recovery & surgical store logging.',
    checklist: ['Patient Identity & Site Marked', 'Consent & Fasting (NPO) Confirmed', 'Sterile Instrument & Swab Count Correct', 'PACU Airway & Vitals Stable'],
    fields: [
      { key: 'who_checklist', label: 'WHO Safety Sign-In / Time-Out / Sign-Out Notes', type: 'text', placeholder: 'Site marked, prophylactic antibiotic given 30 min pre-incision' },
      { key: 'instrument_count', label: 'Swab, Gauze & Instrument Count Verification', type: 'text', placeholder: 'Initial count: 10 swabs, 12 instruments — Final count: CORRECT' },
      { key: 'pacu_recovery', label: 'PACU Post-Anaesthesia Recovery & Pain Score', type: 'textarea', placeholder: 'Awake, airway patent, dressing clean, Aldrete score 9/10' }
    ]
  },
  {
    id: 'ER / A&E Nurse',
    label: 'Emergency Room (ER / A&E) Nurse',
    department: 'Accident & Emergency',
    summary: 'Acute trauma & crisis stabilization, rapid IV access, emergency meds administration & STAT labs.',
    checklist: ['Triage Category Tagged', 'Large-Bore IV Line Inserted', 'Blood Samples Drawn', 'Emergency Doctor Notified'],
    fields: [
      { key: 'iv_access_stat', label: 'IV Access, Blood Draw & STAT Meds Administered', type: 'textarea', placeholder: '18G cannula Right ACF, CBC/GXM sent, IV Ondansetron 4mg given' },
      { key: 'trauma_notes', label: 'Acute Stabilization & Continuous Monitoring', type: 'textarea', placeholder: 'Splinted limb, bleeding controlled with pressure dressing...' }
    ]
  },
  {
    id: 'Maternity / Midwife Nurse',
    label: 'Maternity & Midwife Nurse',
    department: 'Labour & Maternity Ward',
    summary: 'Partograph progress, fetal heart rate (FHR), contractions, delivery & newborn APGAR scoring.',
    checklist: ['Fetal Heart Rate Reassuring', 'Contractions Timed', 'Uterotonics Ready', 'Newborn Warmth & APGAR Recorded'],
    fields: [
      { key: 'partograph_fhr', label: 'Cervical Dilation, Contractions & Fetal Heart Rate', type: 'text', placeholder: 'e.g. 6cm dilated, 3 contractions/10min, FHR 138 bpm' },
      { key: 'delivery_apgar', label: 'Delivery Mode & Newborn APGAR (1 min / 5 min) & Wt', type: 'text', placeholder: 'e.g. SVD live infant, APGAR 9/10, Birth Wt 3.2kg' },
      { key: 'postnatal_notes', label: 'Maternal Postnatal Vitals & Lochia/Fundus Check', type: 'textarea', placeholder: 'Uterus well contracted, minimal lochia, breastfeeding initiated' }
    ]
  },
  {
    id: 'Pediatric Nurse',
    label: 'Pediatric Ward / OPD Nurse',
    department: 'Pediatrics Unit',
    summary: 'Child-friendly vitals, weight verification, ORS/nebulization administration & caregiver education.',
    checklist: ['Weight Verified on Scale', 'Comfort / Fever Management Done', 'Caregiver Educated on Danger Signs'],
    fields: [
      { key: 'peds_care', label: 'Interventions (Nebulization / ORS / Tepid Sponging / Vaccines)', type: 'textarea', placeholder: 'Salbutamol neb 2.5mg given, child feeding well post-neb' },
      { key: 'caregiver_notes', label: 'Parent / Caregiver Counseling Notes', type: 'text', placeholder: 'Advised on ORS after every loose stool & fever return signs' }
    ]
  },
  {
    id: 'Outpatient / Procedure Nurse',
    label: 'Outpatient & Injection / Dressing Nurse',
    department: 'OPD Procedure Room',
    summary: 'Wound dressing, IM/IV injections, ear syringing, suture removal & minor procedure consumables.',
    checklist: ['5 Rights of Medication Checked', 'Aseptic Technique Maintained', 'Post-Procedure Observation (15 min)'],
    fields: [
      { key: 'procedure_done', label: 'Outpatient Procedure / Injection Performed', type: 'textarea', placeholder: 'e.g. Sterile diabetic foot ulcer dressing + Tetanus toxoid IM Left deltoid' },
      { key: 'next_dressing', label: 'Next Dressing / Return Date', type: 'text', placeholder: 'Return in 48 hours for dressing change' }
    ]
  }
];

export const HOSPITAL_ROLE_PRESETS = [
  {
    id: 'doctor',
    label: '🩺 Hospital Doctor (Choose Specialty)',
    role: 'doctor',
    title: 'Hospital Doctor',
    hasSpecialtyPicker: 'doctor',
    desc: 'Specialty-tailored clinical EHR workspace, lab/surgery ordering, and e-prescriptions'
  },
  {
    id: 'nurse',
    label: '💉 Hospital Nurse (Choose Specialty)',
    role: 'nurse',
    title: 'Hospital Nurse',
    hasSpecialtyPicker: 'nurse',
    desc: 'Specialty nursing station (Triage, Ward, ICU, Theatre, ER, Maternity, Pediatric, Procedure)'
  },
  {
    id: 'pharmacist',
    label: '💊 Hospital Pharmacist',
    role: 'pharmacist',
    title: 'Hospital Pharmacist',
    desc: 'Dispense doctor e-prescriptions, run Walk-In POS, send to Cashier via PIN, & redo returned orders'
  },
  {
    id: 'receptionist',
    label: '📋 Front Desk & OPD Receptionist',
    role: 'receptionist',
    title: 'Reception Officer',
    desc: 'Register patients, book reserved appointments, check in to Triage/Doctor/Pharmacy'
  },
  {
    id: 'cashier',
    label: '💰 Hospital Cashier & Billing',
    role: 'cashier',
    title: 'Billing Cashier',
    desc: 'Fast multi-item checkout (Consultations + Services + Meds), Insurance split, receipts, & Return to Pharmacist'
  },
  {
    id: 'hr_officer',
    label: '🗓️ HR Manager & Duty Roster',
    role: 'hr_officer',
    title: 'Human Resources Officer',
    desc: 'Staff timetable/roster planner, daily attendance tracking, payroll status & live patient census'
  },
  {
    id: 'accountant',
    label: '📊 Hospital Accountant & Finance',
    role: 'accountant',
    title: 'Hospital Accountant',
    desc: 'Manage company finances, Profit & Loss, pay staff salaries, check purchases/AP, insurance claims & tax'
  },
  {
    id: 'store_manager',
    label: '🧰 Hospital Supplies & Store Keeper',
    role: 'store_manager',
    title: 'Hospital Store Officer',
    desc: 'Manage non-drug hospital consumables, surgical tools, sterilization & department requisitions'
  },
  {
    id: 'admin',
    label: '👑 Hospital Administrator / Medical Director',
    role: 'admin',
    title: 'Hospital Administrator',
    desc: 'Full Hospital Command Center, all clinical/pharmacy departments, tariffs, HR & emergency overrides'
  }
];

export function normalizeHospitalRole(role) {
  if (!role) return 'admin';
  if (role === 'doctor_general' || role === 'doctor_specialist' || role === 'doctor') return 'doctor';
  if (role === 'nurse_triage' || role === 'nurse_ward' || role === 'nurse') return 'nurse';
  if (role === 'superadmin' || role === 'admin') return 'admin';
  return role;
}

export function getDoctorProfile(specialtyName) {
  if (!specialtyName) return DOCTOR_SPECIALTIES[0];
  return (
    DOCTOR_SPECIALTIES.find(s => s.id.toLowerCase() === specialtyName.toLowerCase()) ||
    DOCTOR_SPECIALTIES.find(s => specialtyName.toLowerCase().includes(s.id.toLowerCase())) ||
    DOCTOR_SPECIALTIES[0]
  );
}

export function getNurseProfile(specialtyName) {
  if (!specialtyName) return NURSE_SPECIALTIES[0];
  return (
    NURSE_SPECIALTIES.find(s => s.id.toLowerCase() === specialtyName.toLowerCase()) ||
    NURSE_SPECIALTIES.find(s => specialtyName.toLowerCase().includes(s.id.split('/')[0].trim().toLowerCase())) ||
    NURSE_SPECIALTIES[0]
  );
}

export const HOSPITAL_SIDEBAR_MODULES = [
  { id: 'admin_command', label: 'Admin Command Center' },
  { id: 'reception', label: 'Reception & OPD' },
  { id: 'triage', label: 'Nursing Station' },
  { id: 'doctor', label: 'Doctor Clinic (EHR)' },
  { id: 'pharmacy', label: 'Hospital Pharmacy' },
  { id: 'billing', label: 'Cashier & Billing' },
  { id: 'accounting', label: 'Accounting & Finance' },
  { id: 'supplies_services', label: 'Services & Supplies Store' },
  { id: 'hr', label: 'HR & Duty Roster' },
  { id: 'staff', label: 'Staff Directory' },
  { id: 'settings', label: 'Hospital Settings' }
];

export function getVisibleTabsForRole(role) {
  const norm = normalizeHospitalRole(role);
  switch (norm) {
    case 'doctor':
      return ['doctor'];
    case 'nurse':
      return ['triage'];
    case 'pharmacist':
      return ['pharmacy'];
    case 'cashier':
      return ['billing'];
    case 'accountant':
      return ['accounting'];
    case 'receptionist':
      return ['reception'];
    case 'hr_officer':
      return ['hr', 'staff'];
    case 'store_manager':
      return ['supplies_services'];
    case 'admin':
    default:
      return ['admin_command', 'reception', 'triage', 'doctor', 'pharmacy', 'billing', 'accounting', 'supplies_services', 'hr', 'staff', 'settings'];
  }
}

export function getEffectiveVisibleTabs(operator) {
  if (!operator) return [];
  const norm = normalizeHospitalRole(operator.role);
  if (norm === 'admin') {
    return getVisibleTabsForRole('admin');
  }
  const validIds = new Set(HOSPITAL_SIDEBAR_MODULES.map(m => m.id));
  const custom = operator.allowed_departments;
  if (Array.isArray(custom) && custom.length > 0 && !custom.includes('All')) {
    const filtered = custom.filter(id => validIds.has(id));
    if (filtered.length > 0) return filtered;
  }
  return getVisibleTabsForRole(operator.role);
}

export function getDefaultTabForRole(role, operator = null) {
  const allowed = operator ? getEffectiveVisibleTabs(operator) : getVisibleTabsForRole(role);
  if (allowed.length > 0) return allowed[0];
  const norm = normalizeHospitalRole(role);
  switch (norm) {
    case 'doctor': return 'doctor';
    case 'nurse': return 'triage';
    case 'pharmacist': return 'pharmacy';
    case 'cashier': return 'billing';
    case 'receptionist': return 'reception';
    case 'hr_officer': return 'hr';
    case 'store_manager': return 'supplies_services';
    case 'admin':
    default:
      return 'admin_command';
  }
}
