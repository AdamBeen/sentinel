/* =============================================================
   GSIH — APPLICATION LOGIC
   =============================================================
   All UI rendering, event handlers, simulation, crash tests.
   Reads/writes through DataService (defined in sentinel-data.js).
   ============================================================= */

/* Filters state */
var filterGroup = 'All';
var filterSev = 'All';

/* Previous KPI values for dynamic change indicators */
var prevKPI = { health: null, services: null, alerts: null, journey: null, errors: null, security: null };

/* =============================================================
   CLOCK
   ============================================================= */
function updateClock() {
  var d = new Date();
  document.getElementById('clock').textContent =
    d.toLocaleDateString('fr-FR', { weekday:'short', year:'numeric', month:'short', day:'numeric' }) +
    '  ' + d.toLocaleTimeString('fr-FR');
}
setInterval(updateClock, 1000);
updateClock();

/* =============================================================
   GLOBAL STATUS — derived from system_services.status
   ============================================================= */
function updateGlobalStatus() {
  var gs = document.getElementById('global-status');
  var statuses = STATE.systemServices.map(function(s) { return s.status; });
  if (statuses.indexOf('down') !== -1) {
    gs.className = 'red'; gs.innerHTML = '<svg class="ic ic-sm"><use href="#ic-dot"/></svg> Mode Crise';
  } else if (statuses.indexOf('slow') !== -1) {
    gs.className = 'orange'; gs.innerHTML = '<svg class="ic ic-sm"><use href="#ic-dot"/></svg> D\u00e9grad\u00e9';
  } else {
    gs.className = 'green'; gs.innerHTML = '<svg class="ic ic-sm"><use href="#ic-dot"/></svg> Op\u00e9rationnel';
  }
}

/* =============================================================
   HEALTH SCORE — computed from system_services + error_logs
   ============================================================= */
function computeHealthScore() {
  var score = 100;
  STATE.systemServices.forEach(function(s) {
    if (s.status === 'down') score -= 25;
    else if (s.status === 'slow') score -= 10;
  });
  var critErrors = STATE.errorLogs.filter(function(e) {
    return e.severity === 'critical' && e.status !== 'resolved';
  }).length;
  score -= critErrors * 3;
  return Math.max(0, Math.min(100, score));
}

/* =============================================================
   KPI RENDERING
   ============================================================= */
function kpiChangeHTML(current, previous, invertColor) {
  // invertColor: true means "higher = bad" (e.g. errors, alerts)
  if (previous === null) return '&#9644; —';
  var diff = current - previous;
  if (diff === 0) return '&#9644; Stable';
  var arrow = diff > 0 ? '&#9650;' : '&#9660;';
  var sign = diff > 0 ? '+' : '';
  var cls = invertColor
    ? (diff > 0 ? 'down' : 'up')
    : (diff > 0 ? 'up' : 'down');
  return '<span class="kpi-change ' + cls + '">' + arrow + ' ' + sign + diff + '</span>';
}

async function updateKPIs() {
  var activeCount = STATE.systemServices.filter(function(s) { return s.status === 'active'; }).length;
  var counts = await DataService.fetchKPICounts();
  var healthScore = computeHealthScore();

  var journeys = STATE.patientJourneys.filter(function(j) { return j.total_duration_minutes; });
  var avgJourney = journeys.length
    ? Math.round(journeys.reduce(function(a, j) { return a + j.total_duration_minutes; }, 0) / journeys.length)
    : 0;

  document.getElementById('kpi-health-val').textContent = healthScore + '%';
  document.getElementById('kpi-services-val').textContent = activeCount + '/4';
  document.getElementById('kpi-alerts-val').textContent = counts.alerts;
  document.getElementById('kpi-journey-val').textContent = avgJourney + ' min';
  document.getElementById('kpi-errors-val').textContent = counts.errors;
  document.getElementById('kpi-security-val').textContent = counts.security;

  // Dynamic change indicators
  document.getElementById('kpi-health-ch').innerHTML = kpiChangeHTML(healthScore, prevKPI.health, false);
  document.getElementById('kpi-services-ch').innerHTML = kpiChangeHTML(activeCount, prevKPI.services, false);
  document.getElementById('kpi-alerts-ch').innerHTML = kpiChangeHTML(counts.alerts, prevKPI.alerts, true);
  document.getElementById('kpi-journey-ch').innerHTML = kpiChangeHTML(avgJourney, prevKPI.journey, true);
  document.getElementById('kpi-errors-ch').innerHTML = kpiChangeHTML(counts.errors, prevKPI.errors, true);
  document.getElementById('kpi-security-ch').innerHTML = kpiChangeHTML(counts.security, prevKPI.security, true);

  // Store current as previous for next cycle
  prevKPI.health = healthScore;
  prevKPI.services = activeCount;
  prevKPI.alerts = counts.alerts;
  prevKPI.journey = avgJourney;
  prevKPI.errors = counts.errors;
  prevKPI.security = counts.security;

  // Color coding for key values
  var hv = document.getElementById('kpi-health-val');
  hv.style.color = healthScore >= 80 ? 'var(--green)' : healthScore >= 60 ? 'var(--orange)' : 'var(--red)';

  var av = document.getElementById('kpi-alerts-val');
  av.style.color = counts.alerts === 0 ? 'var(--green)' : counts.alerts <= 3 ? 'var(--orange)' : 'var(--red)';
}

/* =============================================================
   GROUP CARDS — reads system_services + per-group metrics
   ============================================================= */
async function updateGroupCards() {
  var svc = {};
  STATE.systemServices.forEach(function(s) { svc[s.group_id] = s; });

  var results = await Promise.all([
    DataService.fetchG1Metrics(),
    DataService.fetchG2Metrics(),
    DataService.fetchG3Metrics(),
    DataService.fetchG4Metrics()
  ]);
  var g1m = results[0], g2m = results[1], g3m = results[2], g4m = results[3];

  // G1
  document.getElementById('g1-status').innerHTML = statusBadge(svc.G1.status);
  document.getElementById('g1-hb').textContent = secAgo(svc.G1.last_heartbeat_at);
  document.getElementById('g1-rpm').textContent = g1m.rpm;
  document.getElementById('g1-err').textContent = g1m.err400;
  document.getElementById('g1-rate').textContent = g1m.rateAlerts;
  document.getElementById('g1-sev').textContent = g1m.sevHigh;
  setCardColor('card-g1', svc.G1.status);

  // G2
  document.getElementById('g2-status').innerHTML = statusBadge(svc.G2.status);
  document.getElementById('g2-hb').textContent = secAgo(svc.G2.last_heartbeat_at);
  document.getElementById('g2-diag').textContent = g2m.diag;
  document.getElementById('g2-timeout').textContent = g2m.timeout;
  document.getElementById('g2-allergy').textContent = g2m.allergy;
  document.getElementById('g2-uncertain').textContent = g2m.uncertain;
  setCardColor('card-g2', svc.G2.status);

  // G3
  var g3display = STATE.activeFailover ? 'bypassed' : svc.G3.status;
  document.getElementById('g3-status').innerHTML = statusBadge(g3display);
  document.getElementById('g3-hb').textContent = secAgo(svc.G3.last_heartbeat_at);
  document.getElementById('g3-pay').textContent = g3m.payConf;
  document.getElementById('g3-pending').textContent = g3m.payPend;
  document.getElementById('g3-latency').textContent = g3m.latency + 'ms';
  document.getElementById('g3-double').textContent = g3m.doubleBlock;
  setCardColor('card-g3', g3display === 'bypassed' ? 'slow' : svc.G3.status);

  // G4
  document.getElementById('g4-status').innerHTML = statusBadge(svc.G4.status);
  document.getElementById('g4-hb').textContent = secAgo(svc.G4.last_heartbeat_at);
  document.getElementById('g4-rx').textContent = g4m.rxDelivered;
  document.getElementById('g4-stock').textContent = g4m.critStock;
  document.getElementById('g4-reorder').textContent = g4m.autoReorder;
  document.getElementById('g4-qr').textContent = g4m.qrCodes;
  setCardColor('card-g4', svc.G4.status);

  // Failover panel
  document.getElementById('fo-g3-status').innerHTML = statusBadge(g3display);
}

function setCardColor(cardId, status) {
  var el = document.getElementById(cardId);
  el.classList.remove('status-green', 'status-orange', 'status-red');
  if (status === 'active') el.classList.add('status-green');
  else if (status === 'slow' || status === 'bypassed') el.classList.add('status-orange');
  else if (status === 'down') el.classList.add('status-red');
}

/* =============================================================
   HEARTBEAT WATCHDOG
   ============================================================= */
function renderHeartbeats() {
  var container = document.getElementById('heartbeat-rows');
  var colors = { active: 'var(--green)', slow: 'var(--orange)', down: 'var(--red)' };
  var html = '';

  STATE.systemServices.forEach(function(s) {
    var ago = Math.floor((Date.now() - new Date(s.last_heartbeat_at).getTime()) / 1000);
    var pct = Math.max(0, Math.min(100, 100 - ago * 0.5));
    var col = colors[s.status] || 'var(--muted)';
    html += '<div class="heartbeat-row">' +
      '<div class="hb-label" style="color:' + col + '">' + s.group_id + '</div>' +
      '<div class="hb-bar-wrap"><div class="hb-bar" style="width:' + pct + '%;background:' + col + '"></div></div>' +
      '<div class="hb-info">Dernier signal : ' + secAgo(s.last_heartbeat_at) + '</div>' +
    '</div>';
  });
  container.innerHTML = html;

  // Check G1 silence — uses heartbeat_timeout_minutes from system_services table
  var g1 = STATE.systemServices.find(function(s) { return s.group_id === 'G1'; });
  var g1Ago = (Date.now() - new Date(g1.last_heartbeat_at).getTime()) / 1000;
  var alertEl = document.getElementById('hb-alert');
  var alertText = document.getElementById('hb-alert-text');
  if (g1Ago > 15 || g1.status === 'down') {
    alertEl.classList.add('visible');
    alertText.textContent = 'D\u00e9faillance potentielle de la passerelle : Aucune requ\u00eate d\u00e9tect\u00e9e de G1 depuis plus de ' + g1.heartbeat_timeout_minutes + ' minutes. Investigation imm\u00e9diate requise.';
  } else {
    alertEl.classList.remove('visible');
  }
}

/* =============================================================
   ERROR LOGGER — reads from error_logs
   ============================================================= */
function setFilter(btn, type) {
  var val = btn.getAttribute('data-val');
  if (type === 'group') filterGroup = val;
  else filterSev = val;
  document.querySelectorAll('.filter-btn[data-filter="' + type + '"]').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
  renderErrorTable();
}

function renderErrorTable() {
  var tbody = document.getElementById('error-tbody');
  var search = document.getElementById('log-search').value.toLowerCase();

  var filtered = STATE.errorLogs.filter(function(e) {
    if (filterGroup !== 'All' && e.source_group !== filterGroup) return false;
    if (filterSev !== 'All' && e.severity !== filterSev) return false;
    if (search && !(
      e.error_type.toLowerCase().indexOf(search) !== -1 ||
      (e.ai_category || '').toLowerCase().indexOf(search) !== -1 ||
      (e.ai_recommendation || '').toLowerCase().indexOf(search) !== -1 ||
      e.source_group.toLowerCase().indexOf(search) !== -1
    )) return false;
    return true;
  });

  tbody.innerHTML = filtered.map(function(e) {
    return '<tr>' +
      '<td style="font-variant-numeric:tabular-nums;white-space:nowrap">' + displayTime(e.created_at) + '</td>' +
      '<td><span class="badge badge-cyan">' + e.source_group + '</span></td>' +
      '<td>' + e.error_type + '</td>' +
      '<td style="color:var(--muted)">' + (e.ai_category || '').replace(/_/g, ' ') + '</td>' +
      '<td>' + sevBadge(e.severity) + '</td>' +
      '<td style="font-size:.75rem;color:var(--muted);max-width:220px">' + (e.ai_recommendation || '—') + '</td>' +
      '<td>' + alertStatusBadge(e.status) + '</td>' +
    '</tr>';
  }).join('');
}

async function addError(source_group, error_type, ai_category, severity, ai_recommendation, status) {
  await DataService.insertErrorLog({
    source_group: source_group,
    error_type: error_type,
    error_category: ai_category.replace(/_/g, ' '),
    ai_category: ai_category,
    severity: severity,
    ai_recommendation: ai_recommendation,
    status: status || 'open'
  });
  renderErrorTable();
  await updateKPIs();
}

/* =============================================================
   PATIENT JOURNEY — reads from patient_journeys table
   ============================================================= */
function renderJourney() {
  var journeys = STATE.patientJourneys;
  if (!journeys.length) return;

  var latest = journeys[0];
  var steps = [
    { label: 'G1 Passerelle', start: latest.g1_started_at, end: latest.g1_completed_at },
    { label: 'G2 Diagnostic', start: latest.g2_started_at, end: latest.g2_completed_at },
    { label: 'G3 Paiement', start: latest.g3_started_at, end: latest.g3_completed_at },
    { label: 'G4 Pharmacie', start: latest.g4_started_at, end: latest.g4_completed_at }
  ];

  var flow = document.getElementById('journey-flow');
  var html = '';
  var totalMin = 0;
  steps.forEach(function(step, i) {
    if (i > 0) html += '<div class="journey-arrow">&#10132;</div>';
    var dur = (step.start && step.end)
      ? Math.round((new Date(step.end) - new Date(step.start)) / 60000)
      : 0;
    totalMin += dur;
    var col = dur <= 10 ? 'var(--green)' : dur <= 14 ? 'var(--orange)' : 'var(--red)';
    html += '<div class="journey-step"><div class="step-label">' + step.label + '</div>' +
      '<div class="step-time" style="color:' + col + '">' + dur + ' min</div></div>';
  });
  flow.innerHTML = html;

  var totalEl = document.getElementById('journey-total-val');
  var badgeEl = document.getElementById('journey-total-badge');
  totalEl.textContent = totalMin + ' min';
  if (totalMin > 45) {
    totalEl.style.color = 'var(--red)';
    badgeEl.innerHTML = ' <span class="badge badge-red">D\u00e9lai Inacceptable \u2014 Audit Requis</span>';
  } else if (totalMin > 35) {
    totalEl.style.color = 'var(--orange)';
    badgeEl.innerHTML = ' <span class="badge badge-orange">Avertissement</span>';
  } else {
    totalEl.style.color = 'var(--green)';
    badgeEl.innerHTML = ' <span class="badge badge-green">Nominal</span>';
  }

  // Bar chart — last 5 patient journeys from patient_journeys table
  var bars = document.getElementById('journey-bars');
  var maxTime = 60;
  bars.innerHTML = journeys.slice(0, 5).map(function(j) {
    var tot = j.total_duration_minutes || 0;
    var pct = Math.min(100, (tot / maxTime) * 100);
    var col = tot <= 35 ? 'var(--green)' : tot <= 45 ? 'var(--orange)' : 'var(--red)';
    var label = j._patient_code || j.transaction_id.slice(0, 8);
    return '<div class="jbar-row">' +
      '<div class="jbar-label">' + label + '</div>' +
      '<div class="jbar-track"><div class="jbar-fill" style="width:' + pct + '%;background:' + col + '"></div></div>' +
      '<div class="jbar-val" style="color:' + col + '">' + tot + ' min</div>' +
    '</div>';
  }).join('');
}

/* =============================================================
   FAILOVER — reads/writes failover_events table
   ============================================================= */
async function activateFailover() {
  if (STATE.activeFailover) return;

  await DataService.insertFailover({
    affected_group: 'G3',
    reason: 'Services financiers G3 hors service \u2014 contournement d\'urgence activ\u00e9',
    failover_mode: STATE.failoverAuto ? 'auto' : 'manual',
    backup_target: 'google_sheet_backup_ledger',
    activated_by: 'G5 GSIH'
  });

  document.getElementById('fo-state').textContent = 'Actif \u2014 Mode Contournement';
  document.getElementById('fo-state').style.color = 'var(--orange)';
  document.getElementById('fo-last').textContent = nowDisplay();
  document.getElementById('fo-btn').classList.add('activated');
  document.getElementById('fo-btn').innerHTML = '<svg class="ic"><use href="#ic-check"/></svg> Basculement Actif';

  await addAudit('G5', 'sentinel_tower', 'Basculement activ\u00e9 \u2014 G3 redirig\u00e9 vers Google Sheet', 'failover_event', 'success');
  await addError('G3', 'Basculement Activ\u00e9', 'technical_error', 'high', 'G3 contourn\u00e9. Transactions redirig\u00e9es vers le registre de sauvegarde.', 'acknowledged');

  showModal('modal-failover');
  await updateGroupCards();
  updateGlobalStatus();
}

function toggleFailoverMode() {
  STATE.failoverAuto = !STATE.failoverAuto;
  document.getElementById('fo-toggle').classList.toggle('on', STATE.failoverAuto);
}

/* =============================================================
   SECURITY GOVERNANCE — reads from api_credentials table
   ============================================================= */
function renderSecurity() {
  var container = document.getElementById('sec-rows');
  container.innerHTML = STATE.apiCredentials.map(function(k) {
    var sBadge = apiStatusBadgeClass(k.status);
    var rBadge = riskBadgeClass(k.risk_level);
    var statusLabel = k.status.replace(/_/g, ' ').replace(/\b\w/g, function(c) { return c.toUpperCase(); });
    var riskLabel = k.risk_level.charAt(0).toUpperCase() + k.risk_level.slice(1);
    var rotDate = k.last_rotation_at ? k.last_rotation_at.slice(0, 10) : '—';
    return '<div class="sec-row">' +
      '<div class="sec-name">' + k.credential_name + '</div>' +
      '<div class="sec-details">' +
        '<div class="sec-detail">Statut : <span class="badge ' + sBadge + '">' + statusLabel + '</span></div>' +
        '<div class="sec-detail">Rotation : <span>' + rotDate + '</span></div>' +
        '<div class="sec-detail">Risque : <span class="badge ' + rBadge + '">' + riskLabel + '</span></div>' +
      '</div>' +
      '<div class="sec-actions">' +
        '<button class="btn btn-sm btn-orange" onclick="rotateKey(\'' + k.id + '\')"><svg class="ic"><use href="#ic-rotate"/></svg> Rotation</button>' +
        '<button class="btn btn-sm btn-red" onclick="revokeKey(\'' + k.id + '\')"><svg class="ic"><use href="#ic-trash"/></svg> R\u00e9voquer</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

async function rotateKey(credId) {
  await DataService.updateApiCredential(credId, {
    status: 'valid', risk_level: 'low',
    last_rotation_at: nowISO(), updated_at: nowISO()
  });
  var cred = STATE.apiCredentials.find(function(c) { return c.id === credId; });
  await addAudit('G5', 'sentinel_tower', 'Cl\u00e9 API renouvel\u00e9e : ' + (cred ? cred.credential_name : credId), 'api_credential', 'success');
  renderSecurity();
  await updateKPIs();
}

async function revokeKey(credId) {
  await DataService.updateApiCredential(credId, {
    status: 'revoked', risk_level: 'high',
    revoked_at: nowISO(), revoked_reason: 'R\u00e9vocation manuelle depuis GSIH',
    updated_at: nowISO()
  });
  var cred = STATE.apiCredentials.find(function(c) { return c.id === credId; });
  await addError('G5', 'Cl\u00e9 API R\u00e9voqu\u00e9e : ' + (cred ? cred.credential_name : credId), 'security_event', 'high', 'Cl\u00e9 r\u00e9voqu\u00e9e. Les services utilisant cette cl\u00e9 peuvent \u00eatre interrompus.', 'acknowledged');
  await addAudit('G5', 'sentinel_tower', 'Cl\u00e9 API r\u00e9voqu\u00e9e : ' + (cred ? cred.credential_name : credId), 'api_credential', 'success');
  renderSecurity();
  await updateKPIs();
}

/* =============================================================
   AUDIT TRAIL — reads from audit_trail table
   ============================================================= */
function renderAudit() {
  var tbody = document.getElementById('audit-tbody');
  tbody.innerHTML = STATE.auditTrail.map(function(a) {
    var rb = a.result === 'success' ? 'badge-green' : a.result === 'failed' ? 'badge-red' : 'badge-orange';
    return '<tr>' +
      '<td style="font-variant-numeric:tabular-nums;white-space:nowrap">' + displayTime(a.created_at) + '</td>' +
      '<td><span class="badge badge-cyan">' + a.event_code + '</span></td>' +
      '<td>' + (a.actor_group || '—') + '</td>' +
      '<td>' + a.action + '</td>' +
      '<td><span class="badge ' + rb + '">' + a.result + '</span></td>' +
    '</tr>';
  }).join('');
}

async function addAudit(actor_group, actor_name, action, entity_type, result) {
  await DataService.insertAudit({
    actor_group: actor_group,
    actor_name: actor_name,
    action: action,
    entity_type: entity_type,
    result: result
  });
  renderAudit();
}

function exportAuditPDF() {
  var jsPDF = window.jspdf.jsPDF;
  var doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  var pageW = doc.internal.pageSize.getWidth();
  var pageH = doc.internal.pageSize.getHeight();
  var margin = 14;
  var now = new Date();
  var dateStr = now.toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  var timeStr = now.toLocaleTimeString('fr-FR');
  var primaryColor = [13, 148, 136];
  var headerBg = [240, 253, 250];
  var lightGray = [248, 250, 252];
  var textDark = [30, 41, 59];
  var textMuted = [100, 116, 139];

  // --- PAGE 1: Cover + System Summary ---
  // Header bar
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(0, 0, pageW, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('GSIH', margin, 12);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Gouvernance de Crise & Surveillance des Infrastructures Hospitali\u00e8res', margin, 19);
  doc.text('Rapport d\'Audit \u2014 ' + dateStr + ' ' + timeStr, margin, 25);
  // Confidential badge
  doc.setFontSize(8);
  doc.text('CONFIDENTIEL', pageW - margin, 12, { align: 'right' });
  doc.text('G\u00e9n\u00e9r\u00e9 par GSIH \u2014 G5', pageW - margin, 19, { align: 'right' });

  var y = 38;

  // System Status Summary
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('1. R\u00e9sum\u00e9 de l\'\u00c9tat du Syst\u00e8me', margin, y);
  y += 8;

  var serviceRows = STATE.systemServices.map(function(s) {
    return [
      s.group_id,
      s.service_name,
      s.status.charAt(0).toUpperCase() + s.status.slice(1),
      secAgo(s.last_heartbeat_at),
      s.last_response_time_ms + 'ms',
      s.is_critical ? 'Oui' : 'Non'
    ];
  });
  doc.autoTable({
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Groupe', 'Nom du Service', 'Statut', 'Dernier Signal', 'Temps de R\u00e9ponse', 'Critique']],
    body: serviceRows,
    theme: 'grid',
    headStyles: { fillColor: primaryColor, textColor: [255,255,255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: textDark },
    alternateRowStyles: { fillColor: lightGray },
    styles: { cellPadding: 3, lineColor: [214,228,224], lineWidth: 0.2 }
  });
  y = doc.lastAutoTable.finalY + 12;

  // KPI Summary
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('2. Indicateurs Cl\u00e9s de Performance', margin, y);
  y += 8;
  var healthScore = computeHealthScore();
  var activeCount = STATE.systemServices.filter(function(s) { return s.status === 'active'; }).length;
  var openAlerts = STATE.alerts.filter(function(a) { return a.status === 'open' || a.status === 'escalated'; }).length;
  var journeys = STATE.patientJourneys.filter(function(j) { return j.total_duration_minutes; });
  var avgJourney = journeys.length ? Math.round(journeys.reduce(function(a, j) { return a + j.total_duration_minutes; }, 0) / journeys.length) : 0;

  doc.autoTable({
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Indicateur', 'Valeur']],
    body: [
      ['Score de Sant\u00e9 Syst\u00e8me', healthScore + '%'],
      ['Services Actifs', activeCount + ' / 4'],
      ['Alertes Critiques', String(openAlerts)],
      ['Parcours Patient Moyen', avgJourney + ' min'],
      ['Erreurs Aujourd\'hui', String(STATE.errorLogs.length)],
      ['\u00c9v\u00e9nements S\u00e9curit\u00e9', String(STATE.errorLogs.filter(function(e) { return e.ai_category === 'security_event'; }).length)]
    ],
    theme: 'grid',
    headStyles: { fillColor: primaryColor, textColor: [255,255,255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: textDark },
    alternateRowStyles: { fillColor: headerBg },
    styles: { cellPadding: 3, lineColor: [214,228,224], lineWidth: 0.2 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 60 } }
  });

  // --- PAGE 2: Audit Trail ---
  doc.addPage();
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(0, 0, pageW, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('GSIH \u2014 Journal d\'Audit', margin, 12);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Page 2 | ' + dateStr, pageW - margin, 12, { align: 'right' });

  y = 26;
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('3. Journal d\'Audit Complet (' + STATE.auditTrail.length + ' entr\u00e9es)', margin, y);
  y += 8;

  var auditRows = STATE.auditTrail.map(function(a) {
    return [
      displayTime(a.created_at),
      a.event_code || '—',
      a.actor_group || '—',
      a.actor_name || '—',
      a.action,
      a.entity_type || '—',
      a.result
    ];
  });
  doc.autoTable({
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Heure', 'ID \u00c9v\u00e9nement', 'Groupe', 'Acteur', 'Action', 'Entit\u00e9', 'R\u00e9sultat']],
    body: auditRows,
    theme: 'grid',
    headStyles: { fillColor: primaryColor, textColor: [255,255,255], fontStyle: 'bold', fontSize: 7 },
    bodyStyles: { fontSize: 7, textColor: textDark },
    alternateRowStyles: { fillColor: lightGray },
    styles: { cellPadding: 2.5, lineColor: [214,228,224], lineWidth: 0.2, overflow: 'linebreak' },
    columnStyles: { 4: { cellWidth: 70 } }
  });

  // --- PAGE 3: Error Logs ---
  doc.addPage();
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(0, 0, pageW, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('GSIH \u2014 Journal d\'Erreurs', margin, 12);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Page 3 | ' + dateStr, pageW - margin, 12, { align: 'right' });

  y = 26;
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('4. Journal d\'Erreurs (' + STATE.errorLogs.length + ' entr\u00e9es)', margin, y);
  y += 8;

  var errorRows = STATE.errorLogs.map(function(e) {
    return [
      displayTime(e.created_at),
      e.source_group,
      e.error_type,
      (e.ai_category || '').replace(/_/g, ' '),
      e.severity,
      e.ai_recommendation || '—',
      e.status
    ];
  });
  doc.autoTable({
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Heure', 'Source', 'Type d\'Erreur', 'Cat\u00e9gorie', 'S\u00e9v\u00e9rit\u00e9', 'Recommandation IA', 'Statut']],
    body: errorRows,
    theme: 'grid',
    headStyles: { fillColor: [220, 38, 38], textColor: [255,255,255], fontStyle: 'bold', fontSize: 7 },
    bodyStyles: { fontSize: 6.5, textColor: textDark },
    alternateRowStyles: { fillColor: [254, 242, 242] },
    styles: { cellPadding: 2.5, lineColor: [252,165,165], lineWidth: 0.2, overflow: 'linebreak' },
    columnStyles: { 5: { cellWidth: 55 } },
    didParseCell: function(data) {
      if (data.section === 'body' && data.column.index === 4) {
        var val = (data.cell.raw || '').toLowerCase();
        if (val === 'critical') { data.cell.styles.textColor = [220, 38, 38]; data.cell.styles.fontStyle = 'bold'; }
        else if (val === 'high') { data.cell.styles.textColor = [217, 119, 6]; data.cell.styles.fontStyle = 'bold'; }
      }
    }
  });

  // --- PAGE 4: Patient Journeys ---
  doc.addPage();
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(0, 0, pageW, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('GSIH \u2014 Parcours Patients', margin, 12);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Page 4 | ' + dateStr, pageW - margin, 12, { align: 'right' });

  y = 26;
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('5. Latence des Parcours Patients (' + STATE.patientJourneys.length + ' enregistrements)', margin, y);
  y += 8;

  var journeyRows = STATE.patientJourneys.map(function(j) {
    var g1 = (j.g1_started_at && j.g1_completed_at) ? Math.round((new Date(j.g1_completed_at) - new Date(j.g1_started_at)) / 60000) + ' min' : '—';
    var g2 = (j.g2_started_at && j.g2_completed_at) ? Math.round((new Date(j.g2_completed_at) - new Date(j.g2_started_at)) / 60000) + ' min' : '—';
    var g3 = (j.g3_started_at && j.g3_completed_at) ? Math.round((new Date(j.g3_completed_at) - new Date(j.g3_started_at)) / 60000) + ' min' : '—';
    var g4 = (j.g4_started_at && j.g4_completed_at) ? Math.round((new Date(j.g4_completed_at) - new Date(j.g4_started_at)) / 60000) + ' min' : '—';
    return [
      j._patient_code || j.transaction_id.slice(0, 8),
      g1, g2, g3, g4,
      (j.total_duration_minutes || 0) + ' min',
      j.status.replace(/_/g, ' '),
      j.audit_required ? 'OUI' : 'Non'
    ];
  });
  doc.autoTable({
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Patient', 'G1 Passerelle', 'G2 Diagnostic', 'G3 Paiement', 'G4 Pharmacie', 'Total', 'Statut', 'Audit Req.']],
    body: journeyRows,
    theme: 'grid',
    headStyles: { fillColor: [14, 165, 233], textColor: [255,255,255], fontStyle: 'bold', fontSize: 7 },
    bodyStyles: { fontSize: 7, textColor: textDark },
    alternateRowStyles: { fillColor: [240, 249, 255] },
    styles: { cellPadding: 2.5, lineColor: [186,230,253], lineWidth: 0.2 },
    didParseCell: function(data) {
      if (data.section === 'body' && data.column.index === 7 && data.cell.raw === 'OUI') {
        data.cell.styles.textColor = [220, 38, 38]; data.cell.styles.fontStyle = 'bold';
      }
    }
  });

  // --- Footer on all pages ---
  var totalPages = doc.internal.getNumberOfPages();
  for (var i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('GSIH \u2014 Rapport d\'Audit Confidentiel \u2014 G\u00e9n\u00e9r\u00e9 le ' + dateStr + ' ' + timeStr, margin, pageH - 6);
    doc.text('Page ' + i + ' sur ' + totalPages, pageW - margin, pageH - 6, { align: 'right' });
    // Bottom line
    doc.setDrawColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.setLineWidth(0.5);
    doc.line(margin, pageH - 10, pageW - margin, pageH - 10);
  }

  doc.save('GSIH_Audit_Report_' + now.toISOString().slice(0, 10) + '.pdf');
  addAudit('G5', 'sentinel_tower', 'Rapport d\'audit export\u00e9 en PDF', 'audit_trail', 'success');
}

/* =============================================================
   INSPECT GROUP MODAL
   ============================================================= */
function inspectGroup(groupId) {
  var s = STATE.systemServices.find(function(sv) { return sv.group_id === groupId; });
  if (!s) return;
  document.getElementById('inspect-title').textContent = groupId + ' — ' + s.service_name;

  var html = '<p><strong>Mission :</strong> ' + (s.service_description || '') + '</p>' +
    '<ul style="margin:12px 0;padding-left:20px">' +
    '<li>Statut : ' + statusBadge(s.status) + '</li>' +
    '<li>Dernier Signal : ' + secAgo(s.last_heartbeat_at) + '</li>' +
    '<li>Temps de R\u00e9ponse : ' + s.last_response_time_ms + 'ms</li>' +
    '<li>Seuil de D\u00e9lai : ' + s.heartbeat_timeout_minutes + ' min</li>' +
    '<li>Seuil de Lenteur : ' + s.slow_threshold_ms + 'ms</li>' +
    '<li>Service Critique : ' + (s.is_critical ? 'Oui' : 'Non') + '</li>' +
    '</ul>';

  // Per-group detail from metrics
  var m = s._metrics;
  if (groupId === 'G1' && m) {
    html += '<ul style="padding-left:20px"><li>Requ\u00eates/min : ' + m.rpm + '</li><li>Erreurs 400 : ' + m.err400 + '</li><li>Alertes Limite de D\u00e9bit : ' + m.rateAlerts + '</li><li>S\u00e9v\u00e9rit\u00e9 &gt; 85 : ' + m.sevHigh + '</li></ul>';
  } else if (groupId === 'G2' && m) {
    html += '<ul style="padding-left:20px"><li>Diagnostics : ' + m.diag + '</li><li>D\u00e9lais IA : ' + m.timeout + '</li><li>Blocages Allergie : ' + m.allergy + '</li><li>Incertains : ' + m.uncertain + '</li></ul>';
  } else if (groupId === 'G3' && m) {
    html += '<ul style="padding-left:20px"><li>Paiements Confirm\u00e9s : ' + m.payConf + '</li><li>En Attente : ' + m.payPend + '</li><li>Latence Assurance : ' + m.latency + 'ms</li><li>Double Facturation Bloqu\u00e9e : ' + m.doubleBlock + '</li></ul>';
  } else if (groupId === 'G4' && m) {
    html += '<ul style="padding-left:20px"><li>Ordonnances Livr\u00e9es : ' + m.rxDelivered + '</li><li>Stocks Critiques : ' + m.critStock + '</li><li>R\u00e9approvisionnements Auto : ' + m.autoReorder + '</li><li>Codes QR : ' + m.qrCodes + '</li></ul>';
  }

  var assessment = s.status === 'active'
    ? 'Service op\u00e9rant dans les param\u00e8tres nominaux. Aucune intervention n\u00e9cessaire.'
    : s.status === 'slow'
      ? 'Service d\u00e9grad\u00e9. Performance en dessous du seuil. Surveillance rapproch\u00e9e requise.'
      : 'Service HORS SERVICE. Investigation imm\u00e9diate requise.';
  html += '<p style="margin-top:12px;color:var(--muted);font-size:.82rem"><strong>\u00c9valuation IA :</strong> ' + assessment + '</p>';

  document.getElementById('inspect-body').innerHTML = html;
  document.getElementById('inspect-modal').classList.add('visible');
}

function closeInspect() {
  document.getElementById('inspect-modal').classList.remove('visible');
}

/* =============================================================
   MODALS
   ============================================================= */
function showModal(id) { document.getElementById(id).classList.add('visible'); }
function closeModal(id) { document.getElementById(id).classList.remove('visible'); }

/* =============================================================
   CRASH TESTS
   ============================================================= */
async function runCrashTest(scenario) {
  var g1 = STATE.systemServices.find(function(s) { return s.group_id === 'G1'; });
  var g2 = STATE.systemServices.find(function(s) { return s.group_id === 'G2'; });
  var g3 = STATE.systemServices.find(function(s) { return s.group_id === 'G3'; });

  switch (scenario) {
    case 'silence':
      g1.status = 'down';
      g1.last_heartbeat_at = new Date(Date.now() - 120000).toISOString();
      await addError('G1', 'Aucun Battement D\u00e9tect\u00e9', 'technical_error', 'critical', 'Passerelle G1 silencieuse. D\u00e9faillance totale possible. Investigation imm\u00e9diate.', 'escalated');
      await addAudit('G5', 'sentinel_tower', 'Test de Crash : Silence G1 (\u00ab Le Silence des Tombes \u00bb)', 'crash_test', 'success');
      break;

    case 'ai-timeout':
      g2.status = 'slow';
      g2._metrics.timeout += 5;
      await addError('G2', 'Vague de D\u00e9lais Moteur IA', 'technical_error', 'high', 'Basculer vers le protocole de consultation de secours. Multiples d\u00e9lais IA d\u00e9tect\u00e9s.', 'open');
      await addAudit('G5', 'sentinel_tower', 'Test de Crash : D\u00e9lai IA G2', 'crash_test', 'success');
      setTimeout(function() {
        if (g2.status === 'slow') { g2.status = 'active'; refreshAll(); }
      }, 15000);
      break;

    case 'insurance-down':
      g3.status = 'down';
      g3.last_heartbeat_at = new Date(Date.now() - 60000).toISOString();
      await addError('G3', 'API Assurance Compl\u00e8tement Hors Service', 'technical_error', 'critical', 'Activer le basculement d\'urgence imm\u00e9diatement. Rediriger vers le registre de sauvegarde.', 'escalated');
      await addAudit('G5', 'sentinel_tower', 'Test de Crash : Panne API Assurance G3', 'crash_test', 'success');
      if (STATE.failoverAuto) await activateFailover();
      break;

    case 'perf-crisis':
      // Inject a slow patient journey into patient_journeys table
      var now = Date.now();
      STATE.patientJourneys.unshift({
        id: uuid(), transaction_id: uuid(), patient_id: uuid(),
        _patient_code: 'PAT-' + rand(20000, 99999),
        g1_started_at: new Date(now - 4200000).toISOString(),
        g1_completed_at: new Date(now - 3300000).toISOString(),
        g2_started_at: new Date(now - 3300000).toISOString(),
        g2_completed_at: new Date(now - 2100000).toISOString(),
        g3_started_at: new Date(now - 2100000).toISOString(),
        g3_completed_at: new Date(now - 1020000).toISOString(),
        g4_started_at: new Date(now - 1020000).toISOString(),
        g4_completed_at: new Date(now - 120000).toISOString(),
        total_duration_minutes: 68, status: 'delay_unacceptable', audit_required: true
      });
      if (STATE.patientJourneys.length > 5) STATE.patientJourneys.pop();
      await addError('G5', 'Parcours Patient > 45 min', 'performance_event', 'critical', 'Toutes les \u00e9tapes d\u00e9passent les seuils. Audit requis pour toutes les transactions.', 'open');
      await addAudit('G5', 'sentinel_tower', 'Test de Crash : Crise de Performance', 'crash_test', 'success');
      break;
  }

  await refreshAll();
}

async function resetSystem() {
  buildInitialState();

  document.getElementById('fo-state').textContent = 'En Attente';
  document.getElementById('fo-state').style.color = '';
  document.getElementById('fo-last').textContent = 'Jamais';
  document.getElementById('fo-btn').classList.remove('activated');
  document.getElementById('fo-btn').innerHTML = '<svg class="ic"><use href="#ic-zap"/></svg> Activer le Basculement d\'Urgence';

  await addAudit('G5', 'sentinel_tower', 'R\u00e9initialisation compl\u00e8te \u2014 Tous les services restaur\u00e9s au nominal', 'system_reset', 'success');
  await refreshAll();
}

/* =============================================================
   SIMULATION ENGINE — runs every 5 seconds
   ============================================================= */
function simulate() {
  STATE.systemServices.forEach(function(s) {
    if (s.status !== 'active') return;
    if (s.group_id === 'G3' && STATE.activeFailover) return;

    // Update heartbeat timestamp (simulates service_heartbeats INSERT)
    s.last_heartbeat_at = nowISO();

    // Simulate metric drift per group
    var m = s._metrics;
    if (s.group_id === 'G1') {
      m.rpm = 130 + rand(0, 30);
      if (Math.random() < 0.15) m.err400++;
    } else if (s.group_id === 'G2') {
      m.diag += rand(0, 3);
      if (Math.random() < 0.1) m.timeout++;
    } else if (s.group_id === 'G3') {
      m.payConf += rand(0, 2);
      m.latency = 100 + rand(0, 80);
      if (Math.random() < 0.08) m.payPend++;
    } else if (s.group_id === 'G4') {
      m.rxDelivered += rand(0, 2);
      m.qrCodes += rand(0, 2);
      if (Math.random() < 0.1) m.critStock = Math.max(0, m.critStock + rand(-1, 1));
    }
  });

  // Occasional transient slowdown on G2
  var g2 = STATE.systemServices.find(function(s) { return s.group_id === 'G2'; });
  if (Math.random() < 0.05 && g2.status === 'active') {
    g2.status = 'slow';
    setTimeout(function() { if (g2.status === 'slow') { g2.status = 'active'; } refreshAll(); }, 15000);
  }

  // Slight patient journey variation
  var latest = STATE.patientJourneys[0];
  if (latest && latest.total_duration_minutes < 45) {
    latest.total_duration_minutes += rand(-1, 1);
    latest.total_duration_minutes = Math.max(25, latest.total_duration_minutes);
  }

  refreshAll();
}

/* =============================================================
   FULL REFRESH — fetches fresh data from DB then renders all sections
   ============================================================= */
async function refreshAll() {
  // Fetch fresh data from DB (syncs into STATE); mock fallback if DB unavailable
  await Promise.all([
    DataService.fetchSystemServices(),
    DataService.fetchLatestHeartbeats(),
    DataService.fetchErrorLogs(),
    DataService.fetchAlerts(),
    DataService.fetchAuditTrail(),
    DataService.fetchApiCredentials(),
    DataService.fetchActiveFailover(),
    DataService.fetchRecentJourneys(5)
  ]);

  // Render all UI sections from STATE
  updateGlobalStatus();
  await updateKPIs();
  await updateGroupCards();
  renderHeartbeats();
  renderErrorTable();
  renderJourney();
  renderSecurity();
  renderAudit();
}

/* =============================================================
   SPLASH SCREEN — fades out after 3 seconds
   ============================================================= */
setTimeout(function() {
  var splash = document.getElementById('splash');
  if (splash) {
    splash.classList.add('hidden');
    setTimeout(function() { splash.remove(); }, 800);
  }
}, 3000);

/* =============================================================
   INIT
   ============================================================= */
refreshAll();
setInterval(simulate, 5000);
