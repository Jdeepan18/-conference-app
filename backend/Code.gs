/**
 * Conference App — Google Sheets Backend (100% Free)
 *
 * How to install:
 * 1. Create a new Google Sheet.
 * 2. Open Extensions -> Apps Script.
 * 3. Delete everything in Code.gs and paste this file.
 * 4. Save, then open Project Settings -> Script Properties and add:
 *    - GOOGLE_CLIENT_ID = your Google OAuth 2.0 Web Client ID
 * 5. Select `setupSheet` in the top dropdown and click Run (once).
 * 6. Open the `Config` tab in the Sheet and add your email to `admin_emails`
 *    (and any co-organisers to `organiser_emails`).
 * 7. Click Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 8. Copy the Web app URL into your frontend env as `VITE_SHEETS_API_URL`.
 */

var COLLECTIONS = [
  'platformConferences',
  'sessions',
  'attendees',
  'roleInvites',
  'posters',
  'stays',
  'transportRoutes',
  'nearbySpots',
  'venues',
  'volunteerShifts',
  'volunteerCheckIns',
  'discordMessages',
];

var ADMIN_ONLY_COLLECTIONS = ['platformConferences'];

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getSpreadsheet() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getOrCreateSheet(name, headers) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0 && headers && headers.length > 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sheet;
}

/** Run this function ONCE to create all required tabs. */
function setupSheet() {
  var config = getOrCreateSheet('Config', ['key', 'value', 'note']);
  if (config.getLastRow() === 1) {
    var ownerEmail = Session.getActiveUser().getEmail() || 'your-email@gmail.com';
    config.getRange(2, 1, 3, 3).setValues([
      ['admin_emails', ownerEmail, 'Comma-separated emails with Admin Console access'],
      ['organiser_emails', ownerEmail, 'Comma-separated emails allowed to edit Organiser Studio'],
      ['idCardAccess', 'everyone', 'everyone or selected'],
    ]);
  }

  for (var i = 0; i < COLLECTIONS.length; i++) {
    getOrCreateSheet(COLLECTIONS[i], ['id', 'json', 'updatedAt']);
  }

  var meta = getOrCreateSheet('Meta', ['key', 'value']);
  if (meta.getLastRow() === 1) {
    meta.appendRow(['updatedAt', new Date().toISOString()]);
  }
}

function readConfigMap() {
  var sheet = getOrCreateSheet('Config', ['key', 'value', 'note']);
  var rows = sheet.getDataRange().getValues();
  var map = {};
  for (var i = 1; i < rows.length; i++) {
    var k = String(rows[i][0] || '').trim();
    if (!k) continue;
    map[k] = String(rows[i][1] || '').trim();
  }
  return map;
}

function parseEmailList(raw) {
  if (!raw) return [];
  return raw
    .split(',')
    .map(function (e) {
      return e.trim().toLowerCase();
    })
    .filter(Boolean);
}

function readCollection(name) {
  var sheet = getSpreadsheet().getSheetByName(name);
  if (!sheet || sheet.getLastRow() <= 1) return null;
  var values = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var raw = values[i][0];
    if (!raw) continue;
    try {
      out.push(JSON.parse(raw));
    } catch (err) {
      // Skip malformed row
    }
  }
  return out;
}

function writeCollection(name, items) {
  var sheet = getOrCreateSheet(name, ['id', 'json', 'updatedAt']);
  var now = new Date().toISOString();
  sheet.clearContents();
  sheet.getRange(1, 1, 1, 3).setValues([['id', 'json', 'updatedAt']]);
  if (items && items.length > 0) {
    var rows = items.map(function (item, idx) {
      var id = item && item.id ? String(item.id) : name + '-' + (idx + 1);
      return [id, JSON.stringify(item), now];
    });
    sheet.getRange(2, 1, rows.length, 3).setValues(rows);
  }
  touchMeta(now);
  return now;
}

function touchMeta(iso) {
  var meta = getOrCreateSheet('Meta', ['key', 'value']);
  var rows = meta.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === 'updatedAt') {
      meta.getRange(i + 1, 2).setValue(iso);
      return;
    }
  }
  meta.appendRow(['updatedAt', iso]);
}

function getUpdatedAt() {
  var meta = getSpreadsheet().getSheetByName('Meta');
  if (!meta) return '';
  var rows = meta.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === 'updatedAt') {
      return String(rows[i][1] || '');
    }
  }
  return '';
}

/** Verifies a Google Sign-In ID token server-side via Google's tokeninfo endpoint. */
function verifyGoogleToken(idToken) {
  if (!idToken) throw new Error('Missing Google Sign-In token.');
  var clientId = PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID') || '';
  var url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken);
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) {
    throw new Error('Invalid or expired Google Sign-In token.');
  }
  var claims = JSON.parse(res.getContentText());
  if (!claims.email || claims.email_verified !== 'true') {
    throw new Error('Google account email is not verified.');
  }
  if (clientId && claims.aud !== clientId) {
    throw new Error('Google token audience mismatch. Check GOOGLE_CLIENT_ID.');
  }
  return {
    email: String(claims.email).toLowerCase(),
    name: claims.name || claims.email,
  };
}

function resolveRole(email) {
  var cfg = readConfigMap();
  var admins = parseEmailList(cfg.admin_emails);
  var organisers = parseEmailList(cfg.organiser_emails);
  if (admins.indexOf(email) !== -1) return 'admin';
  if (organisers.indexOf(email) !== -1) return 'organiser';

  var invites = readCollection('roleInvites') || [];
  for (var i = 0; i < invites.length; i++) {
    var inv = invites[i];
    if (inv && String(inv.email || '').toLowerCase() === email) {
      if (inv.role === 'volunteer') return 'volunteer';
      if (inv.role === 'exhibitor') return 'exhibitor';
    }
  }
  return 'attendee';
}

function setConfigValue(key, value) {
  var sheet = getOrCreateSheet('Config', ['key', 'value', 'note']);
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === key) {
      sheet.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  sheet.appendRow([key, value, '']);
}

/** Public read: attendees and testers can view the conference without signing in. */
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'snapshot';
    if (action !== 'snapshot') {
      return jsonResponse({ ok: false, error: 'Unknown GET action.' });
    }
    var cfg = readConfigMap();
    var data = {
      updatedAt: getUpdatedAt(),
      idCardAccess: cfg.idCardAccess === 'selected' ? 'selected' : 'everyone',
    };
    for (var i = 0; i < COLLECTIONS.length; i++) {
      var name = COLLECTIONS[i];
      var rows = readCollection(name);
      if (rows !== null) {
        data[name] = rows;
      }
    }
    return jsonResponse({ ok: true, data: data });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = body.action;

    if (action === 'whoami') {
      var user = verifyGoogleToken(body.idToken);
      return jsonResponse({
        ok: true,
        data: {
          email: user.email,
          name: user.name,
          role: resolveRole(user.email),
        },
      });
    }

    if (action === 'register_attendee') {
      var input = body.attendee || {};
      var email = String(input.email || '').trim().toLowerCase();
      var name = String(input.name || '').trim();
      if (!email || email.indexOf('@') === -1 || !name) {
        return jsonResponse({ ok: false, error: 'Valid name and email are required.' });
      }
      var attendees = readCollection('attendees') || [];
      var existing = null;
      for (var i = 0; i < attendees.length; i++) {
        if (String(attendees[i].email || '').toLowerCase() === email) {
          existing = attendees[i];
          break;
        }
      }
      if (!existing) {
        existing = {
          id: 'att-' + Date.now(),
          passId: 'CONF-' + String(Math.floor(1000 + Math.random() * 9000)),
          name: name,
          email: email,
          college: String(input.college || 'Independent').trim(),
          tier: String(input.tier || 'Delegate').trim(),
          checkedIn: false,
          idCardIssued: false,
        };
        attendees.unshift(existing);
        writeCollection('attendees', attendees);
      }
      var role = resolveRole(email);
      return jsonResponse({
        ok: true,
        data: {
          attendee: existing,
          role: role === 'volunteer' || role === 'exhibitor' ? role : undefined,
        },
      });
    }

    if (action === 'submit_conference') {
      var conf = body.conference || {};
      if (!conf.name) {
        return jsonResponse({ ok: false, error: 'Conference name is required.' });
      }
      var conferences = readCollection('platformConferences') || [];
      var record = {
        id: conf.id || 'conf-' + Date.now(),
        name: String(conf.name).trim(),
        organiserEmail: String(conf.organiserEmail || '').trim().toLowerCase(),
        convenerName: String(conf.convenerName || '').trim(),
        convenerAffiliation: String(conf.convenerAffiliation || '').trim(),
        dates: String(conf.dates || 'TBD').trim(),
        location: String(conf.location || 'TBD').trim(),
        attendees: Number(conf.attendees || 0),
        status: 'Needs review',
      };
      conferences.unshift(record);
      writeCollection('platformConferences', conferences);
      return jsonResponse({ ok: true, data: record });
    }

    // All write actions below REQUIRE verified Google Sign-In + allowlisted role.
    var verified = verifyGoogleToken(body.idToken);
    var callerRole = resolveRole(verified.email);

    if (action === 'save_collection') {
      var collection = String(body.collection || '');
      if (COLLECTIONS.indexOf(collection) === -1) {
        return jsonResponse({ ok: false, error: 'Unknown collection: ' + collection });
      }
      if (ADMIN_ONLY_COLLECTIONS.indexOf(collection) !== -1) {
        if (callerRole !== 'admin') {
          return jsonResponse({ ok: false, error: 'Only admins can modify ' + collection + '.' });
        }
      } else if (callerRole !== 'admin' && callerRole !== 'organiser') {
        return jsonResponse({ ok: false, error: 'Only approved organisers or admins can edit conference data.' });
      }
      var updatedAt = writeCollection(collection, Array.isArray(body.items) ? body.items : []);
      return jsonResponse({ ok: true, data: { updatedAt: updatedAt } });
    }

    if (action === 'save_meta') {
      if (callerRole !== 'admin' && callerRole !== 'organiser') {
        return jsonResponse({ ok: false, error: 'Only approved organisers or admins can update settings.' });
      }
      if (body.key === 'idCardAccess') {
        setConfigValue('idCardAccess', body.value === 'selected' ? 'selected' : 'everyone');
        touchMeta(new Date().toISOString());
      }
      return jsonResponse({ ok: true, data: { ok: true } });
    }

    if (action === 'update_conference_status') {
      if (callerRole !== 'admin') {
        return jsonResponse({ ok: false, error: 'Only admins can verify or take down conferences.' });
      }
      var list = readCollection('platformConferences') || [];
      var targetId = String(body.id || '');
      var nextStatus = String(body.status || '');
      for (var j = 0; j < list.length; j++) {
        if (list[j].id === targetId) {
          list[j].status = nextStatus;
        }
      }
      writeCollection('platformConferences', list);
      return jsonResponse({ ok: true, data: { ok: true } });
    }

    return jsonResponse({ ok: false, error: 'Unknown POST action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
