// qa.js: every prepared question P.A.L. answers on this machine, with no AI and no tokens.
// Used by the chat (voice.js).
// Needs lang.js and tiny-pal.js first (tr, nOf, sinceRest, taskText, taskOf, stuckText, failedText, kTok, moodOf, TIRED_HOURS, liveDetail, today).
const QA = (() => {
  const mins = sec => { const m = Math.round((sec || 0) / 60); return m >= 60 ? tr(`${Math.floor(m / 60)} ชั่วโมง${m % 60 ? ` ${m % 60} นาที` : ""}`, `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`)
    : `${Math.max(1, m)} ${tr("นาที", "min")}`; };
  const join = (a, max = 3) => a.length <= max ? a.join(tr(" ", ", ")) : `${a.slice(0, max).join(tr(" ", ", "))} ${tr(`และอีก ${a.length - max} งาน`, `and ${a.length - max} more`)}`;
  const modelName = m => {
    const x = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-|$)/.exec(m || "");
    return x ? `${x[1][0].toUpperCase()}${x[1].slice(1)} ${x[2]}${x[3] ? `.${x[3]}` : ""}` : (m || tr("ไม่ทราบรุ่น", "an unknown model"));
  };
  const getJSON = async u => (await fetch(u, { cache: "no-store" })).json();

  // what the answers read: on a page with the character it is the data already polled; elsewhere it is fetched once
  async function ctx() {
    let jobs = typeof liveDetail !== "undefined" && liveDetail.size ? [...liveDetail.values()] : null;
    let conflicts = window.tinyPalConflicts;
    if (!jobs) {
      const st = await getJSON(`/api/status?web=${window.tinyPalWeb || ""}`);
      jobs = (st.people || []).map(p => {
        return { key: p.key, name: p.name, st: p.state, wf: p.waiting_for || null, age: p.age, task: taskOf(p),
          stuck: stuckText(p.stuck), failed: failedText(p.failed), full: !!p.context_full, atp: p.compact_pct || 0, tok: p.tokens || 0, at: p.compact_at || 0,
          subs: p.subs || 0, model: p.model || "" };
      });
      conflicts = st.conflicts || [];
    }
    let day = typeof today !== "undefined" && today ? today : typeof readingDay !== "undefined" && readingDay ? null : await getJSON("/api/today").catch(() => null);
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
  const waits = c => by(c, "waiting").sort((a, b) => b.age - a.age); // the longest wait first
  const hours = c => (c.today?.wall ?? c.today?.active ?? 0) / 3600;
  const run = c => (c.today?.since_rest || 0) / 3600; // since the last long rest, may begin before midnight
  const sitMax = () => (window.tinyPalBreaks?.every() || 60) * 60, late = () => !!window.tinyPalBreaks?.late(); // the break times in the settings
  const tired = typeof TIRED_HOURS !== "undefined" ? TIRED_HOURS : 8;
  const doingOf = j => j.task ? (typeof taskText === "function" ? taskText(j.task) : j.task) : "";
  const ago = j => j.age ? tr(`มา ${mins(j.age)}`, ` for ${mins(j.age)}`) : "";
  const NONE_TODAY = [tr("วันนี้ยังไม่มีงาน", "No jobs yet today"), "sleep"];

  const CATS = [["jobs", tr("งาน", "Jobs")], ["today", tr("วันนี้", "Today")], ["claude", "Claude"], ["howto", tr("วิธีใช้", "How to")], ["pal", "P.A.L."]];

  // q: the question as shown · pri: how much it fits right now (0 = only in the list) · a: the answer
  const LIST = [
    // ---- jobs now ----
    { cat: "jobs", q: tr("ตอนนี้ทำอะไรอยู่", "What's going on now?"), pri: () => 5,
      a: c => {
        if (!c.jobs.length) return [tr("ตอนนี้ไม่มีงานเปิดอยู่", "No jobs are open right now"), "sleep"];
        const w = by(c, "working"), wt = waits(c);
        const lines = w.slice(0, 3).map(j => doingOf(j) ? `${j.name}${tr(" ", ": ")}${doingOf(j)}` : tr(`${j.name} กำลังทำ`, `${j.name} is working`));
        const rest = [w.length > 3 && tr(`กำลังทำอีก ${w.length - 3} งาน`, `${w.length - 3} more working`), wt.length && tr(`รออยู่ ${wt.length} งาน`, `${wt.length} waiting`), tr(`พัก ${by(c, "sleeping").length} งาน`, `${by(c, "sleeping").length} resting`)].filter(Boolean);
        return [w.length ? tr(`${lines.join(" · ")} ${rest.join(" ")}`, `${lines.join(" · ")}. Also ${rest.join(", ")}`) : tr(`ไม่มีงานกำลังทำ ${rest.join(" ")}`, `Nothing is working, ${rest.join(", ")}`), wt.length ? "wait" : w.length ? "work" : "sleep"];
      } },
    { cat: "jobs", q: tr("ใครรออยู่", "Which jobs are waiting?"), pri: c => waits(c).length ? 9 : 3,
      a: c => {
        const w = waits(c);
        if (!w.length) return [tr("ไม่มีงานรอตอบหรือรอกดอนุญาต", "No job needs a reply or permission"), "done"];
        return [w.slice(0, 3).map(j => tr(`${j.name} ${j.wf === "approval" ? "รอกดอนุญาต" : "รอตอบ"}${ago(j)}`, `${j.name} has needed ${j.wf === "approval" ? "permission" : "a reply"}${ago(j)}`)).join(" · ") + (w.length > 3 ? tr(` และอีก ${w.length - 3} งาน`, ` and ${w.length - 3} more`) : ""), "wait"];
      } },
    { cat: "jobs", q: tr("ควรไปดูงานไหนก่อน", "Where should I look first?"),
      pri: c => waits(c).length || c.jobs.some(j => j.stuck || j.failed || j.full) || c.conflicts.length ? 8 : 0,
      a: c => {
        const w = waits(c), ok = w.filter(j => j.wf === "approval"), qa = w.filter(j => j.wf !== "approval");
        const cut = c.jobs.filter(j => j.failed), st = c.jobs.filter(j => j.stuck), full = c.jobs.filter(j => j.full), cs = c.conflicts;
        const clash = x => x.names.length > 2 ? tr(`${x.names.length} งาน`, `${x.names.length} jobs`) : x.names.join(tr(" กับ ", " and "));
        const pick = ok[0] ? tr(`${ok[0].name} ก่อน รอกดอนุญาต${ago(ok[0])} เปิดงานแล้วกดอนุญาต งานจะเดินต่อทันที`, `${ok[0].name} first. It has needed permission${ago(ok[0])}. Open it and allow the step, and it goes on right away`)
          : qa[0] ? tr(`${qa[0].name} ก่อน รอตอบ${ago(qa[0])} เปิดงานแล้วตอบคำถามที่ค้างไว้`, `${qa[0].name} first. It has needed a reply${ago(qa[0])}. Open it and answer its question`)
          : cut[0] ? tr(`${cut[0].name} ก่อน หยุดกลางทาง ${cut[0].failed} เปิดงานแล้วสั่งให้ทำต่อ`, `${cut[0].name} first. It was cut off (${cut[0].failed}). Open it and tell it to go on`)
          : st[0] ? tr(`${st[0].name} ก่อน ติดอยู่นาน ${st[0].stuck} เปิดงานดู ถ้าไม่ขยับกด Esc แล้วสั่งใหม่`, `${st[0].name} first. ${st[0].stuck}. Open it, and if nothing moves press Esc and ask again`)
          : cs[0] ? tr(`${clash(cs[0])} ก่อน แก้ ${cs[0].file} ชนกัน ให้งานหนึ่งเสร็จก่อน หรือบอกอีกงานให้เว้นไฟล์นั้นไว้`, `${clash(cs[0])} first. They are editing ${cs[0].file} at the same time. Let one finish, or tell the other to leave that file alone`)
          : full[0] ? tr(`${full[0].name} ก่อน ความจำ ${full[0].atp}% พิมพ์ /compact ในงานนั้น`, `${full[0].name} first. Its context is ${full[0].atp}% used. Type /compact in it`)
          : "";
        const more = ok.length + qa.length + cut.length + st.length + cs.length + full.length - 1;
        return pick ? [tr(`ไปดู ${pick}${more > 0 ? ` ยังมีอีก ${more} เรื่องรออยู่` : ""}`, `See ${pick}${more > 0 ? `. ${more} more ${more > 1 ? "things" : "thing"} after that` : ""}`), ok[0] || qa[0] ? "wait" : "stuck"] : [tr("ตอนนี้ไม่มีงานไหนต้องไปดู ทุกงานเดินเองได้", "Nothing needs you right now. Every job can go on by itself"), "done"];
      } },
    { cat: "jobs", q: tr("มีงานติดอยู่นานไหม", "Is anything stuck?"), pri: c => c.jobs.some(j => j.stuck) ? 6 : 0,
      a: c => { const st = c.jobs.filter(j => j.stuck); return st.length ? [tr(`ติดอยู่นาน ${st.length} งาน ${join(st.map(j => `${j.name} ${j.stuck}`), 2)}`, `${nOf(st.length, "job")} may be stuck. ${join(st.map(j => `${j.name}: ${j.stuck}`), 2)}`), "stuck"] : [tr("ไม่มีงานติดอยู่นาน", "No job is stuck"), "done"]; } },
    { cat: "jobs", q: tr("มีงานหยุดกลางทางไหม", "Was anything cut off?"), pri: c => c.jobs.some(j => j.failed) ? 7 : 0,
      a: c => { const f = c.jobs.filter(j => j.failed); return f.length ? [tr(`หยุดกลางทาง ${f.length} งาน ${join(f.map(j => `${j.name} ${j.failed}`), 2)}`, `${nOf(f.length, "job")} cut off. ${join(f.map(j => `${j.name}: ${j.failed}`), 2)}`), "stuck"] : [tr("ไม่มีงานหยุดกลางทาง", "No job was cut off"), "done"]; } },
    { cat: "jobs", q: tr("มีงานชนกันไหม", "Are any jobs clashing?"), pri: () => 0,
      a: c => c.conflicts.length ? [tr(`มี ${c.conflicts.length} ไฟล์ที่แก้ชนกัน ${join(c.conflicts.map(x => `${x.file} (${x.names.join(" กับ ")})`), 2)}`, `Jobs clash on ${nOf(c.conflicts.length, "file")}: ${join(c.conflicts.map(x => `${x.file} (${x.names.join(" and ")})`), 2)}`), "stuck"] : [tr("ไม่มีงานแก้ไฟล์ชนกัน", "No jobs are editing the same file"), "done"] },
    { cat: "jobs", q: tr("งานไหนใช้ความจำเยอะสุด", "Which job uses the most context?"), pri: c => c.jobs.some(j => j.full) ? 6 : 0,
      a: c => {
        const t = [...c.jobs].filter(j => j.atp).sort((a, b) => b.atp - a.atp);
        if (!t.length) return [tr("ยังไม่รู้ว่างานไหนใช้ความจำเท่าไร", "I don't know how much context each job uses yet"), "sleep"];
        const one = j => `${j.name} ${j.atp}%${j.tok && j.at ? tr(` (${kTok(j.tok)} จาก ${kTok(j.at)} ที่จะย่อเอง)`, ` (${kTok(j.tok)} of the ${kTok(j.at)} where it compacts by itself)`) : ""}`;
        return [tr(`ใช้เยอะสุดคือ ${one(t[0])}${t[1] ? ` รองลงมา ${one(t[1])}` : ""}${t[0].full ? " ใกล้เต็มแล้ว พิมพ์ /compact ได้" : ""}`, `The most is ${one(t[0])}${t[1] ? `, then ${one(t[1])}` : ""}${t[0].full ? ". It is nearly full, so you can type /compact" : ""}`), t[0].full ? "wait" : "done"];
      } },
    { cat: "jobs", q: tr("งานไหนใช้ตัวช่วยอยู่", "Which jobs have helpers?"), pri: c => c.jobs.some(j => j.subs) ? 4 : 0,
      a: c => { const h = c.jobs.filter(j => j.subs); return h.length ? [tr(`มีตัวช่วย ${h.reduce((n, j) => n + j.subs, 0)} ตัว อยู่กับ ${join(h.map(j => j.name))}`, `${nOf(h.reduce((n, j) => n + j.subs, 0), "helper")}, with ${join(h.map(j => j.name))}`), "work"] : [tr("ตอนนี้ไม่มีตัวช่วย", "No helpers right now"), "sleep"]; } },
    { cat: "jobs", q: tr("งานไหนเงียบไปนาน", "Which jobs have been quiet?"), pri: () => 0,
      a: c => {
        const s = by(c, "sleeping").sort((a, b) => b.age - a.age);
        return s.length ? [tr(`พักอยู่ ${s.length} งาน นานสุดคือ ${join(s.map(j => `${j.name} ${mins(j.age)}`), 3)}`, `${s.length} resting. The longest: ${join(s.map(j => `${j.name} ${mins(j.age)}`), 3)}`), "sleep"] : [tr("ไม่มีงานพักอยู่ ทุกงานกำลังทำหรือรออยู่", "No job is resting. They are all working or waiting"), "work"];
      } },
    { cat: "jobs", q: tr("งานไหนเสร็จล่าสุด", "Which job stopped last?"), pri: () => 0,
      a: c => {
        const d = c.jobs.filter(j => j.st === "done" || j.st === "sleeping").sort((a, b) => a.age - b.age)[0];
        return d ? [tr(`${d.name} หยุดล่าสุด เมื่อ ${mins(d.age)}ก่อน`, `${d.name} stopped last, ${mins(d.age)} ago`), "done"] : [tr("ยังไม่มีงานไหนหยุด ทุกงานยังทำอยู่", "No job has stopped. They are all still going"), "work"];
      } },
    { cat: "jobs", q: tr("ตอนนี้งานเร่งไหม", "Is it busy right now?"), pri: () => 0,
      a: c => {
        if (!c.pace) return [tr("ต้องเปิดหน้านี้ค้างไว้สักครู่ถึงจะรู้ว่าใช้เครื่องมือกี่ครั้งต่อนาที", "Keep this page open for a moment, so I can count the tool calls per minute"), "sleep"];
        const r = c.pace.rate;
        return [tr(`นาทีล่าสุด AI ใช้เครื่องมือ ${r} ครั้ง ${r >= 30 ? "เร่งมาก" : r >= 10 ? "กำลังขยัน" : r ? "เดินสบาย ๆ" : "ยังไม่ขยับ"}`, `${nOf(r, "tool call")} in the last minute. ${r >= 30 ? "Very busy" : r >= 10 ? "Working hard" : r ? "An easy pace" : "Nothing is moving"}`), r ? "work" : "sleep"];
      } },

    // ---- today ----
    { cat: "today", q: tr("วันนี้ทำไปเท่าไร", "How much got done today?"), pri: () => 4,
      a: c => {
        const d = c.today; if (!d) return typeof readingDay !== "undefined" && readingDay && !readingDay.failed ? [tr("กำลังอ่าน log ของวันนี้อยู่ อีกสักครู่ถามใหม่นะ", "I'm still reading today's logs. Ask me again in a moment"), "work"] : [tr("ตอนนี้ดึงข้อมูลวันนี้ไม่ได้ อีกสักครู่ลองใหม่", "I can't get today's numbers right now. Try again in a moment"), "stuck"];
        if (!d.sessions?.length) return NONE_TODAY;
        return [tr(`วันนี้ AI ทำงาน ${mins(d.wall ?? d.active)} ${d.carried ? "ต่อจากเมื่อคืน" : `ตั้งแต่ ${d.first}`} มี ${d.sessions.length} งาน ใช้เครื่องมือ ${d.tools} ครั้ง ชั่วโมงที่ผ่านมาเสร็จ ${d.done_hour || 0} รอบ`, `AI has worked ${mins(d.wall ?? d.active)} today, ${d.carried ? "going on from last night" : `since ${d.first}`}. ${nOf(d.sessions.length, "job")}, ${nOf(d.tools, "tool call")}, ${nOf(d.done_hour || 0, "request")} finished in the past hour`), "done"];
      } },
    { cat: "today", q: tr("สรุปวันนี้ให้หน่อย", "Sum up today"), pri: () => new Date().getHours() >= 17 ? 6 : 2,
      a: c => {
        const d = c.today; if (!d?.sessions?.length) return NONE_TODAY;
        const top = [...d.places].sort((a, b) => b.active - a.active).slice(0, 3).map(p => `${p.place} ${mins(p.active)}`);
        return [tr(`${d.carried ? "วันนี้ทำต่อจากเมื่อคืน" : `วันนี้เริ่ม ${d.first}`} AI ทำงานรวม ${mins(d.wall ?? d.active)} มี ${d.sessions.length} งาน นานสุดคือ ${top.join(" ")} ใช้เครื่องมือ ${d.tools} ครั้ง${c.mood ? ` ตอนนี้${c.mood.name}` : ""}`, `${d.carried ? "Today went on from last night" : `Today started at ${d.first}`}. AI worked ${mins(d.wall ?? d.active)} on ${nOf(d.sessions.length, "job")}, with ${nOf(d.tools, "tool call")}. Most time: ${top.join(", ")}${c.mood ? `. I'm feeling ${inLine(c.mood.name)}` : ""}`), "done"];
      } },
    { cat: "today", q: tr("งานไหนทำนานสุด", "Which project took longest?"), pri: () => 2,
      a: c => {
        const top = [...(c.today?.places || [])].sort((a, b) => b.active - a.active);
        return top[0] ? [tr(`วันนี้ ${top[0].place} ทำนานสุด ${mins(top[0].active)}${top[1] ? ` รองลงมาคือ ${top[1].place} ${mins(top[1].active)}` : ""}`, `${top[0].place} took longest today, ${mins(top[0].active)}${top[1] ? `, then ${top[1].place}, ${mins(top[1].active)}` : ""}`), "done"] : NONE_TODAY;
      } },
    // from the diary, which comes back in a later release
    ...(DIARY_ON ? [
    { cat: "today", q: "เมื่อวานทำไปเท่าไร", pri: () => new Date().getHours() < 11 ? 2 : 0,
      a: async () => {
        const d = (await (await fetch("/api/diary?days=2")).json()).days[1];
        return [`${window.tinyPalDiary.brief(d)} อ่านเต็ม ๆ ได้ที่หน้าไดอารี่`, d?.sessions ? "done" : "sleep"];
      } },
    ] : []),
    { cat: "today", q: tr("วันนี้เริ่มงานกี่โมง", "When did work start today?"), pri: () => 0,
      // work that ran past midnight starts today at 00:00: say it went on from last night instead
      a: c => c.today?.first ? [tr(`${c.today.carried ? "วันนี้ทำต่อจากเมื่อคืน งานลากข้ามเที่ยงคืนมา" : `วันนี้งานแรกเริ่ม ${c.today.first}`}${c.today.idle != null ? ` งานขยับล่าสุดเมื่อ ${mins(c.today.idle)}ก่อน` : ""}`, `${c.today.carried ? "Work went on past midnight from last night" : `The first job today started at ${c.today.first}`}${c.today.idle != null ? `. The last move was ${mins(c.today.idle)} ago` : ""}`), "done"] : NONE_TODAY },
    { cat: "today", q: tr("ควรพักไหม", "Should I take a break?"), pri: c => late() || run(c) >= tired || (c.today?.sit || 0) >= sitMax() ? 6 : 0,
      a: c => {
        const h = run(c);
        return late() ? [tr("ควรพักนะ ถึงเวลาเลิกที่ตั้งไว้แล้ว จดเรื่องที่ค้างไว้ก่อน แล้วค่อยกลับมาทำต่อ", "Yes. It's past the time you set to stop. Write down what is left and come back to it later"), "sleep"]
          : h >= tired ? [tr(`ควรพักนะ AI ทำงานมา ${mins(h * 3600)}${sinceRest(c.today)} เกิน ${tired} ชั่วโมงแล้ว ไปนอนหรือไปทำอย่างอื่นก่อน แล้วค่อยกลับมาทำต่อ`, `Yes. AI has worked for ${mins(h * 3600)}${sinceRest(c.today)}, past the ${tired}-hour mark. Get some sleep or do something else, and come back to it later`), "sleep"]
          : (c.today?.sit || 0) >= sitMax() ? [tr(`ควรลุกพักสัก 10 นาที คุยกับ AI ต่อเนื่องมา ${mins(c.today.sit)}แล้ว`, `Take 10 minutes. You have been writing to the AI for ${mins(c.today.sit)}`), "sleep"]
          : [tr(`ยังไหว AI ทำงานมา ${mins(h * 3600)}${sinceRest(c.today)} จากเกณฑ์ ${tired} ชั่วโมง แต่ถ้านั่งนานแล้วก็ลุกเดินสักหน่อยได้`, `Not yet. AI has worked for ${mins(h * 3600)}${sinceRest(c.today)}. The mark is ${tired} hours. If you have been sitting for long, a short walk is still nice`), "done"];
      } },
    { cat: "today", q: tr("ทำไมหน้าเป็นแบบนี้", "Why that face?"),
      pri: c => c.mood && c.mood.key !== "calm" ? 5 : 0,
      a: c => c.mood ? [tr(`ตอนนี้${c.mood.name} เพราะ${c.mood.why}`, `I'm feeling ${inLine(c.mood.name)} right now. ${c.mood.why}`), "work"] : [tr("ยังไม่รู้ข้อมูลวันนี้ รอแป๊บแล้วถามใหม่นะ", "I don't have today's numbers yet. Ask me again in a moment"), "sleep"] },

    // ---- Claude ----
    { cat: "claude", q: tr("แต่ละงานใช้รุ่นอะไร", "Which model is each job on?"), pri: () => 0,
      a: c => {
        const n = {}; c.jobs.forEach(j => { if (j.model) { const k = modelName(j.model); (n[k] ||= []).push(j.name); } });
        const ks = Object.keys(n).sort((a, b) => n[b].length - n[a].length);
        return ks.length ? [ks.map(k => tr(`${k} ใช้ใน ${n[k].length} งาน`, `${k}: ${nOf(n[k].length, "job")}`)).join(tr(" ", ", ")) + (ks.length > 1 ? ` (${ks.slice(1).map(k => `${k}: ${join(n[k], 2)}`).join(" · ")})` : ""), "done"] : [tr("ยังไม่รู้ว่างานไหนใช้รุ่นอะไร งานต้องตอบสักรอบก่อน", "I don't know the models yet. A job has to answer once first"), "sleep"];
      } },
    { cat: "claude", q: tr("วันนี้ใช้โทเค็นไปเท่าไร", "How many tokens today?"), pri: () => 2,
      a: c => {
        const t = Object.entries(c.today?.tokens || {});
        if (!t.length) return [tr("วันนี้ยังไม่มีโทเค็นที่ใช้", "No tokens used yet today"), "sleep"];
        const one = ([m, v]) => tr(`${modelName(m)} ตอบออกไป ${kTok(v.output)} อ่านเข้า ${kTok(v.input + v.cache)}`, `${modelName(m)}: ${kTok(v.output)} out, ${kTok(v.input + v.cache)} in`);
        return [tr(`${t.slice(0, 3).map(one).join(" · ")} · ที่อ่านเข้าเกือบทั้งหมดคือบทสนทนาเดิมที่ cache ไว้ คิดราคาถูกกว่าข้อความใหม่มาก`, `${t.slice(0, 3).map(one).join(" · ")}. Most of what goes in is the earlier conversation from the cache, which costs much less than new text`), "done"];
      } },
    { cat: "claude", q: tr("โควตาเหลือเท่าไร", "How much of my plan is left?"), pri: () => 0,
      a: () => {
        return [tr(`โควตาของแผน Claude ดูจากตรงนี้ไม่ได้ เพราะ log ไม่มีข้อมูลนี้`, "I can't see your Claude plan's limits from here, because the logs don't have them"), "sleep"];
      } },
    { cat: "claude", q: tr("Claude Code คืออะไร", "What is Claude Code?"), pri: () => 0,
      a: () => [tr("Claude Code คือ Claude ที่ทำงานในเครื่อง อ่านไฟล์ แก้โค้ด รันคำสั่ง และใช้เครื่องมืออื่น ๆ ได้เอง แต่ละงานที่เปิดคือหนึ่งลูกแสงรอบตัวเรา", "Claude Code is Claude working on your machine. It reads files, edits code, runs commands and uses other tools by itself. Each open job is one light around me"), "done"] },
    { cat: "claude", q: tr("Haiku Sonnet Opus ต่างกันยังไง", "Haiku, Sonnet or Opus?"), pri: () => 0,
      a: () => [tr("Haiku เร็วและใช้โควตาน้อยสุด เหมาะกับงานสั้น ๆ Sonnet อยู่ตรงกลาง ใช้ได้กับงานส่วนใหญ่ Opus คิดละเอียดสุด เหมาะกับงานยากแต่ใช้โควตามากสุด", "Haiku is the fastest and uses the least of your plan, good for short jobs. Sonnet sits in the middle and suits most work. Opus thinks the most carefully, good for hard jobs, and uses the most of your plan"), "done"] },
    { cat: "claude", q: tr("ความจำ (context) คืออะไร", "What is context?"), pri: () => 0,
      a: () => [tr("ความจำคือทุกอย่างที่ Claude ต้องอ่านทุกครั้งก่อนตอบ ทั้งบทสนทนา ไฟล์ที่เปิด และผลของคำสั่ง ยิ่งคุยนานยิ่งเต็ม พอเต็มต้องย่อ ไม่งั้นทำงานต่อไม่ได้", "Context is everything Claude has to read before each answer: the conversation, the files it opened and the results of commands. It fills up as you go, and when it is full it has to be shortened before the job can go on"), "done"] },
    { cat: "claude", q: tr("ย่อความจำเอง (auto-compact) คืออะไร", "What is auto-compact?"), pri: () => 0,
      a: () => [tr("พอความจำใกล้เต็ม Claude Code จะสรุปบทสนทนาเดิมให้สั้นลงเองแล้วทำต่อ รายละเอียดเก่าบางส่วนจะหายไป เราจึงเตือนตอนใช้ไป 80% ให้สั่ง /compact เองก่อน", "When the context is nearly full, Claude Code sums up the earlier conversation by itself and goes on. Some old details are lost, so I tell you at 80%, in time to run /compact yourself"), "done"] },
    { cat: "claude", q: tr("ตัวช่วย (subagent) คืออะไร", "What is a helper (subagent)?"), pri: () => 0,
      a: () => [tr("ตัวช่วยคือ Claude อีกตัวที่งานหลักส่งไปทำงานย่อย เช่น ค้นไฟล์หรือรีวิวโค้ด แล้วส่งผลกลับมา มีความจำของตัวเอง ในจอเป็นประกายเล็ก ๆ วนรอบลูกแสงของงานนั้น", "A helper is another Claude that a job sends off to do a smaller piece of work, such as searching files or reviewing code, and report back. It has its own context. Here it is a small spark circling that job's light"), "done"] },

    // ---- using Claude Code ----
    { cat: "howto", q: tr("ความจำเต็มทำไง", "Context is full, what now?"), pri: c => c.jobs.some(j => j.full) ? 7 : 1,
      a: c => {
        const f = c.jobs.filter(j => j.full);
        const how = tr("พิมพ์ /compact ในงานนั้นเพื่อย่อบทสนทนาแล้วทำต่อ ถ้าจะเริ่มเรื่องใหม่ใช้ /clear ถ้าปล่อยไว้ Claude Code จะย่อเองตอนเต็ม", "type /compact in that job to shorten the conversation and go on, or /clear to start something new. If you leave it, Claude Code compacts by itself when it is full");
        return [f.length ? tr(`${join(f.map(j => `${j.name} ${j.atp}%`), 2)} ความจำใกล้เต็ม ${how}`, `Nearly out of context: ${join(f.map(j => `${j.name} ${j.atp}%`), 2)}. You can ${how}`)
          : tr(`ตอนนี้ยังไม่มีงานไหนความจำใกล้เต็ม ถ้าเต็ม ${how}`, `No job is nearly out of context. When one is, ${how}`), f.length ? "wait" : "done"];
      } },
    { cat: "howto", q: tr("compact กับ clear ต่างกันยังไง", "/compact or /clear?"), pri: () => 1,
      a: () => [tr("/compact ย่อบทสนทนาเดิมให้สั้นลงแล้วทำงานต่อได้ ความจำว่างขึ้นแต่ยังจำเรื่องที่ทำอยู่ ส่วน /clear ล้างบทสนทนาทั้งหมด เหมาะกับตอนเริ่มเรื่องใหม่", "/compact shortens the conversation and the job goes on: more room, and it still knows what it was doing. /clear wipes the whole conversation, which is good when you start something new"), "done"] },
    { cat: "howto", q: tr("หยุดงานที่ค้างยังไง", "How do I stop a stuck job?"), pri: c => c.jobs.some(j => j.stuck) ? 7 : 0,
      a: c => { const st = c.jobs.filter(j => j.stuck); return [tr(`${st.length ? `${st[0].name} ติดอยู่นาน ` : ""}เปิดงานนั้นแล้วกด Esc หนึ่งครั้ง Claude จะหยุดสิ่งที่ทำอยู่ทันที จากนั้นพิมพ์บอกว่าจะให้ทำอะไรต่อ`, `${st.length ? `${st[0].name} may be stuck. ` : ""}Open the job and press Esc once. Claude stops what it is doing right away, and then you can type what to do next`), st.length ? "stuck" : "done"]; } },
    { cat: "howto", q: tr("จะกลับไปทำงานเก่ายังไง", "How do I go back to an old job?"), pri: () => 0,
      a: () => [tr("ใน Claude Code พิมพ์ /resume แล้วเลือกงานจากรายการ หรือจาก terminal พิมพ์ claude --resume ถ้าเป็นงานที่เปิดอยู่ กดลูกแสงของงานนั้นแล้วกดปุ่ม \"เปิดงาน\"", "In Claude Code, type /resume and pick the job from the list, or run claude --resume in a terminal. If the job is still open, click its light and then \"Open\""), "done"] },
    { cat: "howto", q: tr("งานชนกันต้องทำไง", "Two jobs clash, what now?"), pri: c => c.conflicts.length ? 7 : 0,
      a: c => [tr(`${c.conflicts[0] ? `${c.conflicts[0].names.join(" กับ ")} แก้ ${c.conflicts[0].file} ` : ""}สองงานที่แก้ไฟล์เดียวกันอาจเขียนทับกัน ให้งานหนึ่งทำเสร็จก่อน หรือบอกอีกงานให้เว้นไฟล์นั้นไว้ แล้วเปิดไฟล์ดูว่าของทั้งสองงานยังอยู่ครบ`, `${c.conflicts[0] ? `${c.conflicts[0].names.join(" and ")} are editing ${c.conflicts[0].file}. ` : ""}Two jobs on the same file can overwrite each other. Let one finish first, or tell the other to leave that file alone, and then check that the work of both is still in the file`), c.conflicts.length ? "stuck" : "done"] },
    { cat: "howto", q: tr("รอกดอนุญาตต้องทำไง", "A job needs permission, what now?"), pri: c => waits(c).some(j => j.wf === "approval") ? 8 : 0,
      a: c => { const ok = waits(c).filter(j => j.wf === "approval"); return [tr(`${ok[0] ? `ใน ${ok[0].name} ` : ""}Claude อยากรันคำสั่งหรือแก้ไฟล์ที่ต้องขออนุญาตก่อน กดลูกแสงแล้วกด \"ไปอนุญาต\" อ่านว่าจะทำอะไรแล้วเลือกยอมหรือไม่ยอม งานจะเดินต่อทันที`, `${ok[0] ? `${ok[0].name}: ` : ""}Claude wants to run a command or edit a file that needs your OK first. Click the light, then \"Open to allow\", read what it wants to do, and say yes or no. The job goes on right away`), ok.length ? "wait" : "done"]; } },

    // ---- about P.A.L. ----
    { cat: "pal", q: tr(`${palName()} คืออะไร`, `What is ${palName()}?`), pri: () => 0,
      a: () => [tr(`${palIntro()} คอยดูว่า AI ในเครื่องนี้ทำอะไร งานไหนเสร็จ งานไหนรอตอบ เตือนตอนติดหรือชนกัน และสรุปให้ว่าวันนี้ทำไปเท่าไร`, `${palIntro()} I watch what the AI on this machine is doing, which jobs are done and which need a reply. I tell you when one is stuck or two clash, and sum up the day`), "done"] },
    { cat: "pal", q: tr("ข้อมูลมาจากไหน", "Where does the data come from?"), pri: () => 0,
      a: () => [tr("อ่านจาก log ที่ Claude Code เขียนไว้ในเครื่อง (~/.claude/projects) ไม่แก้และไม่ลบ สถานะของทุกงานมาจากไฟล์ของ Claude Code เปิดจากแอปไหนก็เหมือนกัน ส่วนไฟล์ของ T3 หรือแอป Claude อ่านแค่สองเรื่อง: ให้ปุ่มไปตอบเปิดงานให้ตรง และให้งานที่แอปปิดตัว Claude ไปตอนว่างยังขึ้นเป็นงานพัก", "From the logs Claude Code writes on this machine (~/.claude/projects). I only read them, and never change or delete them. Every job's status comes from Claude Code's own files, whichever app opened it. The files of T3 and the Claude app are read for two things only: so the reply button opens the right job, and so a job stays as resting when its app shuts Claude down while idle"), "done"] },
    { cat: "pal", q: tr("ส่งข้อมูลออกนอกเครื่องไหม", "Does data leave this machine?"), pri: () => 0,
      a: () => [tr("ไม่ส่ง หน้านี้เปิดได้แค่ในเครื่อง ที่ออกนอกเครื่องมีแค่เช็กรุ่นใหม่บน GitHub ชั่วโมงละครั้ง กับโหลดฟอนต์จาก Google Fonts ไม่มีข้อมูลจาก log ติดไป", "No. This page opens only on this machine. Two things go out: a check for a new version on GitHub once an hour, and the fonts from Google Fonts. Nothing from the logs goes with them"), "done"] },
    { cat: "pal", q: tr("เห็นงานจากที่ไหนบ้าง", "Which apps can you see?"), pri: () => 0,
      a: () => [tr(`เห็นทุกงานของ Claude Code ในเครื่องนี้ ${TESTED_WITH}`, `I can see every Claude Code job on this machine. ${TESTED_WITH}`), "done"] },
    { cat: "pal", q: tr("สีลูกแสงแปลว่าอะไร", "What do the light colors mean?"), pri: () => 0,
      a: () => [tr("หนึ่งลูกคือหนึ่งงาน เขียวกำลังทำ ส้มรอตอบหรือรอกดอนุญาต เหลืองเพิ่งเสร็จ ม่วงหม่นพักอยู่ ประกายเล็ก ๆ ที่วนรอบคือตัวช่วย กดลูกแสงเพื่อดูรายละเอียดของงานนั้น", "One light is one job. Green is working, orange needs a reply or permission, yellow just finished, and dim purple is resting. The small sparks around a light are its helpers. Click a light to see that job"), "done"] },
    { cat: "pal", q: tr("หน้าแต่ละแบบแปลว่าอะไร", "What do the faces mean?"), pri: () => 0,
      a: () => [tr("กังวลคือมีงานติด หยุดกลางทาง ชนกัน หรือความจำใกล้เต็ม ใจร้อนคือมีงานรอตอบนาน ง่วงคือดึกแล้ว เหนื่อยคือทำเกิน 8 ชั่วโมง ภูมิใจคือชั่วโมงนี้เสร็จหลายรอบ ตื่นเต้นคือทำพร้อมกันหลายงาน สดชื่นคือชั่วโมงแรกของวัน เหงาคือไม่มีงานขยับนาน", "Worried: a job is stuck, cut off, clashing, or nearly out of context. Impatient: a job has waited long for a reply. Sleepy: it is late. Tired: more than 8 hours of work. Proud: several requests finished this hour. Excited: many jobs at once. Fresh: the first hour of the day. Lonely: nothing has moved for a while"), "done"] },
    { cat: "pal", q: tr("วงบนแท่นหมุนเร็วแปลว่าอะไร", "Why does the ring spin fast?"), pri: () => 0,
      a: () => [tr("วงบนแท่นแบ่งช่องละหนึ่งงาน สีตามสถานะ หมุนเร็วหรือช้าตามจำนวนครั้งที่ AI ใช้เครื่องมือในนาทีล่าสุด งานเร่งวงก็หมุนไว", "The ring has one part for each job, in its status color. It turns with the number of tool calls in the last minute, so when work is busy the ring is quick"), "done"] },
    { cat: "pal", q: tr("ตัวเลขข้างแท่นคืออะไร", "What are the numbers by the stage?"), pri: () => 0,
      a: () => [tr("ตัวเลขบนบอกว่ากำลังทำกี่งานจากทั้งหมดกี่งาน บรรทัดล่างคือ AI ใช้เครื่องมือกี่ครั้งในนาทีล่าสุด จอเล็กไม่แสดงตัวเลขนี้", "The top number is how many jobs are working, out of all of them. The line below is the number of tool calls in the last minute. Small windows leave it out"), "done"] },
    { cat: "pal", q: tr("เปิดจอลอยยังไง", "How do I float the window?"), pri: () => 0,
      a: () => [tr("กดไอคอนรูปหน้าต่างซ้อนที่มุมขวาบน ตัวละครจะย้ายไปหน้าต่างเล็กที่อยู่บนสุดเสมอ ลากไปไว้มุมไหนก็ได้ ใช้ได้ใน Chrome กับ Edge และต้องเปิดแท็บนี้ค้างไว้", "Click the icon with two overlapping windows at the top right. The character moves to a small window that stays on top, and you can drag it to any corner. It works in Chrome and Edge, and this tab has to stay open"), "done"] },
    { cat: "pal", q: tr("ซ่อนแผงรอบ ๆ ยังไง", "Can I hide the panels?"), pri: () => 0,
      a: () => [tr("กดปุ่มรูปแผงสามช่อง ปุ่มแรกในกรอบมุมขวาบนของหน้าหลัก จะเหลือแถบบน ตัวเรา และงานที่เปิดอยู่แถวเดียว กดปุ่มเดิมเพื่อเอาแผงกลับมา", "Yes. On the main page, click the button with three columns, the first one at the top right. The top bar, me and one line with your open jobs stay. The same button brings the panels back"), "done"] },
    { cat: "pal", q: tr("ปิดเสียงยังไง", "How do I mute the sound?"), pri: () => 0,
      a: () => [tr("ปุ่มลำโพงกดวนได้สามแบบ: เสียงทั้งหมด เฉพาะแจ้งเตือน แล้วก็ปิดเสียง ปรับความดังได้ที่ปุ่มตั้งค่าข้าง ๆ", "The speaker button goes round three choices: all sounds, alerts only, and muted. The volume is in the settings button next to it"), "done"] },
    { cat: "pal", q: tr("ทำไมไม่มีเสียง", "Why is there no sound?"), pri: () => 0,
      a: () => [tr("เบราว์เซอร์ให้เล่นเสียงหลังแตะหน้าเว็บหนึ่งครั้ง ถ้าเพิ่งเปิดหน้า ให้แตะตรงไหนก็ได้ก่อน ถ้ายังเงียบ ดูว่าลำโพงไม่ได้ขีดฆ่าอยู่ และความดังในปุ่มตั้งค่าไม่ได้อยู่ที่ศูนย์ ถ้าได้ยินแค่ตอนแจ้งเตือน กดปุ่มลำโพงจนเป็นเสียงทั้งหมด", "The browser allows sound only after you click the page once. If you just opened it, click anywhere first. If it is still quiet, check that the speaker has no line through it and the volume in the settings is not at zero. If you hear only alerts, click the speaker until it says all sounds"), "done"] },
    { cat: "pal", q: tr("ถามอะไรได้บ้าง", "What can I ask?"), pri: () => 0,
      a: () => [tr("ถามเรื่องงานตอนนี้ วันนี้ Claude วิธีใช้ Claude Code และเรื่องของเรา เลือกหมวดเหนือคำถามในแชทได้", "The jobs right now, today, Claude, how to use Claude Code, and me. Pick a topic above the questions in the chat"), "done"] },
    { cat: "pal", q: tr("ใช้โควตาไหม", "Does this use my plan?"), pri: () => 0,
      a: () => [tr("ไม่ใช้ ทุกคำตอบมาจากข้อมูลในเครื่อง ไม่ได้ถาม AI", "No. Every answer comes from data on this machine, and no AI is asked"), "done"] },
    { cat: "pal", q: tr("อัปเดตยังไง", "How do updates work?"), pri: () => 0,
      a: () => [tr("server เช็กรุ่นใหม่บน GitHub ชั่วโมงละครั้ง ถ้ามีจะขึ้นป้ายให้กดอัปเดต กดแล้วเปลี่ยนรุ่นและเปิดตัวเองใหม่ หน้าเว็บโหลดใหม่เอง", "The server checks GitHub for a new version once an hour. When there is one, a bar shows up with an Update button. It switches to the new version, starts itself again, and the page reloads"), "done"] },
    { cat: "pal", q: tr("ทำไมงานบางงานไม่ขึ้น", "Why is a job missing?"), pri: () => 0,
      a: () => [tr("งานที่ปิดด้วยคำสั่งปิดงานจะหายไปจนกว่าจะพิมพ์ต่อ งานที่เครื่องมือรันเองนับเป็นงานเบื้องหลัง ไม่มีลูกแสง ส่วนงานบนคลาวด์หรือแอปที่ไม่เขียน log ลงเครื่องจะมองไม่เห็น", "A job closed with your closing command stays away until you write in it again. Jobs that tools run by themselves count as background work and have no light. Work in the cloud, or in apps that write no logs here, can't be seen"), "done"] },
  ];
  LIST.forEach((x, i) => { x.id = i; });

  async function answer(item) {
    try { return await item.a(await ctx()); } catch { return [tr("ตอนนี้ตอบข้อนี้ไม่ได้ ลองใหม่อีกครั้ง", "I can't answer that right now. Please try again"), "stuck"]; }
  }
  // buttons for right now: the questions that fit best, list order breaks ties
  function chips(n = 6) {
    const c = ctxNow();
    return LIST.map(x => ({ x, p: x.pri ? x.pri(c) : 0 })).filter(o => o.p > 0)
      .sort((a, b) => b.p - a.p || a.x.id - b.x.id).slice(0, n).map(o => o.x);
  }
  return { LIST, CATS, answer, chips };
})();
window.tinyPalQA = QA;
