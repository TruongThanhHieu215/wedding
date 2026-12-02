/**
 * Wedding Manager — Google Apps Script backend (protocol v2).
 *
 * Request  (POST body, text/plain JSON): { action, role, pin, data, requestId }
 * Response (JSON): { ok: true, data, role, serverTime } | { ok: false, error: { code, message } }
 *
 * Setup:
 *   1. Create a Google Sheet → Extensions → Apps Script → paste this file (V8 runtime).
 *   2. Run `setup` once from the editor (authorize when asked). It creates the sheets.
 *   3. Project Settings → Script Properties: ADMIN_PIN, MANAGER_PIN, and optionally USER_PIN.
 *      These are also the login passwords: account "admin" signs in with ADMIN_PIN, and so on.
 *      If USER_PIN is not set, requests without a PIN get the read-only `user` role.
 *   4. Deploy → New deployment → Web app: Execute as "Me", Who has access "Anyone".
 *
 * The permission matrix below mirrors src/rbac/permissions.ts. Keep both in sync.
 */

var VERSION = 'v2.0.0';

var SHEETS = {
  guests: {
    name: 'Guests',
    columns: ['id', 'name', 'phone', 'side', 'group', 'partySize', 'rsvp', 'invited', 'tableId', 'vegetarian', 'children',
      'needsTransport', 'note', 'checkedIn', 'checkedInCount', 'giftAmount', 'giftMethod', 'giftStatus', 'giftItem', 'updatedAt'],
  },
  tables: { name: 'Tables', columns: ['id', 'name', 'zone', 'capacity', 'note'] },
  expenses: { name: 'Expenses', columns: ['id', 'title', 'category', 'estimated', 'actual', 'paid', 'dueDate', 'note'] },
  activity: { name: 'Activity', columns: ['id', 'at', 'role', 'message'] },
  settings: { name: 'Settings', columns: ['key', 'value'] },
};

var NUMBER_FIELDS = ['partySize', 'children', 'checkedInCount', 'giftAmount', 'capacity', 'estimated', 'actual', 'paid'];
var BOOLEAN_FIELDS = ['invited', 'vegetarian', 'needsTransport', 'checkedIn'];

var DEFAULT_SETTINGS = {
  coupleName: '', eventDate: '', venue: '', defaultCapacity: 10, plannedGuests: 0, plannedTables: 0, pricePerTable: 0,
};

var PERMISSIONS = {
  'dashboard:view': ['admin', 'manager', 'user'],
  'finance:view': ['admin', 'manager'],
  'guest:list': ['admin', 'manager'],
  'guest:update': ['admin', 'manager'],
  'guest:delete': ['admin'],
  'guest:bulkDelete': ['admin'],
  'table:manage': ['admin'],
  'seat:lookup': ['admin', 'manager', 'user'],
  'gift:view': ['admin', 'manager'],
  'expense:view': ['admin', 'manager'],
  'expense:manage': ['admin'],
  'settings:event': ['admin'],
};

var ACTION_PERMISSION = {
  'ping': null,
  'bootstrap': 'dashboard:view',
  'guest.upsert': 'guest:update',
  'guest.bulkUpsert': 'guest:update',
  'guest.delete': 'guest:delete',
  'table.upsert': 'table:manage',
  'table.delete': 'table:manage',
  'expense.upsert': 'expense:manage',
  'expense.delete': 'expense:manage',
  'settings.save': 'settings:event',
  'seat.lookup': 'seat:lookup',
};

var READ_ACTIONS = { 'ping': true, 'bootstrap': true, 'seat.lookup': true };
var ROLE_RANK = { user: 0, manager: 1, admin: 2 };

// ───────────────────────────── HTTP entry points ─────────────────────────────

function doGet() {
  return json({ ok: true, data: { version: VERSION }, role: 'user', serverTime: new Date().toISOString() });
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!req.action || !ACTION_PERMISSION.hasOwnProperty(req.action)) throw apiError('VALIDATION', 'Unknown action: ' + req.action);

    var role = resolveRole(req.pin, req.role, req.username);
    var perm = ACTION_PERMISSION[req.action];
    if (perm && !can(role, perm)) throw apiError('FORBIDDEN', 'Role "' + role + '" cannot perform "' + req.action + '".');
    if (req.action === 'guest.delete' && req.data && req.data.ids && req.data.ids.length > 1 && !can(role, 'guest:bulkDelete')) {
      throw apiError('FORBIDDEN', 'Only admin can bulk delete.');
    }

    var data;
    if (READ_ACTIONS[req.action]) {
      data = handle(req.action, req.data, role);
    } else {
      // Serialize writes: two managers checking guests in at once must not clobber rows.
      var lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) throw apiError('SERVER', 'Server busy, please retry.');
      try {
        data = handle(req.action, req.data, role);
      } finally {
        lock.releaseLock();
      }
    }
    return json({ ok: true, data: data, role: role, serverTime: new Date().toISOString() });
  } catch (err) {
    var code = err && err.apiCode ? err.apiCode : 'SERVER';
    return json({ ok: false, error: { code: code, message: String(err && err.message || err) } });
  }
}

// ───────────────────────────── Auth ─────────────────────────────

// Login accounts map to the role PIN properties: user "admin" signs in with ADMIN_PIN, etc.
var ACCOUNT_PIN_PROPERTY = { admin: 'ADMIN_PIN', manager: 'MANAGER_PIN', user: 'USER_PIN' };

function resolveRole(pin, requested, username) {
  var props = PropertiesService.getScriptProperties();
  var cache = CacheService.getScriptCache();
  var failures = Number(cache.get('pinFailures') || 0);
  // Global throttle: Apps Script does not expose client IPs, so rate-limit all failures together.
  if (failures >= 20) throw apiError('AUTH', 'Too many wrong PINs. Try again in 10 minutes.');

  var granted = null;
  pin = String(pin || '');
  if (username) {
    // Username + password: the password must equal that account's PIN, so roles can share a password safely.
    var name = String(username).toLowerCase();
    var expected = ACCOUNT_PIN_PROPERTY.hasOwnProperty(name) ? props.getProperty(ACCOUNT_PIN_PROPERTY[name]) : null;
    if (expected && pin === expected) granted = name;
  } else if (pin && pin === props.getProperty('ADMIN_PIN')) granted = 'admin';
  else if (pin && pin === props.getProperty('MANAGER_PIN')) granted = 'manager';
  else if (props.getProperty('USER_PIN') ? pin === props.getProperty('USER_PIN') : !pin) granted = 'user';

  if (!granted) {
    cache.put('pinFailures', String(failures + 1), 600);
    throw apiError('AUTH', 'Wrong PIN');
  }
  // A PIN caps the role; the client may ask for a lower one (e.g. admin previewing as user).
  var r = ROLE_RANK.hasOwnProperty(requested) ? requested : granted;
  return ROLE_RANK[r] <= ROLE_RANK[granted] ? r : granted;
}

function can(role, permission) {
  return (PERMISSIONS[permission] || []).indexOf(role) >= 0;
}

// ───────────────────────────── Actions ─────────────────────────────

function handle(action, data, role) {
  switch (action) {
    case 'ping':
      return { version: VERSION };

    case 'bootstrap':
      return snapshotForRole({
        guests: readAll('guests'),
        tables: readAll('tables'),
        expenses: readAll('expenses'),
        activities: readAll('activity').reverse().slice(0, 50),
        settings: readSettings(),
      }, role);

    case 'seat.lookup':
      return lookupSeat(String((data && data.query) || ''));

    case 'guest.upsert': {
      var g = normalizeGuest(data);
      upsertRows('guests', [g]);
      log(role, 'Updated guest ' + g.name);
      return g;
    }
    case 'guest.bulkUpsert': {
      var list = (data || []).map(normalizeGuest);
      upsertRows('guests', list);
      log(role, 'Updated ' + list.length + ' guests');
      return list;
    }
    case 'guest.delete':
      deleteRows('guests', data.ids);
      log(role, 'Deleted ' + data.ids.length + ' guest(s)');
      return { ids: data.ids };

    case 'table.upsert':
      if (!data || !String(data.name || '').trim()) throw apiError('VALIDATION', 'Table name is required.');
      upsertRows('tables', [data]);
      log(role, 'Updated table ' + data.name);
      return data;
    case 'table.delete': {
      deleteRows('tables', [data.id]);
      // Unseat guests at the deleted table.
      var seated = readAll('guests').filter(function (x) { return x.tableId === data.id; });
      seated.forEach(function (x) { x.tableId = ''; });
      if (seated.length) upsertRows('guests', seated);
      log(role, 'Deleted a table');
      return { id: data.id };
    }

    case 'expense.upsert':
      upsertRows('expenses', [data]);
      log(role, 'Updated expense ' + data.title);
      return data;
    case 'expense.delete':
      deleteRows('expenses', [data.id]);
      return { id: data.id };

    case 'settings.save':
      writeSettings(data);
      log(role, 'Updated event settings');
      return readSettings();
  }
  throw apiError('VALIDATION', 'Unhandled action ' + action);
}

function normalizeGuest(g) {
  if (!g || !g.id) throw apiError('VALIDATION', 'Guest id is required.');
  if (!String(g.name || '').trim()) throw apiError('VALIDATION', 'Guest name is required.');
  g.partySize = Math.max(1, Math.round(Number(g.partySize) || 1));
  g.giftAmount = Math.max(0, Math.round(Number(g.giftAmount) || 0));
  g.updatedAt = new Date().toISOString();
  return g;
}

function snapshotForRole(s, role) {
  if (can(role, 'guest:list') && can(role, 'gift:view')) return s;
  // Read-only users: keep only what dashboard counts need. No names, phones, money or logs.
  s.guests = s.guests.map(function (g, i) {
    return {
      id: 'anon_' + i, name: '', phone: '', side: g.side, group: g.group, partySize: g.partySize, rsvp: g.rsvp,
      invited: false, tableId: g.tableId, vegetarian: false, children: 0, needsTransport: false, note: '',
      checkedIn: g.checkedIn, checkedInCount: 0, giftAmount: 0, giftMethod: 'cash', giftStatus: 'none', giftItem: '', updatedAt: '',
    };
  });
  s.expenses = can(role, 'expense:view') ? s.expenses : [];
  s.activities = [];
  return s;
}

function lookupSeat(query) {
  var q = normalizeText(query.trim());
  var digits = query.replace(/\D/g, '');
  if (q.length < 2) return [];
  var tables = {};
  readAll('tables').forEach(function (t) { tables[t.id] = t; });
  return readAll('guests')
    .filter(function (g) {
      return normalizeText(g.name).indexOf(q) >= 0 ||
        (digits.length >= 4 && String(g.phone).replace(/\D/g, '').slice(-digits.length) === digits);
    })
    .slice(0, 10)
    .map(function (g) {
      var t = tables[g.tableId];
      return { name: g.name, side: g.side, tableName: t ? t.name : null, zone: t ? (t.zone || null) : null };
    });
}

function normalizeText(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
}

// ───────────────────────────── Sheet storage ─────────────────────────────

function sheet(key) {
  var def = SHEETS[key];
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    // Plain-text cells: keeps leading zeros in phone numbers and stops date auto-conversion.
    // rowToObject parses numbers/booleans back by column name.
    sh.getRange(1, 1, sh.getMaxRows(), def.columns.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, def.columns.length).setValues([def.columns]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function readAll(key) {
  var cols = SHEETS[key].columns;
  var sh = sheet(key);
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, cols.length).getValues()
    .filter(function (r) { return r[0] !== ''; })
    .map(function (r) { return rowToObject(cols, r); });
}

function rowToObject(cols, row) {
  var o = {};
  cols.forEach(function (c, i) {
    var v = row[i];
    if (v instanceof Date) v = Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
    if (NUMBER_FIELDS.indexOf(c) >= 0) v = Number(v) || 0;
    else if (BOOLEAN_FIELDS.indexOf(c) >= 0) v = v === true || v === 'TRUE' || v === 'true';
    else if (c === 'tableId') v = v === '' ? null : String(v);
    else v = v === null || v === undefined ? '' : String(v);
    // Dates typed by hand in the sheet come back as Date; the app wants yyyy-mm-dd.
    if ((c === 'dueDate') && v) v = String(v).slice(0, 10);
    o[c] = v;
  });
  return o;
}

function objectToRow(cols, o) {
  return cols.map(function (c) {
    var v = o[c];
    if (v === null || v === undefined) return '';
    return v;
  });
}

function upsertRows(key, items) {
  if (!items.length) return;
  var cols = SHEETS[key].columns;
  var sh = sheet(key);
  var last = sh.getLastRow();
  var ids = last >= 2 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  var appends = [];
  items.forEach(function (item) {
    var idx = ids.indexOf(String(item.id));
    var row = objectToRow(cols, item);
    if (idx >= 0) sh.getRange(idx + 2, 1, 1, cols.length).setValues([row]);
    else appends.push(row);
  });
  if (appends.length) sh.getRange(sh.getLastRow() + 1, 1, appends.length, cols.length).setValues(appends);
}

function deleteRows(key, ids) {
  var sh = sheet(key);
  var last = sh.getLastRow();
  if (last < 2) return;
  var col = sh.getRange(2, 1, last - 1, 1).getValues();
  var wanted = {};
  (ids || []).forEach(function (id) { wanted[String(id)] = true; });
  // Delete bottom-up so row indexes stay valid.
  for (var i = col.length - 1; i >= 0; i--) {
    if (wanted[String(col[i][0])]) sh.deleteRow(i + 2);
  }
}

function readSettings() {
  var s = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  readAll('settings').forEach(function (r) {
    if (!s.hasOwnProperty(r.key)) return;
    s[r.key] = typeof DEFAULT_SETTINGS[r.key] === 'number' ? Number(r.value) || 0 : String(r.value);
  });
  return s;
}

function writeSettings(data) {
  var sh = sheet('settings');
  var rows = Object.keys(DEFAULT_SETTINGS).map(function (k) {
    return [k, data && data[k] !== undefined ? data[k] : DEFAULT_SETTINGS[k]];
  });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
  sh.getRange(2, 1, rows.length, 2).setValues(rows.map(function (r) { return [r[0], String(r[1])]; }));
}

function log(role, message) {
  upsertRows('activity', [{ id: 'a_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: new Date().toISOString(), role: role, message: message }]);
}

// ───────────────────────────── Helpers ─────────────────────────────

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function apiError(code, message) {
  var e = new Error(message);
  e.apiCode = code;
  return e;
}

/** Run once from the editor: creates all sheets with headers and default settings. */
function setup() {
  Object.keys(SHEETS).forEach(sheet);
  if (readAll('settings').length === 0) writeSettings(DEFAULT_SETTINGS);
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_PIN')) Logger.log('⚠ Set Script Properties ADMIN_PIN and MANAGER_PIN before deploying.');
  Logger.log('Setup done for ' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
}
