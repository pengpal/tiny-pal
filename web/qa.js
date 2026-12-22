// qa.js: every prepared question P.A.L. answers on this machine, with no AI and no tokens.
// Used by the ask box (voice.js: typed matches and the buttons) and by the Q&A page (qa.html).
// Needs tiny-pal.js first (taskText, kTok, moodOf, TIRED_HOURS, liveDetail, today).
const QA = (() => {
  const norm = t => String(t).toLowerCase().replace(/\s+/g, "");
  const mins = sec => { const m = Math.round((sec || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)} ชั่วโมง${m % 60 ? ` ${m % 60} นาที` : ""}` : `${Math.max(1, m)} นาที`; };
  const join = (a, max = 3) => a.length <= max ? a.join(" ") : `${a.slice(0, max).join(" ")} และอีก ${a.length - max} งาน`;
  const modelName = m => {
    const x = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-|$)/.exec(m || "");
    return x ? `${x[1][0].toUpperCase()}${x[1].slice(1)} ${x[2]}${x[3] ? `.${x[3]}` : ""}` : (m || "ไม่ทราบรุ่น");
  };
  const getJSON = async u => (await fetch(u, { cache: "no-store" })).json();

  // what the answers read: on a page with the character it is the data already polled; elsewhere it is fetched once
  async function ctx() {
    let jobs = typeof liveDetail !== "undefined" && liveDetail.size ? [...liveDetail.values()] : null;
    let conflicts = window.tinyPalConflicts;
    if (!jobs) {
      const [st, pend] = await Promise.all([getJSON("/api/status"), getJSON("/pending").catch(() => ({}))]);
      jobs = (st.people || []).map(p => {
        const state = pend[p.key] ? "waiting" : p.state;
        return { key: p.key, name: p.name, st: state, wf: pend[p.key] || p.waiting_for || null, age: p.age, task: p.task || "",
          stuck: p.stuck || null, full: !!p.context_full, atp: p.compact_pct || 0, tok: p.tokens || 0, at: p.compact_at || 0,
          subs: p.subs || 0, model: p.model || "" };
      });
      conflicts = st.conflicts || [];
    }
    let day = typeof today !== "undefined" && today ? today : await getJSON("/api/today").catch(() => null);
    if (typeof today !== "undefined" && !today) today = day; // moodOf reads it
    const mood = window.tinyPalMood || (typeof moodOf === "function" ? moodOf(jobs, conflicts || []) : null);
    return { jobs, conflicts: conflicts || [], today: day, mood, pace: typeof livePace !== "undefined" ? livePace : null };
  }
  // the same, without waiting: for picking which buttons to show
  function ctxNow() {
    const jobs = typeof liveDetail !== "undefined" ? [...liveDetail.values()] : [];
    return { jobs, conflicts: window.tinyPalConflicts || [], today: typeof today !== "undefined" ? today : null, mood: window.tinyPalMood };
  }
  const by = (c, st) => c.jobs.filter(j => j.st === st);
  const waits = c => by(c, "waiting");
  const hours = c => (c.today?.wall ?? c.today?.active ?? 0) / 3600;
  const tired = typeof TIRED_HOURS !== "undefined" ? TIRED_HOURS : 8;
  const doingOf = j => j.task ? (typeof taskText === "function" ? taskText(j.task) : j.task) : "";
  const ago = j => j.age ? ` มา ${mins(j.age)}` : "";
  const askInfo = () => getJSON("/api/ask").catch(() => null);

  const CATS = [["jobs", "งานตอนนี้"], ["today", "วันนี้"], ["claude", "Claude"], ["howto", "ใช้ Claude Code"], ["pal", "เกี่ยวกับ P.A.L."]];

  // q: the question as shown · m: other ways people ask it (on text without spaces) · pri: how much it fits right now (0 = only in the list) · a: the answer
  const LIST = [
    // ---- jobs now ----
    { cat: "jobs", q: "ตอนนี้ทำอะไรอยู่", m: /ทำอะไรอยู่|ทำไรอยู่|ทำอยู่|สถานะ|เป็นไงบ้าง|เป็นยังไงบ้าง|งานเป็นไง|มีอะไรบ้าง|ยุ่งไหม|ว่างไหม/, pri: () => 5,
      a: c => {
        if (!c.jobs.length) return ["ตอนนี้ไม่มีงานเปิดอยู่", "sleep"];
        const w = by(c, "working"), wt = waits(c);
        const lines = w.slice(0, 3).map(j => `${j.name}${doingOf(j) ? ` ${doingOf(j)}` : " กำลังทำ"}`);
        const rest = [w.length > 3 && `กำลังทำอีก ${w.length - 3} งาน`, wt.length && `รออยู่ ${wt.length} งาน`, `พัก ${by(c, "sleeping").length} งาน`].filter(Boolean);
        return [w.length ? `${lines.join(" · ")} ${rest.join(" ")}` : `ไม่มีงานกำลังทำ ${rest.join(" ")}`, wt.length ? "wait" : w.length ? "work" : "sleep"];
      } },
    { cat: "jobs", q: "ใครรออยู่", m: /รอตอบ|รออยู่|ใครรอ|ที่รอ|ต้องตอบ|ยังไม่ตอบ|รออนุญาต|ต้องกด/, pri: c => waits(c).length ? 9 : 3,
      a: c => {
        const w = waits(c);
        if (!w.length) return ["ไม่มีงานรอตอบหรือรอกดอนุญาต", "done"];
        return [w.slice(0, 3).map(j => `${j.name} ${j.wf === "approval" ? "รอกดอนุญาต" : "รอตอบ"}${ago(j)}`).join(" · ") + (w.length > 3 ? ` และอีก ${w.length - 3} งาน` : ""), "wait"];
      } },
    { cat: "jobs", q: "ควรไปดูงานไหนก่อน", m: /ดูงานไหนก่อน|ไปดูอะไรก่อน|ทำอะไรก่อน|อะไรด่วน|ต้องไปดู/,
      pri: c => waits(c).length || c.jobs.some(j => j.stuck || j.full) || c.conflicts.length ? 8 : 0,
      a: c => {
        const w = waits(c), ok = w.filter(j => j.wf === "approval"), qa = w.filter(j => j.wf !== "approval");
        const st = c.jobs.filter(j => j.stuck), full = c.jobs.filter(j => j.full), cs = c.conflicts;
        const clash = x => x.names.length > 2 ? `${x.names.length} งาน` : x.names.join(" กับ ");
        const pick = ok[0] ? `${ok[0].name} ก่อน รอกดอนุญาต${ago(ok[0])} เปิดงานแล้วกดอนุญาตงานจะเดินต่อทันที`
          : qa[0] ? `${qa[0].name} ก่อน รอตอบ${ago(qa[0])} เปิดงานแล้วตอบคำถามที่ค้างไว้`
          : st[0] ? `${st[0].name} ก่อน ติดอยู่นาน ${st[0].stuck} เปิดงานดู ถ้าไม่ขยับกด Esc แล้วสั่งใหม่`
          : cs[0] ? `${clash(cs[0])} ก่อน แก้ ${cs[0].file} ชนกัน ให้งานหนึ่งเสร็จก่อน หรือบอกอีกงานให้เว้นไฟล์นั้นไว้`
          : full[0] ? `${full[0].name} ก่อน ความจำ ${full[0].atp}% พิมพ์ /compact ในงานนั้น`
          : "";
        const more = ok.length + qa.length + st.length + cs.length + full.length - 1;
        return pick ? [`ไปดู ${pick}${more > 0 ? ` ยังมีอีก ${more} เรื่องรออยู่` : ""}`, ok[0] || qa[0] ? "wait" : "stuck"] : ["ตอนนี้ไม่มีงานไหนต้องไปดู ทุกงานเดินเองได้", "done"];
      } },
    { cat: "jobs", q: "มีงานติดอยู่นานไหม", m: /ค้าง|ติดอยู่|ติดขัด/, pri: c => c.jobs.some(j => j.stuck) ? 6 : 0,
      a: c => { const st = c.jobs.filter(j => j.stuck); return st.length ? [`ติดอยู่นาน ${st.length} งาน ${join(st.map(j => `${j.name} ${j.stuck}`), 2)}`, "stuck"] : ["ไม่มีงานติดอยู่นาน", "done"]; } },
    { cat: "jobs", q: "มีงานชนกันไหม", m: /ชนกันไหม|มีงานชน|ไฟล์เดียวกัน|แก้ซ้ำ|แย่งกัน/, pri: () => 0,
      a: c => c.conflicts.length ? [`งานชนกัน ${c.conflicts.length} ไฟล์ ${join(c.conflicts.map(x => `${x.file} (${x.names.join(" กับ ")})`), 2)}`, "stuck"] : ["ไม่มีงานแก้ไฟล์ชนกัน", "done"] },
    { cat: "jobs", q: "งานไหนใช้ความจำเยอะสุด", m: /ความจำเยอะ|ความจำมาก|ใช้ความจำ|ใกล้เต็ม|context|คอนเท็กซ์/, pri: c => c.jobs.some(j => j.full) ? 6 : 0,
      a: c => {
        const t = [...c.jobs].filter(j => j.atp).sort((a, b) => b.atp - a.atp);
        if (!t.length) return ["ยังไม่รู้ว่างานไหนใช้ความจำเท่าไร", "sleep"];
        const one = j => `${j.name} ${j.atp}%${j.tok && j.at ? ` (${kTok(j.tok)} จาก ${kTok(j.at)} ที่จะย่อเอง)` : ""}`;
        return [`ใช้เยอะสุดคือ ${one(t[0])}${t[1] ? ` รองลงมา ${one(t[1])}` : ""}${t[0].full ? " ใกล้เต็มแล้ว พิมพ์ /compact ได้" : ""}`, t[0].full ? "wait" : "done"];
      } },
    { cat: "jobs", q: "งานไหนใช้ตัวช่วยอยู่", m: /ตัวช่วย|ซับ|subagent/, pri: c => c.jobs.some(j => j.subs) ? 4 : 0,
      a: c => { const h = c.jobs.filter(j => j.subs); return h.length ? [`มีตัวช่วย ${h.reduce((n, j) => n + j.subs, 0)} ตัว อยู่กับ ${join(h.map(j => j.name))}`, "work"] : ["ตอนนี้ไม่มีตัวช่วย", "sleep"]; } },
    { cat: "jobs", q: "งานไหนเงียบไปนาน", m: /เงียบ|พักอยู่|ไม่ขยับ|หยุดไปนาน/, pri: () => 0,
      a: c => {
        const s = by(c, "sleeping").sort((a, b) => b.age - a.age);
        return s.length ? [`พักอยู่ ${s.length} งาน นานสุดคือ ${join(s.map(j => `${j.name} ${mins(j.age)}`), 3)}`, "sleep"] : ["ไม่มีงานพักอยู่ ทุกงานกำลังทำหรือรออยู่", "work"];
      } },
    { cat: "jobs", q: "งานไหนเสร็จล่าสุด", m: /เสร็จล่าสุด|เพิ่งเสร็จ|เสร็จอะไร|หยุดล่าสุด/, pri: () => 0,
      a: c => {
        const d = c.jobs.filter(j => j.st === "done" || j.st === "sleeping").sort((a, b) => a.age - b.age)[0];
        return d ? [`${d.name} หยุดล่าสุด เมื่อ ${mins(d.age)}ก่อน`, "done"] : ["ยังไม่มีงานไหนหยุด ทุกงานยังทำอยู่", "work"];
      } },
    { cat: "jobs", q: "ตอนนี้งานเร่งไหม", m: /เร่งไหม|งานเร่ง|เร็วไหม|ยุ่งแค่ไหน|ครั้งต่อนาที/, pri: () => 0,
      a: c => {
        if (!c.pace) return ["ต้องเปิดหน้าตัวละครค้างไว้สักครู่ถึงจะรู้ว่าใช้เครื่องมือกี่ครั้งต่อนาที", "sleep"];
        const r = c.pace.rate;
        return [`นาทีล่าสุด AI ใช้เครื่องมือ ${r} ครั้ง ${r >= 30 ? "เร่งมาก" : r >= 10 ? "กำลังขยัน" : r ? "เดินสบาย ๆ" : "ยังไม่ขยับ"}`, r ? "work" : "sleep"];
      } },

    // ---- today ----
    { cat: "today", q: "วันนี้ทำไปเท่าไร", m: /วันนี้ทำไป|ทำไปเท่าไร|ทำไปกี่|ชั่วโมง|ทั้งวัน|กี่งานวันนี้/, pri: () => 4,
      a: c => {
        const d = c.today; if (!d) return ["ตอนนี้ดึงข้อมูลวันนี้ไม่ได้", "stuck"];
        if (!d.sessions?.length) return ["วันนี้ยังไม่มีงาน", "sleep"];
        return [`วันนี้ AI ทำงาน ${mins(d.wall ?? d.active)} ${d.carried ? "ต่อจากเมื่อคืน" : `ตั้งแต่ ${d.first}`} ${d.sessions.length} งาน ใช้เครื่องมือ ${d.tools} ครั้ง ชั่วโมงที่ผ่านมาเสร็จ ${d.done_hour || 0} รอบ`, "done"];
      } },
    { cat: "today", q: "สรุปวันนี้ให้หน่อย", m: /สรุปวันนี้|สรุปให้|สรุปงาน|วันนี้เป็นไง/, pri: () => new Date().getHours() >= 17 ? 6 : 2,
      a: c => {
        const d = c.today; if (!d?.sessions?.length) return ["วันนี้ยังไม่มีงาน", "sleep"];
        const top = [...d.places].sort((a, b) => b.active - a.active).slice(0, 3).map(p => `${p.place} ${mins(p.active)}`);
        return [`${d.carried ? "วันนี้ทำต่อจากเมื่อคืน" : `วันนี้เริ่ม ${d.first}`} AI ทำงานรวม ${mins(d.wall ?? d.active)} ${d.sessions.length} งาน ทำ ${top.join(" ")} ใช้เครื่องมือ ${d.tools} ครั้ง${c.mood ? ` ตอนนี้${c.mood.name}` : ""}`, "done"];
      } },
    { cat: "today", q: "งานไหนทำนานสุด", m: /นานสุด|นานที่สุด|ทำเยอะสุด|ใช้เวลามากสุด/, pri: () => 2,
      a: c => {
        const top = [...(c.today?.places || [])].sort((a, b) => b.active - a.active);
        return top[0] ? [`วันนี้ ${top[0].place} ทำนานสุด ${mins(top[0].active)}${top[1] ? ` รองลงมาคือ ${top[1].place} ${mins(top[1].active)}` : ""}`, "done"] : ["วันนี้ยังไม่มีงาน", "sleep"];
      } },
    { cat: "today", q: "เมื่อวานทำไปเท่าไร", m: /เมื่อวาน/, pri: () => new Date().getHours() < 11 ? 2 : 0,
      a: async () => {
        const d = (await (await fetch("/api/diary?days=2")).json()).days[1];
        return [`${window.tinyPalDiary.brief(d)} อ่านเต็ม ๆ ได้ที่หน้าไดอารี่`, d?.sessions ? "done" : "sleep"];
      } },
    { cat: "today", q: "วันนี้เริ่มงานกี่โมง", m: /เริ่มกี่โมง|เริ่มงานกี่โมง|เริ่มตอนไหน|เริ่มเมื่อไร/, pri: () => 0,
      // work that ran past midnight starts today at 00:00: say it went on from last night instead
      a: c => c.today?.first ? [`${c.today.carried ? "วันนี้ทำต่อจากเมื่อคืน งานลากข้ามเที่ยงคืนมา" : `วันนี้งานแรกเริ่ม ${c.today.first}`}${c.today.idle != null ? ` งานขยับล่าสุดเมื่อ ${mins(c.today.idle)}ก่อน` : ""}`, "done"] : ["วันนี้ยังไม่มีงาน", "sleep"] },
    { cat: "today", q: "ควรพักไหม", m: /ควรพัก|พักได้ยัง|พักดีไหม|เหนื่อยยัง/, pri: c => hours(c) >= tired ? 6 : 0,
      a: c => {
        const h = hours(c);
        return h >= tired ? [`ควรพักนะ วันนี้ AI ทำงานมา ${mins(h * 3600)} เกิน ${tired} ชั่วโมงแล้ว ลุกยืดเส้นยืดสายสักหน่อย`, "sleep"]
          : [`ยังไหว วันนี้ AI ทำงานมา ${mins(h * 3600)} จากเกณฑ์ ${tired} ชั่วโมง แต่ถ้านั่งนานแล้วก็ลุกเดินสักหน่อยได้`, "done"];
      } },
    { cat: "today", q: "ทำไมหน้าเป็นแบบนี้", m: /ทำไมหน้า|หน้าแบบนี้|หน้าเป็น|อารมณ์|รู้สึก|เหนื่อยไหม|โอเคไหม|สบายดี|ง่วงไหม|ทำไม.*(กังวล|เหนื่อย|ง่วง|เหงา|ใจร้อน|ภูมิใจ|ตื่นเต้น|สดชื่น)/,
      pri: c => c.mood && c.mood.key !== "calm" ? 5 : 0,
      a: c => c.mood ? [`ตอนนี้${c.mood.name} เพราะ${c.mood.why}`, "work"] : ["ยังไม่รู้ข้อมูลวันนี้ รอแป๊บแล้วถามใหม่นะ", "sleep"] },

    // ---- Claude ----
    { cat: "claude", q: "แต่ละงานใช้รุ่นอะไร", m: /รุ่นอะไร|ใช้รุ่น|โมเดล|model/, pri: () => 0,
      a: c => {
        const n = {}; c.jobs.forEach(j => { if (j.model) { const k = modelName(j.model); (n[k] ||= []).push(j.name); } });
        const ks = Object.keys(n).sort((a, b) => n[b].length - n[a].length);
        return ks.length ? [ks.map(k => `${k} ${n[k].length} งาน`).join(" ") + (ks.length > 1 ? ` (${ks.slice(1).map(k => `${k}: ${join(n[k], 2)}`).join(" · ")})` : ""), "done"] : ["ยังไม่รู้ว่างานไหนใช้รุ่นอะไร งานต้องตอบสักรอบก่อน", "sleep"];
      } },
    { cat: "claude", q: "วันนี้ใช้โทเค็นไปเท่าไร", m: /โทเค็น|โทเคน|token|ใช้ไปเท่าไร/, pri: () => 2,
      a: c => {
        const t = Object.entries(c.today?.tokens || {});
        if (!t.length) return ["วันนี้ยังไม่มีโทเค็นที่ใช้", "sleep"];
        const one = ([m, v]) => `${modelName(m)} ตอบออกไป ${kTok(v.output)} อ่านเข้า ${kTok(v.input + v.cache)}`;
        return [`${t.slice(0, 3).map(one).join(" · ")} อ่านเข้าเกือบทั้งหมดเป็นบทสนทนาเดิมที่ cache ไว้ ซึ่งคิดถูกกว่าข้อความใหม่มาก`, "done"];
      } },
    { cat: "claude", q: "โควตาเหลือเท่าไร", m: /โควตา|quota|limit|เหลือเท่าไร|ใช้ได้อีก/, pri: () => 0,
      a: async () => {
        const k = await askInfo();
        return [`โควตาของแผน Claude ดูจากตรงนี้ไม่ได้ เพราะ log ไม่มีข้อมูลนี้${k ? ` ส่วนคำถามที่ส่งให้ Claude ผ่าน P.A.L. วันนี้ใช้ไป ${k.used} จาก ${k.limit} ข้อ` : ""}`, "sleep"];
      } },
    { cat: "claude", q: "Claude Code คืออะไร", m: /claudecodeคือ|claudeคือ|คล็อดคือ/, pri: () => 0,
      a: () => ["Claude Code คือ Claude ที่ทำงานในเครื่อง อ่านไฟล์ แก้โค้ด รันคำสั่ง และใช้เครื่องมืออื่น ๆ ได้เอง แต่ละงานที่เปิดคือหนึ่งลูกแสงรอบตัวเรา", "done"] },
    { cat: "claude", q: "Haiku Sonnet Opus ต่างกันยังไง", m: /haiku|sonnet|opus|รุ่นไหนดี|รุ่นต่างกัน/, pri: () => 0,
      a: () => ["Haiku เร็วและใช้โควตาน้อยสุด เหมาะกับงานสั้น ๆ Sonnet อยู่ตรงกลาง ใช้ได้กับงานส่วนใหญ่ Opus คิดละเอียดสุด เหมาะกับงานยากแต่ใช้โควตามากสุด", "done"] },
    { cat: "claude", q: "ความจำ (context) คืออะไร", m: /ความจำคือ|contextคือ|คอนเท็กซ์คือ|ทำไมความจำเต็ม/, pri: () => 0,
      a: () => ["ความจำคือทุกอย่างที่ Claude ต้องอ่านทุกครั้งก่อนตอบ ทั้งบทสนทนา ไฟล์ที่เปิด และผลของคำสั่ง ยิ่งคุยนานยิ่งเต็ม พอเต็มต้องย่อ ไม่งั้นทำงานต่อไม่ได้", "done"] },
    { cat: "claude", q: "ย่อความจำเอง (auto-compact) คืออะไร", m: /ย่อเอง|ย่อความจำ|autocompact|auto-compact/, pri: () => 0,
      a: () => ["พอความจำใกล้เต็ม Claude Code จะสรุปบทสนทนาเดิมให้สั้นลงเองแล้วทำต่อ รายละเอียดเก่าบางส่วนจะหายไป เราจึงเตือนตอนใช้ไป 80% ให้สั่ง /compact เองก่อน", "done"] },
    { cat: "claude", q: "ตัวช่วย (subagent) คืออะไร", m: /ตัวช่วยคือ|subagentคือ|ซับเอเจนต์/, pri: () => 0,
      a: () => ["ตัวช่วยคือ Claude อีกตัวที่งานหลักส่งไปทำงานย่อย เช่น ค้นไฟล์หรือรีวิวโค้ด แล้วส่งผลกลับมา มีความจำของตัวเอง ในจอเป็นประกายเล็ก ๆ วนรอบลูกแสงของงานนั้น", "done"] },

    // ---- using Claude Code ----
    { cat: "howto", q: "ความจำเต็มทำไง", m: /ความจำเต็ม|ใกล้เต็ม.*(ทำไง|ยังไง|ทำอะไร)|เต็มทำไง|เต็มต้องทำ|compact$/, pri: c => c.jobs.some(j => j.full) ? 7 : 1,
      a: c => {
        const f = c.jobs.filter(j => j.full);
        const how = "พิมพ์ /compact ในงานนั้นเพื่อย่อบทสนทนาแล้วทำต่อ ถ้าจะเริ่มเรื่องใหม่ใช้ /clear ถ้าปล่อยไว้ Claude Code จะย่อเองตอนเต็ม";
        return [f.length ? `${join(f.map(j => `${j.name} ${j.atp}%`), 2)} ความจำใกล้เต็ม ${how}` : `ตอนนี้ยังไม่มีงานไหนความจำใกล้เต็ม ถ้าเต็ม ${how}`, f.length ? "wait" : "done"];
      } },
    { cat: "howto", q: "compact กับ clear ต่างกันยังไง", m: /compact.*clear|clear.*compact/, pri: () => 1,
      a: () => ["/compact ย่อบทสนทนาเดิมให้สั้นลงแล้วทำงานต่อได้ ความจำว่างขึ้นแต่ยังจำเรื่องที่ทำอยู่ ส่วน /clear ล้างบทสนทนาทั้งหมด เหมาะกับตอนเริ่มเรื่องใหม่", "done"] },
    { cat: "howto", q: "หยุดงานที่ค้างยังไง", m: /หยุดงาน|หยุดยังไง|ยกเลิกงาน|สั่งหยุด|esc/, pri: c => c.jobs.some(j => j.stuck) ? 7 : 0,
      a: c => { const st = c.jobs.filter(j => j.stuck); return [`${st.length ? `${st[0].name} ติดอยู่นาน ` : ""}เปิดงานนั้นแล้วกด Esc หนึ่งครั้ง Claude จะหยุดสิ่งที่ทำอยู่ทันที จากนั้นพิมพ์บอกว่าจะให้ทำอะไรต่อ`, st.length ? "stuck" : "done"]; } },
    { cat: "howto", q: "จะกลับไปทำงานเก่ายังไง", m: /งานเก่า|resume|ทำต่อจากเดิม|เปิดงานเดิม|ย้อนกลับไป/, pri: () => 0,
      a: () => ["ใน Claude Code พิมพ์ /resume แล้วเลือกงานจากรายการ หรือจาก terminal พิมพ์ claude --resume ถ้าเป็นงานที่เปิดอยู่ กดลูกแสงของงานนั้นแล้วกดปุ่มไปที่ thread", "done"] },
    { cat: "howto", q: "งานชนกันต้องทำไง", m: /ชนกัน(ต้อง)?ทำ|ชนกันทำไง|ชนกันยังไง|ชนกันคือ/, pri: c => c.conflicts.length ? 7 : 0,
      a: c => [`${c.conflicts[0] ? `${c.conflicts[0].names.join(" กับ ")} แก้ ${c.conflicts[0].file} ` : ""}สองงานที่แก้ไฟล์เดียวกันอาจเขียนทับกัน ให้งานหนึ่งทำเสร็จก่อน หรือบอกอีกงานให้เว้นไฟล์นั้นไว้ แล้วเปิดไฟล์ดูว่าของทั้งสองงานยังอยู่ครบ`, c.conflicts.length ? "stuck" : "done"] },
    { cat: "howto", q: "รอกดอนุญาตต้องทำไง", m: /อนุญาตต้อง|กดอนุญาต|approve|permission/, pri: c => waits(c).some(j => j.wf === "approval") ? 8 : 0,
      a: c => { const ok = waits(c).filter(j => j.wf === "approval"); return [`${ok[0] ? `${ok[0].name} ` : ""}Claude อยากรันคำสั่งหรือแก้ไฟล์ที่ต้องขออนุญาตก่อน กดลูกแสงแล้วกดไปอนุญาต อ่านว่าจะทำอะไรแล้วเลือกยอมหรือไม่ยอม งานจะเดินต่อทันที`, ok.length ? "wait" : "done"]; } },

    // ---- about P.A.L. ----
    { cat: "pal", q: "P.A.L. คืออะไร", m: /ชื่ออะไร|ชื่อไร|เป็นใคร|คือใคร|แนะนำตัว|palคือ|p\.a\.l|whoareyou|yourname|ทำอะไรได้บ้าง/, pri: () => 0,
      a: () => ["เราชื่อ P.A.L. ย่อจาก Personal Agent Lookout คอยดูว่า AI ในเครื่องนี้ทำอะไร งานไหนเสร็จ งานไหนรอตอบ เตือนตอนติดหรือชนกัน และสรุปให้ว่าวันนี้ทำไปเท่าไร", "done"] },
    { cat: "pal", q: "ข้อมูลมาจากไหน", m: /ข้อมูลมาจาก|รู้ได้ไง|รู้ได้ยังไง|ดูจากไหน/, pri: () => 0,
      a: () => ["อ่านจาก log ที่ Claude Code เขียนไว้ในเครื่อง (~/.claude/projects) แบบอ่านอย่างเดียว ไม่แก้และไม่ลบ ถ้าใช้ T3 Code ก็อ่านฐานข้อมูลของ T3 ด้วยเพื่อรู้ว่างานไหนรอตอบ", "done"] },
    { cat: "pal", q: "ส่งข้อมูลออกนอกเครื่องไหม", m: /ส่งข้อมูล|ออกนอกเครื่อง|ปลอดภัย|ความเป็นส่วนตัว|privacy/, pri: () => 0,
      a: () => ["ปกติไม่ส่ง หน้านี้เปิดได้แค่ในเครื่อง มีสองกรณีที่ออกนอกเครื่อง เช็กรุ่นใหม่บน GitHub ชั่วโมงละครั้งโดยไม่มีข้อมูลจาก log ติดไป และถ้าเปิดให้ Claude ตอบ คำถามที่พิมพ์กับสรุปงานจะส่งไปที่ Anthropic", "done"] },
    { cat: "pal", q: "เห็นงานจากที่ไหนบ้าง", m: /เห็นงานจาก|ที่ไหนบ้าง|รองรับ|ใช้กับอะไร/, pri: () => 0,
      a: () => ["เห็นงาน Claude Code ทุกงานในเครื่องนี้ ลองแล้วกับ terminal และ T3 Code บน Mac แอปอื่นยังไม่มีใครลอง ส่วน claude.ai/code รันบนคลาวด์ จึงมองไม่เห็น", "done"] },
    { cat: "pal", q: "สีลูกแสงแปลว่าอะไร", m: /สีลูกแสง|ลูกแสง|สีอะไร|สีแปลว่า/, pri: () => 0,
      a: () => ["หนึ่งลูกคือหนึ่งงาน เขียวกำลังทำ ส้มรอตอบหรือรอกดอนุญาต เหลืองเพิ่งเสร็จ ม่วงหม่นพักอยู่ ประกายเล็ก ๆ ที่วนรอบคือตัวช่วย กดลูกแสงเพื่อดูรายละเอียดของงานนั้น", "done"] },
    { cat: "pal", q: "หน้าแต่ละแบบแปลว่าอะไร", m: /หน้าแต่ละแบบ|หน้าแบบไหน|ท่าแปลว่า|หน้าแปลว่า/, pri: () => 0,
      a: () => ["กังวลคือมีงานติด ชนกัน หรือความจำใกล้เต็ม ใจร้อนคือมีงานรอตอบนาน ง่วงคือดึกแล้ว เหนื่อยคือวันนี้ทำเกิน 8 ชั่วโมง ภูมิใจคือชั่วโมงนี้เสร็จหลายรอบ ตื่นเต้นคือทำพร้อมกันหลายงาน สดชื่นคือชั่วโมงแรกของวัน เหงาคือไม่มีงานขยับนาน", "done"] },
    { cat: "pal", q: "วงบนแท่นหมุนเร็วแปลว่าอะไร", m: /วงหมุน|แท่นหมุน|หมุนเร็ว|วงบนแท่น/, pri: () => 0,
      a: () => ["วงบนแท่นแบ่งช่องละหนึ่งงาน สีตามสถานะ หมุนเร็วหรือช้าตามจำนวนครั้งที่ AI ใช้เครื่องมือในนาทีล่าสุด งานเร่งวงก็หมุนไว", "done"] },
    { cat: "pal", q: "ตัวเลขข้างแท่นคืออะไร", m: /ตัวเลขข้างแท่น|ตัวเลขคือ|active|ครั้งต่อนาทีคือ/, pri: () => 0,
      a: () => ["ตัวเลขบนบอกว่ากำลังทำกี่งานจากทั้งหมดกี่งาน บรรทัดล่างคือ AI ใช้เครื่องมือกี่ครั้งในนาทีล่าสุด จอเล็กไม่แสดงตัวเลขนี้", "done"] },
    { cat: "pal", q: "เปิดหน้าต่างลอยยังไง", m: /หน้าต่างลอย|ลอยบนจอ|ลอยทับ|pip/, pri: () => 0,
      a: () => ["กดปุ่มลอยบนจอ ตัวละครจะย้ายไปหน้าต่างเล็กที่อยู่บนสุดเสมอ ลากไปไว้มุมไหนก็ได้ ใช้ได้ใน Chrome กับ Edge และต้องเปิดแท็บนี้ค้างไว้", "done"] },
    { cat: "pal", q: "ปิดเสียงหรือตั้งเวลาเงียบยังไง", m: /ปิดเสียง|เงียบ|เสียงดัง|ตั้งเวลาเงียบ/, pri: () => 0,
      a: () => ["กดปุ่มเสียงเพื่อเปิดหรือปิดทันที ตั้งช่วงเวลาเงียบ ความดัง และเรื่องที่ให้พูดได้ที่ปุ่มตั้งค่าข้าง ๆ", "done"] },
    { cat: "pal", q: "ทำไมไม่มีเสียง", m: /ไม่มีเสียง|ไม่ได้ยิน|เสียงไม่ออก/, pri: () => 0,
      a: () => ["เบราว์เซอร์ให้เล่นเสียงหลังแตะหน้าเว็บหนึ่งครั้ง ถ้าปุ่มขึ้นว่าแตะจอหนึ่งครั้งให้แตะก่อน ถ้ายังเงียบ ดูว่าปุ่มเสียงเปิดอยู่ และไม่ได้อยู่ในช่วงเงียบที่ตั้งไว้", "done"] },
    { cat: "pal", q: "ถามอะไรได้บ้าง", m: /ถามอะไรได้|ถามไรได้|ช่วยอะไรได้/, pri: () => 0,
      a: () => ["ถามเรื่องงานตอนนี้ วันนี้ Claude วิธีใช้ Claude Code และเรื่องของเรา คำถามทั้งหมดอยู่ในหน้าคำถามทั้งหมด ถ้าเปิดให้ Claude ตอบในปุ่มตั้งค่า พิมพ์ถามได้ทุกเรื่อง", "done"] },
    { cat: "pal", q: "ใช้โควตาไหม", m: /ใช้โควตาไหม|เสียเงิน|เสียโทเค็น|ฟรีไหม/, pri: () => 0,
      a: async () => {
        const k = await askInfo();
        return [`คำถามสำเร็จรูปตอบในเครื่อง ไม่ใช้โควตา ถ้าเปิดให้ Claude ตอบ ข้อความที่พิมพ์เองจะใช้โควตา Claude ของเครื่องนี้ราวสองพันโทเค็นต่อข้อ${k ? ` วันนี้ใช้ไป ${k.used} จาก ${k.limit} ข้อ` : ""}`, "done"];
      } },
    { cat: "pal", q: "อัปเดตยังไง", m: /อัปเดต|อัพเดท|update|รุ่นใหม่/, pri: () => 0,
      a: () => ["server เช็กรุ่นใหม่บน GitHub ชั่วโมงละครั้ง ถ้ามีจะขึ้นป้ายให้กดอัปเดต กดแล้วเปลี่ยนรุ่นและเปิดตัวเองใหม่ หน้าเว็บโหลดใหม่เอง", "done"] },
    { cat: "pal", q: "ทำไมงานบางงานไม่ขึ้น", m: /ไม่ขึ้น|หายไป|มองไม่เห็น|ไม่เจองาน/, pri: () => 0,
      a: () => ["งานที่ปิดด้วยคำสั่งปิดงานจะหายไปจนกว่าจะพิมพ์ต่อ งานที่เครื่องมือรันเองนับเป็นงานเบื้องหลัง ไม่มีลูกแสง ส่วนงานบนคลาวด์หรือแอปที่ไม่เขียน log ลงเครื่องจะมองไม่เห็น", "done"] },
  ];
  LIST.forEach((x, i) => { x.id = i; x.n = norm(x.q); });

  // a typed question: the same words as a question in the list, else the one whose other wordings match best
  function find(q) {
    const Q = norm(q);
    if (!Q) return null;
    const exact = LIST.find(x => x.n === Q);
    if (exact) return exact;
    // several may match ("context" and "context คืออะไร"): the longest matched words win, list order breaks ties
    let best = null, len = 0;
    for (const x of LIST) {
      const m = x.m && x.m.exec(Q);
      if (m && m[0].length > len) { best = x; len = m[0].length; }
    }
    return best;
  }
  async function answer(item) {
    try { return await item.a(await ctx()); } catch { return ["ตอนนี้ตอบข้อนี้ไม่ได้ ลองใหม่อีกครั้ง", "stuck"]; }
  }
  // buttons for right now: the questions that fit best, list order breaks ties
  function chips(n = 6) {
    const c = ctxNow();
    return LIST.map(x => ({ x, p: x.pri ? x.pri(c) : 0 })).filter(o => o.p > 0)
      .sort((a, b) => b.p - a.p || a.x.id - b.x.id).slice(0, n).map(o => o.x);
  }
  return { LIST, CATS, find, answer, chips, norm };
})();
window.tinyPalQA = QA;
