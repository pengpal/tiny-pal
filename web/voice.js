// wordless voice: the character babbles one blip per syllable, the real words stay in the bubble
// load after tiny-pal.js; built with Web Audio only, nothing leaves the machine
(() => {
  const KEY = "tinyPal.voice";
  const DEFAULTS = { name: "", on: true, volume: 0.3, popup: false, breakEvery: 60, stopAt: "8h", autoFloat: false }; // breakEvery: minutes, 0 is off; stopAt: "8h" of AI work (TIRED_HOURS), a time such as "23:00", or empty for off; autoFloat: used by float.js
  let cfg = { ...DEFAULTS };
  // only the settings that still exist: values saved by older versions (quiet hours, say) are dropped
  const load = raw => { const o = JSON.parse(raw || "{}"); return Object.fromEntries(Object.keys(DEFAULTS).map(k => [k, o[k] ?? DEFAULTS[k]])); };
  try { cfg = load(localStorage.getItem(KEY)); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {} };

  // ---- sound ----
  let ctx = null;
  const unlock = () => {
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      ctx.onstatechange ??= () => paintButton();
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
    return Math.max(3, Math.min(18, Math.round(plain.length / tr(2.6, 3.2))));
  };
  // a short signal before the babble, one tune per event, so it is clear without looking
  // done: three bell notes going up · wait: a doorbell "ding-dong" twice · stuck: two low notes going down
  const CHIME = {
    done: [[1047, 0, .5], [1319, .11, .5], [1568, .22, .8]],
    wait: [[1319, 0, .35], [1047, .26, .5], [1319, .7, .35], [1047, .96, .6]],
    stuck: [[233, 0, .32], [175, .3, .55]],
    // the first notes of Jingle Bells, over when the present opens (OPENS in tiny-pal.js)
    bells: [[1319, 0, .3], [1319, .17, .3], [1319, .34, .5], [1319, .68, .3], [1319, .85, .3], [1568, 1.02, .6]],
    party: [[784, 0, .4], [1047, .1, .4], [1319, .2, .4], [1568, .3, .5], [2093, .42, .9], [1568, .62, .4], [2093, .74, 1.1]],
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

  let busyUntil = 0, outs = []; // outs: the last few things said, so that trying a sound can cut them short
  function speak(win, text, mood = "work", { signal = false, bubble = true } = {}) {
    if (!cfg.on || !text) return;
    if (!ready()) { // first tap of the page: the browser is still starting audio
      if (ctx) ctx.resume().then(() => { paintButton(); if (ready()) speak(win, text, mood, { signal, bubble }); }).catch(() => {});
      else paintButton(true);
      return;
    }
    const V = palVoice(), base = MOOD[mood] || MOOD.work, n = syllables(text);
    const m = { ...base, base: base.base * V.pitch, gap: base.gap * V.pace }; // each character has its own pitch and pace
    let t0 = Math.max(ctx.currentTime + .02, busyUntil);
    const out = ctx.createGain(); out.gain.value = cfg.volume * .35; out.connect(masterOut());
    outs = [...outs.slice(-2), out];
    if (signal) t0 += chime(signal === true ? mood : signal, t0, out);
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
    animate(win, text, n, m.gap, (t0 - ctx.currentTime) * 1000, bubble);
  }

  // mouth opens on every syllable, the bubble types along with the voice (not for chat answers: those are in the chat)
  function animate(win, text, n, gap, delayMs, bubble) {
    if (!win) return;
    const setTimeout = (window.tinyPalTimerHost || window).setTimeout; // the floating window's timers keep pace when this tab is hidden
    setTimeout(() => {
      const mouth = win.querySelector(".mouth"), txt = bubble && win.querySelector(".bubble .txt");
      const full = String(text), chars = [...full];
      if (txt) txt.textContent = "";
      const aside = bubble && win.dataset.say !== undefined && full !== win.dataset.say;
      if (bubble) { win.classList.toggle("aside", aside); clearTimeout(win._asideT); } // the "go reply" button belongs to the state line, not to this one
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
  let prev = null, prevClash = new Set();
  window.onLiveView = v => {
    const live = window.tinyPalLive;
    tabTitle(v);
    const now = new Map(v.sessions.map(s => [s.key, s]));
    if (v.away && v.away.id !== awaySeen) { awaySeen = v.away.id; newsAt = Date.now(); }
    if (prev === null) { // first look after opening: no burst of old news
      prev = now; prevClash = new Set((v.conflicts || []).map(c => c.path));
      morning(v, live);
      return;
    }
    const events = [];
    for (const s of v.sessions) {
      const was = prev.get(s.key);
      if (s.st === "waiting" && was?.st !== "waiting") { events.push([palVoice().waitSay(s.name, inLine(sayOf(s))), "wait", 0]); popup(sayOf(s), s); }
      else if (s.st === "done" && s.fresh && was?.st !== "done") { events.push([palVoice().done(s.name), "done", 1, s.pin ? "party" : true]); if (s.pin) window.tinyPalParty(); newsAt = Date.now(); }
      if (s.full && was && !was.full) { events.push([tr(`${s.name} ความจำใกล้เต็มแล้ว ใช้ไป ${s.atp}% สั่ง /compact ได้`, `${s.name} is nearly out of context, ${s.atp}% used. You can run /compact`), "wait", 0]); popup(tr(`ความจำใกล้เต็ม ${s.atp}%`, `Nearly out of context, ${s.atp}%`), s); }
      if (s.failed && !was?.failed) { events.push([`${s.name}${tr(" ", ": ")}${inLine(s.trouble)}`, "stuck", 0]); popup(s.trouble, s); }
      if (s.stuck && !was?.stuck) { events.push([tr(`${s.name} ติดอยู่นาน ${s.stuck}`, `${s.name} may be stuck: ${s.stuck}`), "stuck", 0]); popup(tr(`ติดอยู่นาน ${s.stuck}`, `May be stuck: ${s.stuck}`), s); }
    }
    for (const c of v.closed || []) if (prev.has(c.key) && !now.has(c.key)) events.push([tr(`${c.name} ปิดงานแล้ว`, `${c.name} is closed`), "done", 1]);
    for (const c of v.conflicts || []) if (!prevClash.has(c.path)) {
      events.push([tr(`${clashWho(c)} แก้ ${c.file} ชนกัน`, `${clashWho(c)} are both editing ${c.file}`.replace(/^(\d+ jobs) are both/, "$1 are")), "stuck", 0]);
      const s = now.get(c.keys[0]);
      if (s) popup(tr(`แก้ ${c.file} ชนกับงานอื่น`, `Editing ${c.file} at the same time as another job`), s);
    }
    prevClash = new Set((v.conflicts || []).map(c => c.path));
    prev = now;
    if (events.length) {
      events.sort((a, b) => a[2] - b[2]);
      events.slice(0, 2).forEach(([t, m, , signal = true]) => speak(live, t, m, { signal }));
      return;
    }
    if (newVersion(v) || welcomeBack(v) || specialDay(v)) return;
    if (late(live) || rest(live) || stretch(live)) return;
    morning(v, live); // again here: on the first look the audio may not have started yet
    diaryDone(live);
  };

  // a newer version is in, however it got here (the button, by itself, by hand): fireworks, once per browser
  const VERSION = "tinyPal.version", metBefore = !!window.tinyPalSaved?.met;
  const newer = (a, b) => { const n = v => (v.match(/\d+/g) || []).map(Number), [x, y] = [n(a), n(b)], i = x.findIndex((d, k) => d !== (y[k] || 0)); return i >= 0 && x[i] > (y[i] || 0); };
  function newVersion(v) {
    const now = v.update?.current;
    if (!now) return false;
    let was;
    try { was = localStorage.getItem(VERSION); } catch { return false; }
    if (!was && metBefore && now === "v0.1.6") was = "v0.1.5"; // versions before 0.1.6 left no note of themselves
    const keep = () => { try { localStorage.setItem(VERSION, now); } catch {} };
    if (!was || !newer(now, was)) { if (was !== now) keep(); return false; }
    if ((document.hidden && !window.tinyPalFloating) || !window.tinyPalCanWelcome()) return false; // on a later look
    keep();
    const n = now.replace(/^v/, "");
    sayInPlace(tr(`อัปเดตเป็น ${n} แล้ว ฉลองกันหน่อย!`, `Updated to ${n}. Let's celebrate!`), "done", "proud", "party");
    window.tinyPalParty();
    return true;
  }

  // someone is at the machine again after 10 minutes or more (presence.py): once, what the jobs did meanwhile.
  // Waits until this page is in view, and shows without sound too. Nothing happened: nothing to say
  const WELCOME_MS = 10000;
  let welcomeUntil = 0;
  function welcomeBack(v) {
    if (Date.now() < welcomeUntil) return true; // still on screen: other lines wait
    const a = v.away;
    if (!a || (document.hidden && !window.tinyPalFloating)) return false;
    const said = () => { try { return localStorage.getItem(KEY + ".away") === a.id; } catch { return welcomeBack.id === a.id; } };
    if (said() || welcomeBack.id === a.id) return false;
    // answered or carried on since: no longer waiting
    const still = (keys, is) => v.sessions.filter(s => keys.includes(s.key) && is(s));
    const waits = still(a.waiting, s => s.st === "waiting"), cut = still(a.failed, s => s.failed).length;
    if (!a.done && !waits.length && !cut) return false;
    if (!window.tinyPalCanWelcome()) return false; // the greeting, an answer or a job card is up: on a later look
    const ask = waits.every(s => s.wf !== "approval"), n = waits.length, calm = !n && !cut && !v.sessions.some(s => s.st === "waiting");
    const whole = t => t && t.replaceAll(" ", "\u00a0"); // a line break never parts a number from its word
    const text = tr(["ระหว่างที่ไม่อยู่", a.done && `เสร็จ ${a.done} งาน`, n && `${ask ? "รอตอบ" : "รอคน"} ${n} งาน`, cut && `หยุดกลางทาง ${cut} งาน`, calm && "ไม่มีงานรอตอบ"].filter(Boolean).map(whole).join(" "),
      `While you were away: ${[a.done && `${nOf(a.done, "job")} finished`, n && `${n} need${n > 1 ? "" : "s"} ${ask ? "a reply" : "you"}`, cut && `${cut} cut off`, calm && "none waiting"].filter(Boolean).map(whole).join(", ")}`);
    welcomeBack.id = a.id;
    try { localStorage.setItem(KEY + ".away", a.id); } catch {}
    sayInPlace(text, n ? "wait" : cut ? "stuck" : "done");
    return true;
  }
  // a line that takes the place of the status for a while, with or without sound
  function sayInPlace(text, mood, face, signal = false, after = 0) { // after: ms until the words come; the bubble is empty till then
    welcomeUntil = Date.now() + WELCOME_MS;
    (window.tinyPalTimerHost || window).setTimeout(() => { // after the paint this look belongs to
      if (!window.tinyPalWelcome(text, WELCOME_MS, face)) return;
      const win = window.tinyPalLive;
      const txt = after && win.querySelector(".bubble .txt");
      if (txt) txt.textContent = "";
      if (cfg.on && ready()) speak(win, text, mood, { signal }); else animate(win, text, syllables(text), MOOD[mood].gap, after, true);
    }, 0);
  }

  // Christmas, New Year (days in bodies.js), in the character's own words and with something to see: the first time the
  // page is seen that day, then when someone is back at the machine or a job is done, an hour apart at least, each time the
  // next line. A job that waits for a person is told first, for WAIT_FIRST_MS
  const WAIT_FIRST_MS = 12000, WISH_GAP_MS = 3600000, NEWS_MS = 120000;
  const WISH = { "12-25": ["gift", "bells"], "01-01": ["year", "party"] }; // what is seen and heard with it
  let waitTold = 0, newsAt = 0, awaySeen = null, wished = null; // newsAt: when a job was done or someone came back
  const wishes = id => { let n = null; try { n = JSON.parse(localStorage.getItem(KEY + ".day")); } catch {} return [n, wished].find(x => x?.id === id) || null; };
  function specialDay(v, why = "") { // why: "tap" on the character: only the words, as often as you like; "midnight": now, whatever was said before
    const d = new Date(), two = n => String(n).padStart(2, "0"), id = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, now = Date.now();
    const lines = palVoice().days[id.slice(5)];
    if (!lines) return false;
    if (document.hidden && !window.tinyPalFloating) { if (now - newsAt < NEWS_MS) newsAt = now; return false; } // the news keeps until the page is seen
    const note = wishes(id);
    if (!why && note && !(now - note.at >= WISH_GAP_MS && now - newsAt < NEWS_MS)) return false;
    if (!window.tinyPalCanWelcome()) return false; // something else is being said: on a later look
    if (!why && v.sessions.some(s => s.st === "waiting")) {
      waitTold ||= now;
      newsAt = newsAt && now; // still news after the wait
      if (now - waitTold < WAIT_FIRST_MS) return false;
    }
    const tap = why === "tap", n = note?.n || 0, [seen, heard] = tap ? [] : WISH[id.slice(5)] || [];
    if (!tap) waitTold = newsAt = 0;
    wished = { id, n: n + 1, at: tap && note ? note.at : now }; // a tap does not put off the next one that comes by itself
    try { localStorage.setItem(KEY + ".day", JSON.stringify(wished)); } catch {}
    sayInPlace(lines[n % lines.length], "done", "proud", heard, seen === "gift" ? 1400 : 0); // the words come as the present opens. A happy wish, also on a quiet morning when the mood is lonely
    if (seen) window.tinyPalScene(seen);
    if (seen === "year" && why !== "midnight") window.tinyPalParty(); // at midnight they are up already
    return true;
  }
  window.onNewYear = () => specialDay(null, "midnight");

  // first look of the day (from 05:00): how yesterday went, from the diary, and what is open now.
  // Like the rest nudge, it is marked as said only when the voice can speak.
  let morningBusy = false;
  async function morning(v, live) {
    if (!DIARY_ON || !cfg.on || !ready() || morningBusy) return;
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
    if (!DIARY_ON || !cfg.on || !ready() || !today || diaryBusy) return false;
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

  // once per run of work, after TIRED_HOURS by the clock since the last long rest: suggest stopping for the day.
  // Marked as said only when the voice can speak (sound on, audio started by a tap),
  // so it waits for that instead of being lost.
  function rest(live) {
    if (cfg.stopAt !== "8h" || !cfg.on || !ready() || !today) return false;
    const h = (today.since_rest || 0) / 3600;
    if (h < TIRED_HOURS) return false;
    const run = today.rest_start; // when this run of work began: midnight does not make it a new one
    try { if (localStorage.getItem(KEY + ".rest") === run) return false; localStorage.setItem(KEY + ".rest", run); } catch {}
    speak(live, tr(`AI ทำงานมา ${Math.floor(h)} ชั่วโมงแล้ว วันนี้พอแค่นี้ก่อนไหม ไปนอนหรือไปทำอย่างอื่นก่อน แล้วค่อยกลับมาทำต่อ`,
      `AI has worked for ${Math.floor(h)} hours. Shall we call it a day? Get some sleep or do something else, and come back to it later`), "sleep", { signal: true });
    markSit(); // one reminder at a time
    return true;
  }

  // the time to stop that was picked in the settings: say so when it comes, then once an hour, for 6 hours, only while
  // a person is still writing to the AI. Late at night the sound is often off, so this one also shows without it.
  const LATE_HOURS = 6;
  function lateNow(now = new Date()) {
    if (!cfg.stopAt.includes(":")) return null;
    const start = new Date(now);
    start.setHours(parseInt(cfg.stopAt, 10), 0, 0, 0);
    if (start > now) start.setDate(start.getDate() - 1);
    const hour = Math.floor((now - start) / 3600000);
    return hour < LATE_HOURS ? { id: `${start.toDateString()} ${cfg.stopAt} ${hour}` } : null;
  }
  function late(live) {
    const at = lateNow();
    if (!at || !today?.sit_start) return false;
    if (live?.classList.contains("aside")) return true; // the greeting or another line is still up: wait for it to end
    try { if (localStorage.getItem(KEY + ".late") === at.id) return true; localStorage.setItem(KEY + ".late", at.id); } catch { return true; }
    const clock = new Date().toTimeString().slice(0, 5);
    const text = tr(`ตอนนี้ ${clock} น. ถึงเวลาเลิกที่ตั้งไว้แล้ว จดเรื่องที่ค้างไว้ พักก่อนแล้วค่อยกลับมาทำต่อนะ`,
      `It's ${clock}, past the time you set to stop. Write down what is left, get some rest, and come back to it later`);
    if (cfg.on && ready()) speak(live, text, "sleep", { signal: true });
    else animate(live, text, syllables(text), MOOD.sleep.gap, 0, true);
    notify(tr("ถึงเวลาเลิกที่ตั้งไว้แล้ว", "Time to stop for the day"), tr("จดเรื่องที่ค้างไว้ แล้วค่อยกลับมาทำต่อ", "Write down what is left and come back to it later"), "tiny-pal-stop");
    return true;
  }
  window.tinyPalBreaks = { every: () => cfg.breakEvery || DEFAULTS.breakEvery, late: () => !!lateNow() }; // for the chat (qa.js)

  // each time a person has kept writing to the AI for this long without a 10 minute break: get up for a bit
  const sitTurns = () => cfg.breakEvery ? Math.floor((today?.sit || 0) / 60 / cfg.breakEvery) : 0;
  function markSit() {
    const now = `${today.sit_start} ${sitTurns()}`;
    try { if (localStorage.getItem(KEY + ".sit") === now) return false; localStorage.setItem(KEY + ".sit", now); } catch {}
    return true;
  }
  function stretch(live) {
    if (!cfg.on || !ready() || sitTurns() < 1 || !markSit()) return false;
    const mins = sitTurns() * cfg.breakEvery, h = mins / 60;
    speak(live, tr(`คุยกับ AI ต่อเนื่องมา ${h < 1 ? `${mins} นาที` : `${Math.floor(h)} ชั่วโมง${h % 1 ? "ครึ่ง" : ""}`}แล้ว ลุกยืดเส้นยืดสาย พักสายตาสัก 10 นาทีนะ`,
      `You have been writing to the AI for ${h < 1 ? `${mins} minutes` : nOf(h, "hour")}. Get up, stretch, and rest your eyes for 10 minutes`), "sleep", { signal: true });
    return true;
  }

  // ---- the tab says the most urgent thing in words; a popup when this page is not in view ----
  function clashWho(c) { return c.names.length > 2 ? tr(`${c.names.length} งาน`, `${c.names.length} jobs`) : c.names.join(tr(" กับ ", " and ")); }
  const unseen = new Set(); // jobs that finished while nobody could see this page
  const inView = () => !document.hidden || window.tinyPalFloating;
  function tabTitle(v) {
    const now = new Map(v.sessions.map(s => [s.key, s.st]));
    if (prev) for (const s of v.sessions) if (s.st === "done" && s.fresh && prev.get(s.key)?.st !== "done") unseen.add(s.key);
    for (const k of unseen) if (inView() || !["done", "sleeping"].includes(now.get(k))) unseen.delete(k);
    const waits = v.sessions.filter(s => s.st === "waiting").length, done = unseen.size;
    const look = v.sessions.filter(s => s.st !== "waiting" && (s.stuck || s.failed || s.full)).length + (v.conflicts || []).length;
    window.tinyPalTab(waits ? tr(`รอคน ${waits}`, `${waits} need${waits > 1 ? "" : "s"} you`) : look ? tr(`น่าไปดู ${look}`, `${look} need${look > 1 ? "" : "s"} a look`)
      : done ? tr(`เสร็จ ${done}`, `${done} done`) : "");
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && unseen.size) { unseen.clear(); window.tinyPalPoll(); } });
  function popup(what, s) {
    notify(`${s.name}${tr(" ", ": ")}${inLine(what)}`, s.task ? doing(s.task) : tr("กดเพื่อเปิดงาน", "Click to open the job"), s.key, () => goTo(s.key, () => {}));
  }
  function notify(title, body, tag, open) {
    if (!cfg.popup) return;
    if (!document.hidden && document.hasFocus()) return; // already looking at this page
    if ("Notification" in window && Notification.permission === "granted") {
      const n = new Notification(title, { body, tag, renotify: true, silent: true });
      n.onclick = () => { focus(); open?.(); n.close(); };
      return;
    }
    // the browser cannot show it: ask server.py to post a Mac notification instead (no click-through)
    fetch("/notify", { method: "POST", headers: { "Content-Type": "application/json", "X-Tiny-Pal": "1" }, body: JSON.stringify({ title, body }) }).catch(() => {});
  }
  function askPopupPermission() {
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  }

  window.onCharacterTap = win => {
    if (win === window.tinyPalLive && specialDay(null, "tap")) return; // on a special day a tap brings the next wish; while it is up, a tap says it aloud
    const text = win.querySelector(".bubble .txt")?.textContent;
    const mood = { wait: "wait", done: "done", sleep: "sleep", work: "work", trouble: "stuck" }[win.dataset.state] || "work";
    speak(win, text, mood);
  };

  window.onCharacterPet = (win, text) => { if (ready()) speak(win, text, "done", { bubble: false }); }; // the bubble is written by tiny-pal.js

  // ---- chat: press a question, the answer comes from the data already on this machine (qa.js) ----
  // The question shows at once, three dots move for a moment, then the answer types out along with the voice
  const log = []; // questions and answers since the page opened, oldest first; the one being answered also has step: "dots", or how much of parts shows
  const THINK = 550; // ms
  const letters = t => window.Intl?.Segmenter ? Array.from(new Intl.Segmenter(LANG, { granularity: "grapheme" }).segment(t), x => x.segment) : [...t]; // a Thai vowel stays on its letter
  let answering = null, answerT = 0;
  // the part still to come is there but unseen, so the bubble keeps its size while it types
  const answerHTML = x => x.step === "dots" ? `<span class="dots"><i></i><i></i><i></i></span>`
    : x.step === undefined ? esc(x.a) : `${esc(x.parts.slice(0, x.step).join(""))}<span class="to-come">${esc(x.parts.slice(x.step).join(""))}</span>`;
  function drawLog() {
    document.querySelectorAll(".chat-log").forEach(ul => {
      const was = ul.offsetHeight;
      const hello = `<li class="a">${tr("อยากรู้อะไร เลือกได้เลย", "What would you like to know?")}</li>`;
      ul.setAttribute("aria-busy", String(!!answering)); // a screen reader waits for the whole answer
      ul.innerHTML = hello + log.map(x => `<li class="q${x === answering && x.step === "dots" ? " new" : ""}">${esc(x.q)}</li><li class="a">${answerHTML(x)}</li>`).join("");
      const now = ul.offsetHeight;
      if (!reduce && was && now > was) ul.animate([{ height: `${was}px` }, { height: `${now}px` }], { duration: 180, easing: "ease-out" }); // the window grows with the talk, up from the questions
      ul.scrollTop = ul.scrollHeight;
    });
  }
  // show the whole answer now: it is typed out, or another question was pressed
  function finishAnswer() {
    clearTimeout(answerT);
    if (!answering) return;
    delete answering.step; answering = null; drawLog();
  }
  function typeAnswer(x, ms) {
    const from = performance.now();
    x.parts = letters(x.a); x.step = 0; drawLog();
    const tick = () => {
      x.step = Math.ceil(x.parts.length * Math.min(1, (performance.now() - from) / ms));
      if (x.step >= x.parts.length) return finishAnswer();
      document.querySelectorAll(".chat-log > li:last-child").forEach(li => { li.innerHTML = answerHTML(x); });
      answerT = setTimeout(tick, 33);
    };
    tick();
  }
  async function ask(item) {
    const win = window.tinyPalLive || document.querySelector(".win"), from = performance.now();
    unlock();
    finishAnswer();
    const x = { q: item.q, a: "" };
    log.push(x); if (log.length > 30) log.shift();
    if (!reduce) { answering = x; x.step = "dots"; drawLog(); }
    const [text, mood] = await window.tinyPalQA.answer(item);
    x.a = text;
    const say = () => speak(win, text, mood, { bubble: false }); // read in the chat; the bubble keeps telling about the jobs
    if (reduce) { drawLog(); return say(); }
    if (answering !== x) return drawLog(); // another question was pressed meanwhile: that one is spoken
    answerT = setTimeout(() => {
      say();
      typeAnswer(x, syllables(text) * (MOOD[mood] || MOOD.work).gap * palVoice().pace * 1000); // as long as the voice takes, also with the sound off
    }, Math.max(0, THINK - (performance.now() - from)));
  }

  // ---- settings: the speaker, and a small panel (name, volume, breaks, pop-up) wherever the page puts [data-voice] ----
  const lit = el => el.style.setProperty("--at", `${el.value * 100}%`); // the volume line is lit up to its handle
  function syncInputs() {
    document.querySelectorAll(".voice-panel [data-k]").forEach(el => {
      const k = el.dataset.k;
      if (el.type === "checkbox") el.checked = !!cfg[k]; else el.value = cfg[k];
      if (el.type === "range") lit(el);
    });
  }
  // another tab of tiny-pal changed the settings (sound off in the full screen, say): follow it here too
  addEventListener("storage", e => {
    if (e.key !== KEY) return;
    try { cfg = load(e.newValue); } catch { return; }
    applyOn(); syncInputs(); paintButton();
  });
  // the sound was turned on or off in another browser (bodies.js)
  window.onPalSound = on => { cfg.on = on; applyOn(); paintButton(); };
  // the name was changed in another browser (bodies.js)
  window.onPalName = name => { cfg.name = name; syncInputs(); window.tinyPalApplyName?.(); };
  // the break times were changed in another browser (bodies.js)
  window.onPalBreaks = b => { Object.assign(cfg, b); syncInputs(); };
  let btn = null;
  function paintButton(needTap = false) {
    if (!btn) return;
    const tip = !cfg.on ? tr("เสียงปิดอยู่ กดเพื่อเปิด", "Sound is off. Click to turn it on") : ready() ? tr("เสียงเปิดอยู่ กดเพื่อปิด", "Sound is on. Click to turn it off") : tr("เสียงจะมาหลังแตะหน้าเว็บหนึ่งครั้ง กดปุ่มนี้เพื่อปิดเสียง", "Sound starts after you click the page once. Click here to turn it off");
    // swap the icon only when it changes: replacing it mid-press (unlock runs on pointerdown) cancels the click
    const ic = cfg.on ? "sound" : "mute";
    if (btn.dataset.icon !== ic) { btn.innerHTML = icon(ic); btn.dataset.icon = ic; }
    btn.dataset.tip = tip; btn.setAttribute("aria-label", tip);
    btn.classList.toggle("need", cfg.on && !ready());
    btn.classList.toggle("off", !cfg.on);
    document.querySelectorAll(".voice-panel .vol").forEach(v => { // with the sound off the volume does nothing: say so
      v.querySelector("input").disabled = !cfg.on; v.querySelector("small").hidden = cfg.on;
    });
    btn.setAttribute("aria-pressed", String(cfg.on));
    if (needTap) btn.classList.add("nudge"), setTimeout(() => btn.classList.remove("nudge"), 1200);
  }
  window.tinyPalAutoFloat = () => cfg.autoFloat;
  // a still picture of the character this machine has, wherever the page puts .pal-face; follows a new pick
  function drawFaces() {
    document.querySelectorAll(".pal-face").forEach((el, i) => { el.innerHTML = palDraw("work", `face${i}`); });
  }
  addEventListener("tinypal:character", drawFaces);
  // the chat lives in a small window that a floating button opens and closes, one per page.
  // A page can mark where the button sits with data-chat (index.html: the corner of the middle area)
  function mountChat() {
    const slot = document.querySelector("[data-chat]"), dock = document.createElement("div");
    dock.className = slot ? "chat-dock in-slot" : "chat-dock";
    dock.innerHTML = `<section class="pal-chat" hidden aria-label="${tr("คุยกับ", "Chat with")} ${esc(palName())}">
        <header><span class="pal-face"></span><span>${tr("คุยกับ", "Chat with")} <span data-pal-name>${esc(palName())}</span></span></header>
        <ul class="chat-log" aria-live="polite" tabindex="0" aria-label="${tr("บทสนทนา", "Conversation")}"></ul>
        <div class="chat-tabs" role="group" aria-label="${tr("หมวดคำถาม", "Topics")}"></div>
        <div class="chat-picks" role="group" aria-label="${tr("เลือกคำถาม", "Pick a question")}"></div>
      </section>
      <button type="button" class="chat-fab" aria-expanded="false"></button>`;
    (slot || document.body).append(dock);
    const chat = dock.querySelector(".pal-chat"), fab = dock.querySelector(".chat-fab"), picks = dock.querySelector(".chat-picks"), tabs = dock.querySelector(".chat-tabs");
    // on the main page the chat shares the middle with the character: beside it when both fit, else over it
    const WIDE = 340, SLIM = 300, REST = 16 + 230; // the chat, the narrowest it gets to stay beside, and the gap with the narrowest the character is drawn at
    const room = slot?.parentElement;
    const noRoom = () => room.classList.contains("chat-over") || room.querySelector(".win")?.clientWidth < NARROW; // for a job card
    const place = () => {
      if (!room) return;
      const on = !chat.hidden, width = Math.min(WIDE, room.clientWidth - REST), fits = width >= SLIM;
      room.style.setProperty("--chat-w", `${fits ? width : WIDE}px`);
      room.classList.toggle("chatting", on);
      room.classList.toggle("chat-beside", on && fits);
      room.classList.toggle("chat-over", on && !fits);
      if (on && noRoom()) room.querySelector(".card.pop")?.remove(); // it would lie half under the chat
    };
    if (room) new ResizeObserver(place).observe(room);
    const showChat = on => {
      chat.hidden = !on;
      place();
      const tip = on ? tr("ปิดหน้าต่างคุย", "Close the chat") : `${tr("คุยกับ", "Chat with")} ${palName()}`;
      fab.innerHTML = icon(on ? "close" : "chat");
      fab.classList.toggle("on", on);
      fab.setAttribute("aria-expanded", String(on)); fab.setAttribute("aria-label", tip); fab.dataset.tip = tip;
      if (on) drawLog();
    };
    // a job was pressed and its card has no room next to the chat: the chat makes way (tiny-pal.js openCard)
    window.tinyPalCardRoom = win => { if (!chat.hidden && room?.contains(win) && noRoom()) showChat(false); };
    showChat(false);
    fab.onclick = () => showChat(chat.hidden);
    dock.addEventListener("keydown", e => { if (e.key === "Escape" && !chat.hidden) { e.stopPropagation(); showChat(false); fab.focus(); } });
    // topics in a row right above their questions; the first one holds what fits right now
    let view = "now", sig = "";
    const drawPicks = () => {
      const QA = window.tinyPalQA;
      const items = view === "now" ? QA.chips(6) : QA.LIST.filter(x => x.cat === view);
      const now = view + items.map(x => x.id).join();
      if (now === sig) return;
      sig = now;
      picks.replaceChildren(...items.map(x => {
        const b = document.createElement("button");
        b.type = "button"; b.textContent = x.q; b.onclick = () => ask(x);
        return b;
      }));
    };
    tabs.replaceChildren(...[["now", tr("แนะนำ", "For now")], ...window.tinyPalQA.CATS].map(([k, t]) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = t; b.setAttribute("aria-pressed", String(k === view));
      b.onclick = () => {
        view = k; drawPicks(); picks.scrollTop = 0;
        tabs.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      };
      return b;
    }));
    // follow what is going on, but never while pointed at or reached by keyboard, so none moves away under a press
    setInterval(() => { if (view === "now" && !picks.matches(":hover") && !picks.querySelector(":focus-visible")) drawPicks(); }, 4000);
  }
  function mount(host) {
    const wrap = document.createElement("div");
    wrap.className = "voice";
    wrap.innerHTML = `<button type="button" class="voice-btn ic-btn"></button><button type="button" class="voice-more ic-btn" aria-expanded="false" aria-label="${tr("ตั้งค่า", "Settings")}" data-tip="${tr("ตั้งค่า", "Settings")}">${icon("settings")}</button>
      <div class="voice-panel" hidden>
        <div class="set" role="group" aria-label="${tr("ตัวละคร", "Character")}"><h3>${tr("ตัวละคร", "Character")}</h3>
          <div class="pal-pick"><span class="pal-face"></span><span class="pal-who"></span><button type="button" class="pal-again">${tr("สุ่มตัวใหม่", "Pick another")}</button></div>
          <label><span>${tr("ชื่อ", "Name")}</span><input type="text" data-k="name" maxlength="16" placeholder="${tr("เช่น โมจิ", "Such as Mochi")}" aria-label="${tr("ตั้งชื่อตัวละคร", "Name the character")}"></label>
        </div>
        <div class="set" role="group" aria-label="${tr("การเตือน", "Alerts")}"><h3>${tr("การเตือน", "Alerts")}</h3>
          <label><span>${tr("ความดัง", "Volume")}</span><span class="vol"><input type="range" min="0" max="1" step=".05" data-k="volume"><small hidden>${tr("ปิดเสียงอยู่", "Sound is off")}</small></span></label>
          <label><span>${tr("ป๊อปอัป", "Pop-ups")}</span><span class="tick"><input type="checkbox" data-k="popup"> ${tr("เมื่อมีเรื่องต้องไปดู", "When you're needed")}</span></label>
          <label><span>${tr("ชวนพักทุก", "Suggest breaks")}</span><select data-k="breakEvery">${[[30, "30 นาที", "Every 30 min"], [60, "1 ชั่วโมง", "Every hour"], [90, "1 ชั่วโมงครึ่ง", "Every 1.5 hours"], [120, "2 ชั่วโมง", "Every 2 hours"], [0, "ปิด", "Off"]].map(([v, th, en]) => `<option value="${v}">${tr(th, en)}</option>`).join("")}</select></label>
          <label><span>${tr("ชวนเลิกงาน", "Suggest stopping")}</span><select data-k="stopAt"><option value="8h">${tr(`AI ทำงานครบ ${TIRED_HOURS} ชม.`, `${TIRED_HOURS} h of AI work`)}</option>${Array.from({ length: 24 }, (_, i) => `${String((i + 17) % 24).padStart(2, "0")}:00`).map(t => `<option value="${t}">${t}${tr(" น.", "")}</option>`).join("")}<option value="">${tr("ปิด", "Off")}</option></select></label>
        </div>
        <div class="set" role="group" aria-label="${tr("ทั่วไป", "General")}"><h3>${tr("ทั่วไป", "General")}</h3>
          <div class="row"><span>${tr("ภาษา", "Language")}</span><div class="pal-lang" role="group" aria-label="ภาษา Language"><button type="button" data-lang="th" lang="th">ไทย</button><button type="button" data-lang="en" lang="en">English</button></div></div>
          ${"documentPictureInPicture" in window ? `<label><span>${tr("ลอยเอง", "Auto-float")}</span><span class="tick"><input type="checkbox" data-k="autoFloat"> ${tr("เมื่อคลิกที่ว่างในหน้าหลัก", "On your first click")}</span></label>` : ""}
          <label><span>${tr("อัปเดต", "Updates")}</span><span class="upd"><select data-update-mode>${[["manual", "กดเอง", "When I click"], ["auto", "อัตโนมัติ", "Automatic"], ["off", "ไม่เช็ก", "Never check"]].map(([v, th, en]) => `<option value="${v}">${tr(th, en)}</option>`).join("")}</select><small role="status" hidden>${tr("บันทึกไม่ได้ ดู config.json", "Not saved. Check config.json")}</small><small class="ver" hidden></small></span></label>
        </div>
      </div>`;
    host.append(wrap);
    if (window.tinyPalQA && !document.querySelector(".chat-dock")) mountChat();
    btn = wrap.querySelector(".voice-btn");
    // every press counts, also the first one on the page, before the browser has started audio
    btn.onclick = () => {
      cfg.on = !cfg.on; save(); applyOn(); syncInputs(); paintButton();
      window.tinyPalBodies?.save({ sound: cfg.on });
    };
    // let go of the volume: one short sound at that level, so it is not set by guessing
    let volT; // the arrow keys report every step: wait for the last one
    wrap.querySelector("[data-k=volume]").onchange = () => { clearTimeout(volT); volT = setTimeout(() => speak(window.tinyPalLive, tr("ดังเท่านี้", "This loud"), "done"), 200); };
    const panel = wrap.querySelector(".voice-panel"), more = wrap.querySelector(".voice-more");
    const showPanel = on => {
      panel.hidden = !on; more.setAttribute("aria-expanded", String(on)); more.classList.toggle("on", on);
      // the panel hangs from the button's right edge: when that runs past the left of the screen, slide it right
      panel.style.right = "";
      const left = on ? panel.getBoundingClientRect().left : 8;
      if (left < 8) panel.style.right = `${left - 8}px`;
    };
    more.onclick = () => showPanel(panel.hidden);
    // which character this browser got, and a button to get another (bodies.js)
    const B = window.tinyPalBodies, pick = wrap.querySelector(".pal-pick");
    const paintWho = () => { const c = B.mine(); pick.querySelector(".pal-who").innerHTML = `<b>${esc(c.name)}</b> ${esc(c.kind)}<small>${esc(c.trait)}</small>`; };
    if (B) {
      paintWho();
      addEventListener("tinypal:character", paintWho);
      pick.querySelector(".pal-again").onclick = () => { B.pickAgain(); window.palRedraw?.(); };
    } else pick.hidden = true;
    // the language is kept by the server, so every page and browser follows; the page loads again to change it
    wrap.querySelectorAll("[data-lang]").forEach(b => {
      b.setAttribute("aria-pressed", String(b.dataset.lang === LANG));
      b.onclick = () => { if (b.dataset.lang !== LANG) B?.setLang(b.dataset.lang); };
    });
    // how to update lives in config.json on the server: the page shows that value and changes it there
    const upd = wrap.querySelector("[data-update-mode]"), updBad = wrap.querySelector(".upd small");
    let mode = window.tinyPalUpdate || "manual", sending = 0;
    upd.value = mode;
    // the version in use. "Up to date" only after GitHub answered: with checks off, or offline, it is not known
    const ver = wrap.querySelector(".ver"), num = v => String(v).replace(/^v/, "");
    const paintVer = u => {
      const now = u.current ? tr(`รุ่นที่ใช้อยู่ ${num(u.current)}`, `Version ${num(u.current)}`) : tr("ไม่ทราบเลขรุ่น", "Version unknown");
      const more = u.mode === "off" ? "" : u.available && u.latest ? tr(`มีรุ่นใหม่ ${num(u.latest)}`, `${num(u.latest)} is out`) : u.current && u.latest && !u.note ? tr("ล่าสุดแล้ว", "up to date") : "";
      const t = now + (more && ` · ${more}`);
      if (ver.textContent !== t) ver.textContent = t;
      ver.hidden = false;
    };
    window.onPalUpdate = u => { if (!u) return; paintVer(u); const m = u.mode; if (m && !sending && Date.now() > quiet && m !== mode) { mode = m; upd.value = m; updBad.hidden = true; } };
    let quiet = 0; // an answer that left the server before the change must not undo it
    upd.onchange = async () => {
      sending++;
      let d = null;
      try { d = await (await fetch("/update", { method: "POST", headers: { "Content-Type": "application/json", "X-Tiny-Pal": "1" }, body: JSON.stringify({ mode: upd.value }) })).json(); } catch {}
      sending--; quiet = Date.now() + 5000;
      if (d?.mode) mode = d.mode;
      updBad.hidden = !!d?.ok;
      if (!sending) upd.value = mode;
    };
    wrap.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { e.stopPropagation(); showPanel(false); more.focus(); } });
    document.addEventListener("pointerdown", e => { if (!wrap.contains(e.target)) showPanel(false); });
    wrap.querySelectorAll("[data-k]").forEach(el => {
      const k = el.dataset.k;
      if (el.type === "checkbox") el.checked = !!cfg[k]; else el.value = cfg[k];
      el.oninput = () => {
        cfg[k] = el.type === "checkbox" ? el.checked : typeof DEFAULTS[k] === "number" ? +el.value : el.value; save(); paintButton();
        if (el.type === "checkbox") syncInputs();
        if (el.type === "range") lit(el);
        if (k === "name") { window.tinyPalApplyName?.(); window.tinyPalBodies?.save({ name: cfg.name }); }
        if (k === "breakEvery" || k === "stopAt") window.tinyPalBodies?.save({ [k]: cfg[k] });
        if (k === "popup" && cfg.popup) askPopupPermission();
      };
    });
    syncInputs();
    paintButton();
  }
  document.querySelectorAll("[data-voice]").forEach(mount);
  // buttons that play the sound of an event (guide.html); each press cuts the one before
  const TRY = { done: tr("เว็บร้านกาแฟ เสร็จแล้ว", "Café site is done"), wait: tr("เว็บร้านกาแฟ รอตอบอยู่", "Café site needs a reply"), stuck: tr("เว็บร้านกาแฟ ติดอยู่นาน", "Café site may be stuck") };
  document.querySelectorAll("[data-try-sound]").forEach(b => b.onclick = () => {
    const note = b.parentElement.querySelector(".try-note");
    if (note) note.textContent = !cfg.on ? tr("เสียงปิดอยู่ กดปุ่มลำโพงด้านบนเพื่อเปิด", "Sound is off. Turn it on with the speaker button at the top") : cfg.volume ? "" : tr("ความดังอยู่ที่ศูนย์ ปรับได้ในตั้งค่า", "The volume is at zero. Change it in the settings");
    outs.forEach(o => o.gain.value = 0); busyUntil = 0;
    speak(null, TRY[b.dataset.trySound], b.dataset.trySound, { signal: true });
  });
  drawFaces();
})();
