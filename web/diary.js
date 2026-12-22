// End-of-day diary: the character writes a few lines about one day from its numbers, prepared sentences only (no AI).
// A day: { date: "2026-12-22", wall: clock seconds with a job at work, first: "08:55", last: "23:40",
//          carried: went on from last night, sessions, tools, done: finished rounds, places: [{place, active}],
//          wait_max: longest seconds a question from the AI waited for its answer, wait_place,
//          clashes: files two jobs edited within 30 minutes, clash_file: one of them }
(() => {
  const dur = s => {
    const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60);
    if (!h) return `${m} นาที`;
    if (m >= 25 && m <= 35) return `${h} ชั่วโมงครึ่ง`;
    return m < 10 ? `${h} ชั่วโมง` : `${h} ชั่วโมง ${m} นาที`;
  };
  // the same day always gets the same wording, other days vary
  const pick = (date, n, list) => {
    let s = n;
    for (const c of date) s = (s * 31 + c.charCodeAt(0)) % 9973;
    return list[s % list.length];
  };
  const late = t => t && (t >= "23:00" || t < "05:00");

  // the mood of a whole day, first match wins; keys are the character's mood faces
  function moodOfDay(d) {
    const h = d.wall / 3600;
    if (!d.sessions) return ["calm", "ได้พัก"];
    if (h >= TIRED_HOURS) return ["tired", "เหนื่อย"];
    if (late(d.last)) return ["sleepy", "ง่วง"];
    if (d.clashes >= 3) return ["worried", "กังวล"];
    if ((d.wait_max || 0) >= 3600) return ["impatient", "ใจร้อน"];
    if (d.done >= 10) return ["proud", "ภูมิใจ"];
    if (d.sessions >= 8 || d.tools / Math.max(h, .5) >= 400) return ["excited", "ตื่นเต้น"];
    if (h < 1) return ["lonely", "เหงา"];
    return ["calm", "สบาย ๆ"];
  }

  function write(d) {
    const [mood, moodName] = moodOfDay(d);
    if (!d.sessions) {
      return { mood, moodName, text: pick(d.date, 1, [
        "วันนี้ AI ไม่ได้ทำงานเลย เราเลยได้นั่งเฉย ๆ บนแท่นทั้งวัน",
        "วันนี้เงียบมาก ไม่มีงานไหนขยับเลย เราแอบงีบไปหลายรอบ",
      ]) };
    }
    const lines = [];
    const from = d.carried ? "ต่อจากเมื่อคืนยาวมาเลย" : `ตั้งแต่ ${d.first}`;
    lines.push(pick(d.date, 2, [
      `วันนี้เราเฝ้า AI ไป ${dur(d.wall)} ${from} จนถึง ${d.last}`,
      `วันนี้ AI ทำงาน ${dur(d.wall)} ${from} ถึง ${d.last} เราดูอยู่ตลอดเลยนะ`,
    ]));
    const top = [...(d.places || [])].sort((a, b) => b.active - a.active);
    if (top[0]) {
      lines.push(top.length === 1 ? `ทั้งวันทำแต่ ${top[0].place}` : pick(d.date, 3, [
        `${top[0].place} ขยันสุด ${dur(top[0].active)} รองลงมาคือ ${top[1].place}`,
        `งานส่วนใหญ่อยู่ที่ ${top[0].place} ${dur(top[0].active)} แวะไป ${top[1].place} บ้าง`,
      ]));
    }
    lines.push(d.done >= 10 ? pick(d.date, 5, [`เสร็จไป ${d.done} รอบ เยอะจนเรานับแทบไม่ทัน`, `ปิดงานได้ ${d.done} รอบ`, `เสร็จทีละรอบจนครบ ${d.done} รอบ`])
      : d.done ? `ทำเสร็จไป ${d.done} รอบ ใช้เครื่องมือ ${d.tools} ครั้ง`
      : `ยังไม่มีรอบไหนเสร็จเป็นชิ้นเป็นอัน ใช้เครื่องมือไป ${d.tools} ครั้ง`);
    if ((d.wait_max || 0) >= 600) lines.push(pick(d.date, 6, [
      `${d.wait_place} ถามแล้วรอคำตอบนานสุด ${dur(d.wait_max)}`,
      `มีคำถามจาก ${d.wait_place} รอคนตอบอยู่ ${dur(d.wait_max)} เราลุ้นแทบแย่`,
    ]));
    if (d.clashes) lines.push(d.clashes === 1 ? `มีสองงานแก้ ${d.clash_file} ชนกันด้วย` : `มีงานแก้ไฟล์ชนกัน ${d.clashes} ไฟล์ เช่น ${d.clash_file}`);
    lines.push({
      worried: pick(d.date, 4, ["หวังว่าพรุ่งนี้จะไม่ชนกันอีกนะ", "วันนี้เราใจไม่ดีเลย"]),
      impatient: pick(d.date, 4, ["รอนานขนาดนั้นเราใจร้อนแทนเลย", "พรุ่งนี้ตอบเร็ว ๆ หน่อยนะ"]),
      tired: pick(d.date, 4, ["เหนื่อยแทนเลย พรุ่งนี้พักบ้างนะ", "นานขนาดนี้เราตาปรือแล้ว"]),
      sleepy: pick(d.date, 4, ["ดึกขนาดนี้แล้ว ไปนอนกันเถอะ", "เลยเที่ยงคืนมาแล้ว เราง่วงมาก"]),
      proud: pick(d.date, 4, ["วันนี้เราภูมิใจมาก", "เป็นวันที่ได้งานเยอะจริง ๆ"]),
      excited: pick(d.date, 4, ["งานวิ่งไปพร้อมกันหลายทาง เราตาลายเลย", "วันนี้คึกคักดี"]),
      lonely: pick(d.date, 4, ["วันนี้งานน้อย เราเหงานิดหน่อย", "มีงานแป๊บเดียวเอง"]),
      calm: pick(d.date, 4, ["เป็นวันสบาย ๆ", "วันนี้ไม่มีอะไรให้ห่วง"]),
    }[mood]);
    return { mood, moodName, text: lines.join(" ") };
  }

  // the morning line about yesterday
  function brief(d) {
    if (!d?.sessions) return "เมื่อวานไม่มีงานเลย เราได้พักทั้งวัน";
    const top = [...(d.places || [])].sort((a, b) => b.active - a.active)[0];
    return `เมื่อวาน AI ทำงาน ${dur(d.wall)}${top ? ` ${top.place} ขยันสุด` : ""} เสร็จไป ${d.done} รอบ`;
  }

  window.tinyPalDiary = { write, brief, moodOfDay, dur };
})();
