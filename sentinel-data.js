/* =============================================================
   GSIH — DATA SERVICE LAYER
   =============================================================
   This file contains:
   1. Database configuration (Supabase connection)
   2. DataService — abstraction over real DB / mock data
   3. Mock STATE — mirrors exact DB table schemas
   
   TO CONNECT TO REAL DATABASE:
   1. In sentinel-tower.html, uncomment the Supabase <script> tag
   2. Set SUPABASE_URL and SUPABASE_ANON_KEY below
   3. Set USE_REAL_DB = true
   ============================================================= */

/* =============================================================
   DATABASE CONFIGURATION
   ============================================================= */
const SUPABASE_URL      = 'https://afjdchgdymrqwlaqwfru.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFmamRjaGdkeW1ycXdsYXF3ZnJ1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUwMzI5MjgsImV4cCI6MjA5MDYwODkyOH0.5T-T8KHPdltAz2dzt7GUH9amkYNKnOSLCM9cqkgkyyg';
const USE_REAL_DB       = true;

let supabase = null;
if (USE_REAL_DB && SUPABASE_URL && SUPABASE_ANON_KEY) {
  try {
    // CDN v2 exposes supabase.createClient on the global window.supabase object
    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.log('[Sentinel] Supabase connected successfully');
  } catch (e) {
    console.warn('[Sentinel] Supabase init failed, falling back to mock data:', e.message);
  }
}

/* =============================================================
   UTILITY HELPERS
   ============================================================= */
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function nowISO() { return new Date().toISOString(); }
function nowDisplay() {
  return new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit', second:'2-digit' });
}
function displayTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit', second:'2-digit' });
}
function secAgo(iso) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 0) return '\u00e0 l\'instant';
  if (diff < 60) return 'il y a ' + diff + 's';
  if (diff < 3600) return 'il y a ' + Math.floor(diff / 60) + 'min';
  return 'il y a ' + Math.floor(diff / 3600) + 'h';
}
function uuid() {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0;
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
      });
}
function humanCode(prefix) { return prefix + '-' + rand(10000, 99999); }

/* =============================================================
   BADGE HELPERS (used by renderers in sentinel-app.js)
   ============================================================= */
function sevBadge(sev) {
  const map = { low:'badge-blue', medium:'badge-orange', high:'badge-red', critical:'badge-red' };
  const label = sev.charAt(0).toUpperCase() + sev.slice(1);
  return '<span class="badge ' + (map[sev] || 'badge-muted') + '">' + label + '</span>';
}
function statusBadge(s) {
  const map = { active:'badge-green', slow:'badge-orange', down:'badge-red', bypassed:'badge-purple' };
  const label = s.charAt(0).toUpperCase() + s.slice(1);
  return '<span class="badge ' + (map[s] || 'badge-muted') + '">' + label + '</span>';
}
function alertStatusBadge(s) {
  const map = { resolved:'badge-green', open:'badge-orange', escalated:'badge-purple', blocked:'badge-red', acknowledged:'badge-blue', retrying:'badge-orange' };
  const label = s.charAt(0).toUpperCase() + s.slice(1);
  return '<span class="badge ' + (map[s] || 'badge-muted') + '">' + label + '</span>';
}
function apiStatusBadgeClass(s) {
  return { valid:'badge-green', expiring_soon:'badge-orange', revoked:'badge-red' }[s] || 'badge-muted';
}
function riskBadgeClass(r) {
  return { low:'badge-green', medium:'badge-orange', high:'badge-red', critical:'badge-red' }[r] || 'badge-muted';
}

/* =============================================================
   MOCK STATE — Mirrors exact database table columns
   =============================================================
   When USE_REAL_DB is false, DataService reads/writes here.
   _metrics is a local-only field for dashboard display;
   in real DB mode, metrics are computed from aggregate queries.
   ============================================================= */
const STATE = { failoverAuto: false, activeFailover: null };

function buildInitialState() {

  // -- TABLE: system_services (one row per group G1-G4) --
  STATE.systemServices = [
    {
      id: uuid(), group_id: 'G1',
      service_name: 'Smart Biometric Gateway & API Firewall',
      service_description: 'R\u00e9ception, normalisation, validation, anti-spam, limitation de d\u00e9bit, pr\u00e9-triage IA',
      status: 'active', last_heartbeat_at: nowISO(),
      last_response_time_ms: 45, heartbeat_timeout_minutes: 15,
      slow_threshold_ms: 3000, is_critical: true,
      _metrics: { rpm: 142, err400: 23, rateAlerts: 3, sevHigh: 1 }
    },
    {
      id: uuid(), group_id: 'G2',
      service_name: 'AI Diagnostic Engine',
      service_description: 'Diagnostic IA, historique patient, matrice de d\u00e9cision, prescription/chirurgie/observation',
      status: 'active', last_heartbeat_at: nowISO(),
      last_response_time_ms: 120, heartbeat_timeout_minutes: 15,
      slow_threshold_ms: 3000, is_critical: true,
      _metrics: { diag: 87, timeout: 2, allergy: 5, uncertain: 3 }
    },
    {
      id: uuid(), group_id: 'G3',
      service_name: 'FinTech & Social Coverage Hub',
      service_description: 'Facturation, assurance, paiements, logique de r\u00e9essai, basculement',
      status: 'active', last_heartbeat_at: nowISO(),
      last_response_time_ms: 90, heartbeat_timeout_minutes: 15,
      slow_threshold_ms: 3000, is_critical: true,
      _metrics: { payConf: 64, payPend: 8, latency: 120, doubleBlock: 1 }
    },
    {
      id: uuid(), group_id: 'G4',
      service_name: 'Smart Pharma & Supply Chain',
      service_description: 'Stock, pharmacie, m\u00e9dicaments, code QR, r\u00e9approvisionnement auto, allocation d\'urgence',
      status: 'active', last_heartbeat_at: nowISO(),
      last_response_time_ms: 60, heartbeat_timeout_minutes: 15,
      slow_threshold_ms: 3000, is_critical: true,
      _metrics: { rxDelivered: 52, critStock: 2, autoReorder: 7, qrCodes: 48 }
    }
  ];

  // -- TABLE: service_heartbeats (latest per group) --
  STATE.heartbeats = STATE.systemServices.map(function(s) {
    return {
      id: uuid(), service_id: s.id, group_id: s.group_id,
      heartbeat_payload: {}, response_time_ms: s.last_response_time_ms,
      requests_count: rand(50, 200), errors_count: rand(0, 5),
      status_reported: s.status, created_at: nowISO()
    };
  });

  // -- TABLE: error_logs --
  STATE.errorLogs = [
    { id: uuid(), event_id: humanCode('ERR'), source_group: 'G1', error_type: 'Format CIN invalide', error_category: 'Validation', ai_category: 'human_input_error', severity: 'low', ai_recommendation: 'Demander au patient de corriger le champ identit\u00e9', status: 'resolved', created_at: new Date(Date.now() - 120000).toISOString() },
    { id: uuid(), event_id: humanCode('ERR'), source_group: 'G1', error_type: 'Limite de d\u00e9bit d\u00e9pass\u00e9e', error_category: 'Limitation de d\u00e9bit', ai_category: 'security_event', severity: 'medium', ai_recommendation: 'Bloquer temporairement l\'ID patient et alerter G5', status: 'open', created_at: new Date(Date.now() - 100000).toISOString() },
    { id: uuid(), event_id: humanCode('ERR'), source_group: 'G2', error_type: 'D\u00e9lai IA', error_category: 'Moteur', ai_category: 'technical_error', severity: 'high', ai_recommendation: 'Basculer vers le protocole de consultation de secours', status: 'open', created_at: new Date(Date.now() - 80000).toISOString() },
    { id: uuid(), event_id: humanCode('ERR'), source_group: 'G2', error_type: 'Conflit d\'Allergie', error_category: 'S\u00e9curit\u00e9', ai_category: 'medical_safety_event', severity: 'critical', ai_recommendation: 'Bloquer la prescription et notifier le m\u00e9decin', status: 'escalated', created_at: new Date(Date.now() - 65000).toISOString() },
    { id: uuid(), event_id: humanCode('ERR'), source_group: 'G3', error_type: 'D\u00e9lai API Assurance', error_category: 'R\u00e9seau', ai_category: 'technical_error', severity: 'high', ai_recommendation: 'R\u00e9essayer 3 fois puis passer en Paiement en Attente', status: 'open', created_at: new Date(Date.now() - 50000).toISOString() },
    { id: uuid(), event_id: humanCode('ERR'), source_group: 'G3', error_type: 'ID Transaction en Double', error_category: 'Financier', ai_category: 'financial_security_event', severity: 'critical', ai_recommendation: 'Bloquer le paiement et auditer la transaction', status: 'blocked', created_at: new Date(Date.now() - 35000).toISOString() },
    { id: uuid(), event_id: humanCode('ERR'), source_group: 'G4', error_type: 'Stock Critique Sous 5 Unit\u00e9s', error_category: 'Inventaire', ai_category: 'supply_chain_alert', severity: 'high', ai_recommendation: 'D\u00e9clencher la logique d\'allocation d\'urgence', status: 'open', created_at: new Date(Date.now() - 20000).toISOString() },
    { id: uuid(), event_id: humanCode('ERR'), source_group: 'G4', error_type: 'M\u00e9dicament Expir\u00e9 D\u00e9tect\u00e9', error_category: 'S\u00e9curit\u00e9', ai_category: 'medical_safety_event', severity: 'critical', ai_recommendation: 'Bloquer imm\u00e9diatement l\'envoi du m\u00e9dicament', status: 'blocked', created_at: new Date(Date.now() - 10000).toISOString() }
  ];

  // -- TABLE: alerts --
  STATE.alerts = [
    { id: uuid(), alert_code: humanCode('ALERT'), source_group: 'G2', target_group: 'G5', title: 'Conflit d\'Allergie D\u00e9tect\u00e9', message: 'Prescription bloqu\u00e9e en raison d\'un conflit d\'allergie', severity: 'critical', status: 'escalated', created_at: new Date(Date.now() - 65000).toISOString() },
    { id: uuid(), alert_code: humanCode('ALERT'), source_group: 'G3', target_group: 'G5', title: 'Transaction en Double Bloqu\u00e9e', message: 'Syst\u00e8me anti-double facturation d\u00e9clench\u00e9', severity: 'critical', status: 'open', created_at: new Date(Date.now() - 35000).toISOString() }
  ];

  // -- TABLE: audit_trail --
  STATE.auditTrail = [
    { id: uuid(), event_code: humanCode('AUDIT'), actor_group: 'G1', actor_name: 'system', action: 'JSON patient normalis\u00e9', entity_type: 'intake_request', result: 'success', created_at: new Date(Date.now() - 130000).toISOString() },
    { id: uuid(), event_code: humanCode('AUDIT'), actor_group: 'G2', actor_name: 'system', action: 'Objet diagnostic g\u00e9n\u00e9r\u00e9', entity_type: 'clinical_decision', result: 'success', created_at: new Date(Date.now() - 110000).toISOString() },
    { id: uuid(), event_code: humanCode('AUDIT'), actor_group: 'G3', actor_name: 'system', action: 'Couverture assurance approuv\u00e9e', entity_type: 'insurance_claim', result: 'success', created_at: new Date(Date.now() - 90000).toISOString() },
    { id: uuid(), event_code: humanCode('AUDIT'), actor_group: 'G4', actor_name: 'system', action: 'Code QR g\u00e9n\u00e9r\u00e9', entity_type: 'medicine_dispense', result: 'success', created_at: new Date(Date.now() - 70000).toISOString() },
    { id: uuid(), event_code: humanCode('AUDIT'), actor_group: 'G5', actor_name: 'sentinel_tower', action: 'Cl\u00e9 API renouvel\u00e9e pour G2', entity_type: 'api_credential', result: 'success', created_at: new Date(Date.now() - 40000).toISOString() },
    { id: uuid(), event_code: humanCode('AUDIT'), actor_group: 'G5', actor_name: 'sentinel_tower', action: 'Test de simulation de basculement', entity_type: 'failover_event', result: 'success', created_at: new Date(Date.now() - 15000).toISOString() }
  ];

  // -- TABLE: api_credentials --
  STATE.apiCredentials = [
    { id: uuid(), owner_group: 'G1', credential_name: 'API Key G1 Gateway', credential_type: 'api_key', key_prefix: 'sk_g1_', status: 'valid', risk_level: 'low', last_rotation_at: '2026-04-22T10:00:00Z', expires_at: '2027-04-22T10:00:00Z' },
    { id: uuid(), owner_group: 'G2', credential_name: 'API Key G2 Diagnostic', credential_type: 'api_key', key_prefix: 'sk_g2_', status: 'valid', risk_level: 'low', last_rotation_at: '2026-04-20T10:00:00Z', expires_at: '2027-04-20T10:00:00Z' },
    { id: uuid(), owner_group: 'G3', credential_name: 'API Key G3 FinTech', credential_type: 'api_key', key_prefix: 'sk_g3_', status: 'expiring_soon', risk_level: 'medium', last_rotation_at: '2026-03-15T10:00:00Z', expires_at: '2026-05-15T10:00:00Z' },
    { id: uuid(), owner_group: 'G4', credential_name: 'API Key G4 Pharmacy', credential_type: 'api_key', key_prefix: 'sk_g4_', status: 'valid', risk_level: 'low', last_rotation_at: '2026-04-18T10:00:00Z', expires_at: '2027-04-18T10:00:00Z' },
    { id: uuid(), owner_group: 'G5', credential_name: 'Webhook Master Endpoint', credential_type: 'webhook_secret', key_prefix: 'whsec_', status: 'valid', risk_level: 'low', last_rotation_at: '2026-04-21T10:00:00Z', expires_at: '2027-04-21T10:00:00Z' },
    { id: uuid(), owner_group: 'G5', credential_name: 'Backup Ledger Access', credential_type: 'service_role', key_prefix: 'role_', status: 'valid', risk_level: 'low', last_rotation_at: '2026-04-23T10:00:00Z', expires_at: '2027-04-23T10:00:00Z' }
  ];

  // -- TABLE: failover_events --
  STATE.activeFailover = null;

  // -- TABLE: patient_journeys (last 5) --
  STATE.patientJourneys = [
    { id: uuid(), transaction_id: uuid(), patient_id: uuid(), _patient_code: 'PAT-10021',
      g1_started_at: new Date(Date.now()-2400000).toISOString(), g1_completed_at: new Date(Date.now()-1980000).toISOString(),
      g2_started_at: new Date(Date.now()-1980000).toISOString(), g2_completed_at: new Date(Date.now()-1320000).toISOString(),
      g3_started_at: new Date(Date.now()-1320000).toISOString(), g3_completed_at: new Date(Date.now()-780000).toISOString(),
      g4_started_at: new Date(Date.now()-780000).toISOString(),  g4_completed_at: new Date(Date.now()-360000).toISOString(),
      total_duration_minutes: 34, status: 'completed', audit_required: false },
    { id: uuid(), transaction_id: uuid(), patient_id: uuid(), _patient_code: 'PAT-10022',
      g1_started_at: new Date(Date.now()-3600000).toISOString(), g1_completed_at: new Date(Date.now()-3060000).toISOString(),
      g2_started_at: new Date(Date.now()-3060000).toISOString(), g2_completed_at: new Date(Date.now()-2220000).toISOString(),
      g3_started_at: new Date(Date.now()-2220000).toISOString(), g3_completed_at: new Date(Date.now()-1560000).toISOString(),
      g4_started_at: new Date(Date.now()-1560000).toISOString(), g4_completed_at: new Date(Date.now()-1080000).toISOString(),
      total_duration_minutes: 42, status: 'delay_acceptable', audit_required: false },
    { id: uuid(), transaction_id: uuid(), patient_id: uuid(), _patient_code: 'PAT-10023',
      g1_started_at: new Date(Date.now()-4800000).toISOString(), g1_completed_at: new Date(Date.now()-4440000).toISOString(),
      g2_started_at: new Date(Date.now()-4440000).toISOString(), g2_completed_at: new Date(Date.now()-3840000).toISOString(),
      g3_started_at: new Date(Date.now()-3840000).toISOString(), g3_completed_at: new Date(Date.now()-3360000).toISOString(),
      g4_started_at: new Date(Date.now()-3360000).toISOString(), g4_completed_at: new Date(Date.now()-3000000).toISOString(),
      total_duration_minutes: 30, status: 'completed', audit_required: false },
    { id: uuid(), transaction_id: uuid(), patient_id: uuid(), _patient_code: 'PAT-10024',
      g1_started_at: new Date(Date.now()-6000000).toISOString(), g1_completed_at: new Date(Date.now()-5400000).toISOString(),
      g2_started_at: new Date(Date.now()-5400000).toISOString(), g2_completed_at: new Date(Date.now()-4440000).toISOString(),
      g3_started_at: new Date(Date.now()-4440000).toISOString(), g3_completed_at: new Date(Date.now()-3660000).toISOString(),
      g4_started_at: new Date(Date.now()-3660000).toISOString(), g4_completed_at: new Date(Date.now()-3060000).toISOString(),
      total_duration_minutes: 49, status: 'delay_unacceptable', audit_required: true },
    { id: uuid(), transaction_id: uuid(), patient_id: uuid(), _patient_code: 'PAT-10025',
      g1_started_at: new Date(Date.now()-7200000).toISOString(), g1_completed_at: new Date(Date.now()-6720000).toISOString(),
      g2_started_at: new Date(Date.now()-6720000).toISOString(), g2_completed_at: new Date(Date.now()-6000000).toISOString(),
      g3_started_at: new Date(Date.now()-6000000).toISOString(), g3_completed_at: new Date(Date.now()-5400000).toISOString(),
      g4_started_at: new Date(Date.now()-5400000).toISOString(), g4_completed_at: new Date(Date.now()-4860000).toISOString(),
      total_duration_minutes: 39, status: 'completed', audit_required: false }
  ];
}

buildInitialState();

/* =============================================================
   DATA SERVICE — Abstraction layer over DB / Mock
   =============================================================
   Each method has two paths:
     USE_REAL_DB === true  -> Supabase query (marked with DATABASE CONNECTION POINT)
     USE_REAL_DB === false -> Returns data from STATE mock arrays
   ============================================================= */
const DataService = {

  // Helper: wraps a Supabase query with try/catch, falls back to mock
  async _query(fn, fallback) {
    if (!USE_REAL_DB || !supabase) return fallback();
    try {
      var result = await fn();
      return result;
    } catch (e) {
      console.warn('[Sentinel] DB query failed, using mock:', e.message);
      return fallback();
    }
  },

  // ----- system_services -----
  // DATABASE CONNECTION POINT: SELECT * FROM system_services ORDER BY group_id
  async fetchSystemServices() {
    return this._query(
      async function() {
        var res = await supabase.from('system_services').select('*').order('group_id');
        if (res.error) throw res.error;
        if (res.data && res.data.length) {
          // Sync DB data into STATE and attach _metrics placeholder for simulation
          res.data.forEach(function(dbRow) {
            var existing = STATE.systemServices.find(function(s) { return s.group_id === dbRow.group_id; });
            if (existing) {
              var metrics = existing._metrics; // preserve local metrics
              Object.assign(existing, dbRow);
              existing._metrics = metrics;
            }
          });
          return STATE.systemServices;
        }
        return STATE.systemServices;
      },
      function() { return STATE.systemServices; }
    );
  },

  // ----- service_heartbeats -----
  // DATABASE CONNECTION POINT: SELECT DISTINCT ON (group_id) * FROM service_heartbeats ORDER BY group_id, created_at DESC
  async fetchLatestHeartbeats() {
    return this._query(
      async function() {
        var res = await supabase.from('service_heartbeats').select('*').order('created_at', { ascending: false }).limit(4);
        if (res.error) throw res.error;
        if (res.data && res.data.length) {
          // Sync heartbeat timestamps into system_services STATE
          res.data.forEach(function(hb) {
            var svc = STATE.systemServices.find(function(s) { return s.group_id === hb.group_id; });
            if (svc) {
              svc.last_heartbeat_at = hb.created_at;
              svc.last_response_time_ms = hb.response_time_ms;
              if (hb.status_reported) svc.status = hb.status_reported;
            }
          });
          return res.data;
        }
        return STATE.heartbeats;
      },
      function() { return STATE.heartbeats; }
    );
  },

  // ----- error_logs -----
  // DATABASE CONNECTION POINT: SELECT * FROM error_logs ORDER BY created_at DESC LIMIT 100
  async fetchErrorLogs() {
    return this._query(
      async function() {
        var res = await supabase.from('error_logs').select('*').order('created_at', { ascending: false }).limit(100);
        if (res.error) throw res.error;
        if (res.data && res.data.length) { STATE.errorLogs = res.data; }
        return STATE.errorLogs;
      },
      function() { return STATE.errorLogs; }
    );
  },

  // DATABASE CONNECTION POINT: INSERT INTO error_logs (...) VALUES (...)
  async insertErrorLog(entry) {
    var mock = Object.assign({ id: uuid(), event_id: humanCode('ERR'), created_at: nowISO() }, entry);
    STATE.errorLogs.unshift(mock);
    if (USE_REAL_DB && supabase) {
      try {
        await supabase.from('error_logs').insert(entry);
      } catch (e) { console.warn('[Sentinel] insertErrorLog failed:', e.message); }
    }
    return mock;
  },

  // ----- alerts -----
  // DATABASE CONNECTION POINT: SELECT * FROM alerts WHERE status IN ('open','escalated') ORDER BY created_at DESC
  async fetchAlerts() {
    return this._query(
      async function() {
        var res = await supabase.from('alerts').select('*').in('status', ['open','escalated']).order('created_at', { ascending: false });
        if (res.error) throw res.error;
        if (res.data && res.data.length) { STATE.alerts = res.data; }
        return STATE.alerts;
      },
      function() { return STATE.alerts; }
    );
  },

  // DATABASE CONNECTION POINT: INSERT INTO alerts (...) VALUES (...)
  async insertAlert(entry) {
    var mock = Object.assign({ id: uuid(), alert_code: humanCode('ALERT'), created_at: nowISO(), status: 'open' }, entry);
    STATE.alerts.unshift(mock);
    if (USE_REAL_DB && supabase) {
      try {
        await supabase.from('alerts').insert(entry);
      } catch (e) { console.warn('[Sentinel] insertAlert failed:', e.message); }
    }
    return mock;
  },

  // ----- audit_trail -----
  // DATABASE CONNECTION POINT: SELECT * FROM audit_trail ORDER BY created_at DESC LIMIT 50
  async fetchAuditTrail() {
    return this._query(
      async function() {
        var res = await supabase.from('audit_trail').select('*').order('created_at', { ascending: false }).limit(50);
        if (res.error) throw res.error;
        if (res.data && res.data.length) { STATE.auditTrail = res.data; }
        return STATE.auditTrail;
      },
      function() { return STATE.auditTrail; }
    );
  },

  // DATABASE CONNECTION POINT: INSERT INTO audit_trail (...) VALUES (...)
  async insertAudit(entry) {
    var mock = Object.assign({ id: uuid(), event_code: humanCode('AUDIT'), created_at: nowISO() }, entry);
    STATE.auditTrail.unshift(mock);
    if (USE_REAL_DB && supabase) {
      try {
        await supabase.from('audit_trail').insert(entry);
      } catch (e) { console.warn('[Sentinel] insertAudit failed:', e.message); }
    }
    return mock;
  },

  // ----- api_credentials -----
  // DATABASE CONNECTION POINT: SELECT * FROM api_credentials ORDER BY owner_group
  async fetchApiCredentials() {
    return this._query(
      async function() {
        var res = await supabase.from('api_credentials').select('*').order('owner_group');
        if (res.error) throw res.error;
        if (res.data && res.data.length) { STATE.apiCredentials = res.data; }
        return STATE.apiCredentials;
      },
      function() { return STATE.apiCredentials; }
    );
  },

  // DATABASE CONNECTION POINT: UPDATE api_credentials SET ... WHERE id = $1
  async updateApiCredential(id, updates) {
    var cred = STATE.apiCredentials.find(function(c) { return c.id === id; });
    if (cred) Object.assign(cred, updates);
    if (USE_REAL_DB && supabase) {
      try {
        await supabase.from('api_credentials').update(updates).eq('id', id);
      } catch (e) { console.warn('[Sentinel] updateApiCredential failed:', e.message); }
    }
    return cred;
  },

  // ----- failover_events -----
  // DATABASE CONNECTION POINT: SELECT * FROM failover_events WHERE status='active' ORDER BY activated_at DESC LIMIT 1
  async fetchActiveFailover() {
    return this._query(
      async function() {
        var res = await supabase.from('failover_events').select('*').eq('status', 'active').order('activated_at', { ascending: false }).limit(1);
        if (res.error) throw res.error;
        if (res.data && res.data.length) { STATE.activeFailover = res.data[0]; return res.data[0]; }
        return STATE.activeFailover;
      },
      function() { return STATE.activeFailover; }
    );
  },

  // DATABASE CONNECTION POINT: INSERT INTO failover_events (...) VALUES (...)
  async insertFailover(entry) {
    var mock = Object.assign({ id: uuid(), failover_code: humanCode('FAIL'), activated_at: nowISO(), status: 'active' }, entry);
    STATE.activeFailover = mock;
    if (USE_REAL_DB && supabase) {
      try {
        await supabase.from('failover_events').insert(entry);
      } catch (e) { console.warn('[Sentinel] insertFailover failed:', e.message); }
    }
    return mock;
  },

  // ----- patient_journeys -----
  // DATABASE CONNECTION POINT: SELECT pj.*, p.patient_code FROM patient_journeys pj LEFT JOIN patients p ON pj.patient_id = p.id ORDER BY pj.created_at DESC LIMIT 5
  async fetchRecentJourneys(limit) {
    return this._query(
      async function() {
        var res = await supabase.from('patient_journeys').select('*, patients(patient_code)').order('created_at', { ascending: false }).limit(limit || 5);
        if (res.error) throw res.error;
        if (res.data && res.data.length) {
          // Map joined patient_code to _patient_code for display
          res.data.forEach(function(j) {
            if (j.patients && j.patients.patient_code) j._patient_code = j.patients.patient_code;
          });
          STATE.patientJourneys = res.data;
        }
        return STATE.patientJourneys;
      },
      function() { return STATE.patientJourneys.slice(0, limit || 5); }
    );
  },

  // ----- G1 aggregate metrics -----
  // DATABASE CONNECTION POINT:
  //   SELECT COUNT(*) FROM intake_requests WHERE created_at > now() - interval '1 minute'
  //   SELECT COUNT(*) FROM intake_requests WHERE http_status_code >= 400 AND created_at > now() - interval '24 hours'
  //   SELECT COUNT(*) FROM rate_limit_events WHERE exceeded = true AND created_at > now() - interval '24 hours'
  //   SELECT COUNT(*) FROM intake_requests WHERE severity_score > 85 AND created_at > now() - interval '24 hours'
  async fetchG1Metrics() {
    var fallback = function() {
      var s = STATE.systemServices.find(function(s) { return s.group_id === 'G1'; });
      return s._metrics;
    };
    return this._query(
      async function() {
        var since24h = new Date(Date.now() - 86400000).toISOString();
        var since1m = new Date(Date.now() - 60000).toISOString();
        var results = await Promise.all([
          supabase.from('intake_requests').select('id', { count: 'exact', head: true }).gte('created_at', since1m),
          supabase.from('intake_requests').select('id', { count: 'exact', head: true }).gte('http_status_code', 400).gte('created_at', since24h),
          supabase.from('rate_limit_events').select('id', { count: 'exact', head: true }).eq('exceeded', true).gte('created_at', since24h),
          supabase.from('intake_requests').select('id', { count: 'exact', head: true }).gt('severity_score', 85).gte('created_at', since24h)
        ]);
        return { rpm: results[0].count||0, err400: results[1].count||0, rateAlerts: results[2].count||0, sevHigh: results[3].count||0 };
      },
      fallback
    );
  },

  // ----- G2 aggregate metrics -----
  // DATABASE CONNECTION POINT:
  //   SELECT COUNT(*) FROM clinical_decisions WHERE created_at > now() - interval '24 hours'
  //   SELECT COUNT(*) FROM clinical_decisions WHERE diagnostic_status = 'timeout'
  //   SELECT COUNT(*) FROM prescriptions WHERE safety_status = 'blocked_allergy'
  //   SELECT COUNT(*) FROM clinical_decisions WHERE diagnosis_confidence < 60
  async fetchG2Metrics() {
    var fallback = function() {
      var s = STATE.systemServices.find(function(s) { return s.group_id === 'G2'; });
      return s._metrics;
    };
    return this._query(
      async function() {
        var since24h = new Date(Date.now() - 86400000).toISOString();
        var results = await Promise.all([
          supabase.from('clinical_decisions').select('id', { count: 'exact', head: true }).gte('created_at', since24h),
          supabase.from('clinical_decisions').select('id', { count: 'exact', head: true }).eq('diagnostic_status', 'timeout').gte('created_at', since24h),
          supabase.from('prescriptions').select('id', { count: 'exact', head: true }).eq('safety_status', 'blocked_allergy').gte('created_at', since24h),
          supabase.from('clinical_decisions').select('id', { count: 'exact', head: true }).lt('diagnosis_confidence', 60).gte('created_at', since24h)
        ]);
        return { diag: results[0].count||0, timeout: results[1].count||0, allergy: results[2].count||0, uncertain: results[3].count||0 };
      },
      fallback
    );
  },

  // ----- G3 aggregate metrics -----
  // DATABASE CONNECTION POINT:
  //   SELECT COUNT(*) FROM financial_transactions WHERE status IN ('paid','completed')
  //   SELECT COUNT(*) FROM financial_transactions WHERE status = 'pending_payment'
  //   SELECT AVG(api_latency_ms) FROM insurance_claims WHERE created_at > now() - interval '1 hour'
  //   SELECT COUNT(*) FROM financial_transactions WHERE double_charge_blocked = true
  async fetchG3Metrics() {
    var fallback = function() {
      var s = STATE.systemServices.find(function(s) { return s.group_id === 'G3'; });
      return s._metrics;
    };
    return this._query(
      async function() {
        var since24h = new Date(Date.now() - 86400000).toISOString();
        var since1h = new Date(Date.now() - 3600000).toISOString();
        var results = await Promise.all([
          supabase.from('financial_transactions').select('id', { count: 'exact', head: true }).in('status', ['paid','completed']).gte('created_at', since24h),
          supabase.from('financial_transactions').select('id', { count: 'exact', head: true }).eq('status', 'pending_payment').gte('created_at', since24h),
          supabase.from('insurance_claims').select('api_latency_ms').gte('created_at', since1h),
          supabase.from('financial_transactions').select('id', { count: 'exact', head: true }).eq('double_charge_blocked', true).gte('created_at', since24h)
        ]);
        var latArr = results[2].data || [];
        var avgLat = latArr.length ? Math.round(latArr.reduce(function(a,r){ return a+(r.api_latency_ms||0); },0)/latArr.length) : 0;
        return { payConf: results[0].count||0, payPend: results[1].count||0, latency: avgLat, doubleBlock: results[3].count||0 };
      },
      fallback
    );
  },

  // ----- G4 aggregate metrics -----
  // DATABASE CONNECTION POINT:
  //   SELECT COUNT(*) FROM medicine_dispenses WHERE status = 'picked_up'
  //   SELECT COUNT(*) FROM inventory_stock WHERE status = 'critical'
  //   SELECT COUNT(*) FROM purchase_orders WHERE status = 'created'
  //   SELECT COUNT(*) FROM medicine_dispenses WHERE qr_code IS NOT NULL
  async fetchG4Metrics() {
    var fallback = function() {
      var s = STATE.systemServices.find(function(s) { return s.group_id === 'G4'; });
      return s._metrics;
    };
    return this._query(
      async function() {
        var since24h = new Date(Date.now() - 86400000).toISOString();
        var results = await Promise.all([
          supabase.from('medicine_dispenses').select('id', { count: 'exact', head: true }).eq('status', 'picked_up').gte('created_at', since24h),
          supabase.from('inventory_stock').select('id', { count: 'exact', head: true }).eq('status', 'critical'),
          supabase.from('purchase_orders').select('id', { count: 'exact', head: true }).eq('status', 'created').gte('created_at', since24h),
          supabase.from('medicine_dispenses').select('id', { count: 'exact', head: true }).not('qr_code', 'is', null).gte('created_at', since24h)
        ]);
        return { rxDelivered: results[0].count||0, critStock: results[1].count||0, autoReorder: results[2].count||0, qrCodes: results[3].count||0 };
      },
      fallback
    );
  },

  // ----- KPI aggregate counts -----
  // DATABASE CONNECTION POINT:
  //   SELECT COUNT(*) FROM error_logs WHERE created_at > now() - interval '24 hours'
  //   SELECT COUNT(*) FROM error_logs WHERE ai_category = 'security_event' AND created_at > now() - interval '24 hours'
  //   SELECT COUNT(*) FROM alerts WHERE status IN ('open','escalated') AND severity IN ('high','critical')
  async fetchKPICounts() {
    var fallback = function() {
      return {
        errors: STATE.errorLogs.length,
        security: STATE.errorLogs.filter(function(e){ return e.ai_category === 'security_event'; }).length,
        alerts: STATE.alerts.filter(function(a){ return a.status === 'open' || a.status === 'escalated'; }).length
      };
    };
    return this._query(
      async function() {
        var since24h = new Date(Date.now() - 86400000).toISOString();
        var results = await Promise.all([
          supabase.from('error_logs').select('id', { count: 'exact', head: true }).gte('created_at', since24h),
          supabase.from('error_logs').select('id', { count: 'exact', head: true }).eq('ai_category', 'security_event').gte('created_at', since24h),
          supabase.from('alerts').select('id', { count: 'exact', head: true }).in('status', ['open','escalated']).in('severity', ['high','critical'])
        ]);
        return { errors: results[0].count||0, security: results[1].count||0, alerts: results[2].count||0 };
      },
      fallback
    );
  }
};
