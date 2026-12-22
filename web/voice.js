// wordless voice: the character babbles one blip per syllable, the real words stay in the bubble
// load after tiny-pal.js; built with Web Audio only, nothing leaves the machine
(() => {
  const KEY = "companion.voice";
  const DEFAULTS = { name: "", on: true, volume: 0.6, narrate: false, morning: true, diary: true, rest: true, askClaude: false, askModel: "haiku", askEffort: "low", tap: true, quiet: false, quietFrom: "00:00", quietTo: "07:00", popup: false };
  let cfg = { ...DEFAULTS };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {} };

  // ---- sound ----
  let ctx = null;
  const unlock = () => {
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
    } catch {}
    paintButton();
  };
  addEventListener("pointerdown", unlock, { capture: true });
  addEventListener("keydown", unlock, { capture: true });
  const ready = () => ctx && ctx.state === "running";
  // every sound goes through one master gain, so turning sound off also silences what is already queued
  let master = null;
  const masterOut = () => {
    if (!master) { master = ctx.createGain(); master.gain.value = cfg.on ? 1 : 0; master.connect(ctx.destination); }
    return master;
  };
  function applyOn() {
    if (master) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(cfg.on ? 1 : 0, ctx.currentTime); }
    if (!cfg.on) busyUntil = 0;
  }

  // how each mood sounds: base pitch (Hz), gap between syllables (s), pitch drift across the sentence
  const MOOD = {
    work: { base: 420, gap: .085, slope: 0, end: 0 },
    done: { base: 540, gap: .075, slope: .25, end: .2 },   // bright, rising
    wait: { base: 470, gap: .068, slope: 0, end: .45 },    // quick, ends like a question
    stuck: { base: 250, gap: .11, slope: -.2, end: -.1 },  // low, sinking
    sleep: { base: 330, gap: .12, slope: -.1, end: 0 },
  };
  const THAI_MARKS = /[ัิ-ฺ็-๎]/g;
  const syllables = text => {
    const plain = String(text).replace(THAI_MARKS, "").replace(/\s+/g, "");
    return Math.max(3, Math.min(18, Math.round(plain.length / 2.6)));
  };
  const quietNow = () => {
    if (!cfg.quiet) return false;
    const m = d => { const [h, mm] = d.split(":").map(Number); return h * 60 + mm; };
    const n = new Date(), now = n.getHours() * 60 + n.getMinutes(), a = m(cfg.quietFrom), b = m(cfg.quietTo);
    return a <= b ? now >= a && now < b : now >= a || now < b;
  };

  // a short signal before the babble, one tune per event, so it is clear without looking
  // done: three bell notes going up · wait: a doorbell "ding-dong" twice · stuck: two low notes going down
  const CHIME = {
    done: [[1047, 0, .5], [1319, .11, .5], [1568, .22, .8]],
    wait: [[1319, 0, .35], [1047, .26, .5], [1319, .7, .35], [1047, .96, .6]],
    stuck: [[233, 0, .32], [175, .3, .55]],
  };
  function chime(kind, at, out) {
    const notes = CHIME[kind];
    if (!notes) return 0;
    for (const [f, dt, len] of notes) {
      const s = at + dt;
      if (kind === "stuck") { // buzzy and dark
        const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = "sawtooth"; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * .94, s + len);
        lp.type = "lowpass"; lp.frequency.value = 900;
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.55, s + .02); g.gain.exponentialRampToValueAtTime(.001, s + len);
        o.connect(lp); lp.connect(g); g.connect(out); o.start(s); o.stop(s + len + .05);
        continue;
      }
      for (const [mul, vol] of [[1, .5], [2.76, .12], [5.4, .04]]) { // bell: a tone plus two thin overtones
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = f * mul;
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .006); g.gain.exponentialRampToValueAtTime(.001, s + len / mul ** .3);
        o.connect(g); g.connect(out); o.start(s); o.stop(s + len + .05);
      }
    }
    return Math.max(...notes.map(([, dt, len]) => dt + len * .6));
  }

  let busyUntil = 0;
  function speak(win, text, mood = "work", { force = false, signal = false } = {}) {
    if (!cfg.on || !text) return;
    if (!force && quietNow()) return;
    if (!ready()) { // first tap of the page: the browser is still starting audio
      if (ctx) ctx.resume().then(() => { paintButton(); if (ready()) speak(win, text, mood, { force, signal }); }).catch(() => {});
      else paintButton(true);
      return;
    }
    const m = MOOD[mood] || MOOD.work, n = syllables(text);
    let t0 = Math.max(ctx.currentTime + .02, busyUntil);
    const out = ctx.createGain(); out.gain.value = cfg.volume * .35; out.connect(masterOut());
    if (signal) t0 += chime(mood, t0, out);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400; lp.Q.value = .7; lp.connect(out);
    for (let i = 0; i < n; i++) {
      const at = t0 + i * m.gap, k = i / Math.max(1, n - 1);
      const lift = m.slope * k + (i >= n - 2 ? m.end * (i - (n - 3)) / 2 : 0);
      const f = m.base * Math.pow(2, (Math.random() * 4 - 2) / 12) * (1 + lift);
      const osc = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
      osc.type = i % 3 === 1 ? "square" : "triangle";
      osc.frequency.setValueAtTime(f, at);
      osc.frequency.exponentialRampToValueAtTime(f * (1 + (Math.random() - .5) * .12), at + m.gap * .8);
      bp.type = "bandpass"; bp.frequency.value = 800 + Math.random() * 1400; bp.Q.value = 1.2; // a different "vowel" each blip
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(1, at + .008);
      g.gain.exponentialRampToValueAtTime(.001, at + m.gap * .9);
      osc.connect(bp); bp.connect(g); g.connect(lp);
      osc.start(at); osc.stop(at + m.gap);
    }
    const dur = n * m.gap;
    busyUntil = t0 + dur + .25;
    animate(win, text, n, m.gap, (t0 - ctx.currentTime) * 1000);
  }

  // mouth opens on every syllable, the bubble types along with the voice
  function animate(win, text, n, gap, delayMs) {
    if (!win) return;
    const setTimeout = (window.tinyPalTimerHost || window).setTimeout; // the floating window's timers keep pace when this tab is hidden
    setTimeout(() => {
      const mouth = win.querySelector(".mouth"), txt = win.querySelector(".bubble .txt");
      const full = String(text), chars = [...full];
      if (txt) txt.textContent = "";
      const aside = win.dataset.say !== undefined && full !== win.dataset.say;
      win.classList.toggle("aside", aside); // the "go reply" button belongs to the state line, not to this one
      clearTimeout(win._asideT);
      if (aside) win._asideT = setTimeout(() => {
        const t = win.querySelector(".bubble .txt");
        if (t && t.textContent === full && win.dataset.say) t.textContent = win.dataset.say;
        win.classList.remove("aside");
      }, Math.max(0, delayMs) + Math.max(n * gap * 1000 + 9000, chars.length * 150)); // long lines stay as long as an answer does
      let i = 0;
      const step = () => {
        if (i >= n) { if (mouth) mouth.style.transform = ""; if (txt) txt.textContent = full; return; }
        if (mouth) mouth.style.transform = `scale(1, ${i % 2 ? 1.25 : 1.7})`;
        if (txt) { txt.textContent = chars.slice(0, Math.ceil(chars.length * (i + 1) / n)).join(""); txt.scrollTop = txt.scrollHeight; }
        i++;
        setTimeout(() => { if (mouth) mouth.style.transform = "scale(1, 1)"; }, gap * 600);
        setTimeout(step, gap * 1000);
      };
      step();
    }, Math.max(0, delayMs));
  }

  // ---- what to say, and when ----
  const doing = taskText; // tiny-pal.js
  let prev = null, prevClash = new Set(), lastNarrate = 0, narrated = "";
  window.onLiveView = v => {
    const live = window.tinyPalLive;
    tabTitle(v);
    const now = new Map(v.sessions.map(s => [s.key, s]));
    if (prev === null) { // first look after opening: no burst of old news
      prev = now; prevClash = new Set((v.conflicts || []).map(c => c.path));
      morning(v, live);
      return;
    }
    const events = [];
    for (const s of v.sessions) {
      const was = prev.get(s.key);
      if (s.st === "waiting" && was?.st !== "waiting") { events.push([`${s.name} ${sayOf(s)}อยู่นะ`, "wait", 0]); popup(sayOf(s), s); }
      else if (s.st === "done" && s.fresh && was?.st !== "done") events.push([`${s.name} เสร็จแล้ว!`, "done", 1]);
      if (s.full && was && !was.full) { events.push([`${s.name} ความจำใกล้เต็มแล้ว ใช้ไป ${s.atp}% สั่ง /compact ได้`, "wait", 0]); popup(`ความจำใกล้เต็ม ${s.atp}%`, s); }
      if (s.stuck && !was?.stuck) { events.push([`${s.name} ติดอยู่นาน ${s.stuck}`, "stuck", 0]); popup(`ติดอยู่นาน ${s.stuck}`, s); }
    }
    for (const c of v.closed || []) if (prev.has(c.key) && !now.has(c.key)) events.push([`${c.name} ปิดงานแล้ว`, "done", 1]);
    for (const c of v.conflicts || []) if (!prevClash.has(c.path)) {
      events.push([`${clashWho(c)} แก้ ${c.file} ชนกัน`, "stuck", 0]);
      const s = now.get(c.keys[0]);
      if (s) popup(`แก้ ${c.file} ชนกับงานอื่น`, s);
    }
    prevClash = new Set((v.conflicts || []).map(c => c.path));
    prev = now;
    if (events.length) {
      events.sort((a, b) => a[2] - b[2]);
      events.slice(0, 2).forEach(([t, m]) => speak(live, t, m, { signal: true }));
      return;
    }
    if (rest(live)) return;
    morning(v, live); // again here: on the first look the audio may not have started yet
    diaryDone(live);
    if (cfg.narrate && v.sessions[0]?.st === "working" && Date.now() - lastNarrate > 8000) {
      const lead = v.sessions[0];
      if (lead.task && lead.task !== narrated) {
        narrated = lead.task; lastNarrate = Date.now();
        speak(live, `${lead.name} ${doing(lead.task)}`, "work");
      }
    }
  };

  // first look of the day (from 05:00): how yesterday went, from the diary, and what is open now.
  // Like the rest nudge, it is marked as said only when the voice can speak.
  let morningBusy = false;
  async function morning(v, live) {
    if (!cfg.morning || !cfg.on || quietNow() || !ready() || morningBusy) return;
    const day = new Date().toDateString();
    try { if (localStorage.getItem(KEY + ".morning") === day) return; } catch {}
    if (new Date().getHours() < 5) return;
    morningBusy = true;
    let past = "";
    try { past = window.tinyPalDiary.brief((await (await fetch("/api/diary?days=2")).json()).days[1]); } catch {}
    morningBusy = false;
    try { localStorage.setItem(KEY + ".morning", day); } catch {}
    const open = v.sessions.length, waits = v.sessions.filter(s => s.st === "waiting").length;
    const now = open ? `ตอนนี้เปิดอยู่ ${open} งาน${waits ? ` รอตอบ ${waits} งาน` : ""}` : "";
    speak(live, ["อรุณสวัสดิ์", past, now].filter(Boolean).join(" "), waits ? "wait" : "done");
  }

  // once a day, in the evening after the work has stopped for a while: the diary of today is written
  let diaryBusy = false;
  async function diaryDone(live) {
    if (!cfg.diary || !cfg.on || quietNow() || !ready() || !today || diaryBusy) return false;
    if (new Date().getHours() < 18 || !today.sessions?.length || (today.idle ?? 0) < 1800) return false;
    const day = new Date().toDateString();
    try { if (localStorage.getItem(KEY + ".diary") === day) return false; } catch {}
    diaryBusy = true;
    try {
      const d = (await (await fetch("/api/diary?days=1")).json()).days[0];
      const w = window.tinyPalDiary.write(d);
      localStorage.setItem(KEY + ".diary", day);
      speak(live, `เขียนไดอารี่ของวันนี้แล้ว วันนี้${w.moodName} ไปอ่านได้ที่หน้าไดอารี่`, "done", { signal: true });
    } catch {}
    diaryBusy = false;
    return true;
  }

  // once a day, after TIRED_HOURS of AI work by the clock: suggest a break.
  // Marked as said only when the voice can speak (sound on, not quiet hours, audio started by a tap),
  // so it waits for that instead of being lost for the day.
  function rest(live) {
    if (!cfg.rest || !cfg.on || quietNow() || !ready() || !today) return false;
    const h = (today.wall || 0) / 3600;
    if (h < TIRED_HOURS) return false;
    const day = new Date().toDateString();
    try { if (localStorage.getItem(KEY + ".rest") === day) return false; localStorage.setItem(KEY + ".rest", day); } catch {}
    speak(live, `วันนี้ AI ทำงานมา ${Math.floor(h)} ชั่วโมงแล้ว พักสายตา ยืดเส้นยืดสายหน่อยไหม`, "sleep", { signal: true });
    return true;
  }

  // ---- tab title counts what needs a person; a popup when this page is not in view ----
  const baseTitle = () => document.querySelector("title")?.dataset.base?.replace("P.A.L.", palName()) || document.title.replace(/^\(\d+\) /, "");
  function clashWho(c) { return c.names.length > 2 ? `${c.names.length} งาน` : c.names.join(" กับ "); }
  function tabTitle(v) {
    const n = v.sessions.filter(s => s.st === "waiting" || s.stuck || s.full).length + (v.conflicts || []).length;
    document.title = n ? `(${n}) ${baseTitle()}` : baseTitle();
  }
  function popup(what, s, test = false) {
    if (!test && (!cfg.popup || quietNow())) return;
    if (!test && !document.hidden && document.hasFocus()) return; // already looking at the companion
    const title = `${s.name} ${what}`, body = s.task ? doing(s.task) : "กดเพื่อไปที่ thread";
    if ("Notification" in window && Notification.permission === "granted") {
      const n = new Notification(title, { body, tag: s.key, renotify: true });
      n.onclick = () => { focus(); if (!test) goTo(s.key, () => {}); n.close(); };
      return;
    }
    // the browser cannot show it: ask server.py to post a Mac notification instead (no click-through)
    fetch("/notify", { method: "POST", headers: { "Content-Type": "application/json", "X-Companion": "1" }, body: JSON.stringify({ title, body }) }).catch(() => {});
  }
  function askPopupPermission() {
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  }

  window.onCharacterTap = win => {
    if (!cfg.tap) return;
    const text = win.querySelector(".bubble .txt")?.textContent;
    const mood = { wait: "wait", done: "done", sleep: "sleep", work: "work" }[win.dataset.state] || "work";
    speak(win, text, mood, { force: true });
  };

  // ---- ask by typing; answers come from the data already on this machine ----
  const norm = t => String(t).toLowerCase().replace(/\s+/g, "");
  async function answer(q) {
    const s = [...(typeof liveDetail !== "undefined" ? liveDetail.values() : [])];
    const Q = norm(q);
    const named = s.find(x => Q.includes(norm(x.name)) || norm(x.name).split(/[-_:]/).some(w => w.length >= 3 && Q.includes(w)));
    const SAYST = { working: "กำลังทำ", waiting: "รอตอบอยู่", done: "เพิ่งเสร็จ", sleeping: "พักอยู่" };
    if (/ชื่ออะไร|ชื่อไร|เป็นใคร|คือใคร|แนะนำตัว|whoareyou|yourname|p\.?a\.?l/.test(Q)) {
      return [`${palIntro()} คอยดูว่า AI ในเครื่องนี้ทำอะไร งานไหนเสร็จ งานไหนรอตอบ`, "done"];
    }
    // prepared questions (qa.js): the exact wording wins over everything below
    const QA = window.tinyPalQA;
    const exact = QA && QA.LIST.find(x => x.n === Q);
    if (exact) return QA.answer(exact);
    if (named && /เปิด|ไปที่|ไปหา|พาไป/.test(Q)) {
      goTo(named.key, () => {});
      return [`เปิด ${named.name} ให้แล้ว`, "done"];
    }
    if (named && !/ไหน|อะไร|กี่|ยังไง|ทำไง/.test(Q)) {
      const what = named.st === "working" && named.task ? ` ${doing(named.task)}` : named.st === "waiting" && named.task ? ` เรื่อง ${named.task}` : "";
      return [`${named.name} ${named.wf === "approval" && named.st === "waiting" ? "รอกดอนุญาตอยู่" : SAYST[named.st]}${what}${named.stuck ? ` ติดอยู่นาน ${named.stuck}` : ""}${named.full ? ` ความจำใกล้เต็ม ${named.atp}%` : ""}`, { waiting: "wait", done: "done", sleeping: "sleep" }[named.st] || "work"];
    }
    // any other wording of a prepared question
    const hit = QA && QA.find(q);
    if (hit) return QA.answer(hit);
    return ["เรื่องนี้ยังตอบไม่ได้ ถามได้เรื่องงานในเครื่องนี้ เช่น ตอนนี้ทำอะไรอยู่ ใครรออยู่ วันนี้ทำไปเท่าไร หรือพิมพ์ชื่องาน ถ้าอยากถามได้ทุกเรื่อง เปิดให้ Claude ช่วยตอบได้ที่ปุ่มตั้งค่า", "sleep"];
  }
  // typed questions go to the local Claude Code when that setting is on (off by default; the buttons stay local and free):
  // the server sends a short snapshot of the jobs, never chat text; any topic is fine
  async function askClaude(q) {
    const m = window.tinyPalMood;
    let d;
    try {
      const r = await fetch("/ask", { method: "POST", headers: { "Content-Type": "application/json", "X-Companion": "1" },
        body: JSON.stringify({ q, name: palOwn(), model: cfg.askModel, effort: cfg.askEffort, mood: m ? { name: m.name, why: m.why } : null }) });
      d = await r.json();
    } catch { d = { error: "failed" }; }
    if (d.answer) return [d.answer, "work"];
    return [{
      no_claude: "ถาม Claude ไม่ได้ ไม่เจอคำสั่ง claude ในเครื่องนี้",
      login: "ถาม Claude ไม่ได้ ต้องล็อกอิน Claude Code ก่อน",
      timeout: "Claude ตอบช้าเกินไป ลองถามใหม่อีกครั้ง",
      too_fast: `ถามถี่ไป รอ ${d.gap} วินาทีแล้วถามใหม่นะ`,
      limit: `วันนี้ถามเรื่องอื่นครบ ${d.limit} ข้อแล้ว พรุ่งนี้ถามใหม่ได้ ระหว่างนี้ถามได้ว่า ตอนนี้ทำอะไรอยู่ ใครรออยู่ หรือวันนี้ทำไปเท่าไร`,
    }[d.error] || "ตอนนี้ถาม Claude ไม่ได้ ลองใหม่อีกครั้ง", "stuck"];
  }
  const log = []; // the last few questions and answers, newest first
  function drawLog() {
    document.querySelectorAll(".ask-log").forEach(ul => {
      ul.innerHTML = log.map(x => `<li><span class="q">${esc(x.q)}</span><span class="a">${esc(x.a)}</span></li>`).join("");
      ul.hidden = !log.length;
    });
  }
  async function ask(q, win, typed = false) {
    win ||= window.tinyPalLive || document.querySelector(".win");
    // answers from the local Claude take a few seconds: show that the character is thinking
    const think = setTimeout(() => {
      if (!win) return;
      win.classList.add("thinking");
      const t = win.querySelector(".bubble .txt");
      if (t) t.textContent = "ขอคิดแป๊บนึงนะ";
      win.dataset.hold = String(Date.now() + 60000);
    }, 300);
    // typed text goes to Claude when that is on, except "open <job>", which this page does itself
    const toClaude = typed && cfg.askClaude && !/^\s*(เปิด|ไปที่|ไปหา|พาไป)/.test(q);
    const [text, mood] = toClaude ? await askClaude(q) : await answer(q);
    clearTimeout(think); win?.classList.remove("thinking");
    log.unshift({ q: q.trim(), a: text }); log.length = Math.min(log.length, 4); drawLog();
    if (win) {
      const keep = Math.max(9000, [...text].length * 150); // long answers stay up long enough to read
      win.dataset.hold = String(Date.now() + keep);
      clearTimeout(win._answerT);
      win.classList.add("answering"); win._answerT = setTimeout(() => win.classList.remove("answering"), keep);
      const txt = win.querySelector(".bubble .txt");
      if (txt) txt.textContent = text;
    }
    unlock();
    speak(win, text, mood, { force: true });
    return text;
  }
  window.companionAsk = ask; // for testing from the console

  // ---- settings: one button plus a small panel, wherever the page puts [data-voice] ----
  function syncInputs() {
    document.querySelectorAll(".voice-panel [data-k]").forEach(el => {
      const k = el.dataset.k;
      if (el.type === "checkbox") el.checked = !!cfg[k]; else el.value = cfg[k];
    });
  }
  // another tab of tiny-pal changed the settings (sound off in the full screen, say): follow it here too
  addEventListener("storage", e => {
    if (e.key !== KEY) return;
    try { cfg = { ...DEFAULTS, ...JSON.parse(e.newValue || "{}") }; } catch { return; }
    applyOn(); syncInputs(); paintButton();
  });
  let btn = null;
  function paintButton(needTap = false) {
    if (!btn) return;
    const tip = !cfg.on ? "เสียงปิดอยู่ กดเพื่อเปิด" : ready() ? "เสียงเปิดอยู่ กดเพื่อปิด" : "แตะจอหนึ่งครั้งเพื่อให้มีเสียง";
    btn.innerHTML = icon(cfg.on ? "sound" : "mute");
    btn.dataset.tip = tip; btn.setAttribute("aria-label", tip);
    btn.classList.toggle("need", cfg.on && !ready());
    btn.classList.toggle("off", !cfg.on);
    btn.setAttribute("aria-pressed", String(cfg.on));
    if (needTap) btn.classList.add("nudge"), setTimeout(() => btn.classList.remove("nudge"), 1200);
  }
  function mount(host) {
    const wrap = document.createElement("div");
    wrap.className = "voice";
    wrap.innerHTML = `<button type="button" class="voice-btn ic-btn"></button><button type="button" class="voice-more ic-btn" aria-expanded="false" aria-label="ตั้งค่าเสียงและการแจ้งเตือน" data-tip="ตั้งค่าเสียงและการแจ้งเตือน">${icon("settings")}</button>
      <div class="voice-panel" hidden>
        <label class="row">ชื่อ <input type="text" data-k="name" maxlength="16" placeholder="ต่อท้าย P.A.L. เช่น โมจิ" aria-label="ตั้งชื่อตัวละคร"></label>
        <label><input type="checkbox" data-k="on"> เปิดเสียง</label>
        <label class="row">ความดัง <input type="range" min="0" max="1" step=".05" data-k="volume"></label>
        <p>พูดเองตอน รอตอบ รอกดอนุญาต เสร็จ ติดอยู่นาน และ</p>
        <label><input type="checkbox" data-k="narrate"> พากย์ทุกครั้งที่งานเปลี่ยน</label>
        <label><input type="checkbox" data-k="morning"> ตอนเช้าเล่าว่าเมื่อวานเป็นยังไง</label>
        <label><input type="checkbox" data-k="diary"> ตอนค่ำบอกเมื่อเขียนไดอารี่ของวันเสร็จ</label>
        <label><input type="checkbox" data-k="rest"> ชวนพักเมื่อ AI ทำงานเกิน 8 ชั่วโมงในวันเดียว</label>
        <label><input type="checkbox" data-k="tap"> กดที่ตัวละครแล้วพูด</label>
        <p>พิมพ์ถามเอง</p>
        <label><input type="checkbox" data-k="askClaude"> ให้ Claude ตอบ ถามได้ทุกเรื่อง</label>
        <label class="row">รุ่น <select data-k="askModel"><option value="haiku">Haiku ประหยัดสุด</option><option value="sonnet">Sonnet</option><option value="opus">Opus ใช้โควตามากสุด</option></select></label>
        <label class="row">คิด <select data-k="askEffort"><option value="low">น้อย เร็ว</option><option value="medium">กลาง</option><option value="high">มาก ช้ากว่า</option></select></label>
        <p>ส่งคำถามกับสรุปงานไปที่ Anthropic ใช้โควตา Claude ของเครื่องนี้ วันละไม่เกิน 30 ข้อ ปุ่มคำถามสำเร็จรูปตอบในเครื่อง ไม่ใช้โควตา</p>
        <label><input type="checkbox" data-k="popup"> ป๊อปอัปตอนรอตอบหรือติดอยู่นาน (เมื่อไม่ได้ดูหน้านี้)</label>
        <label><input type="checkbox" data-k="quiet"> เงียบช่วง</label>
        <label class="row"><input type="time" data-k="quietFrom"> ถึง <input type="time" data-k="quietTo"></label>
        <p>ลองฟังเสียงเตือน</p>
        <div class="row voice-tests"><button type="button" data-try="done">เสร็จ</button><button type="button" data-try="wait">รอตอบ</button><button type="button" data-try="stuck">ติดอยู่นาน</button></div>
      </div>`;
    host.append(wrap);
    const form = document.createElement("form");
    form.className = "ask-bar";
    form.innerHTML = `<ul class="ask-log" hidden></ul>
      <div class="ask-row"><input type="text" placeholder="พิมพ์ถาม เช่น ใครรออยู่" aria-label="ถาม ${esc(palName())}"><button type="submit" class="ask-send">ถาม</button></div>
      <div class="ask-chips"></div>
      <span class="ask-msg" aria-live="polite"></span>`;
    // the questions live in a small window that a floating chat button opens and closes, one per page.
    // A page can mark where the button sits with data-chat (full.html: the corner of the middle area)
    let dock = document.querySelector(".chat-dock");
    if (!dock) {
      const slot = document.querySelector("[data-chat]");
      dock = document.createElement("div");
      dock.className = slot ? "chat-dock in-slot" : "chat-dock";
      dock.innerHTML = `<section class="pal-chat" hidden aria-label="คุยกับ ${esc(palName())}"><header><span>คุยกับ <span data-pal-name>${esc(palName())}</span></span></header></section>
        <button type="button" class="chat-fab" aria-expanded="false"></button>`;
      dock.querySelector(".pal-chat").append(form);
      (slot || document.body).append(dock);
    }
    const chat = dock.querySelector(".pal-chat"), fab = dock.querySelector(".chat-fab");
    const showChat = on => {
      chat.hidden = !on;
      const tip = on ? "ปิดหน้าต่างคุย" : `คุยกับ ${palName()}`;
      fab.innerHTML = icon(on ? "close" : "chat");
      fab.classList.toggle("on", on);
      fab.setAttribute("aria-expanded", String(on)); fab.setAttribute("aria-label", tip); fab.dataset.tip = tip;
      if (on) chat.querySelector("input")?.focus();
    };
    showChat(false);
    fab.onclick = () => showChat(chat.hidden);
    dock.addEventListener("keydown", e => { if (e.key === "Escape" && !chat.hidden) { showChat(false); fab.focus(); } });
    // buttons: the prepared questions that fit right now (qa.js), redrawn when the fit changes, plus a link to all of them
    const chipBox = form.querySelector(".ask-chips");
    let chipSig = "";
    const drawChips = () => {
      const QA = window.tinyPalQA;
      const qs = QA ? QA.chips(6).map(x => x.q) : ["ตอนนี้ทำอะไรอยู่", "ใครรออยู่", "วันนี้ทำไปเท่าไร"];
      const sig = qs.join("|");
      if (sig === chipSig) return;
      chipSig = sig;
      chipBox.innerHTML = qs.map(q => `<button type="button" data-q="${esc(q)}">${esc(q)}</button>`).join("")
        + (QA ? `<a class="ask-all" href="qa.html" target="_blank" rel="noopener">คำถามทั้งหมด</a>` : "");
      chipBox.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { unlock(); ask(b.dataset.q); });
    };
    drawChips();
    setInterval(drawChips, 4000);
    form.onsubmit = async e => {
      e.preventDefault();
      const input = form.querySelector("input");
      if (!input.value.trim()) return;
      const q = input.value;
      input.value = "";
      form.querySelector(".ask-msg").textContent = "";
      await ask(q, null, true);
    };
    btn = wrap.querySelector(".voice-btn");
    const panel = wrap.querySelector(".voice-panel"), more = wrap.querySelector(".voice-more");
    // the main button turns sound on or off; the small one next to it opens the settings
    // while it still says "tap the screen once", the tap only starts audio; it does not turn sound off
    let justUnlock = false;
    btn.onpointerdown = () => { justUnlock = cfg.on && !ready(); };
    btn.onclick = () => {
      if (justUnlock) { justUnlock = false; return; }
      cfg.on = !cfg.on; save(); applyOn(); syncInputs(); paintButton();
    };
    more.onclick = () => {
      panel.hidden = !panel.hidden; more.setAttribute("aria-expanded", String(!panel.hidden)); more.classList.toggle("on", !panel.hidden);
      // the panel hangs from the button's right edge: when that runs past the left of the screen, slide it right
      panel.style.right = "";
      if (!panel.hidden) {
        const left = panel.getBoundingClientRect().left;
        if (left < 8) panel.style.right = `${left - 8}px`;
      }
    };
    wrap.querySelectorAll("[data-k]").forEach(el => {
      const k = el.dataset.k;
      if (el.type === "checkbox") el.checked = !!cfg[k]; else el.value = cfg[k];
      el.oninput = () => {
        cfg[k] = el.type === "checkbox" ? el.checked : el.type === "range" ? +el.value : el.value; save(); paintButton();
        if (k === "on") applyOn();
        if (k === "name") window.tinyPalApplyName?.();
        if (k === "popup" && cfg.popup) askPopupPermission();
      };
    });
    const TRY = { done: "เว็บร้านกาแฟ เสร็จแล้ว!", wait: "เว็บร้านกาแฟ รอตอบอยู่นะ", stuck: "เว็บร้านกาแฟ ติดอยู่นาน รอตอบมา 35 นาที" };
    wrap.querySelectorAll("[data-try]").forEach(b => b.onclick = () => {
      unlock();
      const live = window.tinyPalLive, k = b.dataset.try;
      if (live) live.dataset.hold = String(Date.now() + 6000); // keep the sample line on screen
      setTimeout(() => speak(live, TRY[k], k, { force: true, signal: true }), 50);
      if (cfg.popup && k !== "done") setTimeout(() => popup("ลองป๊อปอัป", { key: "test", name: palName(), task: "" }, true), 300);
    });
    document.addEventListener("pointerdown", e => { if (!wrap.contains(e.target)) panel.hidden = true; });
    paintButton();
  }
  document.querySelectorAll("[data-voice]").forEach(mount);
})();
