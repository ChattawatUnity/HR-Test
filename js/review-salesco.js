/* การแสดงผลของชุด Sales Co — ใช้ในหน้า review.html (HR) และไฟล์ผลส่ง LINE / หน้าพิมพ์ A4
   Part 1 และ Part 3 ใช้ HR_REVIEW.render เดิม ส่วน Part 2 (sc2) และ Part 4 (sc4) แสดงด้วยโค้ดนี้
   ต้องโหลดหลัง review.js */
(function () {
  /* ลำดับ part มาจาก config ของชุด (HR_CONFIG_SALESCO.ORDER) ค่าด้านล่างเป็นค่าสำรองเท่านั้น */
  const DEFAULT_ORDER = ["part1", "sc2", "part3", "sc4"];
  const orderOf = cfg => (cfg && cfg.ORDER) || DEFAULT_ORDER;
  const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const pct = x => Math.round((x || 0) * 100) + "%";
  const mmss = s => s == null ? "-" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  /* โจทย์ ณ วันสอบ (ใช้ชื่อ key เดียวกับชุดเดิมสำหรับ part1/part3 เพื่อให้ HR_REVIEW.render ใช้ได้) */
  function snapshotKey(cfg) {
    return {
      part1Text: cfg.PART1_TEXT,
      blOriginal: cfg.BL_ORIGINAL,
      blWrong: cfg.BL_WRONG,
      sc2: cfg.SC2,
      sc4: cfg.SC4,
      sc4Instruction: cfg.SC4_INSTRUCTION,
    };
  }
  function keyFor(raw, cfg) {
    const k = raw.key || {};
    return Object.assign({}, cfg, {
      PART1_TEXT: k.part1Text || cfg.PART1_TEXT,
      BL_ORIGINAL: k.blOriginal || cfg.BL_ORIGINAL,
      BL_WRONG: k.blWrong || cfg.BL_WRONG,
      SC2: k.sc2 || cfg.SC2,
      SC4: k.sc4 || cfg.SC4,
      SC4_INSTRUCTION: k.sc4Instruction || cfg.SC4_INSTRUCTION,
    });
  }
  function pasteAllowedCount(raw, part) {
    return (raw.violations || []).filter(v => v.type === "paste-allowed" && v.part === part).length;
  }

  function summaryHtml(raw) {
    const R = raw.results, n = x => R[x] || null;
    const p1 = n("part1"), p2 = n("sc2"), p3 = n("part3"), p4 = n("sc4");
    return `<div class="summary-grid">
      <div class="stat"><div class="k">Part 1 พิมพ์ข้อความ</div><div class="v">${p1 ? p1.wpm + " WPM" : "-"}</div><div class="muted">${p1 ? `ความถูกต้อง ${pct(p1.accuracy)} · ผิด ${p1.errors} ตัว` : "ไม่มีข้อมูล"}</div></div>
      <div class="stat"><div class="k">Part 2 อีเมล</div><div class="v">${p2 ? mmss(p2.secondsUsed) + " นาที" : "-"}</div><div class="muted">${p2 ? `To ${p2.toOk ? "✓" : "✗"} · Cc ${p2.ccOk ? "✓" : "✗"} · ${p2.words} คำ` : "ไม่มีข้อมูล"}</div></div>
      <div class="stat"><div class="k">Part 3 ตรวจเอกสาร</div><div class="v">${p3 ? `${p3.fixed}/${p3.total} ช่อง` : "-"}</div><div class="muted">${p3 ? `แก้ผิดเพิ่ม ${p3.damaged} ช่อง` : "ไม่มีข้อมูล"}</div></div>
      <div class="stat"><div class="k">Part 4 สถานการณ์</div><div class="v">${p4 ? `ตอบ ${p4.answered}/${p4.total} ข้อ` : "-"}</div><div class="muted">${p4 ? `ใช้เวลา ${mmss(p4.secondsUsed)} นาที` : "ไม่มีข้อมูล"}</div></div>
    </div>`;
  }

  function navHtml(cfg) {
    return orderOf(cfg).map((p, i) => `<button class="btn btn-secondary" data-review="${p}">Part ${i + 1}: ${window.HR_PARTS[p].title}</button>`).join("");
  }

  function sc2Html(raw, cfg) {
    const a = raw.answers.sc2, r = raw.results.sc2;
    const cellDiff = (typed, expect) => {
      const ops = HR_SCORING.diffOps(String(expect).toLowerCase(), String(typed || "").trim().toLowerCase());
      return ops.filter(o => o.t !== "del").map(o => o.t === "ins" ? `<span class="ins-inline">${esc(o.c)}</span>` : esc(o.c)).join("");
    };
    const row = (label, ok, errs, typed, expect) => `<tr><td>${label}</td><td class="${ok ? "ok" : "bad"}">${ok ? "✓ ถูก" : `✗ ผิด ${errs} ตัว`}</td><td>${typed ? cellDiff(typed, expect) : "<span class=muted>(ว่าง)</span>"}</td><td>${esc(expect)}</td></tr>`;
    return `<div class="summary-grid" style="margin-bottom:16px">
        <div class="stat"><div class="k">เวลาที่ใช้</div><div class="v">${mmss(r.secondsUsed)} นาที</div><div class="muted">จาก ${Math.round(cfg.TIME_LIMITS.sc2 / 60)} นาที${r.autoSubmitted ? " · ส่งอัตโนมัติเมื่อหมดเวลา" : ""}</div></div>
        <div class="stat"><div class="k">ความยาวเนื้อหา</div><div class="v">${r.words} คำ</div><div class="muted">${r.chars} ตัวอักษร</div></div>
        <div class="stat"><div class="k">คัดลอก-วาง</div><div class="v">${pasteAllowedCount(raw, "sc2")} ครั้ง</div><div class="muted">อนุญาตใน part นี้</div></div>
      </div>
      <table class="review-table"><tr><th>รายการ</th><th>ผล</th><th>ที่พิมพ์</th><th>ที่ถูกต้อง</th></tr>
        ${row("To", r.toOk, r.toErrors, a.to, cfg.SC2.to)}
        ${row("Cc", r.ccOk, r.ccErrors, a.cc, cfg.SC2.cc)}
        ${a.bcc ? `<tr><td>Bcc</td><td class="bad">ไม่ควรมี</td><td>${esc(a.bcc)}</td><td>-</td></tr>` : ""}
      </table>
      <div class="sc-email">
        <div class="sc-email-row"><span>To</span>${esc(a.to) || "<span class=muted>(ว่าง)</span>"}</div>
        <div class="sc-email-row"><span>Cc</span>${esc(a.cc) || "<span class=muted>(ว่าง)</span>"}</div>
        <div class="sc-email-row"><span>Subject</span><b>${esc(a.subject) || "<span class=muted>(ไม่ได้ใส่ Subject)</span>"}</b></div>
        <div class="sc-email-body">${esc(a.body).trim() || "<span class=muted>(ไม่ได้เขียนเนื้อหา)</span>"}</div>
      </div>
      <details class="sc-ref"><summary>ดูหัวข้อที่โจทย์ให้เขียน (ณ วันสอบ)</summary>
        <ul>${cfg.SC2.bullets.map(b => `<li>${esc(b)}</li>`).join("")}</ul>
      </details>`;
  }

  function sc4Html(raw, cfg, withGuide) {
    const a = raw.answers.sc4, r = raw.results.sc4;
    const guide = withGuide ? (window.HR_SC4_GUIDE || []) : [];
    return `<div class="summary-grid" style="margin-bottom:6px">
        <div class="stat"><div class="k">เวลาที่ใช้</div><div class="v">${mmss(r.secondsUsed)} นาที</div><div class="muted">จาก ${Math.round(cfg.TIME_LIMITS.sc4 / 60)} นาที${r.autoSubmitted ? " · ส่งอัตโนมัติเมื่อหมดเวลา" : ""}</div></div>
        <div class="stat"><div class="k">ตอบแล้ว</div><div class="v">${r.answered}/${r.total} ข้อ</div></div>
        <div class="stat"><div class="k">คัดลอก-วาง</div><div class="v">${pasteAllowedCount(raw, "sc4")} ครั้ง</div><div class="muted">อนุญาตใน part นี้</div></div>
      </div>` + cfg.SC4.map((s, i) => `
      <div class="q sc4-q review">
        <div class="qt"><span class="num">${i + 1}</span>${esc(s.title)}</div>
        <div class="sc4-situation">${esc(s.situation)}</div>
        <div class="muted" style="margin:10px 0 4px">คำตอบของผู้สมัคร</div>
        <div class="sc4-answer-view">${esc(a[i]).trim() || "<span class=muted>(ไม่ได้ตอบ)</span>"}</div>
        ${guide[i] ? `<details class="sc-guide"><summary>แนวคำตอบ (สำหรับ HR)</summary><div>${esc(guide[i]).split(" • ").map(x => `<div>• ${x}</div>`).join("")}</div></details>` : ""}
      </div>`).join("");
  }

  /* box = element ที่จะแสดงผล, raw = ผลสอบ */
  function render(box, partId, raw, baseCfg, opts) {
    opts = opts || {};
    const cfg = keyFor(raw, baseCfg);
    if (partId === "part1" || partId === "part3") {
      return HR_REVIEW.render(box, partId, raw, cfg, opts);
    }
    const idx = orderOf(cfg).indexOf(partId) + 1;
    let html;
    if (!raw.results[partId] || raw.answers[partId] == null) html = `<p class="muted">ไม่มีข้อมูลของ part นี้</p>`;
    else if (partId === "sc2") html = sc2Html(raw, cfg);
    else html = sc4Html(raw, cfg, !!opts.guide);
    box.innerHTML = `<div class="card"><h2>Part ${idx}: ${window.HR_PARTS[partId].title}</h2>${html}</div>`;
    const container = document.querySelector(".container");
    if (container && !opts.noLayout) container.classList.remove("wide");
  }

  /* ไฟล์ผล HTML ไฟล์เดียว (ส่ง LINE) — ไม่มีแนวคำตอบ ไม่มี JavaScript */
  function buildReportHtml(raw, meta, baseCfg, cssText) {
    const scratch = document.createElement("div");
    const order = orderOf(baseCfg);
    const sections = order.map(p => {
      render(scratch, p, raw, baseCfg, { noLayout: true });
      return `<section id="${p}" class="report-part">${scratch.innerHTML}</section>`;
    }).join("");
    const { paste, leave } = HR_REVIEW.violationCounts(raw.violations);
    const nav = order.map((p, i) => `<a href="#${p}">Part ${i + 1}</a>`).join("");
    return `<!DOCTYPE html>
<html lang="th"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex, nofollow">
<title>ผลสอบ ${esc(meta.name || "ผู้สมัคร")}</title>
<style>
${cssText}
.report-nav { position: sticky; top: 0; z-index: 10; display: flex; gap: 8px; padding: 10px 16px; background: var(--navy-dark); overflow-x: auto; }
.report-nav a { color: #fff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 6px 14px; border-radius: 999px; background: rgba(255,255,255,.14); white-space: nowrap; }
.report-part { scroll-margin-top: 60px; }
.report-part .bl-compare { overflow-x: auto; }
.report-part .bl-compare > div { min-width: 640px; }
.report-part .bl-cell .val { height: auto; min-height: calc(var(--rows, 1) * 15px); overflow: visible; }
details.sc-ref { display: none; }
@media (max-width: 700px) { .container { padding: 12px; } .card { padding: 16px; } .summary-grid { grid-template-columns: 1fr 1fr; gap: 10px; } .stat .v { font-size: 19px; } }
</style></head>
<body>
<header class="topbar"><div class="topbar-inner"><h1>ผลแบบทดสอบผู้สมัคร · ${esc(baseCfg.SET_LABEL || "")}</h1></div></header>
<nav class="report-nav">${nav}</nav>
<main class="container">
  <div class="card">
    <h2>${esc(meta.name || "ผู้สมัคร")}${meta.phone ? ` <span class="muted" style="font-weight:400">โทร ${esc(meta.phone)}</span>` : ""}</h2>
    <p class="muted" style="margin-top:-6px">ทำแบบทดสอบเมื่อ ${esc(meta.when || "-")} · พยายามคัดลอก/วาง ${paste} ครั้ง · ออกนอกหน้าจอ ${leave} ครั้ง</p>
    ${summaryHtml(raw)}
  </div>
  ${sections}
</main></body></html>`;
  }

  /* หน้าพิมพ์ A4 (ขาวดำ) — ยาวได้หลายหน้า Part 4 ขึ้นหน้าใหม่ */
  function buildPrintHtml(raw, meta, baseCfg) {
    const cfg = keyFor(raw, baseCfg);
    const A = raw.answers, R = raw.results;
    const mark = (ref, typ) => {
      const ops = HR_SCORING.diffOps(ref, typ);
      return {
        ref: ops.filter(o => o.t !== "ins").map(o => o.t === "del" ? `<span class="miss">${esc(o.c)}</span>` : esc(o.c)).join(""),
        typ: ops.filter(o => o.t !== "del").map(o => o.t === "ins" ? `<span class="err">${esc(o.c)}</span>` : esc(o.c)).join(""),
      };
    };
    const { paste, leave } = HR_REVIEW.violationCounts(raw.violations);
    const p1 = R.part1, p2 = R.sc2, p3 = R.part3, p4 = R.sc4;
    const a1 = A.part1 || {}, a2 = A.sc2 || {}, a3 = A.part3 || {}, a4 = A.sc4 || [];
    const d1 = p1 ? mark(cfg.PART1_TEXT.replace(/\s+/g, " ").trim(), (a1.typed || "").replace(/\s+/g, " ").trim()) : null;
    const labels = Object.fromEntries(cfg.BL_FIELDS.map(([k, l]) => [k, l]));
    const p3status = { fixed: "แก้ถูก", missed: "ยังผิด", damaged: "แก้จนผิด" };
    const p3list = p3 ? Object.entries(p3.detail || {}).map(([k, st]) => `${esc(labels[k] || k)}: ${p3status[st] || st}`).join(" · ") : "";
    const wrongDoc = Object.assign({}, cfg.BL_ORIGINAL, cfg.BL_WRONG);
    const untouched = p3 && Object.keys(wrongDoc).every(k => (a3[k] || "") === (wrongDoc[k] || ""));
    const pts = cfg.PART3_ERROR_POINTS || (p3 && p3.total);

    return `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>ผลสอบ ${esc(meta.name || "")}</title><style>
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; background: #fff; }
body { font-family: Tahoma, "Leelawadee UI", Arial, sans-serif; color: #000; }
.page { width: 210mm; min-height: 297mm; padding: 14mm 15mm; }
.page + .page { page-break-before: always; break-before: page; }
@media screen { body { background: #888; } .page { background: #fff; margin: 12px auto; box-shadow: 0 2px 12px rgba(0,0,0,.35); } }
.err { border-bottom: 2px solid #000; font-weight: 700; }
.miss { text-decoration: line-through; }
.hd { text-align: center; border-bottom: 1px solid #000; padding-bottom: 6px; }
.hd h1 { margin: 0; font-size: 17px; letter-spacing: .5px; } .hd div { font-size: 11px; margin-top: 2px; }
table.info { width: 100%; font-size: 11.5px; margin: 8px 0; } table.info td { padding: 2px 0; }
table.sum { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 6px; }
table.sum td, table.sum th { border: 1px solid #000; padding: 4px 6px; text-align: center; }
table.sum th { font-weight: 700; background: #eee; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
h2 { font-size: 12.5px; margin: 10px 0 3px; border-bottom: 1px solid #000; }
.txt { font-size: 11px; line-height: 1.55; white-space: pre-wrap; } .lbl { font-size: 10.5px; font-weight: 700; margin-top: 5px; }
.leg { font-size: 9.5px; margin: 2px 0; }
.box { border: 1px solid #000; padding: 6px 8px; margin-top: 3px; }
.sit { font-size: 10.5px; line-height: 1.5; margin-top: 8px; } .sit b { font-size: 11px; }
.ans { border: 1px solid #000; padding: 6px 8px; margin-top: 3px; font-size: 11px; line-height: 1.55; white-space: pre-wrap; min-height: 18mm; }
.note { margin-top: 3px; font-size: 10px; } .note span { display: inline-block; border-bottom: 1px dotted #000; width: 150mm; }
</style></head><body>
<div class="page">
<div class="hd"><h1>แบบบันทึกผลการทดสอบผู้สมัครงาน · ${esc(baseCfg.SET_LABEL || "")}</h1><div>UNITY AGENCY COMPANY LIMITED</div></div>
<table class="info"><tr><td>ชื่อ-นามสกุล: <b>${esc(meta.name || "-")}</b></td><td>โทร: ${esc(meta.phone || "-")}</td><td style="text-align:right">วันที่สอบ: ${esc(meta.when || "-")}</td></tr>
<tr><td colspan="3">ข้อสังเกต: ออกนอกหน้าจอ ${leave} ครั้ง, พยายามคัดลอก/วาง (ส่วนที่ห้าม) ${paste} ครั้ง</td></tr></table>
<table class="sum"><tr><th>ส่วน</th><th>ผล</th><th>หมายเหตุ</th><th>เวลา</th></tr>
<tr><td>1. พิมพ์ข้อความ</td><td>${p1 ? p1.wpm + " WPM" : "-"}</td><td>${p1 ? `ถูกต้อง ${pct(p1.accuracy)} · ผิด ${p1.errors} ตัวอักษร` : "-"}</td><td>${mmss(p1 && p1.secondsUsed)}</td></tr>
<tr><td>2. เขียนอีเมล</td><td>${p2 ? `To ${p2.toOk ? "ถูก" : "ผิด"} · Cc ${p2.ccOk ? "ถูก" : "ผิด"}` : "-"}</td><td>${p2 ? `${p2.words} คำ · วาง ${pasteAllowedCount(raw, "sc2")} ครั้ง` : "-"}</td><td>${mmss(p2 && p2.secondsUsed)}</td></tr>
<tr><td>3. ตรวจ B/L</td><td>${!p3 ? "-" : untouched ? `พบ ____ / ${pts} จุด (กระดาษ)` : `แก้ถูก ${p3.fixed} / ${p3.total} ช่อง`}</td><td>${!p3 ? "-" : untouched ? "แก้ผิดเพิ่ม ____" : `แก้ผิดเพิ่ม ${p3.damaged}`}</td><td>${mmss(p3 && p3.secondsUsed)}</td></tr>
<tr><td>4. สถานการณ์</td><td>${p4 ? `ตอบ ${p4.answered} / ${p4.total} ข้อ` : "-"}</td><td>HR พิจารณา</td><td>${mmss(p4 && p4.secondsUsed)}</td></tr></table>
<div class="leg">สัญลักษณ์: <span class="err">ขีดเส้นใต้หนา</span> = พิมพ์ผิด/เกิน, <span class="miss">ขีดฆ่า</span> = ตกหล่น</div>
<h2>1. พิมพ์ข้อความ</h2>
${d1 ? `<div class="lbl">ต้นฉบับ</div><div class="txt">${d1.ref}</div><div class="lbl">ที่พิมพ์ส่ง</div><div class="txt">${d1.typ || "(ไม่ได้พิมพ์)"}</div>` : `<div class="txt">(ไม่มีข้อมูล)</div>`}
<h2>2. อีเมลที่เขียน</h2>
${p2 ? `<div class="txt">To: ${esc(a2.to) || "(ว่าง)"} ${p2.toOk ? "(ถูก)" : "(ผิด)"} &nbsp;&nbsp; Cc: ${esc(a2.cc) || "(ว่าง)"} ${p2.ccOk ? "(ถูก)" : "(ผิด)"}${a2.bcc ? ` &nbsp;&nbsp; Bcc: ${esc(a2.bcc)} (ไม่ควรมี)` : ""}</div>
<div class="txt">Subject: <b>${esc(a2.subject) || "(ไม่ได้ใส่)"}</b></div>
<div class="box txt">${esc(a2.body).trim() || "(ไม่ได้เขียน)"}</div>` : `<div class="txt">(ไม่มีข้อมูล)</div>`}
<h2>3. ตรวจเอกสาร B/L</h2>
<div class="txt">${!p3 ? "(ไม่มีข้อมูล)" : untouched ? `ไม่มีการแก้ไขในเว็บ ตรวจบนกระดาษ พบ ________ / ${pts} จุด` : p3list}</div>
</div>
<div class="page">
<div class="hd"><h1>4. คำถามสถานการณ์</h1><div>${esc(meta.name || "-")} · ใช้เวลา ${mmss(p4 && p4.secondsUsed)} นาที</div></div>
${cfg.SC4.map((s, i) => `<div class="sit"><b>${i + 1}. ${esc(s.title)}</b> — ${esc(s.situation)}</div>
<div class="ans">${esc(a4[i]).trim() || "(ไม่ได้ตอบ)"}</div>
<div class="note">ความเห็น HR: <span></span></div>`).join("")}
</div>
</body></html>`;
  }

  window.HR_REVIEW_SC = { ORDER: DEFAULT_ORDER, orderOf, snapshotKey, keyFor, summaryHtml, navHtml, render, buildReportHtml, buildPrintHtml };
})();
