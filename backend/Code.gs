const SHEET_NAME = 'Solicitudes';
const HEADERS = ['id','createdAt','name','phone','guests','checkin','checkout','message','estimatedTotal','status'];
const MAX_MESSAGE_LENGTH = 500;
const MIN_FORM_SECONDS = 2;
const MAX_GUESTS = 4;
// Hoja "Solicitudes Villa il Fanale" en la cuenta villailfanale@gmail.com.
const SHEET_ID = '1jyHGv7x-uOVZJb2F5VmUQpyVdrks7irL4utxwihFOpo';
const NOTIFY_DEFAULT = 'juanleonflesca@gmail.com';
const ADMIN_URL = 'https://villailfanale.github.io/villa-il-fanale-gestion/';
const AVAILABILITY_FILES = [
  'https://raw.githubusercontent.com/villailfanale/villa-il-fanale-gestion/main/reservar/ocupado.json',
  'https://raw.githubusercontent.com/villailfanale/villa-il-fanale-gestion/main/reservar/ocupado-externo.json'
];

function doPost(e) {
  const data = e.parameter || {};
  if (isLikelySpam_(data)) return json_({ ok: true, ignored: true });
  const error = validateRequest_(data);
  if (error) return json_({ ok: false, error });
  if (!datesAvailable_(data.checkin, data.checkout)) return json_({ ok: false, error: 'dates_unavailable' });
  const sheet = getSheet_();
  const normalized = normalizeRequest_(data);
  sheet.appendRow(HEADERS.map(key => normalized[key] || (key === 'status' ? 'nueva' : '')));
  const emailSent = notifyHost_(normalized);
  return json_({ ok: true, id: normalized.id, emailSent });
}

function doGet(e) {
  const key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!key || e.parameter.key !== key) return json_({ ok: false, error: 'unauthorized' });
  const sheet = getSheet_();
  const values = sheet.getDataRange().getValues();
  const headers = values.shift() || HEADERS;
  const requests = values.map(row => Object.fromEntries(headers.map((header,index) => [header,row[index]]))).filter(item => item.id);
  return json_({ ok: true, requests });
}

function getSheet_() {
  const spreadsheet = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function normalizeRequest_(data) {
  return {
    id: String(data.id || `WEB-${Date.now().toString(36).toUpperCase()}`),
    createdAt: String(data.createdAt || new Date().toISOString()),
    name: clean_(data.name),
    phone: clean_(data.phone),
    guests: String(Number(data.guests || 1)),
    checkin: clean_(data.checkin),
    checkout: clean_(data.checkout),
    message: clean_(data.message || '').slice(0, MAX_MESSAGE_LENGTH),
    estimatedTotal: String(Number(data.estimatedTotal || 0)),
    status: 'nueva'
  };
}

function validateRequest_(data) {
  if (!clean_(data.name)) return 'name_required';
  if (!clean_(data.phone)) return 'phone_required';
  const guests = Number(data.guests);
  if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) return 'invalid_guests';
  if (!clean_(data.checkin) || !clean_(data.checkout) || String(data.checkout) <= String(data.checkin)) return 'invalid_dates';
  if (!( (Date.parse(data.checkout+'T12:00:00Z') - Date.parse(data.checkin+'T12:00:00Z')) / 86400000 >= 2)) return 'minimum_two_nights';
  if (String(data.message || '').length > MAX_MESSAGE_LENGTH) return 'message_too_long';
  return '';
}

// Rechaza la solicitud si alguna noche ya está ocupada según el calendario publicado.
function datesAvailable_(checkin, checkout) {
  const busy = {};
  AVAILABILITY_FILES.forEach(url => {
    try {
      const res = UrlFetchApp.fetch(url + '?_=' + Date.now(), { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) return;
      const data = JSON.parse(res.getContentText());
      (data.ranges || data.events || []).forEach(range => {
        if (!range.start || !range.end) return;
        for (let d = range.start; d < range.end; d = nextDay_(d)) busy[d] = true;
      });
    } catch (error) { console.error(error); }
  });
  for (let d = String(checkin); d < String(checkout); d = nextDay_(d)) if (busy[d]) return false;
  return true;
}

function nextDay_(iso) {
  const date = new Date(iso + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function isLikelySpam_(data) {
  if (data.website) return true;
  const started = Number(data.formStartedAt || 0);
  return started && Date.now() - started < MIN_FORM_SECONDS * 1000;
}

function notifyHost_(request) {
  const email = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL') || NOTIFY_DEFAULT;
  const link = ADMIN_URL + '?solicitud=' + encodeURIComponent(request.id);
  const nights = Math.round((Date.parse(request.checkout + 'T12:00:00Z') - Date.parse(request.checkin + 'T12:00:00Z')) / 86400000);
  const subject = `Nueva solicitud de reserva · ${request.name} · ${dateLabel_(request.checkin)} al ${dateLabel_(request.checkout)}`;
  const rows = [
    ['Huésped', request.name],
    ['Fechas', `${dateLabel_(request.checkin)} → ${dateLabel_(request.checkout)} (${nights} noche${nights === 1 ? '' : 's'})`],
    ['Personas', request.guests],
    ['Estimación', formatMoney_(request.estimatedTotal)],
    ['Comentario', request.message || 'Sin comentario'],
    ['Código', request.id]
  ];
  const text = [
    'Entró una solicitud de reserva por la página de Villa il Fanale.', '',
    ...rows.map(([k, v]) => `${k}: ${v}`), '',
    `Abrila en el sistema para responder por WhatsApp: ${link}`, '',
    'Este aviso es automático: no se le envió nada al huésped.'
  ].join('\n');
  const html = `<div style="font-family:Helvetica,Arial,sans-serif;max-width:520px;margin:auto;color:#16281e">
    <div style="background:#1e5424;color:#fff;padding:18px 22px;font:600 15px Georgia,serif;letter-spacing:.12em;text-align:center">NUEVA SOLICITUD DE RESERVA</div>
    <p style="margin:18px 0 10px">Entró una solicitud por la página de Villa il Fanale.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${rows.map(([k, v]) => `<tr><td style="padding:7px 0;color:#667;width:110px;border-bottom:1px solid #eee">${k}</td><td style="padding:7px 0;font-weight:600;border-bottom:1px solid #eee">${escapeHtml_(String(v))}</td></tr>`).join('')}</table>
    <p style="text-align:center;margin:24px 0"><a href="${link}" style="background:#1e5424;color:#fff;text-decoration:none;padding:12px 26px;border-radius:999px;font-weight:700;display:inline-block">Ver solicitud en el sistema</a></p>
    <p style="font-size:12px;color:#889;text-align:center">Desde el sistema podés aceptarla o responderle por WhatsApp.<br>Este aviso es automático: no se le envió nada al huésped.</p></div>`;
  try {
    MailApp.sendEmail(email, subject, text, { name: 'Villa il Fanale', htmlBody: html });
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

function dateLabel_(iso) {
  const months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  const p = String(iso).split('-');
  return p.length === 3 ? `${Number(p[2])} ${months[Number(p[1]) - 1]}` : String(iso);
}

function escapeHtml_(value) {
  return value.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

function clean_(value) {
  return String(value || '').trim();
}

function formatMoney_(value) {
  const amount = Number(value || 0);
  if (!amount) return 'Sin estimación';
  return `$${amount.toLocaleString('es-AR')}`;
}

function authorizeMail() {
  MailApp.getRemainingDailyQuota();
  UrlFetchApp.fetch(AVAILABILITY_FILES[0], { muteHttpExceptions: true });
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
