/* Sales Co — Part 2 : เขียนอีเมลภาษาอังกฤษเองจาก bullet (Gmail UI จำลอง)
   To / Cc ต้องพิมพ์ให้ตรง ส่วน Subject / Body แต่งเอง ไม่ตรวจความถูกต้อง
   part นี้อนุญาตให้คัดลอก-วาง (ALLOW_PASTE.sc2) */
window.HR_PARTS = window.HR_PARTS || {};
window.HR_PARTS.sc2 = {
  id: "sc2",
  title: "เขียนอีเมลภาษาอังกฤษ",
  bulletsHtml(cfg) {
    return `<ul class="sc2-bullets">${cfg.SC2.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`;
  },
  intro(cfg) {
    return `
      <ul style="margin:0 0 12px;padding-left:22px">
        <li>${escapeHtml(cfg.SC2.instruction)}</li>
        <li><b>ใส่ Subject เอง</b> และเขียนเนื้อหาอีเมลเป็นภาษาอังกฤษ ไม่ต้องแปลตรงตัว ขอให้ข้อมูลครบและถูกต้อง</li>
        <li>ส่งไปที่ <b>${cfg.SC2.to}</b> และ CC ไปที่ <b>${cfg.SC2.cc}</b> (ต้องพิมพ์ให้ถูกต้องทุกตัวอักษร)</li>
        <li>Part นี้<b>คัดลอก-วางข้อความได้</b></li>
      </ul>
      <div class="sc2-brief">${this.bulletsHtml(cfg)}</div>
      <p class="muted" style="margin:10px 0 0">เวลา ${Math.round(cfg.TIME_LIMITS.sc2 / 60)} นาที เริ่มจับเวลาเมื่อกด "เริ่ม" เมื่อเขียนเสร็จกดปุ่ม <b>Send</b> เพื่อส่งคำตอบ</p>`;
  },
  hint() {
    return "เขียนอีเมลภาษาอังกฤษเองให้ครบทุกหัวข้อ ใส่ Subject เอง · To และ Cc ต้องพิมพ์ให้ถูกต้อง · คัดลอก-วางได้";
  },
  render(cfg, container) {
    document.querySelector(".container").classList.add("wide");
    container.innerHTML = `
      <div class="p2-layout">
      <div class="instructions p2-instructions">
        <p style="margin:0 0 8px"><b>เขียนอีเมลภาษาอังกฤษถึงลูกค้า</b> ให้ครบทุกหัวข้อด้านล่าง <u>ใส่ Subject เอง</u> ส่งไปที่เมล <b>${cfg.SC2.to}</b> พร้อม CC ไปที่ <b>${cfg.SC2.cc}</b></p>
        <div class="sc2-brief">${this.bulletsHtml(cfg)}</div>
      </div>
      <div class="gmail">
        <div class="gmail-head"><span>New Message</span><span class="win">_ ⤡ ✕</span></div>
        <div class="gmail-row">
          <span class="lbl">To</span>
          <input type="text" id="p2-to" autocomplete="off" spellcheck="false">
          <span class="ccbcc"><button type="button" id="p2-cc-btn">Cc</button><button type="button" id="p2-bcc-btn">Bcc</button></span>
        </div>
        <div class="gmail-row hidden" id="p2-cc-row">
          <span class="lbl">Cc</span>
          <input type="text" id="p2-cc" autocomplete="off" spellcheck="false">
        </div>
        <div class="gmail-row hidden" id="p2-bcc-row">
          <span class="lbl">Bcc</span>
          <input type="text" id="p2-bcc" autocomplete="off" spellcheck="false">
        </div>
        <div class="gmail-row">
          <input type="text" id="p2-subject" placeholder="Subject" autocomplete="off" spellcheck="true" style="padding-left:0">
        </div>
        <div class="gmail-body" id="p2-body" contenteditable="plaintext-only" spellcheck="true"></div>
        <div class="gmail-foot">
          <div class="gmail-send"><button type="button" id="p2-send">Send</button><span class="caret">▼</span></div>
          <div class="gmail-tools"><span>Aa</span><span>✎</span><span>📎</span><span>🔗</span><span>☺</span><span>△</span><span>▣</span><span>🔒</span><span>✒</span><span>📅</span><span>⋮</span></div>
          <div class="gmail-trash">🗑</div>
        </div>
      </div>
      </div>`;
    const state = { ccOpened: false, bccOpened: false };
    const ccBtn = container.querySelector("#p2-cc-btn");
    const bccBtn = container.querySelector("#p2-bcc-btn");
    ccBtn.addEventListener("click", () => {
      state.ccOpened = true; ccBtn.classList.add("hidden");
      container.querySelector("#p2-cc-row").classList.remove("hidden");
      container.querySelector("#p2-cc").focus();
    });
    bccBtn.addEventListener("click", () => {
      state.bccOpened = true; bccBtn.classList.add("hidden");
      container.querySelector("#p2-bcc-row").classList.remove("hidden");
      container.querySelector("#p2-bcc").focus();
    });
    const body = container.querySelector("#p2-body");
    if (!body.isContentEditable) body.setAttribute("contenteditable", "true");
    container.querySelector("#p2-to").focus();
    this._state = state;
    return { submitBtn: container.querySelector("#p2-send"), confirmText: "ยืนยันการส่งอีเมลนี้?" };
  },
  collect(cfg, container) {
    document.querySelector(".container").classList.remove("wide");
    const body = container.querySelector("#p2-body");
    return {
      to: container.querySelector("#p2-to").value,
      cc: container.querySelector("#p2-cc").value,
      bcc: container.querySelector("#p2-bcc").value,
      subject: container.querySelector("#p2-subject").value,
      body: body.innerText,
      ccOpened: this._state.ccOpened,
    };
  },
  /* ไม่มีคะแนน: ตรวจเฉพาะ To / Cc และเก็บสถิติไว้ประกอบการพิจารณา */
  score(cfg, answer, secondsUsed) {
    const lc = x => String(x || "").trim().toLowerCase();
    const toErrors = HR_SCORING.levenshtein(lc(answer.to), lc(cfg.SC2.to));
    const ccErrors = HR_SCORING.levenshtein(lc(answer.cc), lc(cfg.SC2.cc));
    const body = String(answer.body || "").trim();
    return {
      toOk: toErrors === 0, ccOk: ccErrors === 0, toErrors, ccErrors,
      words: body ? body.split(/\s+/).length : 0,
      chars: Array.from(body).length,
      secondsUsed,
    };
  },
};
