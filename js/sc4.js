/* Sales Co — Part 4 : คำถามสถานการณ์ ปลายเปิด (ไม่มีคะแนน HR ตรวจเอง)
   part นี้อนุญาตให้คัดลอก-วาง เผื่อย้ายลำดับคำตอบ (ALLOW_PASTE.sc4) */
window.HR_PARTS = window.HR_PARTS || {};
window.HR_PARTS.sc4 = {
  id: "sc4",
  title: "คำถามสถานการณ์",
  intro(cfg) {
    return `
      <ul>
        <li>มีสถานการณ์ทั้งหมด ${cfg.SC4.length} ข้อ ${escapeHtml(cfg.SC4_INSTRUCTION)}</li>
        <li>พิมพ์คำตอบลงในช่องใต้แต่ละข้อ ทุกข้ออยู่ในหน้าเดียวกัน ย้อนไปแก้ข้อก่อนหน้าได้จนกว่าจะกด "ส่ง"</li>
        <li>Part นี้<b>คัดลอก-วางข้อความได้</b> เช่น ย้ายลำดับคำตอบ</li>
        <li>เวลา ${Math.round(cfg.TIME_LIMITS.sc4 / 60)} นาที เริ่มจับเวลาเมื่อกด "เริ่ม"</li>
      </ul>`;
  },
  hint(cfg) {
    return `ตอบทุกข้อว่าจะทำอะไรบ้าง เรียงตามลำดับ และจะติดต่อใคร · ตอบเป็นข้อ ๆ ได้ · คัดลอก-วางได้`;
  },
  render(cfg, container) {
    container.innerHTML = cfg.SC4.map((s, i) => `
      <div class="q sc4-q">
        <div class="qt"><span class="num">${i + 1}</span>${escapeHtml(s.title)}</div>
        <div class="sc4-situation">${escapeHtml(s.situation)}</div>
        <textarea class="sc4-answer" id="sc4-a${i}" rows="5" spellcheck="false" autocomplete="off" placeholder="พิมพ์คำตอบที่นี่..."></textarea>
      </div>`).join("") +
      `<div class="actions"><button class="btn btn-primary btn-inline" id="sc4-submit">ส่ง</button></div>`;
    const grow = ta => { ta.style.height = "auto"; ta.style.height = Math.max(ta.scrollHeight + 2, 130) + "px"; };
    const tas = [...container.querySelectorAll(".sc4-answer")];
    tas.forEach(ta => { ta.addEventListener("input", () => grow(ta)); grow(ta); });
    tas[0] && tas[0].focus();
    const ui = { submitBtn: container.querySelector("#sc4-submit"), confirmText: "ยืนยันการส่งคำตอบ Part 4?" };
    /* ถามยืนยันตามจำนวนข้อที่ยังว่าง ณ ตอนกดส่ง */
    Object.defineProperty(ui, "confirmText", {
      get() {
        const empty = tas.filter(t => !t.value.trim()).length;
        return empty ? `ยังมี ${empty} ข้อที่ยังไม่ได้ตอบ ยืนยันการส่งคำตอบ Part 4?` : "ยืนยันการส่งคำตอบ Part 4?";
      },
    });
    return ui;
  },
  collect(cfg, container) {
    return cfg.SC4.map((_, i) => container.querySelector(`#sc4-a${i}`).value);
  },
  score(cfg, answer, secondsUsed) {
    const answered = answer.filter(a => String(a || "").trim()).length;
    return { answered, total: cfg.SC4.length, chars: answer.map(a => Array.from(String(a || "").trim()).length), secondsUsed };
  },
};
