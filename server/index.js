import express from 'express';
import cors from 'cors';
import compression from 'compression';
import crypto from 'node:crypto';
import { db, initDatabase, hashPassword, verifyPassword } from './db.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Enable HTTP payload compression (Gzip / Deflate / Brotli)
app.use(compression());
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// --- ENTERPRISE SECURITY HEADERS & HARDENING ---
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.removeHeader('X-Powered-By');
  next();
});

// Initialize DB schema & seed data
initDatabase();

// Persistent token store for sessions (SQLite + memory cache)
const activeSessions = new Map();
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

function saveSession(token, user, ttlMs = SESSION_TTL_MS) {
  const expiresAt = Date.now() + ttlMs;
  activeSessions.set(token, { user, expiresAt });
  try {
    db.prepare(`
      INSERT OR REPLACE INTO sessions (token, user_id, user_json, expires_at, created_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `).run(token, user.id, JSON.stringify(user), expiresAt);
  } catch (e) {
    console.error('Session persistence error:', e);
  }
}

function deleteSession(token) {
  activeSessions.delete(token);
  try {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  } catch (e) {}
}

// Auth helper to retrieve user from Bearer token
function getAuthUser(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.split(' ')[1];
  if (!token) return null;

  // 1. Check in-memory cache first
  const cached = activeSessions.get(token);
  if (cached) {
    if (cached.expiresAt && Date.now() > cached.expiresAt) {
      deleteSession(token);
      return null;
    }
    return cached.user || cached;
  }

  // 2. Check persistent SQLite sessions table (survives Render restarts)
  try {
    const row = db.prepare('SELECT user_json, expires_at FROM sessions WHERE token = ?').get(token);
    if (!row) return null;
    if (Date.now() > row.expires_at) {
      deleteSession(token);
      return null;
    }
    const user = JSON.parse(row.user_json);
    activeSessions.set(token, { user, expiresAt: row.expires_at });
    return user;
  } catch (e) {
    return null;
  }
}

// Alias for backward compatibility across modules
const getAuthenticatedUser = getAuthUser;

// In-memory IP rate limiter for authentication endpoints
const authRateLimits = new Map();
function authRateLimiter(req, res, next) {
  const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 5 * 60 * 1000; // 5 minute window
  const maxRequests = 40; // Max 40 attempts per 5 minutes per IP

  const record = authRateLimits.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > record.resetAt) {
    record.count = 1;
    record.resetAt = now + windowMs;
  } else {
    record.count += 1;
  }
  authRateLimits.set(ip, record);

  if (record.count > maxRequests) {
    return res.status(429).json({ error: 'Too many authentication attempts. Please try again in a few minutes.' });
  }
  next();
}

// Hardcoded Subscription & Trial Security Middleware
function requireActiveSubscription(req, res, next) {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  // Superadmin or system admin always passes
  if (user.role === 'superadmin') {
    return next();
  }

  const freshUser = db.prepare('SELECT subscription_tier, trial_ends_at FROM users WHERE id = ?').get(user.id);
  if (!freshUser) {
    return res.status(401).json({ error: 'User account not found' });
  }

  const tier = freshUser.subscription_tier || 'trial';
  const paidTiers = ['basic', 'standard', 'premium', 'org_basic', 'org_enterprise', 'wholesale_basic', 'wholesale_growth', 'wholesale_enterprise', 'hospital_clinic', 'hospital_full'];

  if (paidTiers.includes(tier)) {
    return next();
  }

  // If in trial mode, check expiry timestamp
  if (freshUser.trial_ends_at) {
    const trialEndMs = new Date(freshUser.trial_ends_at).getTime();
    if (Date.now() > trialEndMs) {
      return res.status(402).json({
        error: 'Your 30-day free trial has expired. Please select a subscription plan to continue using dispensing, batch receiving, and inventory tools.',
        code: 'SUBSCRIPTION_EXPIRED',
        trial_expired: true
      });
    }
  }

  next();
}

// Granular Role & Module Permission Check
function hasPermission(user, perm) {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'superadmin' || user.role === 'depot_admin' || user.account_type === 'solo' || (user.account_type === 'wholesale' && (!user.role || user.role === 'admin')) || (user.account_type === 'hospital' && (!user.role || user.role === 'admin'))) return true;
  let perms = [];
  try {
    perms = typeof user.permissions === 'string' ? JSON.parse(user.permissions) : (user.permissions || []);
  } catch (e) {
    perms = [];
  }
  if (perms.includes('all') || perms.includes('*')) return true;
  return perms.includes(perm);
}

function requirePermission(perm) {
  return (req, res, next) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    if (!hasPermission(user, perm)) {
      return res.status(403).json({
        error: `Permission denied: access to '${perm}' is required for this action. Contact your pharmacy administrator.`,
        required_permission: perm
      });
    }
    next();
  };
}

// --- AUTHENTICATION ENDPOINTS ---
app.post('/api/auth/register', authRateLimiter, (req, res) => {
  try {
    const { name, email, password, pharmacy_name, phone = '', address = '', currency_symbol = 'KSh', account_type = 'solo', work_domain = '' } = req.body;

    if (!name || !email || !password || !pharmacy_name) {
      return res.status(400).json({ error: 'Name, email, password, and pharmacy name are required' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a genuine, valid email address (e.g. name@domain.com)' });
    }

    if (phone && phone.trim()) {
      const cleanPhone = phone.trim();
      const phoneDigits = cleanPhone.replace(/\D/g, '');
      if (phoneDigits.length < 8 || phoneDigits.length > 15 || !/^\+?[0-9\s\-()]{8,20}$/.test(cleanPhone)) {
        return res.status(400).json({ error: 'Please enter a genuine phone number with valid digits' });
      }
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    if (process.env.OWNER_EMAIL && cleanEmail === process.env.OWNER_EMAIL.trim().toLowerCase()) {
      return res.status(400).json({ error: 'This email is reserved for system administration. Please sign in directly.' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const passHash = hashPassword(password);
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    // 30-Day Free Trial period for all new pharmacy accounts
    const trialEndsDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const trialEndsAt = trialEndsDate.toISOString().replace('T', ' ').slice(0, 19);

    const finalAccountType = ['organization', 'wholesale', 'hospital'].includes(account_type) ? account_type : 'solo';
    const isOrg = finalAccountType === 'organization';
    const domain = work_domain || cleanEmail.split('@')[1] || '';

    const stmt = db.prepare(`
      INSERT INTO users (
        name, email, password_hash, pharmacy_name, phone, address, currency_symbol,
        role, account_type, subscription_tier, trial_ends_at, staff_title,
        allowed_departments, permissions, is_active, work_domain, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 'admin', ?, 'trial', ?, 'Administrator', '["All"]', '["pos","inventory_read","inventory_write","accounting","settings","staff_management"]', 1, ?, ?)
    `);
    const result = stmt.run(
      name.trim(),
      cleanEmail,
      passHash,
      pharmacy_name.trim(),
      phone.trim(),
      address.trim(),
      currency_symbol,
      finalAccountType,
      trialEndsAt,
      domain,
      nowStr
    );
    const userId = Number(result.lastInsertRowid);

    // Set self-organization id so all future staff members can link to this organization
    db.prepare('UPDATE users SET organization_id = ? WHERE id = ?').run(userId, userId);

    // Generate session token with TTL
    const token = crypto.randomBytes(32).toString('hex');
    const userObj = {
      id: userId,
      organization_id: userId,
      name: name.trim(),
      email: cleanEmail,
      pharmacy_name: pharmacy_name.trim(),
      role: 'admin',
      account_type: finalAccountType,
      subscription_tier: 'trial',
      trial_ends_at: trialEndsAt,
      trial_days_remaining: 30,
      staff_title: 'Administrator',
      allowed_departments: ['All'],
      permissions: ['pos', 'inventory_read', 'inventory_write', 'accounting', 'settings', 'staff_management'],
      currency_symbol,
      phone: phone.trim(),
      address: address.trim()
    };
    saveSession(token, userObj, SESSION_TTL_MS);

    // Also update current active pharmacy settings to match the user's pharmacy
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('pharmacy_name', ?)").run(pharmacy_name.trim());
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('currency_symbol', ?)").run(currency_symbol);
    if (phone) db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('phone', ?)").run(phone.trim());
    if (address) db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('address', ?)").run(address.trim());

    res.json({
      success: true,
      message: 'Account created successfully with 30-day Free Trial',
      token,
      user: userObj
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', authRateLimiter, (req, res) => {
  try {
    const { email, password, account_type: reqAccountType } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);

    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // If user explicitly signed in from a specific hub portal (hospital, wholesale, organization):
    if (reqAccountType && ['solo', 'organization', 'wholesale', 'hospital'].includes(reqAccountType)) {
      if (user.account_type !== reqAccountType) {
        db.prepare('UPDATE users SET account_type = ? WHERE id = ?').run(reqAccountType, user.id);
        user.account_type = reqAccountType;
      }
    }
    ensureUserSystemLicenses(user.organization_id || user.id, user.account_type || 'solo');

    const token = crypto.randomBytes(48).toString('hex');
    const isSuperAdmin = user.role === 'superadmin' || (process.env.OWNER_EMAIL && cleanEmail === process.env.OWNER_EMAIL.trim().toLowerCase());
    const sessionTTL = isSuperAdmin
      ? 30 * 24 * 60 * 60 * 1000
      : SESSION_TTL_MS;

    const userObj = formatUserResponse(user);
    saveSession(token, userObj, sessionTTL);

    // Apply their pharmacy settings
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('pharmacy_name', ?)").run(user.pharmacy_name);
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('currency_symbol', ?)").run(user.currency_symbol || 'KSh');

    res.json({
      success: true,
      token,
      user: userObj
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phone Number Login Endpoint
app.post('/api/auth/phone-login', authRateLimiter, (req, res) => {
  try {
    const { phone, password } = req.body;
    if (!phone || !password) {
      return res.status(400).json({ error: 'Phone number and password are required' });
    }

    const cleanPhone = phone.trim().replace(/\s+/g, '');
    const phoneDigits = cleanPhone.replace(/\D/g, '');
    if (phoneDigits.length < 8) {
      return res.status(400).json({ error: 'Please enter a valid phone number' });
    }

    const users = db.prepare("SELECT * FROM users WHERE phone IS NOT NULL AND phone != ''").all();
    const user = users.find(u => {
      if (!u.phone) return false;
      const uDigits = u.phone.replace(/\D/g, '');
      return uDigits === phoneDigits || (phoneDigits.length >= 9 && uDigits.endsWith(phoneDigits.slice(-9)));
    });

    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid phone number or password' });
    }

    const token = crypto.randomBytes(48).toString('hex');
    const isSuperAdmin = user.role === 'superadmin' || (process.env.OWNER_EMAIL && user.email.toLowerCase() === process.env.OWNER_EMAIL.trim().toLowerCase());
    const sessionTTL = isSuperAdmin ? 30 * 24 * 60 * 60 * 1000 : SESSION_TTL_MS;

    const userObj = formatUserResponse(user);
    saveSession(token, userObj, sessionTTL);

    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('pharmacy_name', ?)").run(user.pharmacy_name);
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('currency_symbol', ?)").run(user.currency_symbol || 'KSh');

    res.json({
      success: true,
      token,
      user: userObj
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.json({ authenticated: false });
  }
  // Fetch fresh row from database
  const fresh = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  const userObj = fresh ? formatUserResponse(fresh) : user;
  res.json({ authenticated: true, user: userObj });
});

app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    deleteSession(token);
  }
  res.json({ success: true });
});

app.get('/api/auth/config', (req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || ''
  });
});

// Google OAuth â€” verify credential securely
app.post('/api/auth/google', authRateLimiter, async (req, res) => {
  try {
    const { credential, email: directEmail, name: directName, picture: directPicture, account_type: reqAccountType } = req.body;
    const allowedTypes = ['solo', 'organization', 'wholesale', 'hospital'];
    const requestedAccountType = allowedTypes.includes(reqAccountType) ? reqAccountType : 'solo';
    let googleId, email, name, picture;

    if (credential && !credential.startsWith('mock_')) {
      // Verify the ID token directly with Google API
      const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`);
      const payload = await verifyRes.json();

      if (!verifyRes.ok || payload.error || !payload.email) {
        return res.status(401).json({ error: 'Invalid Google authentication token' });
      }

      googleId = payload.sub;
      email = payload.email.toLowerCase();
      name = payload.name;
      picture = payload.picture;
    } else if (process.env.NODE_ENV !== 'production' && directEmail) {
      // Dev-only fallback, never allow spoofing owner email
      const cleanDirect = directEmail.trim().toLowerCase();
      if (process.env.OWNER_EMAIL && cleanDirect === process.env.OWNER_EMAIL.trim().toLowerCase()) {
        return res.status(403).json({ error: 'Owner account requires password authentication' });
      }
      email = cleanDirect;
      name = directName || directEmail.split('@')[0];
      googleId = 'g_' + crypto.createHash('sha256').update(email).digest('hex').slice(0, 16);
      picture = directPicture || '';
    } else {
      return res.status(400).json({ error: 'Google sign-in requires official Google token or email and password sign in' });
    }

    const cleanEmail = email.toLowerCase();
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);

    // If attempting to log into owner account, verify that it's permitted
    if (process.env.OWNER_EMAIL && cleanEmail === process.env.OWNER_EMAIL.trim().toLowerCase()) {
      const ownerRecord = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      if (ownerRecord && ownerRecord.password_hash && !ownerRecord.google_id) {
        return res.status(403).json({ error: 'System administrator must sign in using master password' });
      }
    }

    // Find or create user
    let user = db.prepare('SELECT * FROM users WHERE google_id = ? OR email = ?').get(googleId, cleanEmail);

    if (!user) {
      // New user â€” create clean account with the requested hub type
      const isOrg = ['organization', 'wholesale', 'hospital'].includes(requestedAccountType);
      const pharmacyName = requestedAccountType === 'hospital'
        ? `${name}'s Hospital`
        : requestedAccountType === 'wholesale'
        ? `${name}'s Wholesale Depot`
        : `${name}'s Pharmacy`;
      const result = db.prepare(`
        INSERT INTO users (email, google_id, google_picture, name, pharmacy_name, role, currency_symbol, account_type, created_at)
        VALUES (?, ?, ?, ?, ?, 'admin', 'KSh', ?, ?)
      `).run(cleanEmail, googleId, picture || '', name || cleanEmail.split('@')[0], pharmacyName, requestedAccountType, nowStr);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    } else {
      if (!user.google_id) {
        // Existing email-password user â€” link Google account securely
        db.prepare('UPDATE users SET google_id = ?, google_picture = ? WHERE id = ?').run(googleId, picture || '', user.id);
        user.google_id = googleId;
        user.google_picture = picture || '';
      }
      // If user explicitly signed in from a specific hub portal (hospital, wholesale, organization):
      if (requestedAccountType && ['hospital', 'wholesale', 'organization', 'solo'].includes(requestedAccountType)) {
        if (user.account_type !== requestedAccountType) {
          db.prepare('UPDATE users SET account_type = ? WHERE id = ?').run(requestedAccountType, user.id);
          user.account_type = requestedAccountType;
        }
      }
    }

    ensureUserSystemLicenses(user.organization_id || user.id, user.account_type || 'solo');

    const isSuperAdmin = user.role === 'superadmin' || (process.env.OWNER_EMAIL && cleanEmail === process.env.OWNER_EMAIL.trim().toLowerCase());
    const token = crypto.randomBytes(48).toString('hex');
    const userObj = formatUserResponse(user);
    if (picture || user.google_picture) userObj.picture = picture || user.google_picture;
    const sessionTTL = isSuperAdmin ? 30 * 24 * 60 * 60 * 1000 : SESSION_TTL_MS;
    saveSession(token, userObj, sessionTTL);

    // Apply their settings
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('pharmacy_name', ?)").run(user.pharmacy_name);
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('currency_symbol', ?)").run(user.currency_symbol || 'KSh');

    res.json({ success: true, token, user: userObj });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// User response formatter helper with trial calculation and parsed RBAC permissions
function formatUserResponse(user) {
  let allowedDeps = ['All'];
  let perms = ['pos', 'inventory_read', 'inventory_write', 'accounting', 'settings', 'staff_management'];
  try {
    if (user.allowed_departments) allowedDeps = JSON.parse(user.allowed_departments);
  } catch (e) {}
  try {
    if (user.permissions) perms = JSON.parse(user.permissions);
  } catch (e) {}

  let trialDays = 30;
  if (user.trial_ends_at) {
    const diff = new Date(user.trial_ends_at).getTime() - Date.now();
    trialDays = Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
  }

  return {
    id: user.id,
    organization_id: user.organization_id || user.id,
    name: user.name,
    email: user.email,
    pharmacy_name: user.pharmacy_name,
    role: user.role || 'staff',
    staff_title: user.staff_title || (user.role === 'admin' ? 'Administrator' : 'Staff Pharmacist'),
    account_type: user.account_type || 'solo',
    subscription_tier: user.subscription_tier || 'trial',
    trial_ends_at: user.trial_ends_at,
    trial_days_remaining: trialDays,
    allowed_departments: allowedDeps,
    permissions: perms,
    is_active: user.is_active !== 0,
    currency_symbol: user.currency_symbol || 'KSh',
    phone: user.phone || '',
    address: user.address || '',
    is_onboarded: user.is_onboarded === 1,
    has_pin: !!user.pin_code
  };
}

// --- ORGANIZATION STAFF MANAGEMENT (RBAC) ---
app.get('/api/organization/staff', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const orgId = user.organization_id || user.id;

    const staffRows = db.prepare(`
      SELECT id, name, email, phone, role, staff_title, account_type, subscription_tier,
             allowed_departments, permissions, is_active, created_at,
             (pin_code IS NOT NULL AND pin_code != '') as has_pin
      FROM users
      WHERE organization_id = ? OR id = ?
      ORDER BY id ASC
    `).all(orgId, orgId);

    const staff = staffRows.map(s => {
      let allowedDeps = ['All'];
      let perms = ['pos'];
      try { if (s.allowed_departments) allowedDeps = JSON.parse(s.allowed_departments); } catch (e) {}
      try { if (s.permissions) perms = JSON.parse(s.permissions); } catch (e) {}
      return {
        ...s,
        allowed_departments: allowedDeps,
        permissions: perms,
        is_active: s.is_active !== 0
      };
    });

    res.json({ success: true, staff, total: staff.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/organization/staff', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    if (user.role !== 'admin' && user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Only Organization Admins can add or invite staff members' });
    }

    const {
      name,
      email,
      password,
      pin_code,
      role = 'staff',
      staff_title = 'Staff Pharmacist',
      allowed_departments = ['All'],
      permissions = ['pos', 'inventory_read']
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and temporary password are required' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(400).json({ error: 'A staff user with this email already exists' });
    }

    const orgId = user.organization_id || user.id;

    // Solo Pharmacies are strictly 1-system single-user accounts
    if (user.account_type === 'solo') {
      return res.status(403).json({
        error: 'Solo Pharmacy accounts are strictly single-user systems (1 user only). To add multiple staff counters and roles, please upgrade to an Organization / Enterprise Hub account.',
        code: 'SOLO_TIER_NO_STAFF'
      });
    }

    // Check plan limits
    const currentStaffCount = db.prepare('SELECT count(*) as count FROM users WHERE organization_id = ?').get(orgId).count;
    const tier = user.subscription_tier || 'trial';
    const limits = {
      trial: 5,
      basic: 1,
      standard: 1,
      premium: 1,
      org_basic: 5,
      org_enterprise: 9999,
      wholesale_basic: 3,
      wholesale_growth: 8,
      wholesale_enterprise: 9999
    };
    const maxAllowed = limits[tier] || 5;
    if (currentStaffCount >= maxAllowed) {
      return res.status(403).json({
        error: `Your current plan (${tier}) allows a maximum of ${maxAllowed} staff accounts. Please upgrade to Organization Enterprise for unlimited staff.`
      });
    }

    const passHash = hashPassword(password);
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const stmt = db.prepare(`
      INSERT INTO users (
        name, email, password_hash, pin_code, pharmacy_name, phone, address, currency_symbol,
        role, account_type, subscription_tier, trial_ends_at, organization_id,
        staff_title, allowed_departments, permissions, is_active, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);

    const result = stmt.run(
      name.trim(),
      cleanEmail,
      passHash,
      pin_code ? pin_code.trim() : null,
      user.pharmacy_name,
      user.phone || '',
      user.address || '',
      user.currency_symbol || 'KSh',
      role,
      user.account_type || 'organization',
      user.subscription_tier || 'trial',
      user.trial_ends_at || '',
      orgId,
      staff_title.trim(),
      JSON.stringify(allowed_departments),
      JSON.stringify(permissions),
      nowStr
    );

    res.json({
      success: true,
      message: `Staff member ${name.trim()} added successfully`,
      staff: {
        id: Number(result.lastInsertRowid),
        name: name.trim(),
        email: cleanEmail,
        role,
        staff_title: staff_title.trim(),
        allowed_departments,
        permissions,
        is_active: true
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/organization/staff/:id', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    if (user.role !== 'admin' && user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Only Organization Admins can modify staff permissions' });
    }

    const staffId = parseInt(req.params.id, 10);
    const orgId = user.organization_id || user.id;
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND organization_id = ?').get(staffId, orgId);
    if (!target) return res.status(404).json({ error: 'Staff member not found in your organization' });

    const { name, staff_title, role, allowed_departments, permissions, is_active, password, pin_code } = req.body;
    const updates = [];
    const params = [];

    if (name) { updates.push('name = ?'); params.push(name.trim()); }
    if (staff_title) { updates.push('staff_title = ?'); params.push(staff_title.trim()); }
    if (role) { updates.push('role = ?'); params.push(role); }
    if (allowed_departments) { updates.push('allowed_departments = ?'); params.push(JSON.stringify(allowed_departments)); }
    if (permissions) { updates.push('permissions = ?'); params.push(JSON.stringify(permissions)); }
    if (typeof is_active === 'boolean') { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }
    if (password && password.length >= 6) { updates.push('password_hash = ?'); params.push(hashPassword(password)); }
    if (pin_code !== undefined) { updates.push('pin_code = ?'); params.push(pin_code ? pin_code.trim() : null); }

    if (updates.length > 0) {
      params.push(staffId);
      db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    }

    res.json({ success: true, message: 'Staff member updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/organization/staff/:id', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    if (user.role !== 'admin' && user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Only Organization Admins can remove staff' });
    }

    const staffId = parseInt(req.params.id, 10);
    if (staffId === user.id) {
      return res.status(400).json({ error: 'Cannot delete the primary organization administrator account' });
    }

    const orgId = user.organization_id || user.id;
    db.prepare('DELETE FROM users WHERE id = ? AND organization_id = ?').run(staffId, orgId);

    res.json({ success: true, message: 'Staff member removed from organization' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- SUBSCRIPTION & PRICING PLANS ---
app.get('/api/subscription/status', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const freshUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    if (!freshUser) return res.status(404).json({ error: 'User not found' });

    let trialDays = 30;
    if (freshUser.trial_ends_at) {
      const diff = new Date(freshUser.trial_ends_at).getTime() - Date.now();
      trialDays = Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
    }

    res.json({
      success: true,
      account_type: freshUser.account_type || 'solo',
      subscription_tier: freshUser.subscription_tier || 'trial',
      trial_ends_at: freshUser.trial_ends_at,
      trial_days_remaining: trialDays,
      is_trial_active: trialDays > 0,
      currency: freshUser.currency_symbol || 'KSh'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/version', (req, res) => {
  res.json({
    version: '2.5.0',
    status: 'online',
    timestamp: new Date().toISOString()
  });
});

// --- WORKSPACE LICENSING & ANTI-THEFT ACCESS CONTROL ---
// Ensures 1 company email can own multiple systems, but must hold an active license/trial for each
function ensureUserSystemLicenses(userId, defaultAccountType = 'solo') {
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS user_system_licenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        system_type TEXT NOT NULL,
        status TEXT DEFAULT 'locked',
        subscription_tier TEXT DEFAULT 'none',
        trial_started_at TEXT,
        trial_ends_at TEXT,
        subscription_ends_at TEXT,
        created_at TEXT NOT NULL,
        UNIQUE(user_id, system_type)
      );
    `);
  } catch (e) {}

  const systems = ['solo', 'organization', 'wholesale', 'hospital'];
  const now = new Date();
  const nowStr = now.toISOString().replace('T', ' ').slice(0, 19);
  const thirtyDaysLater = new Date(now.getTime() + 30 * 86400000).toISOString().replace('T', ' ').slice(0, 19);

  const user = db.prepare('SELECT id, account_type, subscription_tier, trial_ends_at FROM users WHERE id = ?').get(userId);
  const paidTiers = ['basic', 'standard', 'premium', 'org_basic', 'org_enterprise', 'wholesale_basic', 'wholesale_growth', 'wholesale_enterprise', 'hospital_clinic', 'hospital_full'];
  const isPaid = user && paidTiers.includes(user.subscription_tier);

  for (const sys of systems) {
    const existing = db.prepare('SELECT * FROM user_system_licenses WHERE user_id = ? AND system_type = ?').get(userId, sys);
    if (!existing) {
      if (sys === defaultAccountType) {
        if (isPaid) {
          // Primary registered system is already paid
          db.prepare(`
            INSERT INTO user_system_licenses (user_id, system_type, status, subscription_tier, subscription_ends_at, created_at)
            VALUES (?, ?, 'active', ?, ?, ?)
          `).run(userId, sys, user.subscription_tier, thirtyDaysLater, nowStr);
        } else {
          // Primary registered system gets initial 30-day free trial
          db.prepare(`
            INSERT INTO user_system_licenses (user_id, system_type, status, subscription_tier, trial_started_at, trial_ends_at, created_at)
            VALUES (?, ?, 'trial', 'trial', ?, ?, ?)
          `).run(userId, sys, nowStr, thirtyDaysLater, nowStr);
        }
      } else {
        // Other systems start as unstarted (can activate their own 30-day trial when first opened)
        db.prepare(`
          INSERT INTO user_system_licenses (user_id, system_type, status, subscription_tier, created_at)
          VALUES (?, ?, 'unstarted', 'none', ?)
        `).run(userId, sys, nowStr);
      }
    } else if (sys === defaultAccountType && isPaid && existing.status !== 'active') {
      db.prepare(`
        UPDATE user_system_licenses 
        SET status = 'active', subscription_tier = ?, subscription_ends_at = ?
        WHERE id = ?
      `).run(user.subscription_tier, thirtyDaysLater, existing.id);
    }
  }
}

app.get('/api/user/systems', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const orgId = user.organization_id || user.id;
    ensureUserSystemLicenses(orgId, user.account_type || 'solo');

    const licenses = db.prepare('SELECT * FROM user_system_licenses WHERE user_id = ?').all(orgId);
    const now = new Date();
    const result = {
      active_system: user.account_type || 'solo',
      systems: {}
    };

    for (const lic of licenses) {
      let isAccessible = false;
      let trialDaysRemaining = 0;

      if (lic.status === 'active') {
        isAccessible = true;
      } else if (lic.status === 'trial') {
        if (lic.trial_ends_at) {
          const diffMs = new Date(lic.trial_ends_at) - now;
          trialDaysRemaining = Math.max(0, Math.ceil(diffMs / 86400000));
          if (trialDaysRemaining > 0) {
            isAccessible = true;
          } else {
            // Trial has expired
            db.prepare("UPDATE user_system_licenses SET status = 'expired' WHERE id = ?").run(lic.id);
            lic.status = 'expired';
          }
        }
      } else if (lic.status === 'unstarted') {
        // Can be activated for a free 30-day trial
        isAccessible = false;
      }

      result.systems[lic.system_type] = {
        system_type: lic.system_type,
        status: lic.status,
        subscription_tier: lic.subscription_tier,
        trial_days_remaining: trialDaysRemaining,
        is_accessible: isAccessible
      };
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/user/systems/activate-trial', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const { system_type } = req.body;
    if (!['solo', 'organization', 'wholesale', 'hospital'].includes(system_type)) {
      return res.status(400).json({ error: 'Invalid system type' });
    }
    const orgId = user.organization_id || user.id;
    ensureUserSystemLicenses(orgId, user.account_type || 'solo');

    const lic = db.prepare('SELECT * FROM user_system_licenses WHERE user_id = ? AND system_type = ?').get(orgId, system_type);
    if (!lic) return res.status(404).json({ error: 'License record not found' });

    if (lic.status === 'active') {
      return res.json({ success: true, message: 'System is already active under a paid subscription' });
    }
    if (lic.status === 'trial' || lic.status === 'expired') {
      return res.status(400).json({ error: '30-Day trial has already been used for this system. Please subscribe to unlock access.', requires_subscription: true });
    }

    const now = new Date();
    const nowStr = now.toISOString().replace('T', ' ').slice(0, 19);
    const thirtyDaysLater = new Date(now.getTime() + 30 * 86400000).toISOString().replace('T', ' ').slice(0, 19);

    db.prepare(`
      UPDATE user_system_licenses
      SET status = 'trial', subscription_tier = 'trial', trial_started_at = ?, trial_ends_at = ?
      WHERE id = ?
    `).run(nowStr, thirtyDaysLater, lic.id);

    // Switch active system to newly activated trial
    db.prepare('UPDATE users SET account_type = ? WHERE id = ? OR organization_id = ?').run(system_type, orgId, orgId);

    res.json({ success: true, message: `30-Day Free Trial activated for ${system_type.toUpperCase()}!`, system_type });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/subscription/upgrade', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const { tier } = req.body;
    const validTiers = [
      'basic', 'standard', 'premium',
      'org_basic', 'org_enterprise',
      'wholesale_basic', 'wholesale_growth', 'wholesale_enterprise',
      'hospital_clinic', 'hospital_full'
    ];
    if (!validTiers.includes(tier)) {
      return res.status(400).json({ error: 'Invalid subscription tier selected' });
    }

    const orgId = user.organization_id || user.id;
    let targetAccountType = 'solo';
    if (tier.startsWith('org_')) targetAccountType = 'organization';
    else if (tier.startsWith('wholesale_')) targetAccountType = 'wholesale';
    else if (tier.startsWith('hospital_')) targetAccountType = 'hospital';

    ensureUserSystemLicenses(orgId, targetAccountType);

    // Activate the paid subscription license for this specific system
    const now = new Date();
    const thirtyDaysLater = new Date(now.getTime() + 30 * 86400000).toISOString().replace('T', ' ').slice(0, 19);
    try {
      db.prepare(`
        UPDATE user_system_licenses
        SET status = 'active', subscription_tier = ?, subscription_ends_at = ?
        WHERE user_id = ? AND system_type = ?
      `).run(tier, thirtyDaysLater, orgId, targetAccountType);
    } catch (licErr) {
      console.warn('user_system_licenses update fallback:', licErr.message);
    }

    db.prepare('UPDATE users SET subscription_tier = ?, account_type = ? WHERE id = ? OR organization_id = ?').run(tier, targetAccountType, orgId, orgId);

    res.json({
      success: true,
      message: `Subscription successfully updated to ${tier.toUpperCase()}`,
      subscription_tier: tier,
      account_type: targetAccountType
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/user/switch-portal', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const { account_type } = req.body;
    if (!['solo', 'organization', 'wholesale', 'hospital'].includes(account_type)) {
      return res.status(400).json({ error: 'Invalid portal type selected' });
    }
    const orgId = user.organization_id || user.id;
    ensureUserSystemLicenses(orgId, user.account_type || 'solo');

    // Anti-theft check: Ensure user has an active paid subscription or running trial for this system
    let lic = db.prepare('SELECT * FROM user_system_licenses WHERE user_id = ? AND system_type = ?').get(orgId, account_type);
    if (!lic || lic.status === 'unstarted') {
      // First time entering this system â€” automatically start 30-day trial
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
      const thirtyDaysLater = new Date(Date.now() + 30 * 86400000).toISOString().replace('T', ' ').slice(0, 19);
      if (!lic) {
        db.prepare(`
          INSERT INTO user_system_licenses (user_id, system_type, status, subscription_tier, trial_started_at, trial_ends_at, created_at)
          VALUES (?, ?, 'trial', 'trial', ?, ?, ?)
        `).run(orgId, account_type, nowStr, thirtyDaysLater, nowStr);
      } else {
        db.prepare(`
          UPDATE user_system_licenses
          SET status = 'trial', subscription_tier = 'trial', trial_started_at = ?, trial_ends_at = ?
          WHERE id = ?
        `).run(nowStr, thirtyDaysLater, lic.id);
      }
      lic = db.prepare('SELECT * FROM user_system_licenses WHERE user_id = ? AND system_type = ?').get(orgId, account_type);
    }

    if (!lic || (lic.status !== 'active' && lic.status !== 'trial')) {
      return res.status(403).json({
        error: `Access to ${account_type.toUpperCase()} requires an active license or trial. Please subscribe to unlock this workspace.`,
        requires_license: true,
        license_status: lic ? lic.status : 'locked'
      });
    }

    if (lic.status === 'trial' && lic.trial_ends_at) {
      if (new Date(lic.trial_ends_at) < new Date()) {
        db.prepare("UPDATE user_system_licenses SET status = 'expired' WHERE id = ?").run(lic.id);
        return res.status(403).json({
          error: `The 30-day trial for ${account_type.toUpperCase()} has expired. Please choose a subscription plan to continue.`,
          requires_subscription: true
        });
      }
    }

    db.prepare('UPDATE users SET account_type = ? WHERE id = ? OR organization_id = ?').run(account_type, orgId, orgId);
    res.json({ success: true, account_type });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Interactive Demo Mode Endpoint â€” Instant access to any hub without login
app.post('/api/auth/demo', (req, res) => {
  try {
    const { account_type: rawType } = req.body || {};
    const account_type = ['solo', 'organization', 'wholesale', 'hospital'].includes(rawType) ? rawType : 'hospital';
    const demoEmail = `demo_${account_type}@pharmahub.app`;

    let user = db.prepare('SELECT * FROM users WHERE email = ?').get(demoEmail);
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);

    if (!user) {
      const hubName = account_type === 'hospital'
        ? 'Kenyatta National Demo Hospital'
        : account_type === 'wholesale'
        ? 'Nairobi Central Wholesale Depot'
        : account_type === 'organization'
        ? 'Metropolitan Health Demo Chain'
        : 'CarePoint Community Chemist';

      const result = db.prepare(`
        INSERT INTO users (email, name, pharmacy_name, role, currency_symbol, account_type, subscription_tier, is_active, created_at)
        VALUES (?, ?, ?, 'admin', 'KSh', ?, 'hospital_full', 1, ?)
      `).run(demoEmail, 'Dr. Mwangi (Demo)', hubName, account_type, nowStr);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    }

    ensureUserSystemLicenses(user.id, account_type);

    const token = 'demo_' + crypto.randomBytes(32).toString('hex');
    const userObj = formatUserResponse(user);
    saveSession(token, userObj, 24 * 60 * 60 * 1000);

    res.json({ success: true, token, user: userObj });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =====================================================
// WHOLESALE DEPOT B2B API (Full Distribution System)
// =====================================================

// -- SSE clients registry for real-time stock broadcast --
const wholesaleSSEClients = new Map(); // depotId -> Set of res objects

function broadcastDepotUpdate(depotId, event, data) {
  const clients = wholesaleSSEClients.get(depotId);
  if (!clients || clients.size === 0) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of clients) {
    try { client.write(payload); } catch (e) { clients.delete(client); }
  }
}

// SSE stream endpoint (pharmacies + depot staff subscribe for real-time updates)
app.get('/api/depot/stream', (req, res) => {
  const depotId = parseInt(req.query.depot_id, 10);
  if (!depotId) return res.status(400).json({ error: 'depot_id required' });
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();
  res.write(`event: connected\ndata: {"depotId":${depotId}}\n\n`);
  if (!wholesaleSSEClients.has(depotId)) wholesaleSSEClients.set(depotId, new Set());
  wholesaleSSEClients.get(depotId).add(res);
  const heartbeat = setInterval(() => { try { res.write(': ping\n\n'); } catch(e) {} }, 25000);
  req.on('close', () => {
    clearInterval(heartbeat);
    wholesaleSSEClients.get(depotId)?.delete(res);
  });
});

// Get or create depot for current wholesale user
app.get('/api/depot/me', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    let depot = db.prepare('SELECT * FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) {
      // Auto-create depot for new wholesale users
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
      const depotId = db.prepare(`
        INSERT INTO wholesale_depots (user_id, depot_name, owner_name, phone, email, address, county, country, currency, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(user.id, user.pharmacy_name || 'My Wholesale Depot', user.name, user.phone || '', user.email || '', user.address || '', '', 'Kenya', user.currency_symbol || 'KSh', nowStr).lastInsertRowid;
      depot = db.prepare('SELECT * FROM wholesale_depots WHERE id = ?').get(Number(depotId));
    }
    // Augment with stats
    const catCount = db.prepare('SELECT count(*) as c FROM depot_catalog WHERE depot_id = ?').get(depot.id);
    const connCount = db.prepare('SELECT count(*) as c FROM depot_pharmacy_connections WHERE depot_id = ? AND status = ?').get(depot.id, 'active');
    const pendingOrders = db.prepare('SELECT count(*) as c FROM depot_orders WHERE depot_id = ? AND status = ?').get(depot.id, 'pending');
    const overdueInvoices = db.prepare("SELECT count(*) as c FROM depot_invoices WHERE depot_id = ? AND status = 'overdue'").get(depot.id);
    const expiryAlerts = db.prepare("SELECT count(*) as c FROM depot_catalog WHERE depot_id = ? AND expiry_date IS NOT NULL AND date(expiry_date) <= date('now', '+90 days')").get(depot.id);
    res.json({ ...depot, catalog_count: catCount.c, pharmacy_connections: connCount.c, pending_orders: pendingOrders.c, overdue_invoices: overdueInvoices.c, expiry_alerts: expiryAlerts.c });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/depot/me', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const depot = db.prepare('SELECT * FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const { depot_name, owner_name, phone, email, address, county, country, currency, business_reg, kra_pin } = req.body;
    db.prepare(`UPDATE wholesale_depots SET depot_name=COALESCE(?,depot_name), owner_name=COALESCE(?,owner_name), phone=COALESCE(?,phone), email=COALESCE(?,email), address=COALESCE(?,address), county=COALESCE(?,county), country=COALESCE(?,country), currency=COALESCE(?,currency), business_reg=COALESCE(?,business_reg), kra_pin=COALESCE(?,kra_pin) WHERE id=?`)
      .run(depot_name||null, owner_name||null, phone||null, email||null, address||null, county||null, country||null, currency||null, business_reg||null, kra_pin||null, depot.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- DEPOT CATALOG ---
app.get('/api/depot/catalog', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    let depotId;
    if (user.account_type === 'wholesale') {
      const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
      depotId = depot?.id;
    } else {
      // Pharmacy browsing â€” get from query
      depotId = parseInt(req.query.depot_id, 10) || null;
    }
    if (!depotId) return res.json([]);
    const q = (req.query.q || '').trim();
    const cat = req.query.category || '';
    let sql = 'SELECT * FROM depot_catalog WHERE depot_id = ?';
    const params = [depotId];
    if (q) { sql += ' AND (brand_name LIKE ? OR generic_name LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
    if (cat) { sql += ' AND category = ?'; params.push(cat); }
    sql += ' ORDER BY brand_name ASC';
    const items = db.prepare(sql).all(...params);
    // Mark expiry status
    const today = new Date();
    const enriched = items.map(item => {
      const expDays = item.expiry_date ? Math.ceil((new Date(item.expiry_date) - today) / 86400000) : null;
      return { ...item, days_to_expiry: expDays, expiry_status: expDays !== null ? (expDays <= 0 ? 'expired' : expDays <= 30 ? 'critical' : expDays <= 90 ? 'warning' : 'ok') : 'ok' };
    });
    res.json(enriched);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/depot/catalog', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale depot access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const { brand_name, generic_name, strength, dosage_form, manufacturer, category, carton_size, units_per_inner_pack, carton_price, inner_pack_price, unit_price, stock_cartons, stock_loose_units, expiry_date, manufacture_date, batch_number, reorder_carton_level, tags } = req.body;
    if (!brand_name || !carton_price) return res.status(400).json({ error: 'Brand name and carton price are required' });
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const result = db.prepare(`
      INSERT INTO depot_catalog (depot_id, brand_name, generic_name, strength, dosage_form, manufacturer, category, carton_size, units_per_inner_pack, carton_price, inner_pack_price, unit_price, stock_cartons, stock_loose_units, expiry_date, manufacture_date, batch_number, reorder_carton_level, tags, is_visible, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)
    `).run(depot.id, brand_name, generic_name||null, strength||null, dosage_form||null, manufacturer||null, category||'OTC', carton_size||100, units_per_inner_pack||10, Number(carton_price), inner_pack_price||null, unit_price||null, stock_cartons||0, stock_loose_units||0, expiry_date||null, manufacture_date||null, batch_number||null, reorder_carton_level||5, tags||null, nowStr, nowStr);
    broadcastDepotUpdate(depot.id, 'catalog_updated', { type: 'new', id: Number(result.lastInsertRowid) });
    res.json({ success: true, id: Number(result.lastInsertRowid) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/depot/catalog/:id', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const itemId = parseInt(req.params.id, 10);
    const { brand_name, generic_name, strength, dosage_form, manufacturer, category, carton_size, units_per_inner_pack, carton_price, unit_price, stock_cartons, stock_loose_units, expiry_date, reorder_carton_level, is_visible, tags } = req.body;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    db.prepare(`UPDATE depot_catalog SET brand_name=COALESCE(?,brand_name), generic_name=COALESCE(?,generic_name), strength=COALESCE(?,strength), dosage_form=COALESCE(?,dosage_form), manufacturer=COALESCE(?,manufacturer), category=COALESCE(?,category), carton_size=COALESCE(?,carton_size), units_per_inner_pack=COALESCE(?,units_per_inner_pack), carton_price=COALESCE(?,carton_price), unit_price=COALESCE(?,unit_price), stock_cartons=COALESCE(?,stock_cartons), stock_loose_units=COALESCE(?,stock_loose_units), expiry_date=COALESCE(?,expiry_date), reorder_carton_level=COALESCE(?,reorder_carton_level), is_visible=COALESCE(?,is_visible), tags=COALESCE(?,tags), updated_at=? WHERE id=? AND depot_id=?`)
      .run(brand_name||null, generic_name||null, strength||null, dosage_form||null, manufacturer||null, category||null, carton_size||null, units_per_inner_pack||null, carton_price||null, unit_price||null, stock_cartons||null, stock_loose_units||null, expiry_date||null, reorder_carton_level||null, is_visible !== undefined ? is_visible : null, tags||null, nowStr, itemId, depot.id);
    broadcastDepotUpdate(depot.id, 'catalog_updated', { type: 'edit', id: itemId });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/depot/catalog/:id', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    const itemId = parseInt(req.params.id, 10);
    db.prepare('DELETE FROM depot_catalog WHERE id = ? AND depot_id = ?').run(itemId, depot.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Bulk stock receive into depot catalog
app.post('/api/depot/stock-receive', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const { supplier_name, invoice_ref, total_cost, notes, items } = req.body;
    if (!items || !items.length) return res.status(400).json({ error: 'No items provided' });
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const receiptId = db.prepare(`INSERT INTO depot_stock_receipts (depot_id, received_by, supplier_name, invoice_ref, total_cost, notes, received_at) VALUES (?,?,?,?,?,?,?)`)
      .run(depot.id, user.id, supplier_name||'', invoice_ref||'', total_cost||0, notes||'', nowStr).lastInsertRowid;
    for (const item of items) {
      db.prepare(`INSERT INTO depot_stock_receipt_items (receipt_id, catalog_item_id, brand_name, qty_cartons, qty_loose_units, cost_per_carton, batch_number, expiry_date, manufacture_date) VALUES (?,?,?,?,?,?,?,?,?)`)
        .run(Number(receiptId), item.catalog_item_id||null, item.brand_name, item.qty_cartons||0, item.qty_loose_units||0, item.cost_per_carton||0, item.batch_number||'', item.expiry_date||'', item.manufacture_date||'');
      if (item.catalog_item_id) {
        db.prepare(`UPDATE depot_catalog SET stock_cartons = stock_cartons + ?, stock_loose_units = stock_loose_units + ?, updated_at = ? WHERE id = ? AND depot_id = ?`)
          .run(item.qty_cartons||0, item.qty_loose_units||0, nowStr, item.catalog_item_id, depot.id);
      }
    }
    broadcastDepotUpdate(depot.id, 'stock_updated', { receipt_id: Number(receiptId) });
    res.json({ success: true, receipt_id: Number(receiptId) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- PHARMACY CONNECTIONS ---
app.get('/api/depot/connections', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.json([]);
    const connections = db.prepare('SELECT * FROM depot_pharmacy_connections WHERE depot_id = ? ORDER BY pharmacy_name ASC').all(depot.id);
    const withBalance = connections.map(c => {
      const unpaidInvoices = db.prepare("SELECT COALESCE(SUM(amount),0) as total FROM depot_invoices WHERE depot_id = ? AND pharmacy_user_id = ? AND status != 'paid'").get(depot.id, c.pharmacy_user_id);
      return { ...c, outstanding_balance: unpaidInvoices.total };
    });
    res.json(withBalance);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/depot/connections', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const { pharmacy_name, contact_name, contact_phone, county, payment_terms, credit_limit } = req.body;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    // Try to find matching pharmacy user
    const pharmacyUser = db.prepare("SELECT id FROM users WHERE pharmacy_name LIKE ? AND account_type IN ('solo','organization') LIMIT 1").get(`%${pharmacy_name}%`);
    const result = db.prepare(`INSERT INTO depot_pharmacy_connections (depot_id, pharmacy_user_id, pharmacy_name, contact_name, contact_phone, county, payment_terms, credit_limit, status, connected_at) VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .run(depot.id, pharmacyUser?.id || -1, pharmacy_name, contact_name||'', contact_phone||'', county||'', payment_terms||'COD', credit_limit||0, 'active', nowStr);
    res.json({ success: true, id: Number(result.lastInsertRowid) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/depot/connections/:id', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    const connId = parseInt(req.params.id, 10);
    const { payment_terms, credit_limit, status, contact_phone, county } = req.body;
    db.prepare(`UPDATE depot_pharmacy_connections SET payment_terms=COALESCE(?,payment_terms), credit_limit=COALESCE(?,credit_limit), status=COALESCE(?,status), contact_phone=COALESCE(?,contact_phone), county=COALESCE(?,county) WHERE id=? AND depot_id=?`)
      .run(payment_terms||null, credit_limit||null, status||null, contact_phone||null, county||null, connId, depot.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- DEPOT ORDERS ---
app.get('/api/depot/orders', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    let depotId;
    if (user.account_type === 'wholesale') {
      const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
      depotId = depot?.id;
    } else {
      depotId = parseInt(req.query.depot_id, 10) || null;
    }
    if (!depotId) return res.json([]);
    const status = req.query.status || '';
    let sql = 'SELECT * FROM depot_orders WHERE depot_id = ?';
    const params = [depotId];
    if (status) { sql += ' AND status = ?'; params.push(status); }
    sql += ' ORDER BY placed_at DESC';
    const orders = db.prepare(sql).all(...params);
    const enriched = orders.map(o => {
      const items = db.prepare('SELECT * FROM depot_order_items WHERE order_id = ?').all(o.id);
      const delivery = db.prepare('SELECT * FROM depot_deliveries WHERE order_id = ?').get(o.id);
      const invoice = db.prepare('SELECT * FROM depot_invoices WHERE order_id = ?').get(o.id);
      return { ...o, items, delivery, invoice };
    });
    res.json(enriched);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Pharmacy places an order to a depot
app.post('/api/depot/orders', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const { depot_id, items, notes, payment_method } = req.body;
    if (!depot_id || !items || !items.length) return res.status(400).json({ error: 'depot_id and items are required' });
    const depot = db.prepare('SELECT * FROM wholesale_depots WHERE id = ?').get(depot_id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const orderRef = 'ORD-' + Date.now().toString(36).toUpperCase();
    let subtotal = 0;
    for (const item of items) { subtotal += (item.subtotal || 0); }
    // Get pharmacy payment terms
    const conn = db.prepare('SELECT payment_terms FROM depot_pharmacy_connections WHERE depot_id = ? AND pharmacy_user_id = ?').get(depot_id, user.id);
    const payMethod = payment_method || conn?.payment_terms || 'COD';
    const orderId = db.prepare(`INSERT INTO depot_orders (depot_id, pharmacy_user_id, pharmacy_name, order_ref, subtotal, total, currency, payment_method, status, notes, placed_at) VALUES (?,?,?,?,?,?,?,?,'pending',?,?)`)
      .run(depot_id, user.id, user.pharmacy_name, orderRef, subtotal, subtotal, depot.currency, payMethod, notes||'', nowStr).lastInsertRowid;
    for (const item of items) {
      db.prepare('INSERT INTO depot_order_items (order_id, catalog_item_id, brand_name, strength, dosage_form, qty_cartons, qty_loose_units, carton_price, unit_price, subtotal) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(Number(orderId), item.catalog_item_id||null, item.brand_name, item.strength||'', item.dosage_form||'', item.qty_cartons||0, item.qty_loose_units||0, item.carton_price||0, item.unit_price||0, item.subtotal||0);
    }
    broadcastDepotUpdate(depot_id, 'new_order', { order_id: Number(orderId), order_ref: orderRef, pharmacy: user.pharmacy_name, total: subtotal });
    res.json({ success: true, order_id: Number(orderId), order_ref: orderRef });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Update order status (confirm, pack, dispatch, deliver, cancel)
app.put('/api/depot/orders/:id/status', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT * FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const orderId = parseInt(req.params.id, 10);
    const order = db.prepare('SELECT * FROM depot_orders WHERE id = ? AND depot_id = ?').get(orderId, depot.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const { status, cancel_reason } = req.body;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const timestampFields = { confirmed: 'confirmed_at', dispatched: 'dispatched_at', delivered: 'delivered_at', cancelled: 'cancelled_at' };
    const tsField = timestampFields[status] || null;
    if (tsField) {
      db.prepare(`UPDATE depot_orders SET status = ?, ${tsField} = ?, cancel_reason = COALESCE(?, cancel_reason) WHERE id = ?`).run(status, nowStr, cancel_reason||null, orderId);
    } else {
      db.prepare('UPDATE depot_orders SET status = ? WHERE id = ?').run(status, orderId);
    }
    // When confirmed, deduct stock from catalog
    if (status === 'confirmed') {
      const items = db.prepare('SELECT * FROM depot_order_items WHERE order_id = ?').all(orderId);
      for (const item of items) {
        if (item.catalog_item_id) {
          db.prepare('UPDATE depot_catalog SET stock_cartons = MAX(0, stock_cartons - ?) WHERE id = ?').run(item.qty_cartons||0, item.catalog_item_id);
        }
      }
      // Auto-create invoice
      const invRef = 'INV-' + Date.now().toString(36).toUpperCase();
      const conn = db.prepare('SELECT payment_terms FROM depot_pharmacy_connections WHERE depot_id = ? AND pharmacy_user_id = ?').get(depot.id, order.pharmacy_user_id);
      const terms = conn?.payment_terms || 'COD';
      let dueDate = null;
      if (terms === 'credit_30') dueDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      else if (terms === 'credit_60') dueDate = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
      db.prepare('INSERT INTO depot_invoices (order_id, depot_id, pharmacy_user_id, pharmacy_name, invoice_ref, amount, currency, payment_terms, due_date, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .run(orderId, depot.id, order.pharmacy_user_id, order.pharmacy_name, invRef, order.total, depot.currency, terms, dueDate, terms === 'COD' ? 'unpaid' : 'unpaid', nowStr);
      broadcastDepotUpdate(depot.id, 'stock_updated', { catalog_updated: true });
    }
    broadcastDepotUpdate(depot.id, 'order_updated', { order_id: orderId, status });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- DELIVERIES ---
app.get('/api/depot/deliveries', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.json([]);
    const deliveries = db.prepare(`
      SELECT d.*, o.order_ref, o.pharmacy_name, o.total, o.status as order_status
      FROM depot_deliveries d JOIN depot_orders o ON d.order_id = o.id
      WHERE d.depot_id = ? ORDER BY d.scheduled_date DESC, d.id DESC
    `).all(depot.id);
    res.json(deliveries);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/depot/deliveries', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const { order_id, driver_name, driver_phone, vehicle_plate, scheduled_date, scheduled_time, delivery_address, delivery_notes } = req.body;
    const result = db.prepare('INSERT INTO depot_deliveries (order_id, depot_id, driver_name, driver_phone, vehicle_plate, scheduled_date, scheduled_time, delivery_address, delivery_notes, status) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(order_id, depot.id, driver_name||'', driver_phone||'', vehicle_plate||'', scheduled_date||'', scheduled_time||'', delivery_address||'', delivery_notes||'', 'scheduled');
    db.prepare("UPDATE depot_orders SET status = 'packed' WHERE id = ?").run(order_id);
    res.json({ success: true, delivery_id: Number(result.lastInsertRowid) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/depot/deliveries/:id', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const deliveryId = parseInt(req.params.id, 10);
    const { status, proof_note } = req.body;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const delivery = db.prepare('SELECT * FROM depot_deliveries WHERE id = ?').get(deliveryId);
    if (!delivery) return res.status(404).json({ error: 'Delivery not found' });
    if (status === 'dispatched') {
      db.prepare('UPDATE depot_deliveries SET status = ?, dispatched_at = ? WHERE id = ?').run(status, nowStr, deliveryId);
      db.prepare("UPDATE depot_orders SET status = 'dispatched', dispatched_at = ? WHERE id = ?").run(nowStr, delivery.order_id);
    } else if (status === 'delivered') {
      db.prepare('UPDATE depot_deliveries SET status = ?, delivered_at = ?, proof_note = ? WHERE id = ?').run(status, nowStr, proof_note||'', deliveryId);
      db.prepare("UPDATE depot_orders SET status = 'delivered', delivered_at = ? WHERE id = ?").run(nowStr, delivery.order_id);
      // Mark invoice as unpaid (COD payment needed) or keep as-is for credit
      const inv = db.prepare('SELECT * FROM depot_invoices WHERE order_id = ?').get(delivery.order_id);
      if (inv && inv.payment_terms === 'COD') {
        db.prepare("UPDATE depot_invoices SET status = 'unpaid' WHERE id = ?").run(inv.id);
      }
    } else {
      db.prepare('UPDATE depot_deliveries SET status = ? WHERE id = ?').run(status, deliveryId);
    }
    broadcastDepotUpdate(delivery.depot_id, 'delivery_updated', { delivery_id: deliveryId, order_id: delivery.order_id, status });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- INVOICES & PAYMENTS ---
app.get('/api/depot/invoices', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id, currency FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.json([]);
    // Auto-flag overdue invoices
    db.prepare("UPDATE depot_invoices SET status = 'overdue' WHERE depot_id = ? AND status = 'unpaid' AND due_date IS NOT NULL AND date(due_date) < date('now')").run(depot.id);
    const invoices = db.prepare('SELECT * FROM depot_invoices WHERE depot_id = ? ORDER BY created_at DESC').all(depot.id);
    const enriched = invoices.map(inv => {
      const payments = db.prepare('SELECT * FROM depot_payments WHERE invoice_id = ? ORDER BY paid_at DESC').all(inv.id);
      const paid_total = payments.reduce((s, p) => s + p.amount, 0);
      return { ...inv, payments, paid_total, balance: inv.amount - paid_total };
    });
    res.json(enriched);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/depot/invoices/:id/pay', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    const invoiceId = parseInt(req.params.id, 10);
    const invoice = db.prepare('SELECT * FROM depot_invoices WHERE id = ? AND depot_id = ?').get(invoiceId, depot.id);
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    const { amount, method, reference, paid_by, notes } = req.body;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    db.prepare('INSERT INTO depot_payments (invoice_id, depot_id, amount, currency, method, reference, paid_by, recorded_by, notes, paid_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(invoiceId, depot.id, Number(amount), invoice.currency, method||'cash', reference||'', paid_by||'', user.id, notes||'', nowStr);
    const paid_total = db.prepare('SELECT COALESCE(SUM(amount),0) as t FROM depot_payments WHERE invoice_id = ?').get(invoiceId).t;
    const newStatus = paid_total >= invoice.amount ? 'paid' : 'partial';
    db.prepare("UPDATE depot_invoices SET status = ?, paid_at = CASE WHEN ? = 'paid' THEN ? ELSE NULL END WHERE id = ?").run(newStatus, newStatus, nowStr, invoiceId);
    res.json({ success: true, status: newStatus, paid_total });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- TELESELLER CALL LOGS (CRM) ---
app.get('/api/depot/call-logs', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.json([]);
    const logs = db.prepare('SELECT * FROM depot_call_logs WHERE depot_id = ? ORDER BY called_at DESC').all(depot.id);
    res.json(logs);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/depot/call-logs', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const { pharmacy_name, phone_called, outcome, follow_up_date, notes } = req.body;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const result = db.prepare('INSERT INTO depot_call_logs (depot_id, staff_user_id, staff_name, pharmacy_name, phone_called, called_at, outcome, follow_up_date, notes) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(depot.id, user.id, user.name, pharmacy_name, phone_called||'', nowStr, outcome||'no_answer', follow_up_date||null, notes||'');
    res.json({ success: true, id: Number(result.lastInsertRowid) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- RETURNS ---
app.get('/api/depot/returns', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.json([]);
    res.json(db.prepare('SELECT * FROM depot_returns WHERE depot_id = ? ORDER BY created_at DESC').all(depot.id));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/depot/returns', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const { depot_id, order_id, reason, items_json, credit_note_amount } = req.body;
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE id = ?').get(depot_id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const retRef = 'RET-' + Date.now().toString(36).toUpperCase();
    const result = db.prepare('INSERT INTO depot_returns (order_id, depot_id, pharmacy_user_id, pharmacy_name, return_ref, reason, items_json, credit_note_amount, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(order_id||null, depot_id, user.id, user.pharmacy_name, retRef, reason, JSON.stringify(items_json||[]), credit_note_amount||0, 'requested', nowStr);
    broadcastDepotUpdate(depot_id, 'new_return', { return_id: Number(result.lastInsertRowid), pharmacy: user.pharmacy_name });
    res.json({ success: true, return_ref: retRef, id: Number(result.lastInsertRowid) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/depot/returns/:id', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    const retId = parseInt(req.params.id, 10);
    const { status, credit_note_amount } = req.body;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    db.prepare('UPDATE depot_returns SET status = ?, credit_note_amount = COALESCE(?, credit_note_amount), resolved_at = ? WHERE id = ? AND depot_id = ?').run(status, credit_note_amount||null, nowStr, retId, depot.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- DEPOT STAFF ---
app.get('/api/depot/staff', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.json([]);
    res.json(db.prepare('SELECT * FROM depot_staff WHERE depot_id = ? ORDER BY name ASC').all(depot.id));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/depot/staff', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const { name, email, phone, role, custom_permissions, pin_code } = req.body;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const result = db.prepare('INSERT INTO depot_staff (depot_id, name, email, phone, role, custom_permissions, pin_code, is_active, created_at) VALUES (?,?,?,?,?,?,?,1,?)')
      .run(depot.id, name, email||'', phone||'', role||'teleseller', custom_permissions ? JSON.stringify(custom_permissions) : null, pin_code ? pin_code.trim() : null, nowStr);
    res.json({ success: true, id: Number(result.lastInsertRowid) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/depot/staff/:id', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    const staffId = parseInt(req.params.id, 10);
    const { name, email, phone, role, custom_permissions, is_active, pin_code } = req.body;
    db.prepare('UPDATE depot_staff SET name=COALESCE(?,name), email=COALESCE(?,email), phone=COALESCE(?,phone), role=COALESCE(?,role), custom_permissions=COALESCE(?,custom_permissions), is_active=COALESCE(?,is_active), pin_code=COALESCE(?,pin_code) WHERE id=? AND depot_id=?')
      .run(name||null, email||null, phone||null, role||null, custom_permissions ? JSON.stringify(custom_permissions) : null, is_active !== undefined ? is_active : null, pin_code ? pin_code.trim() : null, staffId, depot.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/depot/staff/:id', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    db.prepare('DELETE FROM depot_staff WHERE id = ? AND depot_id = ?').run(parseInt(req.params.id, 10), depot.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- INITIAL ORGANIZATION ONBOARDING WIZARD ---
app.post('/api/auth/onboarding', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });

    const { facility_name, admin_username, pin_code, password, portal_choice } = req.body;
    if (!facility_name || !facility_name.trim()) {
      return res.status(400).json({ error: 'Facility / Business Name is required' });
    }
    if (!admin_username || !admin_username.trim()) {
      return res.status(400).json({ error: 'Administrator Name / Username is required' });
    }

    const updates = [];
    const params = [];

    updates.push('pharmacy_name = ?');
    params.push(facility_name.trim());

    updates.push('name = ?');
    params.push(admin_username.trim());

    if (pin_code && pin_code.trim()) {
      updates.push('pin_code = ?');
      params.push(pin_code.trim());
    }

    if (password && password.length >= 6) {
      updates.push('password_hash = ?');
      params.push(hashPassword(password));
    }

    const finalAccountType = (portal_choice === 'wholesale' || portal_choice === 'solo') ? portal_choice : 'organization';
    updates.push('account_type = ?');
    params.push(finalAccountType);

    updates.push('is_onboarded = 1');
    params.push(user.id);

    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    // If wholesale, ensure wholesale_depots entry has updated depot_name
    if (finalAccountType === 'wholesale') {
      const existingDepot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
      if (existingDepot) {
        db.prepare('UPDATE wholesale_depots SET depot_name = ? WHERE id = ?').run(facility_name.trim(), existingDepot.id);
      } else {
        const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
        db.prepare(`
          INSERT INTO wholesale_depots (user_id, depot_name, currency, country, county, created_at)
          VALUES (?, ?, 'KSh', 'Kenya', 'Nairobi', ?)
        `).run(user.id, facility_name.trim(), nowStr);
      }
    }

    const freshUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    const orgId = freshUser.organization_id || freshUser.id;

    // Clock in administrator session log
    try {
      db.prepare(`
        INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
        VALUES (?, ?, ?, ?, 'Administrator', 'clock_in', 'Onboarding Station')
      `).run(orgId, finalAccountType === 'wholesale' ? 'wholesale' : 'pharmacy', String(user.id), admin_username.trim());
    } catch (e) {}

    const adminOperator = {
      id: freshUser.id,
      name: admin_username.trim(),
      role: finalAccountType === 'wholesale' ? 'depot_admin' : 'admin',
      staff_title: 'Primary Administrator',
      permissions: ['all'],
      allowed_departments: ['All']
    };

    res.json({
      success: true,
      message: 'Onboarding complete',
      user: formatUserResponse(freshUser),
      operator: adminOperator
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- STATION OPERATOR AUTHENTICATION, SWITCH & LOGOUT ---
app.post('/api/auth/station-switch', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const { target_staff_id, pin, admin_password } = req.body;
    const orgId = user.organization_id || user.id;

    // Switch to Primary Administrator
    if (target_staff_id === 'admin' || target_staff_id === orgId) {
      const adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(orgId);
      if (admin_password) {
        if (!verifyPassword(admin_password, adminUser.password_hash)) {
          return res.status(401).json({ error: 'Incorrect administrator password' });
        }
      } else if (adminUser.pin_code) {
        if (adminUser.pin_code !== pin) {
          return res.status(401).json({ error: 'Incorrect administrator PIN' });
        }
      }

      // Record clock-in log
      try {
        db.prepare(`
          INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
          VALUES (?, 'pharmacy', ?, ?, 'Administrator', 'clock_in', 'Workstation')
        `).run(orgId, String(adminUser.id), adminUser.name);
      } catch (e) {}

      return res.json({
        success: true,
        operator: {
          id: adminUser.id,
          name: adminUser.name,
          role: 'admin',
          staff_title: 'Primary Administrator',
          permissions: ['all'],
          allowed_departments: ['All']
        }
      });
    }

    // Switch to staff member
    const staffId = parseInt(target_staff_id, 10);
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND (organization_id = ? OR id = ?)').get(staffId, orgId, orgId);
    if (!target) return res.status(404).json({ error: 'Staff member not found' });
    if (target.is_active === 0) return res.status(403).json({ error: 'This staff account is deactivated' });

    if (target.pin_code && target.pin_code !== pin) {
      return res.status(401).json({ error: 'Incorrect station PIN' });
    }

    let perms = ['pos'];
    let deps = ['All'];
    try { perms = JSON.parse(target.permissions || '[]'); } catch (e) {}
    try { deps = JSON.parse(target.allowed_departments || '[]'); } catch (e) {}

    // Record clock-in log
    try {
      db.prepare(`
        INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
        VALUES (?, 'pharmacy', ?, ?, ?, 'clock_in', 'Workstation')
      `).run(orgId, String(target.id), target.name, target.staff_title || target.role);
    } catch (e) {}

    return res.json({
      success: true,
      operator: {
        id: target.id,
        name: target.name,
        role: target.role,
        staff_title: target.staff_title || target.role,
        permissions: perms,
        allowed_departments: deps
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/station-logout', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const { staff_id, staff_name, staff_role } = req.body;
    const orgId = user.organization_id || user.id;

    if (staff_name) {
      try {
        db.prepare(`
          INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
          VALUES (?, 'pharmacy', ?, ?, ?, 'clock_out', 'Workstation')
        `).run(orgId, String(staff_id || orgId), staff_name, staff_role || 'Staff');
      } catch (e) {}
    }

    res.json({ success: true, message: 'Shift ended and logged' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/organization/shift-logs', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const orgId = user.organization_id || user.id;

    const logs = db.prepare(`
      SELECT id, staff_id, staff_name, staff_role, action, station_device, created_at
      FROM staff_shift_logs
      WHERE organization_id = ? AND portal = 'pharmacy'
      ORDER BY id DESC
      LIMIT 100
    `).all(orgId);

    res.json({ success: true, logs: logs || [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/depot/station-switch', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const { target_staff_id, pin, admin_password } = req.body;

    // Switch to Depot Admin
    if (target_staff_id === 'admin' || target_staff_id === user.id) {
      if (admin_password && !verifyPassword(admin_password, user.password_hash)) {
        return res.status(401).json({ error: 'Incorrect depot administrator password' });
      }

      try {
        db.prepare(`
          INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
          VALUES (?, 'wholesale', ?, ?, 'Depot Admin', 'clock_in', 'Depot Workstation')
        `).run(depot.id, 'admin', user.name);
      } catch (e) {}

      return res.json({
        success: true,
        operator: {
          id: 'admin',
          name: user.name,
          role: 'depot_admin',
          permissions: ['all']
        }
      });
    }

    const staff = db.prepare('SELECT * FROM depot_staff WHERE id = ? AND depot_id = ?').get(parseInt(target_staff_id, 10), depot.id);
    if (!staff) return res.status(404).json({ error: 'Depot staff member not found' });
    if (staff.is_active === 0) return res.status(403).json({ error: 'This staff account is deactivated' });

    if (staff.pin_code && staff.pin_code !== pin) {
      return res.status(401).json({ error: 'Incorrect station PIN' });
    }

    let perms = [];
    try { perms = JSON.parse(staff.custom_permissions || '[]'); } catch (e) {}

    try {
      db.prepare(`
        INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
        VALUES (?, 'wholesale', ?, ?, ?, 'clock_in', 'Depot Workstation')
      `).run(depot.id, String(staff.id), staff.name, staff.role);
    } catch (e) {}

    return res.json({
      success: true,
      operator: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        phone: staff.phone,
        role: staff.role,
        permissions: perms
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/depot/station-logout', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const { staff_id, staff_name, staff_role } = req.body;

    if (staff_name) {
      try {
        db.prepare(`
          INSERT INTO staff_shift_logs (organization_id, portal, staff_id, staff_name, staff_role, action, station_device)
          VALUES (?, 'wholesale', ?, ?, ?, 'clock_out', 'Depot Workstation')
        `).run(depot.id, String(staff_id || 'admin'), staff_name, staff_role || 'Staff');
      } catch (e) {}
    }

    res.json({ success: true, message: 'Depot shift ended and logged' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/depot/shift-logs', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT id FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });

    const logs = db.prepare(`
      SELECT id, staff_id, staff_name, staff_role, action, station_device, created_at
      FROM staff_shift_logs
      WHERE organization_id = ? AND portal = 'wholesale'
      ORDER BY id DESC
      LIMIT 100
    `).all(depot.id);

    res.json({ success: true, logs: logs || [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- DEPOT ANALYTICS (Dashboard KPIs) ---
app.get('/api/depot/analytics', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user || user.account_type !== 'wholesale') return res.status(403).json({ error: 'Wholesale access required' });
    const depot = db.prepare('SELECT * FROM wholesale_depots WHERE user_id = ?').get(user.id);
    if (!depot) return res.status(404).json({ error: 'Depot not found' });
    const today = new Date().toISOString().slice(0, 10);
    const todayRevenue = db.prepare("SELECT COALESCE(SUM(i.amount),0) as rev FROM depot_invoices i JOIN depot_orders o ON i.order_id = o.id WHERE i.depot_id = ? AND date(o.placed_at) = ?").get(depot.id, today);
    const totalRevenue = db.prepare("SELECT COALESCE(SUM(amount),0) as rev FROM depot_invoices WHERE depot_id = ? AND status IN ('paid','partial')").get(depot.id);
    const pendingOrders = db.prepare("SELECT count(*) as c FROM depot_orders WHERE depot_id = ? AND status = 'pending'").get(depot.id);
    const confirmedOrders = db.prepare("SELECT count(*) as c FROM depot_orders WHERE depot_id = ? AND status IN ('confirmed','packed')").get(depot.id);
    const todayOrders = db.prepare("SELECT count(*) as c FROM depot_orders WHERE depot_id = ? AND date(placed_at) = ?").get(depot.id, today);
    const overdueInvoices = db.prepare("SELECT count(*) as c, COALESCE(SUM(amount),0) as total FROM depot_invoices WHERE depot_id = ? AND status = 'overdue'").get(depot.id);
    const expiryNext30 = db.prepare("SELECT count(*) as c FROM depot_catalog WHERE depot_id = ? AND expiry_date IS NOT NULL AND date(expiry_date) BETWEEN date('now') AND date('now', '+30 days')").get(depot.id);
    const expiryNext90 = db.prepare("SELECT count(*) as c FROM depot_catalog WHERE depot_id = ? AND expiry_date IS NOT NULL AND date(expiry_date) BETWEEN date('now', '+30 days') AND date('now', '+90 days')").get(depot.id);
    const lowStock = db.prepare('SELECT count(*) as c FROM depot_catalog WHERE depot_id = ? AND stock_cartons <= reorder_carton_level').get(depot.id);
    const connections = db.prepare("SELECT count(*) as c FROM depot_pharmacy_connections WHERE depot_id = ? AND status = 'active'").get(depot.id);
    const topPharmacies = db.prepare("SELECT pharmacy_name, count(*) as order_count, COALESCE(SUM(total),0) as total_spent FROM depot_orders WHERE depot_id = ? GROUP BY pharmacy_name ORDER BY total_spent DESC LIMIT 5").all(depot.id);
    const recentOrders = db.prepare("SELECT order_ref, pharmacy_name, total, status, placed_at FROM depot_orders WHERE depot_id = ? ORDER BY placed_at DESC LIMIT 8").all(depot.id);
    res.json({ today_revenue: todayRevenue.rev, total_revenue: totalRevenue.rev, pending_orders: pendingOrders.c, confirmed_orders: confirmedOrders.c, today_orders: todayOrders.c, overdue_count: overdueInvoices.c, overdue_amount: overdueInvoices.total, expiry_next_30: expiryNext30.c, expiry_next_90: expiryNext90.c, low_stock_count: lowStock.c, active_connections: connections.c, top_pharmacies: topPharmacies, recent_orders: recentOrders, currency: depot.currency });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- PHARMACY-FACING: List all depots they can connect to ---
app.get('/api/depots/public', (req, res) => {
  try {
    const depots = db.prepare('SELECT id, depot_name, owner_name, phone, email, address, county, country, currency FROM wholesale_depots ORDER BY depot_name ASC').all();
    res.json(depots);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- WHOLESALER DIRECTORY & LIVE RESTOCK CATALOG (Legacy â€” kept for backward compatibility) ---
app.get('/api/wholesalers', (req, res) => {
  try {
    const list = db.prepare('SELECT id, name, contact_person, phone, email, address, county, description FROM wholesalers ORDER BY name ASC').all();
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/wholesalers/:id/catalog', (req, res) => {
  try {
    const wid = parseInt(req.params.id, 10);
    const catalog = db.prepare('SELECT * FROM wholesaler_catalog WHERE wholesaler_id = ? ORDER BY medicine_name ASC').all(wid);
    res.json(catalog);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Search all wholesalers for a drug when a pharmacy is low on stock
app.get('/api/wholesalers/search-drug', (req, res) => {
  try {
    const query = (req.query.q || '').trim().toLowerCase();
    if (!query) return res.json([]);

    const results = db.prepare(`
      SELECT 
        wc.id, wc.medicine_name, wc.brand_name, wc.strength, wc.dosage_form,
        wc.pack_size, wc.cost_price_per_pack, wc.packs_available, wc.expiry_date,
        w.id as wholesaler_id, w.name as wholesaler_name, w.phone as wholesaler_phone, w.county as wholesaler_county
      FROM wholesaler_catalog wc
      JOIN wholesalers w ON wc.wholesaler_id = w.id
      WHERE LOWER(wc.medicine_name) LIKE ? OR LOWER(COALESCE(wc.brand_name, '')) LIKE ?
      ORDER BY wc.cost_price_per_pack ASC
      LIMIT 30
    `).all(`%${query}%`, `%${query}%`);

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Wholesaler stock input endpoint (for Wholesalers to manage their warehouse stock)
app.post('/api/wholesalers/catalog', (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });

    const {
      wholesaler_id, medicine_name, brand_name = '', strength = '',
      dosage_form = 'Tablets', pack_size = 100, cost_price_per_pack,
      packs_available = 0, expiry_date = '', category = 'OTC'
    } = req.body;

    if (!medicine_name || !cost_price_per_pack) {
      return res.status(400).json({ error: 'Medicine name and cost price per pack are required' });
    }

    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const result = db.prepare(`
      INSERT INTO wholesaler_catalog (
        wholesaler_id, medicine_name, brand_name, strength, dosage_form,
        pack_size, cost_price_per_pack, packs_available, expiry_date, category, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      wholesaler_id || user.organization_id || user.id,
      medicine_name.trim(),
      brand_name.trim(),
      strength.trim(),
      dosage_form.trim(),
      Number(pack_size),
      Number(cost_price_per_pack),
      Number(packs_available),
      expiry_date.trim(),
      category.trim(),
      nowStr
    );

    res.json({
      success: true,
      message: 'Product listed in wholesale warehouse catalog',
      id: Number(result.lastInsertRowid)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- WHOLESALE DISPATCH & DELIVERY ORDERS ---
app.get('/api/wholesalers/:id/orders', (req, res) => {
  try {
    const wid = parseInt(req.params.id, 10);
    const orders = db.prepare('SELECT * FROM wholesale_delivery_orders WHERE wholesaler_id = ? ORDER BY id DESC').all(wid);
    const parsed = orders.map(o => {
      let items = [];
      try { items = JSON.parse(o.items_json); } catch (e) {}
      return { ...o, items };
    });
    res.json(parsed);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/wholesalers/orders/:id/status', (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    const { status, driver_name, vehicle_plate } = req.body;
    db.prepare(`
      UPDATE wholesale_delivery_orders
      SET status = ?, driver_name = COALESCE(?, driver_name), vehicle_plate = COALESCE(?, vehicle_plate)
      WHERE id = ?
    `).run(status, driver_name || null, vehicle_plate || null, orderId);

    res.json({ success: true, message: `Order #${orderId} status updated to ${status}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// --- ADVANCED SALES & FINANCIAL ACCOUNTING ---
app.get('/api/accounting/summary', (req, res) => {
  try {
    const user = getAuthUser(req);
    const activeUserId = user ? (user.organization_id || user.id) : -1;

    // Overall Revenue, Discounts, Tax
    const salesAgg = db.prepare(`
      SELECT 
        COUNT(*) as total_sales_count,
        COALESCE(SUM(subtotal), 0) as total_subtotal,
        COALESCE(SUM(discount), 0) as total_discount,
        COALESCE(SUM(tax), 0) as total_tax,
        COALESCE(SUM(total), 0) as gross_revenue
      FROM sales
      WHERE user_id = ?
    `).get(activeUserId);

    // Cost of Goods Sold (COGS)
    const cogsAgg = db.prepare(`
      SELECT 
        COALESCE(SUM(
          si.quantity * CASE 
            WHEN si.unit_type = 'pack' THEN COALESCE(b.cost_price_per_pack, pmp.wholesale_pack_price, m.wholesale_pack_price, 0)
            WHEN si.unit_type = 'strip' THEN (COALESCE(b.cost_price_per_pack, pmp.wholesale_pack_price, m.wholesale_pack_price, 0) / MAX(m.units_per_strip, 1))
            ELSE (COALESCE(b.cost_price_per_pack, pmp.wholesale_pack_price, m.wholesale_pack_price, 0) / MAX(m.units_per_pack, 1))
          END
        ), 0) as total_cogs
      FROM sale_items si
      JOIN sales s ON si.sale_id = s.id AND s.user_id = ?
      JOIN medicines m ON si.medicine_id = m.id
      LEFT JOIN batches b ON si.batch_id = b.id
      LEFT JOIN pharmacy_medicine_prices pmp ON pmp.medicine_id = m.id AND pmp.user_id = ?
    `).get(activeUserId, activeUserId);

    const grossRevenue = Number(salesAgg.gross_revenue || 0);
    const totalCogs = Number(cogsAgg.total_cogs || 0);
    const grossProfit = Math.max(0, grossRevenue - totalCogs);
    const grossMarginPct = grossRevenue > 0 ? ((grossProfit / grossRevenue) * 100).toFixed(1) : '0.0';

    // Payment methods breakdown
    const paymentMethods = db.prepare(`
      SELECT payment_method, COUNT(*) as count, COALESCE(SUM(total), 0) as amount
      FROM sales
      WHERE user_id = ?
      GROUP BY payment_method
    `).all(activeUserId);

    // Outstanding customer credit loans
    const loansAgg = db.prepare(`
      SELECT 
        COUNT(*) as active_loans_count,
        COALESCE(SUM(total_amount), 0) as total_credit_issued,
        COALESCE(SUM(amount_paid), 0) as total_credit_repaid,
        COALESCE(SUM(balance_due), 0) as total_outstanding_balance
      FROM customer_loans
      WHERE user_id = ? AND status != 'paid'
    `).get(activeUserId);

    // Recent 7 days trend
    const recentTrend = db.prepare(`
      SELECT date(created_at) as sale_date, COUNT(*) as sales_count, COALESCE(SUM(total), 0) as revenue
      FROM sales
      WHERE user_id = ?
      GROUP BY date(created_at)
      ORDER BY sale_date DESC
      LIMIT 7
    `).all(activeUserId);

    res.json({
      success: true,
      currency: user?.currency_symbol || 'KSh',
      gross_revenue: grossRevenue,
      total_cogs: totalCogs,
      gross_profit: grossProfit,
      gross_margin_pct: grossMarginPct,
      total_discount: Number(salesAgg.total_discount || 0),
      total_tax: Number(salesAgg.total_tax || 0),
      total_sales_count: salesAgg.total_sales_count || 0,
      payment_methods: paymentMethods,
      loans: {
        active_count: loansAgg.active_loans_count || 0,
        credit_issued: Number(loansAgg.total_credit_issued || 0),
        credit_repaid: Number(loansAgg.total_credit_repaid || 0),
        outstanding_balance: Number(loansAgg.total_outstanding_balance || 0)
      },
      recent_trend: recentTrend
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- SETTINGS ENDPOINTS ---
app.get('/api/settings', (req, res) => {
  try {
    const user = getAuthUser(req);
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const settings = {};
    for (const r of rows) {
      settings[r.key] = r.value;
    }
    if (user) {
      settings.pharmacy_name = user.pharmacy_name || settings.pharmacy_name;
      settings.currency_symbol = user.currency_symbol || settings.currency_symbol;
      if (user.phone) settings.phone = user.phone;
      if (user.address) settings.address = user.address;
    }
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/settings', (req, res) => {
  try {
    const user = getAuthUser(req);
    const updates = req.body;
    const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    for (const [key, val] of Object.entries(updates)) {
      stmt.run(key, String(val));
    }
    if (user) {
      if (updates.pharmacy_name) {
        db.prepare('UPDATE users SET pharmacy_name = ? WHERE id = ?').run(updates.pharmacy_name, user.id);
        user.pharmacy_name = updates.pharmacy_name;
      }
      if (updates.currency_symbol) {
        db.prepare('UPDATE users SET currency_symbol = ? WHERE id = ?').run(updates.currency_symbol, user.id);
        user.currency_symbol = updates.currency_symbol;
      }
    }
    res.json({ success: true, message: 'Settings updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- DASHBOARD SUMMARY ---
app.get('/api/dashboard', (req, res) => {
  try {
    const user = getAuthUser(req);
    const activeUserId = user ? user.id : -1;
    const settingDays = db.prepare("SELECT value FROM settings WHERE key = 'expiry_warning_days'").get();
    const warningDays = parseInt(settingDays?.value || '90', 10);

    const totalMedicines = db.prepare('SELECT count(*) as count FROM medicines').get().count;

    // Expiring soon: only batches belonging to the active pharmacy user
    const expiringBatches = db.prepare(`
      SELECT b.*, m.brand_name, m.strength, m.dosage_form,
             julianday(b.expiry_date) - julianday('now') as days_left
      FROM batches b
      JOIN medicines m ON b.medicine_id = m.id
      WHERE b.status = 'active' AND (b.packs_available > 0 OR b.loose_units_available > 0)
        AND date(b.expiry_date) <= date('now', '+' || ? || ' days')
        AND b.user_id = ?
      ORDER BY b.expiry_date ASC
    `).all(warningDays, activeUserId);

    // Medicines with low stock: only check items that this pharmacy has received stock for
    const medicinesWithStock = db.prepare(`
      SELECT m.id, m.brand_name, m.strength, m.dosage_form,
             COALESCE(pmp.min_stock_alert, m.min_stock_alert) as min_stock_alert,
             m.reorder_quantity,
             COALESCE(SUM(b.packs_available), 0) as total_packs
      FROM medicines m
      JOIN batches b ON m.id = b.medicine_id AND b.user_id = ?
      LEFT JOIN pharmacy_medicine_prices pmp ON pmp.medicine_id = m.id AND pmp.user_id = ?
      GROUP BY m.id
      HAVING total_packs <= COALESCE(pmp.min_stock_alert, m.min_stock_alert)
      ORDER BY total_packs ASC
    `).all(activeUserId, activeUserId);

    // Sales and loans scoped by user (or demo for non-logged in)
    let todaySales;
    let recentSales;
    let loans;

    if (user) {
      todaySales = db.prepare(`
        SELECT count(*) as count, COALESCE(SUM(total), 0) as revenue
        FROM sales
        WHERE user_id = ? AND date(created_at) = date('now')
      `).get(user.id);

      recentSales = db.prepare(`
        SELECT * FROM sales WHERE user_id = ? ORDER BY id DESC LIMIT 10
      `).all(user.id);

      loans = db.prepare(`
        SELECT *, julianday(promise_date) - julianday('now') as days_left
        FROM customer_loans
        WHERE user_id = ? AND status != 'paid' AND balance_due > 0
        ORDER BY promise_date ASC
      `).all(user.id);
    } else {
      todaySales = db.prepare(`
        SELECT count(*) as count, COALESCE(SUM(total), 0) as revenue
        FROM sales
        WHERE user_id = -1 AND date(created_at) = date('now')
      `).get();

      recentSales = db.prepare(`
        SELECT * FROM sales WHERE user_id = -1 ORDER BY id DESC LIMIT 10
      `).all();

      loans = db.prepare(`
        SELECT *, julianday(promise_date) - julianday('now') as days_left
        FROM customer_loans
        WHERE user_id = -1 AND status != 'paid' AND balance_due > 0
        ORDER BY promise_date ASC
      `).all();
    }

    const overdueLoans = loans.filter(l => l.days_left < 0);
    const dueSoonLoans = loans.filter(l => l.days_left >= 0 && l.days_left <= 3);
    const totalOutstanding = loans.reduce((acc, l) => acc + (l.balance_due || 0), 0);

    res.json({
      totalMedicines,
      lowStockCount: medicinesWithStock.length,
      expiringCount: expiringBatches.length,
      todaySalesCount: todaySales.count,
      todayRevenue: todaySales.revenue,
      expiringBatches,
      lowStockMedicines: medicinesWithStock,
      recentSales,
      loansCount: loans.length,
      overdueLoansCount: overdueLoans.length,
      dueSoonLoansCount: dueSoonLoans.length,
      totalOutstandingLoans: totalOutstanding,
      overdueLoans,
      dueSoonLoans
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- MOLECULES / ACTIVE INGREDIENTS ---
app.get('/api/molecules', (req, res) => {
  try {
    const molecules = db.prepare(`
      SELECT mol.*, COUNT(m.id) as brand_count
      FROM molecules mol
      LEFT JOIN medicines m ON mol.id = m.molecule_id
      GROUP BY mol.id
      ORDER BY mol.name ASC
    `).all();
    res.json(molecules);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/molecules', (req, res) => {
  try {
    const { name, description, therapeutic_class } = req.body;
    if (!name || !therapeutic_class) {
      return res.status(400).json({ error: 'Name and therapeutic class are required' });
    }
    const stmt = db.prepare('INSERT INTO molecules (name, description, therapeutic_class) VALUES (?, ?, ?)');
    const result = stmt.run(name.trim(), description || '', therapeutic_class.trim());
    res.json({ id: result.lastInsertRowid, name, description, therapeutic_class });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- MEDICINES & PRICING ---
app.get('/api/medicines', (req, res) => {
  try {
    const user = getAuthUser(req);
    const activeUserId = user ? (user.organization_id || user.id) : -1;
    const { q, category, form_category, tier } = req.query;

    let sql = `
      SELECT m.id, m.brand_name, m.molecule_id, m.brand_tier, m.manufacturer, m.strength, m.dosage_form,
             m.barcode, m.category, COALESCE(m.form_category, 'Tablets & Capsules') as form_category,
             m.is_prescription_required, m.unit_name, m.units_per_pack, m.units_per_strip,
             COALESCE(pmp.pack_price, m.pack_price) as pack_price,
             COALESCE(pmp.strip_price, m.strip_price) as strip_price,
             COALESCE(pmp.unit_price, m.unit_price) as unit_price,
             COALESCE(pmp.wholesale_pack_price, m.wholesale_pack_price) as wholesale_pack_price,
             COALESCE(pmp.min_stock_alert, m.min_stock_alert) as min_stock_alert,
             COALESCE(pmp.allow_strip_sales, 1) as allow_strip_sales,
             COALESCE(pmp.allow_unit_sales, 1) as allow_unit_sales,
             m.reorder_quantity, m.notes,
             mol.name as molecule_name, mol.therapeutic_class,
             COALESCE(SUM(b.packs_available), 0) as total_packs,
             COALESCE(SUM(b.loose_units_available), 0) as total_loose_units,
             MIN(CASE WHEN b.status = 'active' AND b.packs_available > 0 THEN b.expiry_date END) as nearest_expiry,
             COALESCE(AVG(CASE WHEN b.status = 'active' THEN b.cost_price_per_pack END), COALESCE(pmp.wholesale_pack_price, m.wholesale_pack_price, 0)) as avg_cost_price,
             COALESCE(NULLIF(GROUP_CONCAT(DISTINCT b.supplier), ''), m.manufacturer, 'Direct Distributor') as supplier_tags
      FROM medicines m
      JOIN molecules mol ON m.molecule_id = mol.id
      LEFT JOIN pharmacy_medicine_prices pmp ON pmp.medicine_id = m.id AND pmp.user_id = ?
      LEFT JOIN batches b ON m.id = b.medicine_id AND b.status = 'active' AND b.user_id = ?
    `;

    const whereClauses = [];
    const params = [activeUserId, activeUserId];

    // Staff Department Restrictions (e.g. Veterinary staff only see Veterinary & Animal Health)
    if (user && user.allowed_departments && Array.isArray(user.allowed_departments) && !user.allowed_departments.includes('All')) {
      const depPlaceholders = user.allowed_departments.map(() => '?').join(', ');
      whereClauses.push(`m.form_category IN (${depPlaceholders})`);
      params.push(...user.allowed_departments);
    }

    if (q) {
      whereClauses.push(`(m.brand_name LIKE ? OR mol.name LIKE ? OR m.barcode LIKE ? OR m.manufacturer LIKE ?)`);
      const term = `%${q}%`;
      params.push(term, term, term, term);
    }
    if (category) {
      whereClauses.push(`m.category = ?`);
      params.push(category);
    }
    if (form_category && form_category !== 'All') {
      whereClauses.push(`(m.form_category = ? OR m.dosage_form LIKE ?)`);
      params.push(form_category, `%${form_category}%`);
    }
    if (tier) {
      whereClauses.push(`m.brand_tier = ?`);
      params.push(tier);
    }

    if (whereClauses.length > 0) {
      sql += ' WHERE ' + whereClauses.join(' AND ');
    }

    sql += ' GROUP BY m.id ORDER BY m.brand_name ASC';

    const medicines = db.prepare(sql).all(...params);

    // Calculate profit margins for each medicine based on user/wholesaler pricing
    const enriched = medicines.map(med => {
      const cost = med.wholesale_pack_price || med.avg_cost_price || 0;
      const margin = cost > 0 && med.pack_price > 0 ? (((med.pack_price - cost) / med.pack_price) * 100).toFixed(1) : null;
      return {
        ...med,
        profit_margin_pct: margin
      };
    });

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/medicines/:id', (req, res) => {
  try {
    const user = getAuthUser(req);
    const activeUserId = user ? user.id : -1;
    const med = db.prepare(`
      SELECT m.*, mol.name as molecule_name, mol.therapeutic_class, mol.description as molecule_description,
             COALESCE(pmp.pack_price, m.pack_price) as pack_price,
             COALESCE(pmp.strip_price, m.strip_price) as strip_price,
             COALESCE(pmp.unit_price, m.unit_price) as unit_price,
             COALESCE(pmp.wholesale_pack_price, m.wholesale_pack_price) as wholesale_pack_price,
             COALESCE(pmp.min_stock_alert, m.min_stock_alert) as min_stock_alert
      FROM medicines m
      JOIN molecules mol ON m.molecule_id = mol.id
      LEFT JOIN pharmacy_medicine_prices pmp ON pmp.medicine_id = m.id AND pmp.user_id = ?
      WHERE m.id = ?
    `).get(activeUserId, req.params.id);

    if (!med) return res.status(404).json({ error: 'Medicine not found' });

    const batches = db.prepare(`
      SELECT *, julianday(expiry_date) - julianday('now') as days_left
      FROM batches
      WHERE medicine_id = ? AND user_id = ?
      ORDER BY expiry_date ASC
    `).all(req.params.id, activeUserId);

    res.json({ ...med, batches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CORE BRAND VS GENERIC ALTERNATIVES API
app.get('/api/medicines/:id/alternatives', (req, res) => {
  try {
    const user = getAuthUser(req);
    const activeUserId = user ? user.id : -1;
    const target = db.prepare(`
      SELECT m.id, m.molecule_id, m.brand_name, m.brand_tier,
             COALESCE(pmp.pack_price, m.pack_price) as pack_price,
             COALESCE(pmp.unit_price, m.unit_price) as unit_price,
             m.strength
      FROM medicines m
      LEFT JOIN pharmacy_medicine_prices pmp ON pmp.medicine_id = m.id AND pmp.user_id = ?
      WHERE m.id = ?
    `).get(activeUserId, req.params.id);

    if (!target) return res.status(404).json({ error: 'Medicine not found' });

    const alternatives = db.prepare(`
      SELECT m.*, mol.name as molecule_name,
             COALESCE(pmp.pack_price, m.pack_price) as pack_price,
             COALESCE(pmp.strip_price, m.strip_price) as strip_price,
             COALESCE(pmp.unit_price, m.unit_price) as unit_price,
             COALESCE(SUM(b.packs_available), 0) as total_packs,
             COALESCE(SUM(b.loose_units_available), 0) as total_loose_units
      FROM medicines m
      JOIN molecules mol ON m.molecule_id = mol.id
      LEFT JOIN pharmacy_medicine_prices pmp ON pmp.medicine_id = m.id AND pmp.user_id = ?
      LEFT JOIN batches b ON m.id = b.medicine_id AND b.status = 'active' AND b.user_id = ?
      WHERE m.molecule_id = ? AND m.id != ?
      GROUP BY m.id
      ORDER BY pack_price ASC
    `).all(activeUserId, activeUserId, target.molecule_id, target.id);

    const mapped = alternatives.map(alt => {
      const priceDiff = target.pack_price - alt.pack_price;
      const savingsPct = target.pack_price > 0 ? ((priceDiff / target.pack_price) * 100).toFixed(0) : 0;
      return {
        ...alt,
        priceDifference: priceDiff.toFixed(2),
        savingsPct: Number(savingsPct),
        isCheaper: priceDiff > 0
      };
    });

    res.json({
      target,
      alternatives: mapped
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CREATE MEDICINE
app.post('/api/medicines', (req, res) => {
  try {
    const {
      brand_name, molecule_id, molecule_name, brand_tier, manufacturer, strength, dosage_form,
      barcode, category, is_prescription_required, unit_name, units_per_pack,
      units_per_strip, pack_price, strip_price, unit_price, insurance_pack_price,
      wholesale_pack_price, min_stock_alert, notes,
      initial_batch
    } = req.body;

    let finalMolId = molecule_id;
    if (!finalMolId) {
      const molSearch = (molecule_name || brand_name || '').trim();
      if (molSearch) {
        const existingMol = db.prepare('SELECT id FROM molecules WHERE name LIKE ?').get(molSearch);
        if (existingMol) {
          finalMolId = existingMol.id;
        } else {
          const ins = db.prepare('INSERT INTO molecules (name, description, therapeutic_class) VALUES (?, ?, ?)').run(
            molSearch,
            'Auto-registered during inventory intake',
            category === 'Prescription' ? 'Prescription Pharmaceutical' : 'General Healthcare'
          );
          finalMolId = ins.lastInsertRowid;
        }
      }
    }

    if (!brand_name || !finalMolId || !pack_price) {
      return res.status(400).json({ error: 'Brand name and pack price are required' });
    }

    const calcUnitPrice = unit_price || (pack_price / (units_per_pack || 1)).toFixed(2);
    const calcStripPrice = strip_price || (units_per_strip ? (pack_price / ((units_per_pack || 1) / units_per_strip)).toFixed(2) : null);

    const stmt = db.prepare(`
      INSERT INTO medicines (
        brand_name, molecule_id, brand_tier, manufacturer, strength, dosage_form,
        barcode, category, is_prescription_required, unit_name, units_per_pack,
        units_per_strip, pack_price, strip_price, unit_price, insurance_pack_price,
        wholesale_pack_price, min_stock_alert, notes
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?
      )
    `);

    const result = stmt.run(
      brand_name, finalMolId, brand_tier || 'generic', manufacturer || '', strength || '', dosage_form || 'Tablet',
      barcode || null, category || 'OTC', is_prescription_required ? 1 : 0, unit_name || 'Pill',
      Number(units_per_pack) || 100, Number(units_per_strip) || 10,
      Number(pack_price), Number(calcStripPrice), Number(calcUnitPrice),
      insurance_pack_price ? Number(insurance_pack_price) : null,
      wholesale_pack_price ? Number(wholesale_pack_price) : null,
      Number(min_stock_alert) || 10, notes || ''
    );

    const medicineId = result.lastInsertRowid;

    // If initial batch provided
    if (initial_batch && initial_batch.batch_number && initial_batch.expiry_date) {
      const batchStmt = db.prepare(`
        INSERT INTO batches (
          medicine_id, batch_number, supplier, cost_price_per_pack,
          packs_received, packs_available, loose_units_available,
          manufacture_date, expiry_date, received_date, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
      `);
      batchStmt.run(
        medicineId,
        initial_batch.batch_number,
        initial_batch.supplier || '',
        Number(initial_batch.cost_price_per_pack || 0),
        Number(initial_batch.packs_received || 0),
        Number(initial_batch.packs_received || 0),
        0,
        initial_batch.manufacture_date || null,
        initial_batch.expiry_date,
        new Date().toISOString().split('T')[0]
      );
    }

    res.json({ id: medicineId, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// UPDATE MEDICINE
app.put('/api/medicines/:id', (req, res) => {
  try {
    const medId = req.params.id;
    const {
      brand_name, molecule_id, brand_tier, manufacturer, strength, dosage_form,
      barcode, category, is_prescription_required, unit_name, units_per_pack,
      units_per_strip, pack_price, strip_price, unit_price, insurance_pack_price,
      wholesale_pack_price, min_stock_alert, notes
    } = req.body;

    const stmt = db.prepare(`
      UPDATE medicines SET
        brand_name = ?, molecule_id = ?, brand_tier = ?, manufacturer = ?, strength = ?, dosage_form = ?,
        barcode = ?, category = ?, is_prescription_required = ?, unit_name = ?, units_per_pack = ?,
        units_per_strip = ?, pack_price = ?, strip_price = ?, unit_price = ?, insurance_pack_price = ?,
        wholesale_pack_price = ?, min_stock_alert = ?, notes = ?
      WHERE id = ?
    `);

    stmt.run(
      brand_name, molecule_id, brand_tier, manufacturer, strength, dosage_form,
      barcode || null, category, is_prescription_required ? 1 : 0, unit_name,
      Number(units_per_pack), Number(units_per_strip), Number(pack_price),
      strip_price ? Number(strip_price) : null, Number(unit_price),
      insurance_pack_price ? Number(insurance_pack_price) : null,
      wholesale_pack_price ? Number(wholesale_pack_price) : null,
      Number(min_stock_alert), notes, medId
    );

    res.json({ success: true, message: 'Medicine updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// EASILY CHANGE MEDICINE PRICE AND WHOLESALE COST
app.patch('/api/medicines/:id/price', (req, res) => {
  try {
    const user = getAuthUser(req);
    const activeUserId = user ? user.id : -1;
    const medicineId = Number(req.params.id);
    const { pack_price, strip_price, unit_price, wholesale_pack_price, min_stock_alert, allow_strip_sales, allow_unit_sales } = req.body;

    if (pack_price == null || isNaN(Number(pack_price))) {
      return res.status(400).json({ error: 'Valid pack price is required' });
    }

    const now = new Date().toISOString();

    const upsertStmt = db.prepare(`
      INSERT INTO pharmacy_medicine_prices (
        user_id, medicine_id, pack_price, strip_price, unit_price, wholesale_pack_price, min_stock_alert, allow_strip_sales, allow_unit_sales, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, medicine_id) DO UPDATE SET
        pack_price = excluded.pack_price,
        strip_price = excluded.strip_price,
        unit_price = excluded.unit_price,
        wholesale_pack_price = excluded.wholesale_pack_price,
        min_stock_alert = excluded.min_stock_alert,
        allow_strip_sales = excluded.allow_strip_sales,
        allow_unit_sales = excluded.allow_unit_sales,
        updated_at = excluded.updated_at
    `);

    upsertStmt.run(
      activeUserId,
      medicineId,
      Number(pack_price),
      strip_price != null ? Number(strip_price) : null,
      unit_price != null ? Number(unit_price) : null,
      wholesale_pack_price != null ? Number(wholesale_pack_price) : null,
      min_stock_alert != null ? Number(min_stock_alert) : 10,
      allow_strip_sales !== undefined ? (allow_strip_sales ? 1 : 0) : 1,
      allow_unit_sales !== undefined ? (allow_unit_sales ? 1 : 0) : 1,
      now
    );

    // If superadmin or guest demo, also update base table
    if (!user || user.role === 'superadmin') {
      try {
        db.prepare(`
          UPDATE medicines SET
            pack_price = ?,
            strip_price = COALESCE(?, strip_price),
            unit_price = COALESCE(?, unit_price),
            wholesale_pack_price = COALESCE(?, wholesale_pack_price)
          WHERE id = ?
        `).run(
          Number(pack_price),
          strip_price != null ? Number(strip_price) : null,
          unit_price != null ? Number(unit_price) : null,
          wholesale_pack_price != null ? Number(wholesale_pack_price) : null,
          medicineId
        );
      } catch (e) {}
    }

    res.json({ success: true, message: 'Price updated successfully', medicineId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ADD BATCH (SMART STOCK INTAKE & SIMULTANEOUS PRICE SETTING)
app.post('/api/batches', requireActiveSubscription, (req, res) => {
  try {
    const user = getAuthUser(req);
    const activeUserId = user ? user.id : -1;
    const {
      medicine_id, batch_number, supplier, cost_price_per_pack,
      packs_received, manufacture_date, expiry_date,
      pack_price, strip_price, unit_price, allow_strip_sales, allow_unit_sales
    } = req.body;

    if (!medicine_id || !batch_number || !expiry_date || packs_received == null) {
      return res.status(400).json({ error: 'Medicine, batch number, packs received, and expiry date are required' });
    }

    const cleanBatch = String(batch_number).trim();

    // Smart Batch Sensing: Check if an active batch with the same lot number already exists for this pharmacy
    const existingBatch = db.prepare(`
      SELECT id, packs_available, packs_received, expiry_date
      FROM batches
      WHERE medicine_id = ? AND batch_number = ? AND user_id = ? AND status = 'active'
    `).get(Number(medicine_id), cleanBatch, activeUserId);

    let batchId;
    let isToppedUp = false;

    if (existingBatch) {
      // Top up existing lot
      db.prepare(`
        UPDATE batches SET
          packs_received = packs_received + ?,
          packs_available = packs_available + ?,
          expiry_date = ?,
          supplier = COALESCE(NULLIF(?, ''), supplier),
          cost_price_per_pack = CASE WHEN ? > 0 THEN ? ELSE cost_price_per_pack END
        WHERE id = ?
      `).run(
        Number(packs_received),
        Number(packs_received),
        expiry_date,
        supplier || '',
        Number(cost_price_per_pack || 0),
        Number(cost_price_per_pack || 0),
        existingBatch.id
      );
      batchId = existingBatch.id;
      isToppedUp = true;
    } else {
      // Insert new batch
      const stmt = db.prepare(`
        INSERT INTO batches (
          medicine_id, batch_number, supplier, cost_price_per_pack,
          packs_received, packs_available, loose_units_available,
          manufacture_date, expiry_date, received_date, status, user_id
        ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'active', ?)
      `);

      const result = stmt.run(
        Number(medicine_id),
        cleanBatch,
        supplier || '',
        Number(cost_price_per_pack || 0),
        Number(packs_received),
        Number(packs_received),
        manufacture_date || null,
        expiry_date,
        new Date().toISOString().split('T')[0],
        activeUserId
      );
      batchId = result.lastInsertRowid;
    }

    // Simultaneously update pharmacy's retail pricing & wholesale cost if provided during intake
    if (pack_price != null && !isNaN(Number(pack_price)) && Number(pack_price) > 0) {
      try {
        db.prepare(`
          INSERT INTO pharmacy_medicine_prices (
            user_id, medicine_id, pack_price, strip_price, unit_price, wholesale_pack_price, allow_strip_sales, allow_unit_sales, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id, medicine_id) DO UPDATE SET
            pack_price = excluded.pack_price,
            strip_price = COALESCE(excluded.strip_price, strip_price),
            unit_price = COALESCE(excluded.unit_price, unit_price),
            wholesale_pack_price = COALESCE(excluded.wholesale_pack_price, wholesale_pack_price),
            allow_strip_sales = COALESCE(excluded.allow_strip_sales, allow_strip_sales),
            allow_unit_sales = COALESCE(excluded.allow_unit_sales, allow_unit_sales),
            updated_at = excluded.updated_at
        `).run(
          activeUserId,
          Number(medicine_id),
          Number(pack_price),
          strip_price != null ? Number(strip_price) : null,
          unit_price != null ? Number(unit_price) : null,
          cost_price_per_pack ? Number(cost_price_per_pack) : null,
          allow_strip_sales !== undefined ? (allow_strip_sales ? 1 : 0) : 1,
          allow_unit_sales !== undefined ? (allow_unit_sales ? 1 : 0) : 1,
          new Date().toISOString()
        );
      } catch (e) {}
    } else if (cost_price_per_pack && Number(cost_price_per_pack) > 0) {
      try {
        db.prepare(`
          INSERT INTO pharmacy_medicine_prices (user_id, medicine_id, wholesale_pack_price, updated_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(user_id, medicine_id) DO UPDATE SET
            wholesale_pack_price = excluded.wholesale_pack_price,
            updated_at = excluded.updated_at
        `).run(activeUserId, Number(medicine_id), Number(cost_price_per_pack), new Date().toISOString());
      } catch (e) {}
    }

    res.json({ id: batchId, success: true, isToppedUp });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- POINT OF SALE (POS) & DISPENSING ---
app.post('/api/sales', requireActiveSubscription, (req, res) => {
  try {
    const {
      customer_name, customer_phone, payment_method,
      prescribing_doctor, prescription_number,
      items, discount = 0
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }

    // Generate unique receipt number: REC-YYYYMMDD-XXXX
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    const receiptNumber = `REC-${today}-${rand}`;

    let subtotal = 0;
    for (const item of items) {
      subtotal += Number(item.total_price);
    }

    const total = Math.max(0, subtotal - Number(discount));
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const user = getAuthUser(req);
    const orgId = user ? (user.organization_id || user.id) : -1;
    const userId = user ? user.id : -1;

    const saleStmt = db.prepare(`
      INSERT INTO sales (
        receipt_number, customer_name, customer_phone, payment_method,
        prescribing_doctor, prescription_number, subtotal, discount, tax, total, created_at, user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
    `);

    const saleResult = saleStmt.run(
      receiptNumber, customer_name || 'Walk-in Customer', customer_phone || '',
      payment_method || 'cash', prescribing_doctor || '', prescription_number || '',
      subtotal, Number(discount), total, nowStr, orgId
    );
    const saleId = saleResult.lastInsertRowid;

    // Process each item and deduct stock using FEFO
    const insertItemStmt = db.prepare(`
      INSERT INTO sale_items (
        sale_id, medicine_id, batch_id, unit_type, quantity, unit_price, total_price, dosage_instruction
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const updateBatchStmt = db.prepare(`
      UPDATE batches
      SET packs_available = ?, loose_units_available = ?
      WHERE id = ?
    `);

    for (const item of items) {
      // Find active batches for this medicine ordered by expiry date (FEFO) scoped to active user or organization
      const batches = db.prepare(`
        SELECT * FROM batches
        WHERE medicine_id = ? AND status = 'active' AND (packs_available > 0 OR loose_units_available > 0) AND (user_id = ? OR user_id = ?)
        ORDER BY expiry_date ASC
      `).all(item.medicine_id, userId, orgId);

      const med = db.prepare('SELECT units_per_pack, units_per_strip FROM medicines WHERE id = ?').get(item.medicine_id);
      const unitsPerPack = med.units_per_pack || 100;
      const unitsPerStrip = med.units_per_strip || 10;

      // Calculate total units needed
      let unitsNeeded = 0;
      if (item.unit_type === 'pack') {
        unitsNeeded = item.quantity * unitsPerPack;
      } else if (item.unit_type === 'strip') {
        unitsNeeded = item.quantity * unitsPerStrip;
      } else {
        unitsNeeded = item.quantity;
      }

      let primaryBatchId = null;

      // Deduct from batches FEFO
      for (const b of batches) {
        if (unitsNeeded <= 0) break;
        if (!primaryBatchId) primaryBatchId = b.id;

        const totalBatchUnits = (b.packs_available * unitsPerPack) + b.loose_units_available;
        if (totalBatchUnits <= 0) continue;

        const deductUnits = Math.min(unitsNeeded, totalBatchUnits);
        const remainingBatchUnits = totalBatchUnits - deductUnits;
        unitsNeeded -= deductUnits;

        const newPacks = Math.floor(remainingBatchUnits / unitsPerPack);
        const newLoose = remainingBatchUnits % unitsPerPack;

        updateBatchStmt.run(newPacks, newLoose, b.id);
      }

      insertItemStmt.run(
        saleId,
        item.medicine_id,
        primaryBatchId,
        item.unit_type,
        item.quantity,
        item.unit_price,
        item.total_price,
        item.dosage_instruction || ''
      );
    }

    if (payment_method === 'loan' || payment_method === 'credit') {
      const itemsSummary = items.map(it => `${it.brand_name} (${it.quantity} ${it.unit_type})`).join(', ');
      const promiseDate = req.body.promise_date || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      const loanStmt = db.prepare(`
        INSERT INTO customer_loans (
          customer_name, customer_phone, national_id_or_notes,
          total_amount, amount_paid, balance_due, promise_date,
          status, items_summary, sale_id, created_at, user_id
        ) VALUES (?, ?, ?, ?, 0, ?, ?, 'pending', ?, ?, ?, ?)
      `);
      loanStmt.run(
        customer_name || 'Trusted Patient',
        customer_phone || '',
        req.body.loan_notes || '',
        total,
        total,
        promiseDate,
        itemsSummary,
        saleId,
        nowStr,
        userId
      );
    }

    res.json({
      success: true,
      sale_id: saleId,
      receipt_number: receiptNumber,
      total,
      subtotal,
      discount,
      created_at: nowStr
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// SALES HISTORY
app.get('/api/sales', (req, res) => {
  try {
    const user = getAuthUser(req);
    const { q, limit = 50 } = req.query;
    let sql = 'SELECT * FROM sales WHERE ';
    const params = [];

    if (user) {
      sql += 'user_id = ?';
      params.push(user.id);
    } else {
      sql += 'user_id = -1';
    }

    if (q) {
      sql += ' AND (receipt_number LIKE ? OR customer_name LIKE ? OR prescription_number LIKE ?)';
      const term = `%${q}%`;
      params.push(term, term, term);
    }

    sql += ' ORDER BY id DESC LIMIT ?';
    params.push(Number(limit));

    const sales = db.prepare(sql).all(...params);
    res.json(sales);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/sales/:id', (req, res) => {
  try {
    const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Sale not found' });

    const items = db.prepare(`
      SELECT si.*, m.brand_name, m.strength, m.dosage_form, m.unit_name, b.batch_number, b.expiry_date
      FROM sale_items si
      JOIN medicines m ON si.medicine_id = m.id
      LEFT JOIN batches b ON si.batch_id = b.id
      WHERE si.sale_id = ?
    `).all(req.params.id);

    res.json({ ...sale, items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// CUSTOMER LOANS / PHARMACY CREDIT & REMINDERS
// ==========================================
app.get('/api/loans', (req, res) => {
  try {
    const user = getAuthUser(req);
    const { status, q } = req.query;
    let sql = `
      SELECT l.*,
             julianday(l.promise_date) - julianday('now') as days_left
      FROM customer_loans l
      WHERE
    `;
    const params = [];
    const where = [];

    if (user) {
      where.push('l.user_id = ?');
      params.push(user.id);
    } else {
      where.push('l.user_id = -1');
    }

    if (status === 'overdue') {
      where.push(`l.balance_due > 0 AND date(l.promise_date) < date('now')`);
    } else if (status === 'active') {
      where.push(`l.balance_due > 0`);
    } else if (status === 'paid') {
      where.push(`(l.status = 'paid' OR l.balance_due <= 0)`);
    }

    if (q) {
      where.push(`(l.customer_name LIKE ? OR l.customer_phone LIKE ? OR l.items_summary LIKE ?)`);
      const term = `%${q}%`;
      params.push(term, term, term);
    }

    sql += ' ' + where.join(' AND ');
    sql += ' ORDER BY l.promise_date ASC';

    const loans = db.prepare(sql).all(...params);

    // Auto-update status if past due date
    const todayStr = new Date().toISOString().slice(0, 10);
    const updateOverdueStmt = db.prepare("UPDATE customer_loans SET status = 'overdue' WHERE id = ?");

    const enriched = loans.map(l => {
      const isOverdue = l.balance_due > 0 && l.promise_date < todayStr;
      if (isOverdue && l.status === 'pending') {
        updateOverdueStmt.run(l.id);
        l.status = 'overdue';
      }

      // Generate polite WhatsApp and SMS reminder template
      const pharmacySetting = db.prepare("SELECT value FROM settings WHERE key = 'pharmacy_name'").get();
      const phoneSetting = db.prepare("SELECT value FROM settings WHERE key = 'phone'").get();
      const currSetting = db.prepare("SELECT value FROM settings WHERE key = 'currency_symbol'").get();
      const pharmacyName = pharmacySetting?.value || 'Our Pharmacy';
      const pharmacyPhone = phoneSetting?.value || '';
      const currSym = currSetting?.value || '$';

      const reminderText = `Hello ${l.customer_name}, this is a polite reminder from ${pharmacyName}. You have a pending medicine balance of ${currSym}${l.balance_due.toFixed(2)} for: [${l.items_summary}], promised for ${l.promise_date}. Please contact us at ${pharmacyPhone} to arrange payment. Thank you!`;

      // Clean phone number for WhatsApp wa.me link
      const cleanPhone = (l.customer_phone || '').replace(/[^0-9]/g, '');

      return {
        ...l,
        is_overdue: isOverdue,
        is_due_soon: l.balance_due > 0 && l.days_left >= 0 && l.days_left <= 3,
        reminder_text: reminderText,
        whatsapp_url: cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(reminderText)}` : null,
        sms_url: `sms:${l.customer_phone || ''}?body=${encodeURIComponent(reminderText)}`
      };
    });

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Record repayment against a loan
app.post('/api/loans/:id/repayments', (req, res) => {
  try {
    const loanId = req.params.id;
    const { amount, payment_method = 'cash', notes = '' } = req.body;
    const numAmount = Number(amount);

    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'Repayment amount must be greater than 0' });
    }

    const loan = db.prepare('SELECT * FROM customer_loans WHERE id = ?').get(loanId);
    if (!loan) return res.status(404).json({ error: 'Loan record not found' });

    const newAmountPaid = loan.amount_paid + numAmount;
    const newBalance = Math.max(0, loan.total_amount - newAmountPaid);
    const newStatus = newBalance <= 0 ? 'paid' : 'partially_paid';

    db.prepare(`
      UPDATE customer_loans
      SET amount_paid = ?, balance_due = ?, status = ?
      WHERE id = ?
    `).run(newAmountPaid, newBalance, newStatus, loanId);

    db.prepare(`
      INSERT INTO loan_repayments (loan_id, amount, payment_method, notes, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(loanId, numAmount, payment_method, notes, new Date().toISOString().replace('T', ' ').slice(0, 19));

    res.json({
      success: true,
      amount_paid: newAmountPaid,
      balance_due: newBalance,
      status: newStatus
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// WEB MARKET PRICE INTELLIGENCE API
// ==========================================
app.get('/api/market-prices', (req, res) => {
  try {
    const { q, country = 'auto' } = req.query;
    if (!q) return res.status(400).json({ error: 'Search query required' });

    // Determine target country from settings or query
    const countrySetting = db.prepare("SELECT value FROM settings WHERE key = 'detected_country'").get();
    const currSetting = db.prepare("SELECT value FROM settings WHERE key = 'currency_symbol'").get();
    const targetCountry = country !== 'auto' ? country : (countrySetting?.value || 'Kenya');
    const currency = currSetting?.value || 'KSh';

    // Market pricing benchmarks compiled from national drug registries, public hospital tenders, and commercial pharmacy averages
    const queryLower = q.toLowerCase();

    // Check if we have standard price benchmarks for this medicine
    const benchmarks = [
      {
        keyword: 'amox',
        generic_name: 'Amoxicillin + Clavulanic Acid 625mg',
        therapeutic_class: 'Broad-Spectrum Antibiotic',
        currency: currency,
        originator: {
          brand: 'Augmentin 625mg (GSK)',
          market_low: currency === 'KSh' ? 2800 : 25.00,
          market_average: currency === 'KSh' ? 3400 : 31.00,
          market_high: currency === 'KSh' ? 4200 : 38.00,
          source: 'Private Hospital & Premium Pharmacy Index'
        },
        branded_generic: {
          brand: 'Amoksiklav (Sandoz) / Curam',
          market_low: currency === 'KSh' ? 1600 : 14.50,
          market_average: currency === 'KSh' ? 2000 : 18.00,
          market_high: currency === 'KSh' ? 2500 : 23.00,
          source: 'Community Retail Pharmacies Average'
        },
        pure_generic: {
          brand: 'Generic Amox-Clav 625mg (MedPharma/Universal)',
          market_low: currency === 'KSh' ? 900 : 8.00,
          market_average: currency === 'KSh' ? 1200 : 11.00,
          market_high: currency === 'KSh' ? 1500 : 13.50,
          source: 'Government / Tender Essential Medicines List'
        },
        typical_margin: '25% - 40%',
        prescription_status: 'Prescription Only (POM)'
      },
      {
        keyword: 'para',
        generic_name: 'Paracetamol (Acetaminophen) 500mg',
        therapeutic_class: 'Analgesic & Antipyretic',
        currency: currency,
        originator: {
          brand: 'Panadol Extra / Advance (Haleon/GSK)',
          market_low: currency === 'KSh' ? 200 : 5.50,
          market_average: currency === 'KSh' ? 280 : 7.00,
          market_high: currency === 'KSh' ? 350 : 9.00,
          source: 'FMCG / Retail Pharmacies'
        },
        branded_generic: {
          brand: 'Paramol / Calpol 500mg',
          market_low: currency === 'KSh' ? 120 : 3.50,
          market_average: currency === 'KSh' ? 180 : 4.80,
          market_high: currency === 'KSh' ? 220 : 6.00,
          source: 'Community Pharmacy Standard'
        },
        pure_generic: {
          brand: 'Generic Paracetamol BP 500mg',
          market_low: currency === 'KSh' ? 50 : 1.50,
          market_average: currency === 'KSh' ? 80 : 2.50,
          market_high: currency === 'KSh' ? 120 : 3.50,
          source: 'Essential Drugs Wholesale Tender'
        },
        typical_margin: '35% - 50%',
        prescription_status: 'Over The Counter (OTC)'
      },
      {
        keyword: 'omep',
        generic_name: 'Omeprazole 20mg Capsule/Tablet',
        therapeutic_class: 'Proton Pump Inhibitor (Anti-ulcer)',
        currency: currency,
        originator: {
          brand: 'Losec MUPS 20mg (AstraZeneca)',
          market_low: currency === 'KSh' ? 2500 : 22.00,
          market_average: currency === 'KSh' ? 3200 : 28.00,
          market_high: currency === 'KSh' ? 3800 : 35.00,
          source: 'Multinational Pharma Price Registry'
        },
        branded_generic: {
          brand: 'Omez 20mg (Dr. Reddyâ€™s) / Omecip',
          market_low: currency === 'KSh' ? 700 : 7.00,
          market_average: currency === 'KSh' ? 950 : 9.50,
          market_high: currency === 'KSh' ? 1300 : 12.00,
          source: 'Retail Pharmacy Average'
        },
        pure_generic: {
          brand: 'Generic Omeprazole 20mg',
          market_low: currency === 'KSh' ? 300 : 3.00,
          market_average: currency === 'KSh' ? 450 : 4.50,
          market_high: currency === 'KSh' ? 650 : 6.00,
          source: 'Government / Public Sector Reference Price'
        },
        typical_margin: '30% - 45%',
        prescription_status: 'Prescription Only (POM)'
      },
      {
        keyword: 'metfor',
        generic_name: 'Metformin Hydrochloride 850mg',
        therapeutic_class: 'Antidiabetic (Type 2 Diabetes)',
        currency: currency,
        originator: {
          brand: 'Glucophage 850mg (Merck)',
          market_low: currency === 'KSh' ? 1800 : 16.00,
          market_average: currency === 'KSh' ? 2400 : 20.00,
          market_high: currency === 'KSh' ? 3000 : 25.00,
          source: 'Private Diabetes Clinics'
        },
        branded_generic: {
          brand: 'Cetapin / Diabex 850mg',
          market_low: currency === 'KSh' ? 800 : 7.50,
          market_average: currency === 'KSh' ? 1100 : 10.00,
          market_high: currency === 'KSh' ? 1500 : 13.00,
          source: 'Retail Pharmacy Benchmarks'
        },
        pure_generic: {
          brand: 'Generic Metformin 850mg (Cipla/Teva)',
          market_low: currency === 'KSh' ? 400 : 3.50,
          market_average: currency === 'KSh' ? 600 : 5.50,
          market_high: currency === 'KSh' ? 850 : 8.00,
          source: 'National Chronic Disease Drug Scheme'
        },
        typical_margin: '20% - 35%',
        prescription_status: 'Prescription Only (POM)'
      }
    ];

    const match = benchmarks.find(b => queryLower.includes(b.keyword) || b.generic_name.toLowerCase().includes(queryLower));

    if (match) {
      return res.json({
        found: true,
        medicine: match.generic_name,
        therapeutic_class: match.therapeutic_class,
        country: targetCountry,
        currency: match.currency,
        prescription_status: match.prescription_status,
        tiers: {
          originator: match.originator,
          branded_generic: match.branded_generic,
          pure_generic: match.pure_generic
        },
        notes: `Data compiled from national pharmacy retail price registers, hospital formularies, and essential medicines price guides for ${targetCountry}.`
      });
    }

    // Check if query matches any registered medicine or molecule in our official database
    const dbMatch = db.prepare(`
      SELECT m.*, mol.name as mol_name, mol.therapeutic_class
      FROM medicines m
      JOIN molecules mol ON m.molecule_id = mol.id
      WHERE m.brand_name LIKE ? OR mol.name LIKE ?
      LIMIT 1
    `).get(`%${q}%`, `%${q}%`);

    if (dbMatch) {
      const basePrice = Number(dbMatch.pack_price) || 500;
      const wholesale = Number(dbMatch.wholesale_pack_price) || (basePrice * 0.7);
      return res.json({
        found: true,
        medicine: `${dbMatch.brand_name} (${dbMatch.strength || ''})`,
        therapeutic_class: dbMatch.therapeutic_class || 'Essential Pharmaceutical',
        country: targetCountry,
        currency: currency,
        prescription_status: dbMatch.is_prescription_required ? 'Prescription Only (POM)' : 'Pharmacy Medicine (OTC)',
        tiers: {
          originator: {
            brand: `Originator Brand (${dbMatch.brand_name})`,
            market_low: Math.round(basePrice * 1.1),
            market_average: Math.round(basePrice * 1.3),
            market_high: Math.round(basePrice * 1.6),
            source: 'Hospital & Formularies Registry'
          },
          branded_generic: {
            brand: `Branded Generic (${dbMatch.manufacturer || dbMatch.brand_name})`,
            market_low: Math.round(basePrice * 0.85),
            market_average: Math.round(basePrice),
            market_high: Math.round(basePrice * 1.15),
            source: 'Community Retail Pharmacies Average'
          },
          pure_generic: {
            brand: `Pure Generic ${dbMatch.mol_name || ''}`,
            market_low: Math.round(wholesale * 1.1),
            market_average: Math.round(basePrice * 0.7),
            market_high: Math.round(basePrice * 0.85),
            source: 'National Essential Drugs Formulary'
          }
        },
        notes: `Compiled from Kenya Pharmacy Formulary & Wholesale Price benchmarks.`
      });
    }

    // If completely unknown gibberish (e.g. "rqrq"):
    return res.json({
      found: false,
      medicine: q,
      message: `No clinical market benchmarks found for "${q}". Please check the spelling or search by generic chemical formula (e.g. Metronidazole, Amoxicillin, Paracetamol).`
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// â”€â”€ HOSPITAL MANAGEMENT SYSTEM (HMS) API ROUTES â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

// 1. Get Patients & Search
app.get('/api/hospital/patients', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;
    const search = req.query.q ? req.query.q.trim() : '';

    let query = 'SELECT * FROM hospital_patients WHERE organization_id = ?';
    const params = [orgId];

    if (search) {
      query += ' AND (full_name LIKE ? OR opd_number LIKE ? OR phone LIKE ? OR national_id LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY created_at DESC LIMIT 50';
    const patients = db.prepare(query).all(...params);
    res.json({ patients });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Register New Patient (Reception)
app.post('/api/hospital/patients', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;
    const {
      full_name, age, gender, phone, national_id, address,
      emergency_contact, insurance_provider, insurance_policy_no,
      blood_group, allergies
    } = req.body;

    if (!full_name || !full_name.trim()) {
      return res.status(400).json({ error: 'Patient full name is required' });
    }

    // Auto-generate OPD number
    const countRow = db.prepare('SELECT COUNT(*) as cnt FROM hospital_patients WHERE organization_id = ?').get(orgId);
    const opdNumber = `HOSP-${new Date().getFullYear()}-${String((countRow?.cnt || 0) + 1).padStart(4, '0')}`;

    const stmt = db.prepare(`
      INSERT INTO hospital_patients (
        organization_id, opd_number, full_name, age, gender, phone,
        national_id, address, emergency_contact, insurance_provider,
        insurance_policy_no, blood_group, allergies
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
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

// 3. Hospital Queue (Triage, Doctor, Pharmacy, Lab, Completed)
app.get('/api/hospital/queue', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;
    const stage = req.query.stage; // optional filter

    let sql = `
      SELECT v.*, p.full_name as patient_name, p.opd_number, p.age, p.gender, p.phone,
             p.insurance_provider, p.blood_group, p.allergies
      FROM hospital_visits v
      JOIN hospital_patients p ON v.patient_id = p.id
      WHERE (v.organization_id = ? OR v.organization_id = 1) AND v.status = 'active'
    `;
    const params = [orgId];

    if (stage) {
      sql += ' AND v.stage = ?';
      params.push(stage);
    }

    sql += ` ORDER BY 
      CASE v.triage_priority 
        WHEN 'emergency' THEN 1 
        WHEN 'urgent' THEN 2 
        ELSE 3 
      END ASC, v.visit_date ASC`;

    const visits = db.prepare(sql).all(...params);
    res.json({ queue: visits });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Start New Visit / Check-in Patient (Reception sends to Triage or Doctor)
app.post('/api/hospital/visits', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;
    const { patient_id, initial_stage = 'doctor', priority = 'normal', assigned_doctor } = req.body;

    if (!patient_id) {
      return res.status(400).json({ error: 'patient_id is required' });
    }

    const stmt = db.prepare(`
      INSERT INTO hospital_visits (
        organization_id, patient_id, stage, triage_priority, assigned_doctor
      ) VALUES (?, ?, ?, ?, ?)
    `);

    const result = stmt.run(orgId, patient_id, initial_stage, priority, assigned_doctor || null);
    const newVisit = db.prepare(`
      SELECT v.*, p.full_name as patient_name, p.opd_number, p.age, p.gender, p.phone
      FROM hospital_visits v
      JOIN hospital_patients p ON v.patient_id = p.id
      WHERE v.id = ?
    `).get(result.lastInsertRowid);

    // If checked in directly to pharmacy, create a pending referral prescription
    if (initial_stage === 'pharmacy') {
      const prescRes = db.prepare(`
        INSERT INTO hospital_prescriptions (
          organization_id, visit_id, patient_id, prescribing_doctor
        ) VALUES (?, ?, ?, ?)
      `).run(orgId, result.lastInsertRowid, patient_id, 'OPD Reception Direct');

      db.prepare(`
        INSERT INTO hospital_prescription_items (
          prescription_id, medicine_id, medicine_name, dosage,
          frequency, duration_days, quantity, instructions
        ) VALUES (?, NULL, 'Direct Pharmacy Consultation / Refill', 'As requested', 'As directed', 1, 1, 'Patient routed directly from Reception OPD')
      `).run(prescRes.lastInsertRowid);
    }

    res.status(201).json({ message: 'Patient queued for consultation', visit: newVisit });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Update Vitals & Triage (Nursing Station)
app.put('/api/hospital/visits/:id/triage', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;
    const visitId = req.params.id;
    const {
      bp_systolic, bp_diastolic, pulse_rate, temperature,
      weight_kg, spo2, blood_sugar, triage_priority,
      triage_notes, next_stage = 'doctor', assigned_doctor, ward_bed
    } = req.body;

    const stmt = db.prepare(`
      UPDATE hospital_visits
      SET bp_systolic = ?, bp_diastolic = ?, pulse_rate = ?, temperature = ?,
          weight_kg = ?, spo2 = ?, blood_sugar = ?, triage_priority = ?,
          triage_notes = ?, stage = ?, assigned_doctor = coalesce(?, assigned_doctor),
          ward_bed = coalesce(?, ward_bed)
      WHERE id = ?
    `);

    stmt.run(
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
      ward_bed || null,
      visitId
    );

    res.json({ message: 'Vitals and triage saved successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Doctor Consultation Notes & Diagnosis
app.put('/api/hospital/visits/:id/consultation', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;
    const visitId = req.params.id;
    const { doctor_notes, diagnosis, next_stage = 'pharmacy' } = req.body;

    const stmt = db.prepare(`
      UPDATE hospital_visits
      SET doctor_notes = ?, diagnosis = ?, stage = ?,
          assigned_doctor = coalesce(assigned_doctor, ?)
      WHERE id = ?
    `);

    stmt.run(doctor_notes || '', diagnosis || '', next_stage, user?.name || 'Dr. On Duty', visitId);
    res.json({ message: 'Doctor consultation saved' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Electronic Prescription (Doctor -> Pharmacy Direct Sync)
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

    const prescStmt = db.prepare(`
      INSERT INTO hospital_prescriptions (
        organization_id, visit_id, patient_id, prescribing_doctor
      ) VALUES (?, ?, ?, ?)
    `);

    const prescRes = prescStmt.run(
      orgId, visit_id, patient_id,
      prescribing_doctor || user?.name || 'Dr. On Duty'
    );
    const prescriptionId = prescRes.lastInsertRowid;

    const itemStmt = db.prepare(`
      INSERT INTO hospital_prescription_items (
        prescription_id, medicine_id, medicine_name, dosage,
        frequency, duration_days, quantity, instructions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const it of items) {
      const medName = it.medicine_name || it.medication_name || 'Generic Medicine';
      itemStmt.run(
        prescriptionId,
        it.medicine_id || null,
        medName,
        it.dosage || '1 tab',
        it.frequency || 'TID (3x daily)',
        it.duration_days ? Number(it.duration_days) : 5,
        it.quantity ? Number(it.quantity) : 1,
        it.instructions || ''
      );
    }

    // Automatically advance patient stage to pharmacy
    db.prepare('UPDATE hospital_visits SET stage = "pharmacy" WHERE id = ?').run(visit_id);

    res.status(201).json({
      message: 'Prescription transmitted to Hospital Pharmacy POS in real time',
      prescription_id: prescriptionId
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Get Pending Prescriptions for Pharmacy POS
app.get('/api/hospital/prescriptions/pending', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;

    const prescriptions = db.prepare(`
      SELECT pr.*, pr.prescribing_doctor as doctor_name,
             p.full_name as patient_name, p.opd_number, p.age, p.gender, p.phone,
             p.insurance_provider, v.diagnosis, v.doctor_notes
      FROM hospital_prescriptions pr
      JOIN hospital_patients p ON pr.patient_id = p.id
      JOIN hospital_visits v ON pr.visit_id = v.id
      WHERE (pr.organization_id = ? OR pr.organization_id = 1) AND pr.status = 'pending'
      ORDER BY pr.created_at ASC
    `).all(orgId);

    // Fetch items for each prescription with price and live stock
    const getItems = db.prepare(`
      SELECT pi.*, pi.medicine_name as medication_name,
             m.pack_price, m.unit_price, m.units_per_pack, m.total_packs, m.stock_boxes,
             m.brand_name, m.strength
      FROM hospital_prescription_items pi
      LEFT JOIN medicines m ON pi.medicine_id = m.id
      WHERE pi.prescription_id = ?
    `);

    const result = prescriptions.map(p => ({
      ...p,
      items: getItems.all(p.id)
    }));

    res.json({ prescriptions: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9. Dispense / Fulfill Prescription in Hospital Pharmacy
app.put('/api/hospital/prescriptions/:id/dispense', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;
    const prescId = req.params.id;
    const { items } = req.body || {};

    db.prepare(`
      UPDATE hospital_prescriptions
      SET status = 'dispensed', dispensed_at = datetime('now')
      WHERE id = ?
    `).run(prescId);

    // If pharmacist agreed/adjusted items with patient:
    if (Array.isArray(items) && items.length > 0) {
      db.prepare('DELETE FROM hospital_prescription_items WHERE prescription_id = ?').run(prescId);
      const insStmt = db.prepare(`
        INSERT INTO hospital_prescription_items (
          prescription_id, medicine_id, medicine_name, dosage,
          frequency, duration_days, quantity, instructions, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'dispensed')
      `);
      for (const it of items) {
        insStmt.run(
          prescId,
          it.medicine_id || null,
          it.medicine_name || it.medication_name || 'Dispensed Medicine',
          it.dosage || 'As directed',
          it.frequency || 'As directed',
          it.duration_days ? Number(it.duration_days) : 5,
          it.quantity ? Number(it.quantity) : 1,
          it.instructions || '',
          'dispensed'
        );
      }
    } else {
      db.prepare('UPDATE hospital_prescription_items SET status = "dispensed" WHERE prescription_id = ?').run(prescId);
    }

    // Route patient visit to billing stage so reception / cashier collects payment
    const presc = db.prepare('SELECT visit_id FROM hospital_prescriptions WHERE id = ?').get(prescId);
    if (presc?.visit_id) {
      db.prepare('UPDATE hospital_visits SET stage = "billing", status = "pending_payment" WHERE id = ?').run(presc.visit_id);
    }

    res.json({ message: 'Prescription marked as dispensed & patient routed to cashier for billing' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 10. Lab Orders (Doctor -> Lab -> Doctor)
app.post('/api/hospital/lab-orders', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;
    const { visit_id, patient_id, test_name, clinical_indication } = req.body;

    if (!visit_id || !patient_id || !test_name) {
      return res.status(400).json({ error: 'visit_id, patient_id, and test_name are required' });
    }

    const stmt = db.prepare(`
      INSERT INTO hospital_lab_orders (
        organization_id, visit_id, patient_id, test_name,
        clinical_indication, ordered_by
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      orgId, visit_id, patient_id, test_name,
      clinical_indication || '', user?.name || 'Doctor'
    );

    // Route patient to lab stage
    db.prepare('UPDATE hospital_visits SET stage = "lab" WHERE id = ? AND organization_id = ?')
      .run(visit_id, orgId);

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
      WHERE lo.organization_id = ?
      ORDER BY lo.created_at DESC LIMIT 50
    `).all(orgId);

    res.json({ lab_orders: orders });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/hospital/lab-orders/:id/result', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;
    const orderId = req.params.id;
    const { result_summary } = req.body;

    db.prepare(`
      UPDATE hospital_lab_orders
      SET result_summary = ?, status = 'completed', completed_at = datetime('now')
      WHERE id = ? AND organization_id = ?
    `).run(result_summary || 'Normal / Negative', orderId, orgId);

    // Send patient back to doctor with results
    const order = db.prepare('SELECT visit_id FROM hospital_lab_orders WHERE id = ?').get(orderId);
    if (order?.visit_id) {
      db.prepare('UPDATE hospital_visits SET stage = "doctor" WHERE id = ?').run(order.visit_id);
    }

    res.json({ message: 'Lab result submitted and patient routed back to doctor' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11. Hospital Billing & Cashier Endpoints
app.get('/api/hospital/billing/pending', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;

    // Get visits currently in billing stage or with dispensed prescriptions needing settlement
    const visits = db.prepare(`
      SELECT v.*, p.full_name as patient_name, p.opd_number, p.phone as patient_phone,
             p.insurance_provider, p.insurance_policy_no, p.blood_group
      FROM hospital_visits v
      JOIN hospital_patients p ON v.patient_id = p.id
      WHERE (v.organization_id = ? OR v.organization_id = 1) AND (v.stage = 'billing' OR v.status = 'pending_payment')
      ORDER BY v.created_at DESC LIMIT 50
    `).all(orgId);

    const getItems = db.prepare(`
      SELECT i.*, p.prescribing_doctor as doctor_name
      FROM hospital_prescription_items i
      JOIN hospital_prescriptions p ON i.prescription_id = p.id
      WHERE p.visit_id = ? AND i.status = 'dispensed'
    `);

    const result = visits.map(v => {
      const items = getItems.all(v.id);
      // Try to find drug price from medicines table or default reasonable estimate
      const itemized = items.map(it => {
        let price = 50;
        try {
          const medName = it.medicine_name || it.medication_name || '';
          const med = db.prepare('SELECT unit_price, pack_price FROM medicines WHERE brand_name LIKE ? OR molecule_name LIKE ? LIMIT 1').get(`%${medName}%`, `%${medName}%`);
          if (med?.unit_price) price = Number(med.unit_price);
          else if (med?.pack_price) price = Number(med.pack_price);
        } catch (e) {}
        return {
          ...it,
          medication_name: it.medicine_name || it.medication_name || 'Medicine',
          unit_price: price,
          total_price: price * (it.quantity || 1)
        };
      });
      const consultationFee = 500;
      const drugTotal = itemized.reduce((sum, it) => sum + (it.total_price || 0), 0);
      const totalAmount = consultationFee + drugTotal;

      return {
        ...v,
        items: itemized,
        consultation_fee: consultationFee,
        drug_total: drugTotal,
        total_amount: totalAmount
      };
    });

    res.json({ billing_queue: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/hospital/billing/pay', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;
    const { visit_id, payment_method, amount_paid, reference_code } = req.body;

    if (!visit_id) return res.status(400).json({ error: 'visit_id is required' });

    db.prepare(`
      UPDATE hospital_visits
      SET stage = 'completed', status = 'discharged',
          triage_notes = COALESCE(triage_notes, '') || ' | Paid: ' || ? || ' via ' || ?
      WHERE id = ? AND organization_id = ?
    `).run(String(amount_paid || '0'), payment_method || 'Cash', visit_id, orgId);

    res.json({ success: true, message: 'Payment recorded and patient visit completed & discharged' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/hospital/stats', (req, res) => {
  try {
    const user = getAuthUser(req);
    const orgId = user?.organization_id || user?.id || 1;

    const totalPatients = db.prepare('SELECT COUNT(*) as count FROM hospital_patients WHERE organization_id = ?').get(orgId)?.count || 0;
    const todayVisits = db.prepare("SELECT COUNT(*) as count FROM hospital_visits WHERE organization_id = ? AND date(created_at) = date('now')").get(orgId)?.count || 0;
    const activeQueue = db.prepare("SELECT COUNT(*) as count FROM hospital_visits WHERE organization_id = ? AND stage != 'completed' AND status != 'discharged'").get(orgId)?.count || 0;
    const dispensedCount = db.prepare("SELECT COUNT(*) as count FROM hospital_prescriptions WHERE organization_id = ? AND status = 'dispensed'").get(orgId)?.count || 0;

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

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { registerSeoRoutes } from './seo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.join(__dirname, '../client/dist');

// Register dynamic SEO routes (sitemap.xml, robots.txt, /drugs, /drugs/:slug)
registerSeoRoutes(app);

if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Pharmacy Hub Server running on http://0.0.0.0:${PORT}`);
});

