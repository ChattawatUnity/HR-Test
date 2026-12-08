/**
 * Google Apps Script — รับผลสอบจากเว็บ HR-Test แล้วบันทึกลง Google Sheets
 *
 * ใช้ได้ทั้ง 2 แบบ:
 *   1) สร้างสคริปต์จากในชีต (Extensions → Apps Script) → บันทึกลงชีตนั้นอัตโนมัติ
 *   2) สร้างสคริปต์เดี่ยว (script.google.com) → ใส่ SPREADSHEET_ID ด้านล่าง
 *      หรือปล่อยว่างไว้ สคริปต์จะสร้างชีตชื่อ "HR-Test Results" ให้เองใน Google Drive
 *
 * หลังแก้โค้ดทุกครั้ง ต้อง Deploy → Manage deployments → ✎ → Version: New version → Deploy
 * (ไม่งั้น URL เดิมจะยังรันโค้ดเก่า)
 *
 * ชีตเก็บสรุปที่อ่านง่าย + คอลัมน์สุดท้ายเป็นข้อมูลทั้งหมด (JSON) สำหรับหน้า review.html
 * ทุกคอลัมน์สรุปคำนวณจาก JSON จึงสร้างชีตใหม่ทั้งหมดได้ด้วย rebuildFromJson()
 *
 * มี 2 แท็บ แยกตามชุดข้อสอบที่ส่งมาในฟิลด์ testSet:
 *   "salesco"                         → แท็บ Results-SalesCo
 *   อย่างอื่น / ไม่มี testSet (ผลเก่า) → แท็บ Results  (เหมือนเดิมทุกอย่าง)
 */
var SPREADSHEET_ID = "";   // ใส่ ID จาก URL ของชีต (ส่วนระหว่าง /d/ กับ /edit) ถ้าต้องการระบุเอง
var SHEET_NAME = "Results";                    // ชุด Document (ชุดเดิม)
var SHEET_NAME_SALESCO = "Results-SalesCo";    // ชุด Sales Coordinator (testSet = "salesco")

/* จำนวนคอลัมน์คำตอบ Part 4 ของชุด Sales Co ต้องตรงกับจำนวนข้อใน SC4 ของ js/config-salesco.js
   ถ้าเพิ่มหรือลดจำนวนข้อ: แก้เลขนี้ → Run rebuildFromJson() หนึ่งครั้ง (จะเขียน header ใหม่ให้)
   → Deploy → Manage deployments → ✎ → New version */
var SALESCO_SITUATIONS = 4;
var HEADERS = [
  "วันที่สอบ (เวลาไทย)",
  "ชื่อ-นามสกุล",
  "เบอร์โทร",
  "P1 พิมพ์ (WPM)",
  "P1 ผิด (ตัวอักษร)",
  "P2 อีเมล (WPM)",
  "P2 ผิด (ตัวอักษร)",
  "P3 ตรวจ B/L",
  "P4 คำศัพท์",
  "ออกนอกหน้าจอ (ครั้ง)",
  "พยายามคัดลอก/วาง (ครั้ง)",
  "ข้อมูลทั้งหมด (JSON)"
];

/* คอลัมน์ของแท็บ Results-SalesCo (ชุด Sales Co ไม่มีคะแนนรวม HR ใช้ดุลยพินิจตรวจเอง) */
function headersSalesCo_() {
  var h = [
    "วันที่สอบ (เวลาไทย)",
    "ชื่อ-นามสกุล",
    "เบอร์โทร",
    "P1 พิมพ์ (WPM)",
    "P1 ผิด (ตัวอักษร)",
    "P2 To/Cc",
    "P2 เวลาที่ใช้",
    "P2 Subject",
    "P2 อีเมลที่เขียน",
    "P3 ตรวจ B/L"
  ];
  for (var i = 1; i <= SALESCO_SITUATIONS; i++) h.push("P4 สถานการณ์ " + i);
  return h.concat([
    "P4 เวลาที่ใช้",
    "ออกนอกหน้าจอ (ครั้ง)",
    "พยายามคัดลอก/วาง (ครั้ง)",
    "ข้อมูลทั้งหมด (JSON)"
  ]);
}
var HEADERS_SALESCO = headersSalesCo_();

/* ---------- ฟังก์ชันล้วน (ไม่แตะชีต) ทดสอบได้ ---------- */

/* เวลาไทย (UTC+7 ไม่มีเวลาออมแสง) รูปแบบ ปปปป-ดด-วว ชช:นน เรียงตามเวลาได้ */
function thaiTime_(iso) {
  var t = Date.parse(iso);
  if (isNaN(t)) return "";
  var d = new Date(t + 7 * 3600 * 1000);
  var p = function (n) { return (n < 10 ? "0" : "") + n; };
  return d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate()) + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes());
}

/* เบอร์โทรที่ 0 นำหน้าหายไป (ชีตแปลงเป็นตัวเลข) */
function fixPhone_(phone) {
  var s = String(phone == null ? "" : phone).replace(/\D/g, "");
  if (s.length === 9) s = "0" + s;
  return s;
}

function violationCounts_(violations) {
  var v = violations || [];
  var paste = v.filter(function (x) { return ["paste", "copy", "cut", "drop"].indexOf(x.type) >= 0; }).length;
  var times = v.filter(function (x) { return x.type === "tab-switch" || x.type === "window-blur"; })
    .map(function (x) { return Date.parse(x.at) || 0; }).sort(function (a, b) { return a - b; });
  var leave = times.filter(function (t, i) { return i === 0 || t - times[i - 1] > 1000; }).length;
  return { paste: paste, leave: leave };
}

function part2Wpm_(a, secondsUsed) {
  if (!a || !secondsUsed) return "";
  var chars = [a.to, a.cc, a.subject, a.body].map(function (x) { return x || ""; }).join("").length;
  return Math.round((chars / 5) / (Math.max(secondsUsed, 5) / 60) * 10) / 10;
}

/* Part 3: ถ้าคำตอบเหมือนฉบับผิดทุกช่อง = ไม่ได้แก้ในเว็บ (อาจตรวจบนกระดาษ) */
function part3Text_(raw) {
  var r = (raw.results || {}).part3 || {};
  var k = raw.key || {};
  var a = (raw.answers || {}).part3 || {};
  if (k.blOriginal && k.blWrong) {
    var untouched = Object.keys(k.blOriginal).every(function (f) {
      var wrong = k.blWrong[f] != null ? k.blWrong[f] : k.blOriginal[f];
      return (a[f] || "") === (wrong || "");
    });
    if (untouched) return "ไม่ได้แก้ในเว็บ";
  }
  if (r.fixed == null) return "";
  return "แก้ถูก " + r.fixed + "/" + r.total + (r.damaged ? " แก้ผิดเพิ่ม " + r.damaged : "");
}

/* นาที:วินาที (ใส่ \' นำหน้าเวลาเขียนลงชีต ไม่ให้ Sheets แปลง 7:35 เป็นเวลาของวัน) */
function mmss_(sec) {
  if (sec == null || sec === "") return "";
  sec = Math.max(0, Math.round(sec));
  var s = sec % 60;
  return Math.floor(sec / 60) + ":" + (s < 10 ? "0" : "") + s;
}

/* ชุด Sales Co — Part 2 ตรวจแค่ To / Cc (Subject และเนื้อหา HR อ่านเอง) */
function toCcText_(p2) {
  if (!p2) return "";
  if (p2.toOk && p2.ccOk) return "ถูกทั้งคู่";
  var out = [];
  if (!p2.toOk) out.push("To ผิด " + (p2.toErrors != null ? p2.toErrors : "?") + " ตัวอักษร");
  if (!p2.ccOk) out.push("Cc ผิด " + (p2.ccErrors != null ? p2.ccErrors : "?") + " ตัวอักษร");
  return out.join(", ");
}

/* แถวสรุปจาก JSON (fallback = ค่าจากแถวเก่า สำหรับผลรุ่นแรกที่ JSON ไม่มีชื่อ/เวลา) */
function summaryRow_(raw, fallback) {
  fallback = fallback || {};
  var c = raw.candidate || {};
  var r = raw.results || {};
  var p1 = r.part1 || {}, p2 = r.part2 || {}, p4 = r.part4 || {};
  var vc = violationCounts_(raw.violations);
  var p2w = p2.wpm != null ? p2.wpm : part2Wpm_((raw.answers || {}).part2, p2.secondsUsed);
  return [
    "'" + thaiTime_(raw.finishedAt || fallback.time || raw.startedAt),
    c.name || fallback.name || "",
    "'" + fixPhone_(c.phone || fallback.phone),
    p1.wpm != null ? p1.wpm : "",
    p1.errors != null ? p1.errors : "",
    p2w,
    p2.errors != null ? p2.errors : "",
    part3Text_(raw),
    p4.correct != null ? "'" + p4.correct + "/" + p4.total : "",
    vc.leave,
    vc.paste,
    JSON.stringify(raw)
  ];
}

/* แถวสรุปของชุด Sales Co (Part 1 และ Part 3 ใช้ตัวช่วยเดียวกับชุดเดิม) */
function summaryRowSalesCo_(raw, fallback) {
  fallback = fallback || {};
  var c = raw.candidate || {};
  var r = raw.results || {}, a = raw.answers || {};
  var p1 = r.part1 || {}, p2 = r.sc2 || null, p4 = r.sc4 || null;
  var a2 = a.sc2 || {}, a4 = a.sc4 || [];
  var vc = violationCounts_(raw.violations);
  var row = [
    "'" + thaiTime_(raw.finishedAt || fallback.time || raw.startedAt),
    c.name || fallback.name || "",
    "'" + fixPhone_(c.phone || fallback.phone),
    p1.wpm != null ? p1.wpm : "",
    p1.errors != null ? p1.errors : "",
    toCcText_(p2),
    p2 ? "'" + mmss_(p2.secondsUsed) : "",
    a2.subject || "",
    a2.body || "",
    part3Text_(raw)
  ];
  for (var i = 0; i < SALESCO_SITUATIONS; i++) {
    var v = a4[i] != null ? String(a4[i]) : "";
    /* ถ้าข้อสอบมีข้อมากกว่าจำนวนคอลัมน์ ใส่คำตอบที่เหลือต่อท้ายช่องสุดท้าย ไม่ให้ข้อมูลหาย
       (วิธีแก้ที่ถูกต้องคือเพิ่ม SALESCO_SITUATIONS แล้วรัน rebuildFromJson) */
    if (i === SALESCO_SITUATIONS - 1 && a4.length > SALESCO_SITUATIONS) {
      for (var j = SALESCO_SITUATIONS; j < a4.length; j++) {
        v = (v ? v + "\n\n" : "") + "[ข้อ " + (j + 1) + "] " + (a4[j] || "");
      }
    }
    row.push(v);
  }
  return row.concat([
    p4 ? "'" + mmss_(p4.secondsUsed) : "",
    vc.leave,
    vc.paste,
    JSON.stringify(raw)
  ]);
}

/* ---------- ชีต ---------- */

function getSpreadsheet_() {
  var ss = null;
  if (SPREADSHEET_ID) ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  if (!ss) { try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {} }
  if (!ss) {
    var props = PropertiesService.getScriptProperties();
    var id = props.getProperty("HR_TEST_SHEET_ID");
    if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) {} }
    if (!ss) {
      ss = SpreadsheetApp.create("HR-Test Results");
      props.setProperty("HR_TEST_SHEET_ID", ss.getId());
    }
  }
  return ss;
}

function getSheet_(name, headers) {
  name = name || SHEET_NAME;
  headers = headers || HEADERS;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    writeHeader_(sheet, headers);
    if (name === SHEET_NAME_SALESCO) formatSalesCoColumns_(sheet, headers);
  }
  return sheet;
}

function writeHeader_(sheet, headers) {
  headers = headers || HEADERS;
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
  sheet.setFrozenRows(1);
}

/* ชุด Sales Co มีข้อความยาว ตั้ง wrap text ให้อ่านในชีตได้ทันที
   คอลัมน์ JSON ตั้ง clip ไม่ให้แถวสูงจนอ่านแถวอื่นไม่ได้ */
function formatSalesCoColumns_(sheet, headers) {
  headers = headers || HEADERS_SALESCO;
  var rows = sheet.getMaxRows();
  for (var i = 0; i < headers.length; i++) {
    var h = String(headers[i]), col = i + 1, range = sheet.getRange(1, col, rows, 1);
    if (h.indexOf("(JSON)") >= 0) {
      range.setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
      sheet.setColumnWidth(col, 160);
    } else if (h.indexOf("อีเมลที่เขียน") >= 0 || h.indexOf("สถานการณ์") >= 0) {
      range.setWrap(true);
      sheet.setColumnWidth(col, 360);
    } else if (h.indexOf("Subject") >= 0 || h.indexOf("To/Cc") >= 0) {
      range.setWrap(true);
      sheet.setColumnWidth(col, 220);
    }
  }
  sheet.getRange(1, 1, rows, headers.length).setVerticalAlignment("top");
}

/* คอลัมน์ JSON ของชีตนั้น (หาจากหัวตาราง เพื่อให้ยังทำงานถ้าจำนวนคอลัมน์เปลี่ยน) */
function jsonCol_(sheet, headers) {
  var last = sheet.getLastColumn();
  if (last >= 1) {
    var head = sheet.getRange(1, 1, 1, last).getValues()[0];
    for (var i = head.length - 1; i >= 0; i--) {
      if (String(head[i]).indexOf("(JSON)") >= 0) return i + 1;
    }
  }
  return (headers || HEADERS).length;
}

/* ผลเดียวกัน (startedAt เดียวกัน) มีอยู่แล้วหรือยัง กันส่งซ้ำ */
function alreadySaved_(sheet, raw, headers) {
  if (!raw.startedAt || sheet.getLastRow() < 2) return false;
  var col = sheet.getRange(2, jsonCol_(sheet, headers), sheet.getLastRow() - 1, 1).getValues();
  var needle = '"startedAt":"' + raw.startedAt + '"';
  return col.some(function (r) { return String(r[0]).indexOf(needle) >= 0; });
}

/* แยกแท็บตามชุดข้อสอบ: salesco → Results-SalesCo, อย่างอื่น (รวมผลเก่าที่ไม่มี testSet) → Results */
function appendResult_(raw) {
  var salesco = raw && raw.testSet === "salesco";
  var name = salesco ? SHEET_NAME_SALESCO : SHEET_NAME;
  var headers = salesco ? HEADERS_SALESCO : HEADERS;
  var sheet = getSheet_(name, headers);
  if (alreadySaved_(sheet, raw, headers)) {
    return { url: sheet.getParent().getUrl(), tab: name, duplicate: true };
  }
  if (salesco && sheet.getLastColumn() !== headers.length) {
    Logger.log("เตือน: แท็บ " + name + " มี " + sheet.getLastColumn() + " คอลัมน์ แต่โค้ดสร้าง " +
      headers.length + " คอลัมน์ — แก้ SALESCO_SITUATIONS ให้ตรงจำนวนข้อ แล้วรัน rebuildFromJson()");
  }
  sheet.appendRow(salesco ? summaryRowSalesCo_(raw) : summaryRow_(raw));
  return { url: sheet.getParent().getUrl(), tab: name, duplicate: false };
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var body = (e && e.postData && e.postData.contents) || (e && e.parameter && e.parameter.payload) || "{}";
    var data = JSON.parse(body);
    var raw = data.raw || data;
    var res = appendResult_(raw);
    return ContentService.createTextOutput(JSON.stringify({ ok: true, sheet: res.url, tab: res.tab, duplicate: res.duplicate })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

/* เปิด URL /exec ในเบราว์เซอร์ จะบอกว่าผลถูกบันทึกลงชีตไหน */
function doGet() {
  var url = getSpreadsheet_().getUrl();
  return ContentService.createTextOutput("HR-Test endpoint OK\nResults sheet: " + url);
}

/* ---------- สร้างชีตใหม่จาก JSON ทุกแถว (กด Run ครั้งเดียวหลังอัปเดตโค้ด) ----------
   - ทำให้ทั้งแท็บ Results และ Results-SalesCo (แท็บไหนยังไม่มีหรือไม่มีข้อมูลก็ข้ามไป)
   - ใช้ได้กับทุกรูปแบบคอลัมน์เดิม เพราะหาเซลล์ JSON ในแต่ละแถวเอง
   - ตัดแถวที่ซ้ำ (startedAt เดียวกัน) เก็บแถวแรกไว้
   - สำรองชีตเดิมไว้เป็นแท็บ "<ชื่อแท็บ> (สำรอง วันที่)" ก่อนเขียนทับ */
function rebuildRows_(rows, rowFn) {
  rowFn = rowFn || summaryRow_;
  var seen = {}, out = [];
  rows.forEach(function (row) {
    var json = null;
    for (var i = row.length - 1; i >= 0; i--) {
      if (typeof row[i] === "string" && row[i].charAt(0) === "{") { json = row[i]; break; }
    }
    if (!json) return;
    var raw;
    try { raw = JSON.parse(json); } catch (e) { return; }
    var id = raw.startedAt || json;
    if (seen[id]) return;
    seen[id] = true;
    var t = row[0];
    var time = t instanceof Date ? t.toISOString() : String(t || "");
    out.push(rowFn(raw, { time: time, name: row[1], phone: row[2] }));
  });
  return out;
}

function rebuildFromJson() {
  rebuildSheet_(SHEET_NAME, HEADERS, summaryRow_, false);
  rebuildSheet_(SHEET_NAME_SALESCO, HEADERS_SALESCO, summaryRowSalesCo_, true);
}

function rebuildSheet_(name, headers, rowFn, salesco) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) { Logger.log("แท็บ " + name + ": ยังไม่มี (ข้าม)"); return; }
  var lastRow = sheet.getLastRow(), lastCol = sheet.getLastColumn();
  if (lastRow < 2) { Logger.log("แท็บ " + name + ": ไม่มีข้อมูล (ข้าม)"); return; }
  var backupName = name + " (สำรอง " + thaiTime_(new Date().toISOString()).replace(":", ".") + ")";
  sheet.copyTo(ss).setName(backupName);
  var rows = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  var out = rebuildRows_(rows, rowFn);
  sheet.clear();
  writeHeader_(sheet, headers);
  if (out.length) sheet.getRange(2, 1, out.length, headers.length).setValues(out);
  if (salesco) {
    formatSalesCoColumns_(sheet, headers);
    sheet.autoResizeColumns(1, 5);
  } else {
    sheet.autoResizeColumns(1, headers.length - 1);
    sheet.setColumnWidth(headers.length, 160);
  }
  Logger.log("แท็บ " + name + ": สร้างใหม่ " + out.length + " แถว (จากเดิม " + rows.length + " แถว) สำรองไว้ที่แท็บ: " + backupName);
}

/* กด Run เพื่อทดสอบ: เพิ่มแถวตัวอย่าง 1 แถวในแท็บ Results */
function testInsert() {
  var res = appendResult_({ candidate: { name: "TEST", phone: "0800000000" }, startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), results: {} });
  Logger.log("Inserted test row into " + res.tab + ": " + res.url);
}

/* กด Run เพื่อทดสอบแท็บ Results-SalesCo (สร้างแท็บให้ถ้ายังไม่มี) */
function testInsertSalesCo() {
  var now = new Date().toISOString();
  var res = appendResult_({
    testSet: "salesco",
    candidate: { name: "TEST SALESCO", phone: "0800000000" },
    startedAt: now, finishedAt: now,
    answers: { sc2: { to: "a@b.c", cc: "d@e.f", subject: "TEST", body: "line 1\nline 2" }, sc4: ["คำตอบข้อ 1", "", "คำตอบข้อ 3", ""] },
    results: { part1: { wpm: 30, errors: 2 }, sc2: { toOk: true, ccOk: false, ccErrors: 2, secondsUsed: 455 }, sc4: { answered: 2, total: 4, secondsUsed: 563 } },
    violations: []
  });
  Logger.log("Inserted test row into " + res.tab + ": " + res.url);
}
