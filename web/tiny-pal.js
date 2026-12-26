// shared by every page that shows the character; lang.js comes first (tr, nOf, inLine)
translatePage();
const HOLO = {
  work: ["#E9FEFF", "#5CEBFF", "#0B6F92"], done: ["#FFFCE6", "#FFE45C", "#8F7408"],
  wait: ["#FFF1E8", "#FF9A66", "#962F0A"], sleep: ["#E2E6FF", "#8C96D8", "#34407A"],
};
HOLO.trouble = HOLO.wait; // orange means one thing: go and look. Shape, pose and words tell the two apart
const BEAM = { work: "#00E5FF", done: "#FFE45C", wait: "#FF7A3D", sleep: "#7C86C4", trouble: "#FF7A3D" };
const LAMP = { work: "#39FF9E", done: "#FFE45C", wait: "#FF7A3D", sleep: "#7C86C4", trouble: "#FF7A3D" };
const NS = "http://www.w3.org/2000/svg";

// the diary (diary.html), the morning brief and the evening note come back in a later release; off for the first one
const DIARY_ON = !!window.tinyPalDiaryOn; // the switch is DIARY_ON in server.py

// where tiny-pal has been tried: written once here, shown by the guide and the chat
// (README.md and INSTALL.md say it in their own words and are updated by hand)
const TESTED_WITH = tr("ลองแล้วบน Mac กับ Claude Code ใน T3 Code และในแท็บ Code ของแอป Claude (Desktop) · ยังไม่ได้ลอง ไม่รับรองว่าใช้ได้: Claude Code ใน terminal, Windows, Linux, VS Code, JetBrains, แอปอื่นอย่าง Orca, จอลอยใน Edge และสถานะรอคุณอนุญาตจากคำขอจริง ใครใช้อยู่ช่วยลองแล้วบอกผลที่ Issues ได้เลย · เห็นเฉพาะ Claude Code ในเครื่องนี้ แชทธรรมดาในแอป Claude, Claude Code บนเว็บ (claude.ai/code) และ AI ตัวอื่น เช่น Codex หรือ Cursor จะไม่ขึ้น",
  "Tried on a Mac with Claude Code in T3 Code and in the Code tab of the Claude desktop app. Not tried yet, so it may not work: Claude Code in the terminal, Windows, Linux, VS Code, JetBrains, other apps such as Orca, the floating window in Edge, and the \"Needs permission\" status with a real request. If you use one of these, please tell us how it went in Issues. Only Claude Code on this machine shows up here: not regular chats in the Claude app, Claude Code on the web (claude.ai/code), or other AI agents such as Codex or Cursor.");
document.querySelectorAll("[data-fill='tested']").forEach(el => { el.textContent = TESTED_WITH; });

// window edge: neon outline that follows the cut corners (tiny-pal.css .edge)
document.querySelectorAll(".win").forEach(win => {
  const edge = document.createElement("div");
  edge.className = "edge";
  win.append(edge);
});

// the character's name: the person can give it one in the settings (kept in this browser).
// P.A.L. always stays in front, like a title: "P.A.L. Mochi"; no name given, just "P.A.L."
const PAL = "P.A.L.";
function palOwn() {
  try { return String(JSON.parse(localStorage.getItem("tinyPal.voice") || "{}").name || "").trim().slice(0, 16); } catch { return ""; }
}
const palName = () => palOwn() ? `${PAL} ${palOwn()}` : PAL;
// "we are ..." in the character's own words
const palCalled = () => `${/^[!-~]/.test(palOwn()) ? " " : ""}${palOwn()}`; // after a Thai word: a space before a name in Latin letters
const palIntro = () => palOwn() ? tr(`เราคือ ${PAL} ชื่อ${palCalled()}`, `I'm ${PAL}, and my name is ${palOwn()}.`)
  : tr(`เราชื่อ ${PAL} ย่อจาก Personal Agent Lookout`, `I'm ${PAL}, short for Personal Agent Lookout.`);
// a special day and the days around it: [the day, from, to]. On the day itself come the wish and its card; around it the pedestal is dressed
// (placeSeason) and the character talks about it once a day. The lines of each part are in `days` in bodies.js and PLAIN_VOICE
const SEASONS = [["12-25", "12-22", "12-26"], ["01-01", "12-31", "01-03"], ["02-14", "02-13", "02-14"]];
// Lunar New Year moves. Not from Intl's Chinese calendar: it is a day off in 2027 and 2030, when the new moon is close to midnight
const LUNAR = { 2027: "02-06", 2028: "01-26", 2029: "02-13", 2030: "02-03", 2031: "01-23", 2032: "02-11", 2033: "01-31", 2034: "02-19", 2035: "02-08", 2036: "01-28" };
const monthDay = d => `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const isLunar = d => LUNAR[d.getFullYear()] === monthDay(d);
function seasonNow(d = new Date()) { // { day, part: "day" | "before" | "after" }. A day itself goes before the days around another one
  const md = monthDay(d), s = SEASONS.find(([, from, to]) => from <= to ? md >= from && md <= to : md >= from || md <= to); // the New Year crosses the end of the year
  if (isLunar(d)) return { day: "lunar", part: "day" };
  if (s?.[0] === md) return { day: md, part: "day" };
  if (isLunar(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1))) return { day: "lunar", part: "before" };
  return s ? { day: s[0], part: (s[1] <= s[2] ? md < s[0] : md >= s[1]) ? "before" : "after" } : null;
}
window.tinyPalSeason = seasonNow;
// at Christmas the tab has its own icon, and on the day its own words
const isChristmas = () => { const s = seasonNow(); return s?.day === "12-25" && s.part === "day"; };
// the tab: the name first, then what is up in a few words (voice.js), or the wish of the day on the main page
let tabSays = "";
const tabName = base => `${base.replace(PAL, palName())} ${tabSays || (base === PAL && isChristmas() ? tr("เมอร์รี่คริสต์มาส", "Merry Christmas") : "")}`.trim();
window.tinyPalTab = says => { tabSays = says; applyName(); };
function dressTab() { // checked every second, so a page left open changes at midnight
  const icon = document.querySelector('link[rel="icon"]'), file = seasonNow()?.day === "12-25" ? "favicon-christmas.svg" : "favicon.svg";
  if (!icon || icon.getAttribute("href").endsWith(`/${file}`)) return;
  icon.setAttribute("href", icon.getAttribute("href").replace(/favicon[\w-]*\.svg$/, file));
  applyName();
}
// every [data-pal-name] shows the name, and the tab title follows
function applyName() {
  const n = palName();
  document.querySelectorAll("[data-pal-name]").forEach(el => { el.textContent = n; });
  const t = document.querySelector("title");
  if (t && !t.dataset.base) t.dataset.base = t.textContent;
  if (t) document.title = tabName(t.dataset.base);
}
window.palName = palName;
window.tinyPalApplyName = applyName;
document.addEventListener("DOMContentLoaded", () => { applyName(); dressTab(); });
addEventListener("storage", e => { if (e.key === "tinyPal.voice") applyName(); });

// celebrating or asleep, a glare or a sigh would contradict the pose: those moods wait until the next state
const moodShown = (state, mood) => (state === "done" && !["proud", "excited", "fresh"].includes(mood))
  || (state === "sleep" && ["impatient", "tired", "spent", "sleepy", "excited"].includes(mood)) ? "" : mood;

// tired: one eye shut, the other half open but still round and bright, panting. Worn out (spent) looks more tired still:
// both eyes droop. No bags, heavy lids or downturned mouth on either: those look old, not tired
const PANT = {
  eyes: `<path d="M60.5,101.5 Q67,107.5 73.5,101.5" stroke="#06202E" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M86,101 Q93,98.4 100,102 Q100,109.5 93,109.5 Q86,109.5 86,101 Z" fill="#06202E"/><path d="M85.4,100.8 Q93,97.6 100.6,102" stroke="#06202E" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <circle cx="95.4" cy="103.2" r="2.2" fill="#fff"/><circle cx="90.4" cy="106.6" r="1.2" fill="#7FF3FF"/>`,
  mouth: `<path d="M75.8,111.5 Q80,110.2 84.2,111.5 Q84.4,117.6 80,117.6 Q75.6,117.6 75.8,111.5 Z" fill="#06202E"/><path d="M77.6,114.6 Q80,113.2 82.4,114.6 L82.4,117.6 Q82.2,120.4 80,120.4 Q77.8,120.4 77.6,117.6 Z" fill="#FF7FB8"/>`,
};

function face(state, id, mood = "") {
  mood = moodShown(state, mood);
  const INKF = "#06202E";
  const eye = (x) => {
    const y = 100;
    if (state === "done") return `<path d="M${x - 6},${y + 2} Q${x},${y - 7} ${x + 6},${y + 2}" stroke="${INKF}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
    if (state === "sleep") return `<path d="M${x - 5},${y} Q${x},${y + 5} ${x + 5},${y}" stroke="${INKF}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    if (mood === "sleepy") { // shut in a yawn, brows up, a tear at the outer corner of one eye
      return `<path d="M${x - 6},${y} Q${x},${y + 6} ${x + 6},${y}" stroke="${INKF}" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M${x - 5},${y - 9} Q${x},${y - 12.5} ${x + 5},${y - 9}" stroke="${INKF}" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".7"/>${x > 80 ? `<path d="M${x + 9.5},${y + .5} q3.4,4.4 0,6.4 q-3.4,-2 0,-6.4 Z" fill="#BFF4FF"/>` : ""}`;
    }
    if (mood === "spent") { // half-shut, the lid hanging down at the outer corner: a flat lid looks cross
      const d = x < 80 ? -1 : 1; // which way is out
      return `<path d="M${x - d * 6.5},${y - .5} Q${x},${y - 3.5} ${x + d * 6.5},${y + 1} Q${x + d * 6},${y + 8} ${x},${y + 8} Q${x - d * 6},${y + 8} ${x - d * 6.5},${y - .5} Z" fill="${INKF}"/><circle cx="${x + 1.8}" cy="${y + 1.8}" r="2" fill="#fff"/><circle cx="${x - 2.4}" cy="${y + 5}" r="1.1" fill="#7FF3FF"/>`;
    }
    const big = state === "wait";
    const rx = big ? 7.5 : 6, ry = big ? 9 : 7.5;
    if (mood === "lonely") // looking down
      return `<ellipse cx="${x}" cy="${y + 1.5}" rx="${rx}" ry="${ry * .8}" fill="${INKF}"/><circle cx="${x + 1.5}" cy="${y + 3.5}" r="${rx * .32}" fill="#fff"/>`;
    const r = rx * .5, hx = x + rx * .35, hy = y - ry * .4;
    const shine = mood === "excited" // a star in each eye
      ? `<path d="M${hx},${hy - r * 1.6} Q${hx},${hy} ${hx + r * 1.6},${hy} Q${hx},${hy} ${hx},${hy + r * 1.6} Q${hx},${hy} ${hx - r * 1.6},${hy} Q${hx},${hy} ${hx},${hy - r * 1.6} Z" fill="#fff"/>`
      : `<circle cx="${hx}" cy="${hy}" r="${rx * .42}" fill="#fff"/>`;
    return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${INKF}"/>
      ${shine}
      <circle cx="${x - rx * .35}" cy="${y + ry * .35}" r="${rx * .22}" fill="#7FF3FF"/>`;
  };
  const mouth = mood === "tired" ? PANT.mouth : mood === "sleepy" ? `<ellipse cx="80" cy="113" rx="5.4" ry="6.4" fill="${INKF}"/><ellipse cx="80" cy="116.4" rx="3.3" ry="2.2" fill="#FF7FB8"/>` : mood === "spent" && state === "work" ? `<ellipse cx="80" cy="114" rx="4" ry="3.2" fill="${INKF}"/>` : { // worn out: a sigh
    work: `<path d="M76.5,111 Q80,114 83.5,111" stroke="${INKF}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
    done: `<path d="M73,109 Q80,120 87,109 Z" fill="${INKF}"/><ellipse cx="80" cy="114.5" rx="3.2" ry="1.8" fill="#FF7FB8"/>`,
    wait: `<ellipse cx="80" cy="115" rx="3.5" ry="4.2" fill="${INKF}"/>`,
    sleep: `<circle cx="80" cy="111" r="1.8" fill="${INKF}"/>`,
  }[state];
  // mood of the day sits on top of the state face: small marks around the eyes and head, one set per mood
  const star = (x, y, r, d) => `<path class="twk" style="animation-delay:${d}s" d="M${x},${y - r} Q${x},${y} ${x + r},${y} Q${x},${y} ${x},${y + r} Q${x},${y} ${x - r},${y} Q${x},${y} ${x},${y - r} Z" fill="#FFF6B0"/>`;
  const dots = [108, 113.5, 119].map((x, k) => `<circle class="dot" style="animation-delay:${k * .3}s" cx="${x}" cy="64" r="1.8" fill="#DDE3FF"/>`).join("");
  const extra = {
    worried: `<path d="M59,88 L72,84.5" stroke="${INKF}" stroke-width="2.4" stroke-linecap="round"/><path d="M88,84.5 L101,88" stroke="${INKF}" stroke-width="2.4" stroke-linecap="round"/>
      <g class="sweat"><path d="M111,74 Q106,82 111,85 Q116,82 111,74 Z" fill="#AFF6FF" stroke="#fff" stroke-width=".8"/><circle cx="109.6" cy="81" r="1" fill="#fff"/></g>`,
    impatient: `<path d="M60,85 L72,88.5" stroke="${INKF}" stroke-width="2.4" stroke-linecap="round"/><path d="M88,88.5 L100,85" stroke="${INKF}" stroke-width="2.4" stroke-linecap="round"/>
      <g class="vein" stroke="#FF7A3D" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M109,66 q3,2 0,5"/><path d="M118,66 q-3,2 0,5"/><path d="M110.5,64.5 q3,3 6,0"/><path d="M110.5,72.5 q3,-3 6,0"/></g>`,
    sleepy: [[112, 74, 11], [121, 64, 15], [133, 52, 19]].map(([x, y, s], i) => `<text class="zz" style="animation-delay:${i * .5}s" x="${x}" y="${y}" font-family="Chakra Petch" font-weight="700" font-size="${s}" fill="#DDE3FF">z</text>`).join(""),
    tired: `<path d="M60,91 L71,87.5" stroke="${INKF}" stroke-width="2.2" stroke-linecap="round"/><path d="M89,87.5 L100,91" stroke="${INKF}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M109,84 Q104.4,91.5 109,94.4 Q113.6,91.5 109,84 Z" fill="#AFF6FF" stroke="#fff" stroke-width=".8"/>
      <g class="puff" fill="#fff" opacity=".75"><circle cx="88" cy="121" r="1.8"/><circle cx="93" cy="122" r="2.6"/><circle cx="99" cy="121" r="3.2"/></g>`,
    spent: `<path d="M60,91 L71,87.5" stroke="${INKF}" stroke-width="2.2" stroke-linecap="round"/><path d="M89,87.5 L100,91" stroke="${INKF}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M109,84 Q104.4,91.5 109,94.4 Q113.6,91.5 109,84 Z" fill="#AFF6FF" stroke="#fff" stroke-width=".8"/>
      <g class="puff" fill="#fff" opacity=".75"><circle cx="91" cy="122" r="2.2"/><circle cx="98" cy="123" r="3.4"/><circle cx="107" cy="121" r="4.6"/></g>`,
    proud: star(48, 66, 5, 0) + star(114, 62, 4, .5) + star(121, 92, 3.5, 1),
    excited: `<g stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"><path d="M36,88 h-6"/><path d="M35,96 h-8"/><path d="M124,88 h6"/><path d="M125,96 h8"/></g>`,
    fresh: `<text class="note" x="110" y="70" font-size="12" fill="#FFF6B0">&#9834;</text>`,
    lonely: dots,
  }[mood] || "";
  const blush = mood === "proud" || mood === "excited" ? 1 : .75;
  return `<g class="eyes">${mood === "tired" ? PANT.eyes : eye(67) + eye(93)}</g><g class="mouth">${mouth}</g>
    <ellipse cx="55" cy="110" rx="6.5" ry="4" fill="#FF6FC8" opacity="${blush}" filter="url(#blush${id})"/>
    <ellipse cx="105" cy="110" rx="6.5" ry="4" fill="#FF6FC8" opacity="${blush}" filter="url(#blush${id})"/>
    <g class="mood">${extra}</g>`;
}

// mood of the day, from /api/today (polled with the pace) and what the jobs are doing now; the first match wins
let today = null;
const TIRED_HOURS = 8; // clock hours of AI work since the last long rest (2 hours, agent_log.py REST_SEC): tired face, and the voice suggests a break once
const SPENT_HOURS = 10; // counted the same way: worn out
// the day it was chosen (meet.js): too new to feel lonely
const newHere = () => { try { return localStorage.getItem("tinyPal.metOn") === new Date().toDateString(); } catch { return false; } };
// when the count since the last long rest began: it is not the count of the whole day, so say from when. " since 07:55"
function sinceRest(T) {
  const at = new Date(T?.rest_start || NaN);
  if (isNaN(at)) return "";
  const t = `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
  return at.toDateString() === new Date().toDateString() ? tr(` ตั้งแต่ ${t}`, ` since ${t}`) : tr(` ตั้งแต่เมื่อวาน ${t}`, ` since ${t} yesterday`);
}
function moodOf(sessions, conflicts = []) {
  const T = today || {}, h = (T.wall || 0) / 3600, hour = new Date().getHours();
  const hrs = h >= 1 ? tr(`${Math.floor(h)} ชั่วโมง${h % 1 >= .5 ? "ครึ่ง" : ""}`, nOf(Math.floor(h * 2) / 2, "hour")) : tr(`${Math.round(h * 60)} นาที`, `${Math.round(h * 60)} min`);
  const m = (key, name, lead, why) => ({ key, name, why, say: `${lead} ${why}` });
  const stuck = sessions.filter(s => s.stuck).length, cut = sessions.filter(s => s.failed).length, full = sessions.filter(s => s.full).length;
  const waits = sessions.filter(s => s.st === "waiting"), long = waits.find(s => s.age >= 600);
  const working = sessions.filter(s => s.st === "working").length, rate = livePace?.rate || 0;
  if (stuck || cut || conflicts.length || full)
    return m("worried", tr("กังวล", "Worried"), tr("กังวลนิดหน่อย", "A little worried."), [cut && tr(`มี ${cut} งานหยุดกลางทาง`, `${nOf(cut, "job")} cut off`), stuck && tr(`มี ${stuck} งานน่าจะติดอยู่`, `${nOf(stuck, "job")} stuck`),
      conflicts.length && tr("มีงานแก้ไฟล์เดียวกันอยู่", "Jobs editing the same file"), full && tr("มีงานความจำใกล้เต็ม", "A job is nearly out of context")].filter(Boolean).join(tr(" ", ". ")));
  if (long || waits.length >= 2)
    return m("impatient", tr("ใจร้อน", "Impatient"), tr("ใจร้อนแล้ว", "Getting impatient."), long ? tr(`${long.name} รอคุณตอบมา ${long.age < 3600 ? `${Math.floor(long.age / 60)} นาที` : long.age < 172800 ? `${Math.floor(long.age / 3600)} ชั่วโมง` : `${Math.floor(long.age / 86400)} วัน`}`,
      `${long.name} has needed a reply for ${long.age < 3600 ? `${Math.floor(long.age / 60)} min` : long.age < 172800 ? nOf(Math.floor(long.age / 3600), "hour") : nOf(Math.floor(long.age / 86400), "day")}`) : tr(`มี ${waits.length} งานรอคุณตอบ`, `${waits.length} jobs need a reply`));
  const run = (T.since_rest || 0) / 3600, worked = tr(`AI ทำงานมา ${Math.floor(run)} ชั่วโมงแล้ว${sinceRest(T)}`, `AI has worked for ${Math.floor(run)} hours${sinceRest(T)}`);
  // before sleepy: that many hours are mostly reached late at night
  if (run >= SPENT_HOURS) return m("spent", tr("หมดแรง", "Worn out"), tr("หมดแรงแล้ว", "Worn out."), worked);
  if ((hour >= 23 || hour < 5) && h > 0) return m("sleepy", tr("ง่วง", "Sleepy"), tr("ง่วงแล้ว", "Getting sleepy."), tr("ดึกแล้วยังมีงานอยู่", "It's late and there is still work"));
  if (run >= TIRED_HOURS) return m("tired", tr("เหนื่อย", "Tired"), tr("เหนื่อยแล้ว", "Tired now."), worked);
  if (T.done_hour >= 3) return m("proud", tr("ภูมิใจ", "Proud"), tr("ภูมิใจ", "Proud."), tr(`ชั่วโมงเดียวเสร็จไปตั้ง ${T.done_hour} รอบ`, `${T.done_hour} requests finished in the past hour`));
  if (working >= 3 || rate >= 30) return m("excited", tr("ตื่นเต้น", "Excited"), tr("ตื่นเต้น", "Excited."), working >= 3 ? tr(`ทำพร้อมกัน ${working} งาน`, `${working} jobs at once`) : tr(`นาทีเดียวทำไป ${rate} ขั้นตอน`, `${rate} steps a minute`));
  if (T.first && !T.carried) {  // carried on past midnight: not a fresh start
    const [fh, fm] = T.first.split(":").map(Number), since = hour * 60 + new Date().getMinutes() - (fh * 60 + fm);
    if (since >= 0 && since < 60) return m("fresh", tr("สดชื่น", "Fresh"), tr("สดชื่น", "Feeling fresh."), tr(`เพิ่งเริ่มงานแรกของวันเมื่อ ${T.first}`, `The day's first job started at ${T.first}`));
  }
  if (today && !newHere() && hour >= 8 && hour < 20 && (T.idle == null || T.idle >= 7200))
    return m("lonely", tr("เหงา", "Lonely"), tr("เหงาจัง", "A bit lonely."), T.idle == null ? tr("วันนี้ยังไม่มีงานเลย", "No jobs yet today") : tr(`เงียบมา ${Math.floor(T.idle / 3600)} ชั่วโมงแล้ว`, `Nothing has moved for ${nOf(Math.floor(T.idle / 3600), "hour")}`));
  return m("calm", tr("สบาย ๆ", "Calm"), tr("สบาย ๆ", "Calm."), h > 0 ? tr(`วันนี้ AI ทำงานไป ${hrs}`, `AI has worked ${hrs} today`) : tr("วันนี้ยังไม่มีงาน", "No jobs yet today"));
}

// scan mode (AI is reading files): a hologram screen projected beside the character, a beam sweeps the page;
// shared by every character (bodies.js)
function scanScreen(state, id) {
  const rim = BEAM[state];
  const page = [40, 30, 46, 36, 44, 24, 40].map((w, i) => `<rect x="128" y="${68 + i * 5.4}" width="${w}" height="2" fill="${rim}" opacity=".7"/>`).join("");
  return `<g class="wire">
      <defs><clipPath id="scr${id}"><rect x="124" y="48" width="60" height="58"/></clipPath>
        <linearGradient id="cone${id}" x1="0" x2="1"><stop offset="0" stop-color="${rim}" stop-opacity=".05"/><stop offset="1" stop-color="${rim}" stop-opacity=".35"/></linearGradient></defs>
      <path d="M102,92 L124,48 L124,106 Z" fill="url(#cone${id})"/>
      <rect x="124" y="48" width="60" height="58" fill="#04101E" fill-opacity=".7" stroke="${rim}" stroke-width="1.2"/>
      <path d="M124,54 V48 H130 M178,48 H184 V54 M184,100 V106 H178 M130,106 H124 V100" fill="none" stroke="#fff" stroke-width="1.6"/>
      <text class="scantool" x="128" y="56" font-family="Chakra Petch" font-size="5" fill="${rim}" letter-spacing=".3">READ</text>
      <text class="scantext" x="128" y="64" font-family="Chakra Petch, Anuphan" font-size="6.5" font-weight="700" fill="#fff"></text>
      <g clip-path="url(#scr${id})">${page}
        <g class="wscan"><rect x="124" y="46" width="60" height="6" fill="${rim}" opacity=".35"/><rect x="124" y="51" width="60" height="1.2" fill="#fff"/></g>
      </g></g>`;
}

// ownFace: a face drawn by bodies.js to use instead of the shared one
function nebula(state, id, mood = "", ownFace = "") {
  const cloud = [[60, 100, 24], [80, 88, 30], [100, 100, 24], [80, 110, 26]];
  const circles = cloud.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const glints = Array.from({ length: 12 }, () => {
    const a = rnd() * Math.PI * 2, r = 18 + Math.sqrt(rnd()) * 16;
    return `<circle cx="${80 + Math.cos(a) * r * 1.3}" cy="${100 + Math.sin(a) * r}" r="${.8 + rnd() * 1.1}" fill="${rnd() > .5 ? "#7FF3FF" : "#FF8BDD"}"/>`;
  }).join("");
  const rim = BEAM[state], limp = state === "work" && mood === "spent"; // worn out: the antenna folds, the star slides down
  const furf = `class="fur" fill="url(#furfill${id})" filter="url(#fur${id})"`;
  const STAR = "M80,113 L83.5,120 L91,121 L85.5,126.5 L87,134 L80,130.5 L73,134 L74.5,126.5 L69,121 L76.5,120 Z";
  const arm = (x, y, rx, ry, turn) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${x} ${y})" ${furf}/>`;
  // waiting: both arms held out for a hug; done: holds its star up over its head
  const arms = state === "wait" ? `<g class="a-hugL">${arm(32, 98, 8, 15, -68)}</g><g class="a-hugR">${arm(128, 98, 8, 15, 68)}</g>`
    : ""; // working: the paws are in front, on the star
  const crown = state === "done"
    ? `<g class="a-star"><path transform="translate(80 48) scale(1.25) translate(-80 -124)" d="${STAR}" fill="#FFFBE0" stroke="#FFFBE0" stroke-width="3" stroke-linejoin="round" filter="url(#neon${id})"/>${arm(51, 64, 5.5, 19, 36)}${arm(109, 64, 5.5, 19, -36)}</g>`
    : "";
  const rest = state === "sleep"; // asleep it hugs a small star
  const limbs = `<ellipse cx="70" cy="132" rx="9" ry="6" ${furf}/><ellipse cx="90" cy="132" rx="9" ry="6" ${furf}/>${rest ? "" : arms}`;
  const pats = state === "work" ? `<g class="a-make"><path transform="translate(80 ${limp ? 130 : 126}) scale(.95) translate(-80 -124)" d="${STAR}" fill="#FFF6B0" stroke="#FFF6B0" stroke-width="3" stroke-linejoin="round" filter="url(#neon${id})"/></g>
    <g class="a-patL">${arm(62, 126, 8, 6.5, 12)}</g><g class="a-patR">${arm(98, 126, 8, 6.5, -12)}</g>` : "";
  const hug = rest ? `<path d="${STAR}" fill="#FFF6B0" stroke="#FFF6B0" stroke-width="3" stroke-linejoin="round" filter="url(#neon${id})"/>
    <ellipse cx="66" cy="125" rx="9" ry="6" transform="rotate(12 66 125)" ${furf}/><ellipse cx="94" cy="125" rx="9" ry="6" transform="rotate(-12 94 125)" ${furf}/>` : "";
  return `<svg viewBox="20 36 120 104" class="act act-nebula-${state} feel-${mood || "calm"}">
    <defs>
      <filter id="neon${id}" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <filter id="halo${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
      <filter id="soft${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
      <filter id="blush${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter>
      <filter id="fur${id}" x="-25%" y="-25%" width="150%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4"/>
        <feDisplacementMap in="SourceGraphic" scale="8" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <radialGradient id="furfill${id}" cx="35%" cy="25%" r="85%">
        <stop offset="0" stop-color="${HOLO[state][0]}" stop-opacity=".95"/><stop offset=".55" stop-color="${HOLO[state][1]}" stop-opacity=".75"/><stop offset="1" stop-color="${HOLO[state][2]}" stop-opacity=".55"/>
      </radialGradient>
      <clipPath id="clip${id}">${circles}</clipPath>
      <pattern id="lines${id}" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1.1" fill="#02141F" opacity=".45"/></pattern>
      <linearGradient id="band${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <g class="fig">
    <g fill="${rim}" opacity=".5" filter="url(#halo${id})" transform="translate(80 100) scale(1.08) translate(-80 -100)">${circles}</g>
    <path d="${limp ? "M80,62 Q86,44 101,57" : "M80,62 Q78,52 84,44"}" stroke="#C9B6FF" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <g${limp ? ' transform="translate(18 17)"' : ""}><circle cx="84" cy="42" r="9" fill="${LAMP[state]}" opacity=".3"/><circle cx="84" cy="42" r="4.5" fill="${LAMP[state]}" filter="url(#neon${id})"/></g>
    ${limbs}
    <g ${furf}>${circles}</g>
    <g class="skin" clip-path="url(#clip${id})">
      <rect x="20" y="36" width="120" height="104" fill="url(#lines${id})"/>
      <rect class="scan" x="20" y="134" width="120" height="14" fill="url(#band${id})"/>
      <path d="M40,124 Q80,146 120,124" stroke="${rim}" stroke-width="6" fill="none" opacity=".35" filter="url(#soft${id})"/>
      <g style="transform-origin:80px 100px;${state === "work" ? "animation:spin 5s linear infinite" : ""}">${glints}</g>
    </g>
    ${crown}
    ${rest ? `<g transform="translate(0 -6)">${face(state, id, mood).replace(/<g class="mouth">[^]*?<\/g>/, `<g class="mouth"><path d="M76,110 Q80,114 84,110" stroke="#06202E" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>`)}</g>` : ownFace || face(state, id, mood)}
    ${hug}${pats}
    </g>
    ${scanScreen(state, id)}
  </svg>`;
}

const style = document.createElement("style");
style.textContent = "@keyframes spin { to { transform: rotate(360deg); } }";
document.head.append(style);

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const orbs = [];
let pointed = ""; // the job under the pointer, by its light or by its name
const DOT = { working: "#39FF9E", waiting: "#FF7A3D", done: "#FFE45C", sleeping: "#7C86C4", trouble: "#FF7A3D" };
// a state mark that differs by shape as well as colour, so people who cannot tell orange from green or yellow still can:
// working diamond · waiting triangle · done circle · resting short bar · worth a look cross
const mark = st => `<i class="mk mk-${st}" style="--k:${DOT[st] || DOT.sleeping}" aria-hidden="true"></i>`;
const SAY = tr({ working: "กำลังทำ", waiting: "รอคุณตอบ", done: "เพิ่งเสร็จ", sleeping: "พัก", trouble: "อาจมีปัญหา" },
  { working: "Working", waiting: "Needs a reply", done: "Just finished", sleeping: "Resting", trouble: "Needs a look" });
// a job stuck on a tool or editing the same file as another keeps its own state (st) and says why in `trouble`;
// everything drawn uses this: worth a look, unless a person has to answer it anyway or it has only just finished
const seenAs = o => o.trouble && o.st !== "waiting" && !(o.st === "done" && o.fresh) ? "trouble" : o.st;
// which job the character talks about, and the order of the strip and the list. Just finished goes before worth a look:
// it lasts 90 seconds, while a shared file can stay worth a look for 30 minutes and would hide it
const rankOf = o => ({ waiting: 0, done: o.fresh === false ? 4 : 1, trouble: 2, working: 3, sleeping: 5 })[seenAs(o)];
// waiting comes in two kinds: a question to answer, or a tool call to allow (wf = "approval")
const sayOf = s => s.st === "waiting" && s.wf === "approval" ? tr("รอคุณอนุญาต", "Needs permission") : SAY[seenAs(s)];
// tool names in plain words, shared by the card, the full screen and the voice
const VERB = tr({ Read: "อ่าน", Grep: "ค้น", Glob: "หาไฟล์", Edit: "แก้", Write: "เขียน", Bash: "รันคำสั่ง", WebFetch: "เปิดเว็บ", WebSearch: "ค้นเว็บ", Task: "เรียกตัวช่วย", Agent: "เรียกตัวช่วย", TodoWrite: "จดรายการงาน", Skill: "ใช้ skill", AskUserQuestion: "ถามคำถาม", ToolSearch: "หาเครื่องมือ" },
  { Read: "Reading", Grep: "Searching", Glob: "Finding files", Edit: "Editing", Write: "Writing", Bash: "Running", WebFetch: "Opening", WebSearch: "Web search:", Task: "Sending a helper:", Agent: "Sending a helper:", TodoWrite: "Updating the to-do list", Skill: "Using skill", AskUserQuestion: "Asking a question", ToolSearch: "Looking for a tool:" });
// in English, the same with nothing after it
const VERB_ALONE = tr({}, { Read: "Reading a file", Grep: "Searching files", Edit: "Editing a file", Write: "Writing a file", Bash: "Running a command", WebFetch: "Opening a web page", WebSearch: "Searching the web", Skill: "Using a skill" });
const taskParts = task => {
  const t = String(task || ""), m = t.match(/^(\w+):\s*(.*)$/);
  if (m) return [VERB[m[1]] || m[1], m[2]];
  if (VERB[t]) return [VERB_ALONE[t] || VERB[t].replace(/:$/, ""), ""]; // a tool with nothing to say about it, such as AskUserQuestion
  return /^[\w.-]+_[\w.-]+$/.test(t) ? [tr("ใช้เครื่องมือ", "Using"), t] : ["", t]; // a bare tool name such as some_tool_name
};
// line icons in the HUD's angular style (square caps, mitred corners), drawn inline so nothing loads from the web
const ICON_PATHS = {
  expand: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  shrink: "M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5",
  panels: "M3 5h18v14H3zM8 5v14M16 5v14",
  float: "M3 5h18v14H3zM12 12h6v4h-6z",
  sound: "M4 9h4l5-4v14l-5-4H4zM16.5 9.5q1.5 1.2 1.5 2.5t-1.5 2.5M18.5 6.5q3 2.3 3 5.5t-3 5.5",
  alerts: "M4 9h4l5-4v14l-5-4H4zM16.5 9.5q1.5 1.2 1.5 2.5t-1.5 2.5",
  mute: "M4 9h4l5-4v14l-5-4H4zM16 9.5l5 5M21 9.5l-5 5",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M13 5h4v4h-4zM7 15h4v4H7z",
  chat: "M7 4h13v11h-9l-5 4v-4H4V7zM8 9h8M8 12h5",
  info: "M12 3l9 9-9 9-9-9zM12 11v5M12 7.5v1",
  close: "M6 6l12 12M18 6L6 18",
  down: "M6 9l6 6 6-6", up: "M6 15l6-6 6 6", next: "M9 6l6 6-6 6", prev: "M15 6l-6 6 6 6",
  jobs: "M4 6h16M4 12h16M4 18h10",
  bolt: "M13 3L5 14h6l-1 7 8-11h-6z",
  folder: "M3 6h6l2 2h10v11H3z",
  read: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7",
  search: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM15.5 15.5L21 21",
  edit: "M4 20l1-5L15 5l4 4L9 19zM13 7l4 4",
  write: "M6 3h9l4 4v14H6zM14 3v5h5M12.5 11v6M9.5 14h6",
  run: "M3 5h18v14H3zM7 10l3 2-3 2M12 15h5",
  web: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM3 12h18M12 3q4 4 4 9t-4 9q-4-4-4-9t4-9z",
  agent: "M9 2h6v5H9zM3 17h6v5H3zM15 17h6v5h-6zM12 7v5M6 17v-3h12v3",
  todo: "M4 6l2 2 3-3M11 7h9M4 15l2 2 3-3M11 16h9",
  skill: "M12 3v5M12 16v5M3 12h5M16 12h5M7 7l2.5 2.5M14.5 14.5L17 17M17 7l-2.5 2.5M9.5 14.5L7 17",
  pin: "M8 3h8M9.5 3v6L7 13h10l-2.5-4V3M12 13v8",
  start: "M7 5l12 7-12 7z", stop: "M6 6h12v12H6z",
};
const icon = (name, label = "") =>
  `<svg class="ic" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><path d="${ICON_PATHS[name] || ICON_PATHS.bolt}"/></svg>`;
const VERB_ICON = { Read: "read", Grep: "search", Glob: "search", WebSearch: "search", Edit: "edit", Write: "write", Bash: "run", WebFetch: "web", Task: "agent", Agent: "agent", TodoWrite: "todo", Skill: "skill", AskUserQuestion: "chat", ToolSearch: "search" };
// "Edit: menu.html" as an icon (its name on hover) and the target, for lists where words pile up
const taskHTML = task => {
  const t = String(task || ""), m = t.match(/^(\w+):\s*(.*)$/);
  const [verb, rest] = taskParts(t);
  if (!verb) return esc(rest);
  const ic = VERB_ICON[m ? m[1] : t] || "bolt";
  if (!rest) return `<span class="verb">${icon(ic)}</span>${esc(verb)}`; // nothing beside the icon: say it in words
  return `<span class="verb" data-tip="${esc(verb)}">${icon(ic, esc(verb))}</span>${esc(rest)}`;
};
const taskText = task => { const [v, rest] = taskParts(task); return v ? `${v} ${rest}`.trim() : rest; };
// where a job was opened, as the logs name it, in words
const appName = a => ({ cli: "terminal", "t3-code": "T3 Code", "claude-desktop": tr("แอป Claude", "Claude app") }[a] || (/vscode/.test(a || "") ? "VS Code" : a || ""));
const goLabel = s => seenAs(s) === "trouble" ? tr("ไปดู", "View") : s.st !== "waiting" ? tr("เปิดงาน", "Open") : s.wf === "approval" ? tr("ไปอนุญาต", "Open to allow") : tr("ไปตอบ", "Open to reply");
const kTok = n => n < 1e3 ? `${n}` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1e3)}K`; // 88K, 400K, 1M
const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// ---- pinned jobs: first in every list, and a bigger party when one is done. Kept by the server (bodies.js), with a copy in this browser ----
const PIN_KEY = "tinyPal.pins";
const readPins = () => { try { const p = JSON.parse(localStorage.getItem(PIN_KEY) || "[]"); return new Set(Array.isArray(p) ? p : []); } catch { return new Set(); } };
let pins = readPins();
const pinMark = o => o.pin ? icon("pin", tr("ปักหมุดไว้", "Pinned")) : "";
const pinnedFirst = (a, b) => !!b.pin - !!a.pin;
function repaintLive() {
  if (!lastCity) return;
  lastSig = ""; paintLive(viewOf(lastCity));
  window.onLive?.(lastCity.people || [], liveDetail);
}
function togglePin(key) {
  pins = readPins(); // another tab may have changed them
  const on = !pins.delete(key);
  if (on) pins.add(key);
  window.tinyPalSound?.(on ? "pin" : "unpin"); // voice.js
  try { localStorage.setItem(PIN_KEY, JSON.stringify([...pins].slice(-50))); } catch {} // closed jobs drop off the old end
  window.tinyPalBodies?.save({ pins: { [key]: on } });
  repaintLive();
}
window.onPalPins = () => { pins = readPins(); repaintLive(); }; // changed in another browser
addEventListener("storage", e => { if (e.key === PIN_KEY) { pins = readPins(); repaintLive(); } });

// bottom strip: what the character is busy with in words, then a count per state with its shape mark
// (the small window keeps only the counts, and names the most urgent one)
const STRIP = { wait: s => s?.wf === "approval" ? tr("รอคุณอนุญาต", "Needs permission") : tr("รอคุณตอบ", "Needs a reply"), done: () => SAY.done, work: () => SAY.working, sleep: () => tr("พักอยู่", "Resting"), trouble: () => SAY.trouble };
const SHORT = tr({ waiting: "รอคุณตอบ", done: "เสร็จ", working: "ทำอยู่", sleeping: "พัก", trouble: "อาจมีปัญหา" },
  { waiting: "Waiting", done: "Done", working: "Working", sleeping: "Resting", trouble: "Needs a look" });
function paintStrip(win, sessions) {
  const hud = win.querySelector(".hud");
  if (!hud) return;
  const count = st => sessions.filter(o => seenAs(o) === st).length;
  const sts = [...new Set([...sessions].sort((a, b) => rankOf(a) - rankOf(b)).map(seenAs))];
  // cheerful only to say something (welcome back, a special day): the words still tell how the lead job really is
  const lead = sessions.find(o => o.key === win.dataset.lead), really = lead && { waiting: "wait", trouble: "trouble", sleeping: "sleep" }[seenAs(lead)];
  const st = win.dataset.state === "done" ? really || (count("done") ? "done" : "sleep") : win.dataset.state;
  hud.innerHTML = `<span class="say">${(STRIP[st] || STRIP.sleep)(sessions.find(o => o.key === win.dataset.lead) || sessions[0])}</span>`
    + `<span class="n" aria-label="${sts.map(st => `${SAY[st]} ${count(st)}`).join(" ")}">${sts.map((st, i) => `<span>${mark(st)}${count(st)}${i === 0 ? `<small>${SHORT[st]}</small>` : ""}</span>`).join("")}</span>`;
}
// large window: the open jobs beside the character, waiting ones first; a row opens the same card as its orb
function paintSide(win, sessions) {
  if (win.dataset.layout === "full") return;
  let side = win.querySelector(".jobs-side");
  if (!side) {
    side = document.createElement("div");
    side.className = "jobs-side";
    side.addEventListener("click", e => {
      const li = e.target.closest("li[data-key]");
      const s = li && (win._sessions || []).find(o => o.key === li.dataset.key);
      if (s) openCard(win, win === live ? liveDetail.get(s.key) || s : s);
    });
    win.append(side);
    // the row of the job whose card is open stays lit, so the card, its orb and its row read as one
    new MutationObserver(() => markOpenRow(win)).observe(win, { childList: true });
  }
  const up = o => o.pin || seenAs(o) !== "sleeping"; // a pinned job stays in the list while it rests
  const busy = sessions.filter(up).sort((a, b) => pinnedFirst(a, b) || rankOf(a) - rankOf(b)), resting = sessions.filter(o => !up(o)), MAX = 5;
  const row = o => `<li class="${o.st === "waiting" || seenAs(o) === "trouble" ? "w" : o.st === "sleeping" ? "r" : ""}" data-key="${esc(o.key)}" title="${esc(o.name)}">${mark(seenAs(o))}<b>${pinMark(o)}${esc(o.name)}</b><span class="t">${seenAs(o) === "trouble" ? esc(o.trouble) : o.st === "waiting" ? sayOf(o) : o.st === "sleeping" ? SAY.sleeping : o.task ? taskHTML(o.task) : SAY[o.st]}</span></li>`;
  // nothing busy: list the resting jobs instead of leaving the panel empty
  const shown = busy.length ? busy : resting;
  side.innerHTML = `<h3>${busy.length ? tr("งานที่เปิดอยู่", "Open jobs") : tr("ทุกงานพักอยู่", "All resting")}<span>${tr(`${sessions.length} งาน`, nOf(sessions.length, "job"))}</span></h3>`
    + (shown.length ? `<ul>${shown.slice(0, MAX).map(row).join("")}</ul>${shown.length > MAX ? `<div class="more">${tr(`อีก ${shown.length - MAX} งาน`, `${shown.length - MAX} more`)}</div>` : ""}` : `<div class="more none">${tr("ตอนนี้ยังไม่มีงาน เปิด Claude Code แล้วงานจะโผล่มาตรงนี้", "No open jobs. Start Claude Code and your jobs show up here")}</div>`)
    + (busy.length && resting.length ? `<div class="rest">${mark("sleeping")} ${tr(`พัก ${resting.length} งาน`, `${resting.length} resting`)}</div>` : "");
  markOpenRow(win);
}
function markOpenRow(win) {
  const key = win.querySelector(":scope > .card.pop")?.dataset.key || "";
  win.querySelectorAll(".jobs-side li[data-key]").forEach(li => li.classList.toggle("on", !!key && li.dataset.key === key));
}

// the character this browser was given (bodies.js picks one at random the first time); the nebula without bodies.js
const palChar = () => window.tinyPalBodies?.mine();
// worth a look: the job is still going, so the character keeps its working pose, with a worried face, in the orange of waiting
const palDraw = (state, id, mood) => {
  const draw = palChar()?.draw || nebula;
  if (state !== "trouble") return draw(state, id, mood);
  const swap = new Map([[BEAM.work, BEAM.trouble], [LAMP.work, LAMP.trouble], ...HOLO.work.map((c, i) => [c, HOLO.trouble[i]])]);
  return draw("work", id, "worried").replace(/#[0-9A-F]{6}\b/g, c => swap.get(c) || c);
};
// lines that follow the character's personality; these are the plain ones
const PLAIN_VOICE = {
  ...tr({
    hello: "สวัสดี", rest: "ไม่มีงานเหลือ พักก่อนนะ", restAfter: n => `${n} เสร็จไปแล้ว พักก่อนนะ`,
    done: n => `${n} เสร็จแล้ว!`, wait: (n, what) => `${n} ${what}อยู่`, waitSay: (n, what) => `${n} ${what}อยู่นะ`,
    days: { "12-25": ["เมอร์รี่คริสต์มาส", "ขอให้เป็นคริสต์มาสที่ดีนะ", "สุขสันต์วันคริสต์มาส"], "01-01": ["สวัสดีปีใหม่", "ขอให้เป็นปีใหม่ที่ดีนะ", "สุขสันต์วันปีใหม่"], "02-14": ["สุขสันต์วันวาเลน\u2060ไทน์", "ขอให้เป็นวันวาเลน\u2060ไทน์ที่ดีนะ", "วันนี้บอกรักใครหรือยัง"],
      "12-25 before": ["ใกล้คริสต์มาสแล้วนะ", "อีกไม่นานก็คริสต์มาสแล้ว"], "12-25 after": ["คริสต์มาสปีนี้เป็นไงบ้าง", "คริสต์มาสผ่านไปแล้ว แต่หิมะยังอยู่"], "01-01 before": ["วันสุดท้ายของปีแล้ว", "คืนนี้รอปีใหม่ด้วยกันนะ"], "01-01 after": ["เพิ่งปีใหม่เอง ค่อย ๆ เริ่มก็ได้", "ปีใหม่นี้เป็นไงบ้าง"], "02-14 before": ["พรุ่งนี้วันวาเลน\u2060ไทน์แล้ว", "ใกล้วาเลน\u2060ไทน์แล้วนะ"], "lunar before": ["พรุ่งนี้ตรุษจีนแล้ว", "ใกล้ตรุษจีนแล้วนะ"], lunar: ["สุขสันต์วันตรุษจีน", "ตรุษจีนปีนี้ ขอให้โชคดีทั้งปี", "ขอให้เป็นตรุษจีนที่ดีนะ"] }, pets: ["สบายจัง", "ขอบคุณนะ"],
  }, {
    hello: "Hi!", rest: "No jobs left. Time for a rest", restAfter: n => `${n} is done. Time for a rest`,
    done: n => `${n} is done!`, wait: (n, what) => `${n} ${what}`, waitSay: (n, what) => `${n} ${what}`,
    days: { "12-25": ["Merry Christmas!", "Have a lovely Christmas", "Enjoy your Christmas Day"], "01-01": ["Happy New Year!", "Have a great New Year", "All the best for the New Year"], "02-14": ["Happy Valentine's Day!", "Have a lovely Valentine's Day", "Told anyone you love them yet today?"],
      "12-25 before": ["It's almost Christmas", "Christmas is just around the corner"], "12-25 after": ["How was your Christmas?", "Christmas is over, but the snow is still here"], "01-01 before": ["It's the last day of the year", "Let's wait for the New Year together tonight"], "01-01 after": ["The New Year just started. Take it easy", "How is your New Year so far?"], "02-14 before": ["It's Valentine's Day tomorrow", "It's almost Valentine's Day"], "lunar before": ["Lunar New Year is tomorrow", "It's almost Lunar New Year"], lunar: ["Happy Lunar New Year!", "Good luck all through this Lunar New Year", "Have a lovely Lunar New Year"] }, pets: ["That feels nice", "Thank you"],
  }),
};
const palId = () => palChar()?.id || "nebula";
const palVoice = () => ({ ...PLAIN_VOICE, ...(palChar()?.voice || {}) });
// another character was picked: draw it everywhere on this page
window.palRedraw = () => {
  dispatchEvent(new Event("tinypal:character"));
  document.querySelectorAll(".win").forEach(w => {
    const b = w.querySelector(".stage .body");
    if (b && w._wi !== undefined) b.innerHTML = palDraw(w.dataset.state, w._wi, w.dataset.mood || "");
  });
  if (typeof live !== "undefined" && live) { lastSig = ""; poll(); }
};

// flakes of light falling slowly through the beam. Each one's place in its fall comes from the clock, so a repaint does
// not start the snow over. Only dots fall in the middle, where the see-through body would show them on its face; kept still for people who turn motion off
function snow() {
  const el = document.createElementNS(NS, "svg"), now = performance.now() / 1000;
  el.setAttribute("class", "layer snow"); el.setAttribute("width", 1); el.setAttribute("height", 1); el.setAttribute("aria-hidden", "true");
  el.innerHTML = Array.from({ length: 11 }, (_, n) => {
    const i = n * 2, x = (i * 61.8) % 270 - 135, size = Math.abs(x) < 55 ? 1.5 : i % 4 === 0 ? 5 : i % 4 === 2 ? 3.6 : 1.5, sec = 11 + (i * 7) % 8, at = (now + i * 4.7) % sec;
    const arms = [0, 60, 120].map(a => `<path d="M0,${-size}V${size}" transform="rotate(${a})"/>`).join("");
    return `<g transform="translate(${x.toFixed(1)})"><g class="flake" style="--y:${(at / sec * 170 - 100).toFixed(0)}px;--sway:${i % 2 ? 9 : -9}px;animation-duration:${sec}s;animation-delay:${-at.toFixed(2)}s">`
      + (size > 2 ? `<g fill="none" stroke="#DFF6FF" stroke-width="1.1" stroke-linecap="round">${arms}</g>` : `<circle r="${size}" fill="#DFF6FF"/>`) + "</g></g>";
  }).join("");
  return el;
}

// fireworks behind the character: a pinned job is done, or a new version is in. Every spark's place comes from the
// clock, so a repaint carries on where it was. People who turn motion off see two of them stand still
const PARTY_MS = 6000;
let partyAt = 0, partyDue = 0;
// where it opens, when (seconds), how far the sparks fly, how many, color. The second one is the big one
const BURSTS = [[-100, -34, 0, 44, 22, "#00E5FF"], [92, -62, .55, 78, 38, "#FFE45C"], [-74, -72, 1.5, 54, 26, "#FF3DCB"],
  [128, -8, 2.1, 38, 20, "#A78BFF"], [-118, -26, 2.8, 70, 34, "#FFE45C"], [70, -70, 3.5, 50, 26, "#FF3DCB"], [-60, -80, 3.9, 36, 18, "#00E5FF"]];
const CLIMB = .5, FLY = 1.6; // seconds up, seconds open
const chance = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }; // the same every time
// thrown out fast, slowed by the air, pulled down
const sparkAt = (a, far, t) => { const go = far * (1 - Math.exp(-3.4 * t)); return [Math.cos(a) * go, Math.sin(a) * go + 15 * t * t]; };
// a line that is thin at its old end and full at its new end
function taper(points, w) {
  const side = points.map(([x, y], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)], [bx, by] = points[Math.min(points.length - 1, i + 1)], d = Math.hypot(bx - ax, by - ay) || 1, h = w * i / (points.length - 1) / 2;
    return [x, y, (by - ay) / d * h, (ax - bx) / d * h];
  }), at = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
  return `M${side.map(([x, y, u, v]) => at(x + u, y + v)).join("L")}L${side.reverse().map(([x, y, u, v]) => at(x - u, y - v)).join("L")}Z`;
}
const dot = (x, y, r) => `M${(x - r).toFixed(1)},${y.toFixed(1)}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`;
function drawBurst(g, i, t) { // t: seconds since this one took off
  const [, y, , far, many] = BURSTS[i], [haze, tail, head] = g.children, open = t - CLIMB;
  if (t < 0 || open > FLY) { g.style.display = "none"; return; }
  g.style.display = "";
  let far0 = "", near = "", tips = "";
  if (open < 0) { // still climbing, slower and slower
    const up = s => { const k = 1 - Math.max(0, s) / CLIMB; return [Math.sin(s * 9 + i) * 1.2, (66 - y) * k * k]; };
    near = taper([0, 1, 2, 3, 4].map(k => up(t - .16 + k * .04)), 2.4);
    tips = dot(...up(t), 1.3);
  } else for (let k = 0; k < many; k++) {
    const n = i * 50 + k, a = (k + chance(n) * .8) / many * Math.PI * 2, reach = far * (.45 + .55 * Math.sqrt(chance(n + .3))), life = FLY * (.7 + .3 * chance(n + .6));
    if (open > life) continue;
    const left = 1 - open / life, back = Math.min(open, .3), path = m => Array.from({ length: 6 }, (_, q) => sparkAt(a, reach, open - back * m * (1 - q / 5)));
    far0 += taper(path(1), 2.6 * left + .4);
    near += taper(path(.45), 2.2 * left + .3);
    if (left > .45 || chance(n + Math.floor(open * 14)) > .4) tips += dot(...sparkAt(a, reach, open), +(.5 + .8 * left).toFixed(2)); // embers flicker as they go out
  }
  const fade = open < 0 ? 1 : Math.min(1, (FLY - open) / .7);
  haze.setAttribute("d", far0); tail.setAttribute("d", near); head.setAttribute("d", tips);
  haze.setAttribute("opacity", (.4 * fade).toFixed(2)); tail.setAttribute("opacity", (.9 * fade).toFixed(2)); head.setAttribute("opacity", Math.min(1, fade * 1.4).toFixed(2));
}
let sky = null;
function drawParty() {
  if (!sky?.isConnected) return;
  const sec = (Date.now() - partyAt) / 1000;
  [...sky.children].forEach((g, i) => drawBurst(g, i, !reduce ? sec - BURSTS[i][2] : i === 1 || i === 2 ? CLIMB + .45 : -1));
}
function fireworks() {
  sky = document.createElementNS(NS, "svg");
  sky.setAttribute("class", "layer fireworks"); sky.setAttribute("width", 1); sky.setAttribute("height", 1); sky.setAttribute("aria-hidden", "true");
  sky.innerHTML = BURSTS.map(([x, y, , , , c]) => `<g transform="translate(${x} ${y})" fill="${c}" style="display:none"><path stroke="${c}" stroke-opacity=".35" stroke-width="2.5" stroke-linejoin="round"/><path/><path fill="#FFFDF2"/></g>`).join("");
  return sky;
}
function startParty() {
  partyAt = Date.now(); partyDue = 0;
  live.querySelector(".fireworks")?.remove();
  live.querySelector(".stage .pad")?.after(fireworks());
  drawParty();
  (window.tinyPalTimerHost || window).setTimeout(() => { if (Date.now() - partyAt >= PARTY_MS) live.querySelector(".fireworks")?.remove(); }, PARTY_MS + 50);
}
// nobody can see the page: the party waits for someone to look, for as long as the light of a done job stays yellow
window.tinyPalParty = () => { if (document.hidden && !window.tinyPalFloating) partyDue = Date.now(); else startParty(); };
document.addEventListener("visibilitychange", () => { if (!document.hidden && partyDue && Date.now() - partyDue < DONE_ORB_SEC * 1000) startParty(); });

// the wish on a special day comes with something to see: a present that opens (Christmas), the number of the new year,
// a heart (Valentine's Day), and the last ten seconds of the old one. Drawn from the clock like the fireworks
const SCENE_MS = 7000, OPENS = 1.4, CARD_AT = { gift: 2.1, year: .2, love: .2, lunar: .2 }; // OPENS: when the lid flies off, just as the bells end and the character speaks
let scene = null, sceneEl = null; // { kind: "gift" | "year" | "love" | "lunar" | "count", at }
const GIFT_COLORS = ["#FFE45C", "#00E5FF", "#FF3DCB", "#FFFDF2"];
const STAR = Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? .45 : 1; return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`; }).join(" ");
const popIn = t => { const k = Math.min(1, Math.max(0, t)) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; }; // a little too big, then back
const yearNow = () => new Date().getFullYear() + (LANG === "th" ? 543 : 0);
const toMidnight = () => { const d = new Date(); return d.getMonth() === 11 && d.getDate() === 31 ? new Date(d.getFullYear() + 1, 0, 1) - d : Infinity; };
function giftAt(t) {
  const out = Math.min(1, (SCENE_MS / 1000 - t) / .8), shake = t > .7 && t < OPENS ? Math.sin(t * 42) * 5 : 0, on = t > OPENS ? 1 : 0, open = popIn((t - OPENS) / .4) * on;
  const s = t - OPENS, lit = on * (Math.min(1, s / .15) * .55 + .45 * Math.exp(-s * 1.6)); // a flash, then a glow
  const small = /^(ufo|rock)$/.test(palChar()?.id), size = popIn(t / .45) * (small ? .82 : 1); // these two are wide at the bottom
  let stars = "";
  if (on) for (let k = 0; k < 26; k++) { // all at once, then drifting down
    const life = 2.4 + chance(k) * 2.4;
    if (s > life) continue;
    const go = 1 - Math.exp(-3.2 * s), x = (k / 25 - .5) * 92 * go * (.6 + chance(k + .4) * .6) + Math.sin(s * 2 + k) * 2 * go, y = -22 - (34 + chance(k + .7) * 58) * go + 9 * s + 1.5 * s * s;
    const r = (2.2 + chance(k + .2) * 3) * Math.min(1, s * 8);
    stars += `<polygon points="${STAR}" fill="${GIFT_COLORS[k % 4]}" opacity="${Math.min(1, (life - s) * 1.2).toFixed(2)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(s * 70 * (k % 2 ? 1 : -1)).toFixed(0)}) scale(${r.toFixed(2)})"/>`;
  }
  // see-through with fine lines, like the character
  const pane = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="none" stroke="#FF3DCB" stroke-width="4" opacity=".22"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#FF3DCB" fill-opacity=".3" stroke="#FF8BDD" stroke-width="1.1"/><rect x="-3" y="${y}" width="6" height="${h}" fill="#FFE45C" opacity=".8"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#giftLines)"/>`;
  return `<g transform="translate(${small ? -82 : -76} 76) scale(${size.toFixed(3)}) rotate(${shake.toFixed(1)})" opacity="${Math.max(0, out).toFixed(2)}">
    <defs><linearGradient id="giftLight" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFE45C" stop-opacity=".7"/><stop offset="1" stop-color="#FFE45C" stop-opacity="0"/></linearGradient>
      <pattern id="giftLines" width="4" height="2.6" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#070B1A" opacity=".5"/></pattern></defs>
    <path d="M-13,-20H13L25,-80H-25Z" fill="url(#giftLight)" opacity="${lit.toFixed(2)}"/>
    ${pane(-15, -21, 30, 21)}
    <g transform="translate(${(-15 * open).toFixed(1)} ${(-7 * open).toFixed(1)}) rotate(${(-38 * open).toFixed(1)} 0 -24)">${pane(-17.5, -28, 35, 7)}
      <path d="M0,-28C-4,-38 -14,-37 -11,-31C-9,-28 -4,-28 0,-28C4,-38 14,-37 11,-31C9,-28 4,-28 0,-28Z" fill="#FFE45C" fill-opacity=".2" stroke="#FFE45C" stroke-width="1.6" stroke-linejoin="round"/></g>${stars}</g>`;
}
// hearts of light rising on both sides of the character
const HEART = "M0,3.6C-6,-1 -4.6,-5.4 -2.2,-5.4C-.9,-5.4 0,-4.2 0,-3.4C0,-4.2 .9,-5.4 2.2,-5.4C4.6,-5.4 6,-1 0,3.6Z";
const HEART_COLORS = ["#FF3DCB", "#FF8BDD", "#A78BFF"];
function heartsAt(t) {
  const out = Math.min(1, (SCENE_MS / 1000 - t) / .8);
  return Array.from({ length: 12 }, (_, k) => {
    const s = t - k * .28; // one after another
    if (s < 0) return "";
    const up = (s % 4) / 4, right = k % 2 === 1, c = HEART_COLORS[k % 3];
    const x = (right ? 132 + chance(k) * 10 : -48 - chance(k) * 40) + Math.sin(s * 1.6 + k) * 5; // on the right, past the card
    return `<path d="${HEART}" transform="translate(${x.toFixed(1)} ${(62 - up * 128).toFixed(1)}) rotate(${(Math.sin(s + k) * 12).toFixed(0)}) scale(${(1.1 + chance(k + .3) * 1.5).toFixed(2)})" fill="${c}" fill-opacity=".28" stroke="${c}" stroke-width=".9" opacity="${Math.max(0, out * Math.min(1, up * 6, (1 - up) * 3)).toFixed(2)}" style="filter:drop-shadow(0 0 2px ${c})"/>`;
  }).join("");
}
// between the speech bubble and the top of the character, smaller where there is less room
function numberSpot(most) {
  const st = live.querySelector(".stage").getBoundingClientRect(), b = live.querySelector(".bubble")?.getBoundingClientRect();
  const from = Math.max(-114, b?.height && st.width ? (b.bottom - st.top) / st.width : -114), room = Math.max(16, -54 - from);
  return [-54 - room / 2, Math.min(most, room * 1.1)];
}
const bigNumber = (n, most, scale, opacity, [mid, size] = numberSpot(most)) => `<g transform="translate(0 ${mid.toFixed(1)}) scale(${scale.toFixed(3)})" opacity="${Math.max(0, opacity).toFixed(2)}" font-family="Chakra Petch" font-weight="700" font-size="${size}" text-anchor="middle" letter-spacing="2">
    <text y="${size * .35}" fill="#FFF3B0" style="filter:drop-shadow(0 0 1.5px #FFE45C) drop-shadow(0 0 7px #FFB52E)">${n}</text></g>`;
// the character projects a card, like the screen it reads from: a tree or a heart made of lines of text, or the number of the year.
// A beam goes down once and leaves the picture behind it. t: seconds since it was switched on
const TREE = [5, 12, 20, 10, 20, 30, 16, 28, 40];
const HEART_LINES = [[[-12, 9], [3, 9]], [[-16, 14], [2, 14]], [[-18, 36]], [[-18, 36]], [[-16, 32]], [[-13, 26]], [[-10, 20]], [[-6, 12]], [[-3, 6]]]; // [start, length] of each line
const heartCard = t => `<g transform="translate(154 78) scale(${(1 + .045 * Math.max(0, Math.sin(t * 5)) ** 3).toFixed(3)})">${HEART_LINES.flatMap((line, k) => line.map(([x, w]) =>
  `<rect x="${x}" y="${k * 4 - 18}" width="${w}" height="2.4" fill="${k % 3 === 1 ? "#FF8BDD" : "#FF3DCB"}" opacity="${(.72 + .28 * Math.sin(t * 3 + k)).toFixed(2)}"/>`)).join("")}</g>`;
// a red envelope, taller than wide: the flap goes up and gold comes out
function envelopeCard(t) {
  const open = t > 1.3 ? popIn((t - 1.3) / .4) : 0, s = Math.max(0, t - 1.5);
  const coins = Array.from({ length: 5 }, (_, k) => { const a = s * .9 - k * .16; if (a <= 0) return ""; const x = (k % 2 ? 1 : -1) * (4 + chance(k) * 19) * Math.min(1, a * 1.5), y = -10 - 44 * a + 40 * a * a; return y > 27 ? "" : `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(.8 + 1.9 * Math.abs(Math.cos(t * 6 + k)))}" ry="2.7" fill="#FFE45C"/>`; }).join("");
  return `<g transform="translate(154 ${f2(78 + .6 * Math.sin(t * 3))})">` + (open ? `<path d="M-11,-11L-8,${f1(-11 - 7 * open)}H8L11,-11Z" fill="#A32A44"/>` : "") + coins + [-11, -7, -3, 1, 5, 9, 13, 17, 21].map(y => `<rect x="-11" y="${y}" width="22" height="2.4" fill="#FF4D6D"/>`).join("")
    + (open ? "" : '<path d="M-11,-11L-7,-3H7L11,-11Z" fill="#FF7E93"/>')
    + '<path d="M0,-2.5L7,6L0,14.5L-7,6Z" fill="#04101E"/><path d="M0,-1L5.7,6L0,13L-5.7,6Z" fill="#FFE45C"/><path d="M0,2.6V9.4M-2.6,4.6H2.6M-2.6,7.4H2.6" stroke="#B3622A" stroke-width="1.1"/></g>';
}
function wishCard(kind, t) {
  if (t < 0) return "";
  const rim = BEAM.done, wide = Math.min(1, t / .3), beam = 48 + 58 * Math.min(1, Math.max(0, (t - .3) / 1.1)), out = Math.min(1, (SCENE_MS / 1000 - CARD_AT[kind] - t) / .6);
  const twinkle = k => (.65 + .35 * Math.sin(t * 3 + k * 2)).toFixed(2);
  const picture = kind === "love" ? heartCard(t) : kind === "lunar" ? envelopeCard(t) : kind === "gift"
    ? `<polygon points="${STAR}" transform="translate(154 55) scale(4)" fill="#FFE45C"/>` + TREE.map((w, k) => `<rect x="${154 - w / 2}" y="${60 + k * 4}" width="${w}" height="2" fill="#39FF88" opacity=".85"/><circle cx="${(154 + (w / 2 - 2) * (k % 2 ? 1 : -1) * (.3 + chance(k) * .6)).toFixed(1)}" cy="${61 + k * 4}" r="1.7" fill="${["#FFE45C", "#FF3DCB", "#00E5FF"][k % 3]}" opacity="${twinkle(k)}"/>`).join("") + '<rect x="151" y="96.5" width="6" height="5" fill="#FFE45C" opacity=".7"/>'
    : [[138, 62, 8, "#FF3DCB"], [169, 60, 9, "#00E5FF"], [154, 57, 6, "#A78BFF"]].map(([x, y, r, c], k) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="1.1" stroke-linecap="round" opacity="${twinkle(k)}">${Array.from({ length: 12 }, (_, q) => `<path d="M0,${-r * .4}V${-r * (q % 2 ? .75 : 1)}" transform="rotate(${q * 30})"/>`).join("")}</g>`).join("")
      + `<text x="154" y="93" text-anchor="middle" font-family="Chakra Petch" font-size="21" font-weight="700" fill="#FFF3B0" style="filter:drop-shadow(0 0 2px #FFB52E)">${yearNow()}</text><rect x="132" y="98.5" width="44" height="1.4" fill="#FFE45C" opacity=".6"/>`;
  return `<g opacity="${Math.max(0, out).toFixed(2)}" transform="translate(102 92) scale(${wide.toFixed(3)} 1) translate(-102 -92)">
    <defs><clipPath id="wishClip"><rect x="124" y="48" width="60" height="${(beam - 48).toFixed(1)}"/></clipPath><linearGradient id="wishCone" x1="0" x2="1"><stop offset="0" stop-color="${rim}" stop-opacity=".05"/><stop offset="1" stop-color="${rim}" stop-opacity=".35"/></linearGradient></defs>
    <path d="M102,92 L124,48 L124,106 Z" fill="url(#wishCone)"/><rect x="124" y="48" width="60" height="58" fill="#04101E" fill-opacity=".8" stroke="${rim}" stroke-width="1.2"/>
    <path d="M124,54 V48 H130 M178,48 H184 V54 M184,100 V106 H178 M130,106 H124 V100" fill="none" stroke="#fff" stroke-width="1.6"/>
    <g clip-path="url(#wishClip)">${picture}</g>${t > .3 && beam < 106 ? `<rect x="124" y="${(beam - 5).toFixed(1)}" width="60" height="5" fill="${rim}" opacity=".35"/><rect x="124" y="${beam.toFixed(1)}" width="60" height="1.2" fill="#fff"/>` : ""}</g>`;
}
let cardEl = null;
function drawScene() {
  if (!live) return;
  const left = toMidnight();
  if (left <= 10000) { if (scene?.kind !== "count") startScene("count"); }
  else if (scene?.kind === "count") { startScene("year"); window.tinyPalParty(); window.onNewYear?.(); } // midnight
  if (!scene || !sceneEl) return;
  const t = (Date.now() - scene.at) / 1000;
  if (scene.kind !== "count" && t * 1000 > SCENE_MS) { scene = null; placeScene(); return; }
  if (cardEl) { cardEl.innerHTML = wishCard(scene.kind, reduce ? 2 : t - CARD_AT[scene.kind]); live.classList.toggle("projecting", !!cardEl.innerHTML); }
  if (reduce) sceneEl.innerHTML = scene.kind === "gift" ? giftAt(3) : scene.kind === "love" ? heartsAt(4) : scene.kind === "count" ? bigNumber(Math.ceil(left / 1000), 40, 1, 1) : "";
  else if (scene.kind === "gift") sceneEl.innerHTML = giftAt(t);
  else if (scene.kind === "love") sceneEl.innerHTML = heartsAt(t);
  else if (scene.kind === "count") { const part = 1 - (left % 1000) / 1000; sceneEl.innerHTML = bigNumber(Math.ceil(left / 1000), 40, 1 + .35 * (1 - Math.min(1, part * 5)), part > .75 ? (1 - part) * 4 : 1); }
}
function placeScene() { // the present stands in front of the character, the seconds float above it, the card is part of its drawing
  sceneEl?.remove(); cardEl?.remove(); sceneEl = cardEl = null;
  live.classList.remove("projecting");
  const body = live.querySelector(".stage .body");
  if (!scene || !body) return;
  sceneEl = document.createElementNS(NS, "svg");
  sceneEl.setAttribute("class", `layer scene ${scene.kind}`); sceneEl.setAttribute("width", 1); sceneEl.setAttribute("height", 1); sceneEl.setAttribute("aria-hidden", "true");
  body.after(sceneEl);
  if (scene.kind === "count") return;
  cardEl = document.createElementNS(NS, "g");
  cardEl.setAttribute("class", "wish");
  body.querySelector("svg")?.append(cardEl);
}
function startScene(kind) { scene = { kind, at: Date.now() }; placeScene(); }
window.tinyPalScene = kind => { startScene(kind); drawScene(); };

// a season dresses the pedestal, a little: small things hang along its edge, and something of the season is around the character. Drawn from
// the clock like the fireworks, and out of the way while a wish card is up (tiny-pal.css). Paler than the lights of jobs
const f1 = n => n.toFixed(1), f2 = n => n.toFixed(2);
// a wire along the front edge of the pedestal, with something of the day hanging from it; every other one brighter in turn
const rim = (deg, y = 77) => [72 * Math.cos(deg * Math.PI / 180), y + 14 * Math.sin(deg * Math.PI / 180)];
// each is drawn hanging from 0,0: c is its color, k its number
const HANGING = {
  "12-25": { n: 12, colors: ["#FF9BE2", "#FFF3B0", "#C3B1FF", "#9BE8FF"], draw: c => `<path d="M0,0q2.3,2.6 0,5q-2.3,-2.4 0,-5Z" fill="${c}"/>` }, // small lights
  "01-01": { n: 11, colors: ["#FFF3B0", "#FF9BE2", "#C3B1FF"], draw: c => `<polygon points="${STAR}" transform="translate(0 3) scale(3.1)" fill="${c}"/>` }, // stars
  "02-14": { n: 11, colors: ["#FF8BDD", "#FF5FC4", "#C3B1FF"], draw: c => `<path d="${HEART}" transform="translate(0 3) scale(.56)" fill="${c}"/>` }, // hearts
  lunar: { n: 11, colors: ["#FF5C78", "#FFE9A8"], draw: (c, k) => k % 2 ? `<circle cy="3" r="2.5" fill="none" stroke="${c}" stroke-width="1.1"/><rect x="-.8" y="2.2" width="1.6" height="1.6" fill="${c}"/>` : `<path d="M0,0V1M0,6V8.4" stroke="#FFE9A8" stroke-width=".8"/><rect x="-1.5" y="1" width="3" height="5" rx=".8" fill="${c}"/>` }, // firecrackers and coins
};
function edge(day, t) {
  const { n, colors, draw } = HANGING[day], at = k => rim(172 - k * 164 / (n - 1)), beat = (Math.sin(t * 2.2) + 1) / 2;
  let wire = "", things = "";
  for (let k = 0; k < n; k++) {
    const [x, y] = at(k), c = colors[k % colors.length], on = .35 + .65 * (k % 2 ? beat : 1 - beat);
    if (k) { const [a, b] = at(k - 1); wire += `M${f1(a)},${f1(b)}Q${f1((a + x) / 2)},${f1((b + y) / 2 + 5)} ${f1(x)},${f1(y)}`; }
    things += `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(Math.sin(t * 1.2 + k) * 5)})"><circle cy="2.8" r="4.8" fill="${c}" opacity="${f2(on * .24)}"/><g opacity="${f2(.45 + on * .55)}">${draw(c, k)}</g></g>`;
  }
  return `<path d="${wire}" fill="none" stroke="#7FA6C9" stroke-width=".8" opacity=".8"/>${things}`;
}
// New Year: a firework of the app, far away: smaller and paler, two at a time with a rest after them
const FAR = [[-112, -44, 0, .62, 0, "#FF9BE2"], [108, -58, .9, .5, 1, "#FFF3B0"], [-92, -74, 4.4, .6, 2, "#C3B1FF"], [122, -28, 5.2, .55, 4, "#FF9BE2"]];
const farSky = () => FAR.map(([x, y, , size, , c]) => `<g transform="translate(${x} ${y}) scale(${size})"><g fill="${c}" style="display:none"><path stroke="${c}" stroke-opacity=".35" stroke-width="2.5" stroke-linejoin="round"/><path/><path fill="#FFFDF2"/></g></g>`).join("");
function drawFar(el, t) {
  FAR.forEach(([, , from, , i], k) => drawBurst(el.children[k].firstChild, i, reduce ? (k < 2 ? CLIMB + .45 : -1) : ((t - from) % 8.8 + 8.8) % 8.8));
}
// Lunar New Year: two lanterns on each side, moving a little with the air, with a flame inside
const HANG = [[-122, 14, 1], [-92, 36, 1.25], [94, 8, .95], [122, 13, 1.1]];
function lanterns(t) {
  const one = ([x, drop, size], i) => {
    const y = -92, swing = Math.sin(t * .9 + i * .8 + (x > 0 ? 1.7 : 0)) * 3.5, glow = .62 + .2 * Math.sin(t * 2.3 + i * 2) + .1 * Math.sin(t * 7.1 + i);
    const tail = Math.sin(t * .9 + i * .8 + (x > 0 ? 1.7 : 0) - .6) * 4;
    return `<g transform="translate(${x} ${f1(y)}) rotate(${f1(swing)})"><path d="M0,0V${drop}" stroke="#FFE9A8" stroke-width=".7" opacity=".7"/><g transform="translate(0 ${drop + 9 * size}) scale(${f2(size * 1.25)})" stroke-linecap="round" stroke-linejoin="round">
      <circle r="13" fill="url(#lanternGlow)" opacity="${f2(glow)}"/>
      <path d="M-3.4,-5.8H3.4C9,-4.4 9,4.4 3.4,5.8H-3.4C-9,4.4 -9,-4.4 -3.4,-5.8Z" fill="#FF4D6D" fill-opacity=".5" stroke="#FF8A9E" stroke-width=".8"/><ellipse rx="3.2" ry="4" fill="#FFE9A8" opacity="${f2(glow * .8)}"/>
      <path d="M0,-5.8V5.8M-3.4,-5.8C-5.6,-2 -5.6,2 -3.4,5.8M3.4,-5.8C5.6,-2 5.6,2 3.4,5.8" fill="none" stroke="#FF8A9E" stroke-width=".6" opacity=".75"/>
      <path d="M-3.4,-6.6H3.4M-3.4,6.6H3.4" stroke="#FFE9A8" stroke-width="1.3"/><g transform="translate(0 7.4) rotate(${f1(tail)})" stroke="#FFE9A8" stroke-width=".7"><path d="M0,0V7M-1.7,1.4L-2.2,7M1.7,1.4L2.2,7"/><circle cy="1" r="1.1" fill="#FFE9A8" stroke="none"/></g></g></g>`;
  };
  return `<defs><radialGradient id="lanternGlow"><stop offset="0" stop-color="#FF8A6B" stop-opacity=".75"/><stop offset="1" stop-color="#FF4D6D" stop-opacity="0"/></radialGradient></defs>${HANG.map(one).join("")}`;
}
// Valentine's Day: three heart balloons tied to the pedestal
const HEARTS = [[-112, -22, "#FF8BDD", 1], [-88, -44, "#FF5FC4", 1.25], [-76, -8, "#C3B1FF", .85]];
function heartBalloons(t) {
  const [kx, ky] = [-74, 66];
  return HEARTS.map(([x, y, c, size], i) => {
    const sway = Math.sin(t * .8 + i * 1.3) * 3.5, bx = x + sway, by = y + Math.sin(t * 1.1 + i) * 1.6, s = 2.5 * size, foot = by + 5.4 * s;
    return `<path d="M${kx},${ky}C${kx - 2},${ky - 26} ${f1(bx + sway)},${f1(foot + 22)} ${f1(bx)},${f1(foot)}" fill="none" stroke="#DFF6FF" stroke-width=".7" opacity=".55"/>`
      + `<g transform="translate(${f1(bx)} ${f1(by)}) rotate(${f1(sway * 1.8)}) scale(${f2(s)})" stroke="${c}" stroke-width=".55" stroke-linejoin="round" stroke-linecap="round"><path d="M-1,5.4L0,3.9L1,5.4Z" fill="${c}"/><path d="M0,4C-3,2.2 -6,-.4 -6,-3A3.2,3.2 0 0 1 0,-4A3.2,3.2 0 0 1 6,-3C6,-.4 3,2.2 0,4Z" fill="${c}" fill-opacity=".38"/><path d="M-4.4,-2.6A1.8,1.8 0 0 1 -3,-4.5" fill="none" stroke="#fff" opacity=".9"/></g>`;
  }).join("") + `<path d="M${kx},${ky}l-4,-3.4v6.4Zl4,-3.4v6.4Z" fill="#FF8BDD"/>`;
}
let seasonBack = null, seasonFront = null, seasonDay = "";
function placeSeason(stage, day) { // two layers, behind and before the character; called each time the stage is drawn
  seasonBack = seasonFront = null; seasonDay = day;
  if (!day) return;
  [seasonBack, seasonFront] = ["back", "front"].map(kind => { const el = document.createElementNS(NS, "svg"); el.setAttribute("class", `layer season ${kind}`); el.setAttribute("width", 1); el.setAttribute("height", 1); el.setAttribute("aria-hidden", "true"); return el; });
  stage.querySelector(".pad").after(seasonBack); stage.querySelector(".body").after(seasonFront);
  if (day === "01-01") seasonBack.innerHTML = farSky();
  drawSeason();
}
function drawSeason() {
  if (!seasonBack?.isConnected) return;
  const t = reduce ? 40 : Date.now() / 1000 % 86400;
  seasonFront.innerHTML = edge(seasonDay, t);
  if (seasonDay === "01-01") drawFar(seasonBack, t);
  else if (seasonDay === "lunar") seasonBack.innerHTML = lanterns(t);
  else if (seasonDay === "02-14") seasonBack.innerHTML = heartBalloons(t);
}

function setup(win, wi) {
  const state = win.dataset.state;
  const stage = win.querySelector(".stage");
  win._wi = wi;
  stage.querySelector(".body").innerHTML = palDraw(state, wi, win.dataset.mood || "");

  const sessions = JSON.parse(win.dataset.sessions || "[]");
  sessions.forEach((s, i) => { s.key ??= `demo${wi}-${i}`; });
  win._sessions = sessions;
  paintStrip(win, sessions);
  paintSide(win, sessions);
  const back = document.createElementNS(NS, "svg");
  const front = document.createElementNS(NS, "svg");
  [back, front].forEach(el => { el.setAttribute("class", "layer"); el.setAttribute("width", 1); el.setAttribute("height", 1); });
  back.innerHTML = `<defs><filter id="oglow${wi}" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  stage.prepend(back); stage.append(front);
  // resting sessions drift small and faint on a wide outer orbit, away from the busy ones
  const free = sessions.filter(o => o.st !== "waiting" && seenAs(o) !== "sleeping");
  const resting = sessions.filter(o => seenAs(o) === "sleeping");
  sessions.forEach(o => {
    const as = seenAs(o), col = DOT[as], held = as === "waiting";
    const r = held ? 11 : as === "done" || as === "trouble" ? 10 : as === "sleeping" ? 6 : 8;
    const g = document.createElementNS(NS, "g");
    // one session = one glowing orb; its helpers are tiny sparks circling it
    g.innerHTML = `<title>${esc(o.name)} · ${sayOf(o)}${o.subs ? ` · ${tr("ตัวช่วย", "helpers")} ${o.subs}` : ""}</title>
      <circle class="halo" r="${r + 7}" fill="${col}" opacity=".18"/>
      <circle class="selring" r="${r + 9}" fill="none" stroke="${col}" stroke-width="1.5"/>
      <g filter="url(#oglow${wi})"><circle r="${r}" fill="${col}"/><circle r="${r * .45}" cx="${-r * .25}" cy="${-r * .25}" fill="#fff" opacity=".85"/></g>
      <ellipse rx="${r + 4}" ry="${(r + 4) * .35}" fill="none" stroke="${held ? "#fff" : col}" stroke-width="${held ? 1.6 : 1}" opacity="${held ? 1 : .7}"/>
      ${held ? `<circle r="${r + 3}" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="3 3"/>` : ""}
      ${Array.from({ length: o.subs || 0 }, () => `<circle class="sub" r="1.8" fill="#fff" style="filter:drop-shadow(0 0 2px ${col})"/>`).join("")}`;
    g.style.cursor = "pointer";
    g.classList.toggle("lit", o.key === pointed);
    front.append(g);
    const far = as === "sleeping", k = far ? resting.indexOf(o) : free.indexOf(o), ring = Math.max(k, 0) % 2;
    orbs.push({
      el: g, back, front, win, held, data: o, sleepy: far, r,
      subs: [...g.querySelectorAll(".sub")],
      rx: far ? 138 : 96 + ring * 14, ry: far ? 30 : 22 + ring * 6, tilt: far ? -.08 : [-.18, .22][ring],
      speed: far ? .12 : 1 + ring * .2, phase: k * (Math.PI * 2 / Math.max((far ? resting : free).length, 1)),
    });
  });

  // projector pedestal and light beam, always the furthest-back layer
  const c = BEAM[state];
  const n = sessions.length;
  // gauge split into one segment per session, coloured by its state
  // one segment per session, except that all resting sessions share one grey stretch at the end
  const ord = [...sessions.filter(o => seenAs(o) !== "sleeping"), ...sessions.filter(o => seenAs(o) === "sleeping")];
  const groups = [];
  ord.forEach(o => { const g = groups.at(-1); const as = seenAs(o); if (as === "sleeping" && g?.st === "sleeping") g.n++; else groups.push({ st: as, n: 1 }); });
  const seg = n ? 100 / n : 100, gap = groups.length > 1 ? 2 : 0;
  let at = 0;
  const segs = groups.map(o => { const len = o.n * seg, off = at; at += len;
    return `<ellipse cx="0" cy="70" rx="59" ry="11.4" fill="none" stroke="${DOT[o.st]}" stroke-width="5" pathLength="100" stroke-dasharray="${len - gap} ${100 - len + gap}" stroke-dashoffset="${-off}" filter="url(#pglow${wi})" class="${o.st === "waiting" ? "blink" : ""}"/>`; }).join("");
  const pad = document.createElementNS(NS, "svg");
  pad.setAttribute("class", "pad"); pad.setAttribute("width", 1); pad.setAttribute("height", 1);
  pad.innerHTML = `<defs>
      <linearGradient id="beam${wi}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c}" stop-opacity=".42"/><stop offset=".7" stop-color="${c}" stop-opacity=".08"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>
      <radialGradient id="disc${wi}" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#2A3560"/><stop offset="1" stop-color="#0A0F24"/></radialGradient>
      <filter id="pglow${wi}" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <path d="M-44,64 L44,64 L70,-96 L-70,-96 Z" fill="url(#beam${wi})"/>
    <ellipse cx="0" cy="77" rx="72" ry="14" fill="#05081A"/>
    <path d="M-72,71 V77 A72,14 0 0 0 72,77 V71" fill="#121936"/>
    <ellipse cx="0" cy="71" rx="72" ry="14" fill="url(#disc${wi})"/>
    <!-- outer tick ring, slow spin -->
    <ellipse class="spin" cx="0" cy="71" rx="69" ry="13.4" fill="none" stroke="${c}" stroke-width="3" pathLength="100" stroke-dasharray=".5 1" opacity=".75"/>
    <!-- progress: faint track and lit arc -->
    <ellipse cx="0" cy="70" rx="59" ry="11.4" fill="none" stroke="${c}" stroke-width="4" opacity=".1"/>
    ${segs}
    <!-- accent sweep and inner segmented ring turning the other way -->
    <ellipse class="sweep" cx="0" cy="70" rx="51" ry="9.9" fill="none" stroke="#fff" stroke-width="2.5" pathLength="100" stroke-dasharray="7 93" filter="url(#pglow${wi})"/>
    <ellipse class="rev" cx="0" cy="69" rx="42" ry="8.1" fill="none" stroke="${c}" stroke-width="1.6" pathLength="100" stroke-dasharray="9 3.5" opacity=".9"/>
    <ellipse cx="0" cy="68" rx="30" ry="5.8" fill="${c}" opacity=".85" filter="url(#pglow${wi})"/>
    <ellipse cx="0" cy="68" rx="18" ry="3.2" fill="#fff" opacity=".85"/>
    <text class="rate" x="-80" y="90" text-anchor="end" font-family="Chakra Petch" font-size="10" fill="${c}" opacity=".7">${win.dataset.rate ? `${win.dataset.rate} ${tr("ขั้นตอน/นาที", "steps/min")}` : ""}</text>`;
  stage.prepend(pad);
  const season = seasonNow()?.day;
  if (win.id === "live") placeSeason(stage, season);
  if (season === "12-25") pad.after(snow()); // in the light, behind the character
  if (win.id === "live" && Date.now() - partyAt < PARTY_MS) { pad.after(fireworks()); drawParty(); }
  if (win.id === "live" && scene) { placeScene(); drawScene(); }
  if (reduce && win.id === "live") loop(); // no frames follow each other: this one puts the lights in their places
  watchBubble(win); fitStage(win);

  const fx = stage.querySelector(".fx");
  if (fx) {
    fx.innerHTML = Array.from({ length: 12 }, (_, i) => {
      const a = i / 12 * Math.PI * 2, r = 88 + (i % 2) * 14;
      const x = Math.cos(a) * r, y = Math.sin(a) * r * .75 - 20;
      const c = i % 3 === 0 ? "#FF3DCB" : i % 3 === 1 ? "#FFE45C" : "#00E5FF";
      return `<rect class="spark" x="${x - 3}" y="${y - 3}" width="6" height="6" fill="${c}" transform="rotate(45 ${x} ${y})" style="filter:drop-shadow(0 0 4px ${c});animation-delay:${-i * .12}s"/>`;
    }).join("");
  }
}
document.querySelectorAll(".win:not(#live)").forEach((w, i) => {
  setup(w, i);
  if (w.classList.contains("scanning")) { const s0 = JSON.parse(w.dataset.sessions)[0]; setScan(w, true, s0.task, s0.name); }
});

// ---- live: every open session from server.py ----
const live = document.getElementById("live");
window.tinyPalMeeting = document.documentElement.classList.contains("first-visit"); // from the first look at the jobs until meet.js is done
window.tinyPalLive = live; // float.js may move it into a picture-in-picture window, where getElementById no longer finds it
// a query over this page and over the floating window when the live view sits there
const everywhere = sel => [...document.querySelectorAll(sel), ...(live && live.ownerDocument !== document ? live.ownerDocument.querySelectorAll(sel) : [])];
// a finished session: the character talks about it for 90 seconds, its orb stays yellow for 5
const DONE_SAY_SEC = 90, DONE_ORB_SEC = 300;
const wasWorking = new Set(), doneAt = new Map();
let lastSig = "", liveDetail = new Map();

// Which job the character talks about. With nothing waiting it is the first in the list. With jobs waiting for a
// person it takes turns: a waiting job, then the other work, then the next waiting job, so orange does not hide the rest.
// A job that starts waiting goes first and stays longer. `held`: someone is about to press or read, so keep still.
const TURN_SEC = 10, NEW_WAIT_SEC = 30;
let turn = { key: "", other: false, until: 0 }, knownWaits = null;
const saidAt = new Map(); // waiting job -> when it last had its turn
function pickLead(list, now = Date.now(), held = false) {
  if (!list.length) return undefined;
  const waits = list.filter(o => o.st === "waiting"); // the longest wait first
  const other = list.find(o => rankOf(o) > 0 && rankOf(o) < 4); // just finished, worth a look or working
  const give = (o, sec) => {
    turn = { key: o.key, other: o.st !== "waiting", until: now + sec * 1000 };
    if (!turn.other) saidAt.set(o.key, now);
    return o;
  };
  if (!waits.length) { knownWaits = new Set(); saidAt.clear(); turn = { key: "", other: false, until: 0 }; return list[0]; }
  const current = turn.other ? other : waits.find(o => o.key === turn.key);
  if (held && current) { turn.until = Math.max(turn.until, now + 3000); return current; }
  const fresh = knownWaits && waits.find(o => !knownWaits.has(o.key)); // none on the first look: all of it is old news
  knownWaits = new Set(waits.map(o => o.key));
  for (const k of saidAt.keys()) if (!knownWaits.has(k)) saidAt.delete(k);
  if (fresh) return give(fresh, NEW_WAIT_SEC);
  if (current && now < turn.until) return current;
  if (current && !turn.other && other) return give(other, TURN_SEC);
  return give(waits.reduce((a, b) => (saidAt.get(b.key) || 0) < (saidAt.get(a.key) || 0) ? b : a), TURN_SEC);
}
// welcome back: one line about the time away takes the place of the status line for a while (voice.js decides when).
// It stands in the bubble like the status does, so the button stays, and a resting character wakes up to say it
let back = null;
const backNow = () => back && Date.now() < back.until ? back : null;
window.tinyPalGreets = () => !!backNow();
window.tinyPalCanWelcome = () => !!lastCity && !missed && !live._busy && !window.tinyPalMeeting && !backNow() && !live.classList.contains("aside")
  && !(+(live.dataset.hold || 0) > Date.now()) && !live.querySelector(".card.pop, .bubble .txt[data-orig]");
window.tinyPalWelcome = (say, ms, face = "", glad = false) => { // face: the mood to show with it, whatever the mood of the day is; glad: also while jobs are worked on
  if (!window.tinyPalCanWelcome()) return false;
  back = { say, face, glad, until: Date.now() + ms };
  turn = { key: "", other: false, until: 0 }; // a waiting job is the one to show now, not the other work
  paintLive(viewOf(lastCity));
  return true;
};
// the pointer or keyboard is on the bubble, a card is open, or the bubble is saying something else
const leadHeld = () => !!live && (!!live.querySelector(".bubble:hover, .bubble button:focus-visible, .card.pop, .bubble .txt[data-orig]")
  || !!backNow() || live.classList.contains("aside") || +(live.dataset.hold || 0) > Date.now());

// what the server says in codes, in words: how long, which error, what is stuck
const longFor = sec => sec < 3600 ? `${Math.floor(sec / 60)} ${tr("นาที", "min")}` : sec < 48 * 3600 ? tr(`${(sec / 3600).toFixed(1)} ชม.`, `${(sec / 3600).toFixed(1)} h`)
  : tr(`${Math.floor(sec / 86400)} วัน`, nOf(Math.floor(sec / 86400), "day"));
const FAILED = tr(
  { rate_limit: "ใช้ครบลิมิตแล้ว", billing_error: "ติดเรื่องจ่ายเงิน", authentication_failed: "ต้องล็อกอินใหม่", server_error: "server ของ Claude มีปัญหา", other: "เจอ error" },
  { rate_limit: "usage limit", billing_error: "billing problem", authentication_failed: "sign in again", server_error: "Claude server problem", other: "error" });
const failedText = code => code ? FAILED[code] || FAILED.other : "";
const stuckText = s => !s ? null : !s.tool ? tr(`รอคุณตอบมา ${longFor(s.sec)}`, `waiting for a reply for ${longFor(s.sec)}`)
  : tr(`ใช้ ${s.tool} มา ${longFor(s.sec)} ยังไม่จบ (อาจยังทำอยู่ หรือรอคุณอนุญาต)`, `${s.tool} has not ended for ${longFor(s.sec)} (still running, or needs permission)`);
const taskOf = p => p.in_background ? tr("รอคำสั่งที่รันค้างไว้", "Waiting for a background command") : p.task || "";

// why a job is worth a look: an error cut it off, a tool that has not ended for long, or a file another open job edited too
function troubleOf(p, conflicts) {
  if (p.failed) return tr(`หยุดกลางทาง ${failedText(p.failed)}`, `Cut off (${failedText(p.failed)})`);
  if (p.stuck?.tool) { // said short, so a small window shows all of it; it may still be running
    const verb = (VERB[p.stuck.tool] || tr("ใช้เครื่องมือ", "Using a tool")).replace(/:$/, "");
    return tr(`${verb}มา ${longFor(p.stuck.sec)}แล้ว`, `${verb} for ${longFor(p.stuck.sec)}`);
  }
  if (p.stuck) return stuckText(p.stuck);
  const c = conflicts.find(c => c.keys.includes(p.key));
  if (!c) return "";
  const other = c.names[c.keys[0] === p.key ? 1 : 0], many = c.names.length - 1;
  return tr(`แก้ ${c.file} ไฟล์เดียวกับ${many > 1 ? `อีก ${many} งาน` : ` ${other}`}`, `Editing ${c.file} at the same time as ${many > 1 ? `${many} other jobs` : other}`);
}

// nothing going on: a character that praises the day says something else while the day has had no work
const restLine = V => V.restNew && today && !today.wall ? V.restNew : V.rest;
function liveView(people, conflicts = []) {
  const now = Date.now();
  people.forEach(p => {
    if (p.state === "working") { wasWorking.add(p.key); doneAt.delete(p.key); }
    else if (p.state === "waiting") wasWorking.delete(p.key); // stopped to ask: resting after this is not finishing
    else if (p.failed || p.interrupted) { wasWorking.delete(p.key); doneAt.delete(p.key); } // cut off by an error or stopped by a person: not finished
    else if (p.state === "sleeping" && wasWorking.has(p.key)) { wasWorking.delete(p.key); doneAt.set(p.key, now); }
  });
  const list = people.map(p => ({ name: p.name, subs: p.subs || 0, age: p.age, key: p.key, model: p.model || "", task: taskOf(p), app: p.app || "", stuck: stuckText(p.stuck), failed: failedText(p.failed), wf: p.waiting_for || null,
    ctx: p.context || 0, full: !!p.context_full, tok: p.tokens || 0, win: p.window || 0, at: p.compact_at || 0, atp: p.compact_pct || 0, // context used (%) and near the auto-compact point
    st: p.state === "sleeping" && now - (doneAt.get(p.key) || 0) < DONE_ORB_SEC * 1000 ? "done" : p.state,
    trouble: troubleOf(p, conflicts), pin: pins.has(p.key),
    fresh: now - (doneAt.get(p.key) || 0) < DONE_SAY_SEC * 1000 }));
  // several waiting: the longest wait first. Several worth a look: stuck ones, then the job that edited the shared file last
  const lastEdit = o => o.failed ? -2 : o.stuck ? -1 : conflicts.findIndex(c => c.keys[0] === o.key) >= 0 ? 0 : 1;
  list.sort((a, b) => rankOf(a) - rankOf(b) || pinnedFirst(a, b) || (a.st === "waiting" ? b.age - a.age : seenAs(a) === "trouble" ? lastEdit(a) - lastEdit(b) : 0) || a.key.localeCompare(b.key));
  const main = pickLead(list, now, leadHeld());
  const oldDone = main && seenAs(main) === "done" && !main.fresh; // nothing else going on: rest, mention it quietly
  const working = list.filter(p => p.st === "working").length;
  const waiting = list.filter(p => p.st === "waiting").length;
  const subs = list.reduce((n, p) => n + p.subs, 0);
  const welcome = backNow();
  const calm = !main || oldDone ? "sleep" : { waiting: "wait", trouble: "trouble", done: "done", working: "work", sleeping: "sleep" }[seenAs(main)];
  // a wish brings its own happy face, also while a job waits: no worried look, no reply button beside it (the button is back after it)
  const state = welcome && (welcome.glad || calm === "sleep" || (welcome.face && calm !== "work")) ? "done" : calm;
  const V = palVoice();
  const say = welcome ? welcome.say : !main ? restLine(V) : {
    wait: V.wait(main.name, inLine(sayOf(main))),
    trouble: `${main.name}${tr(" ", ": ")}${inLine(main.trouble)}`,
    done: V.done(main.name),
    work: working > 1 ? tr(`ทำอยู่ ${working} งาน${subs ? ` มีตัวช่วยอีก ${subs} ตัว` : ""}`, `Working on ${working} jobs${subs ? ` with ${nOf(subs, "helper")}` : ""}`)
      : `${main.name}${subs ? tr(` เรียกตัวช่วยมา ${subs} ตัว`, ` called in ${nOf(subs, "helper")}`) : ""}`,
    sleep: oldDone ? V.restAfter(main.name) : restLine(V),
  }[state];
  const sessions = list.map(({ name, st, subs, key, task, app, wf, stuck, failed, trouble, fresh, ctx, full, tok, win, at, atp, age, model, pin }) => ({ pin, name, st, subs, key, task, app, wf, stuck, failed, trouble, fresh, ctx, full, tok, win, at, atp, age, model }));
  return {
    state, sessions, leadKey: main ? main.key : "", waitKey: main && main.st === "waiting" ? main.key : "",
    mood: moodOf(sessions, conflicts),
    sig: JSON.stringify([seasonNow()?.day, state, say, state === "work" ? "" : main?.key, moodOf(sessions, conflicts).key, sessions.map(o => [o.name, seenAs(o), o.subs, o.key, o.wf, o.pin])]),
    html: `<div class="bubble"><span class="txt">${esc(say)}</span>${state === "wait" || state === "trouble" ? `<button type="button" data-key="${esc(main.key)}">${goLabel(main).replace(/^Open( to \w+)$/, 'Open<span class="wide">$1</span>')}</button>` : ""}</div>
      <div class="stage">${state === "wait" ? '<div class="ring"></div><div class="ring r2"></div>' : ""}${state === "done" ? '<svg class="layer fx" width="1" height="1"></svg>' : ""}${state === "sleep" ? '<span class="z">z</span><span class="z b">z</span><span class="z c">Z</span>' : ""}<div class="body"></div></div>
      <div class="hud"></div>`,
  };
}

function paintLive(v) {
  if (window.tinyPalMeeting) return; // the jobs wait until a character is chosen (meet.js)
  liveDetail = new Map(v.sessions.map(o => [o.key, o]));
  if (!missed) window.onLiveView?.(v); // voice.js listens for events (waiting, done, stuck); what is drawn while the server is away is no news
  const busy = busyNow(v);
  if (busy) { paintBusy(busy, v); return; }
  if (live._busy) { live._busy = null; live._scan = undefined; lastSig = ""; } // the wait is over: back to the jobs
  const lead = v.sessions.find(o => o.key === v.leadKey);
  v.scanning = v.state === "work" && lead && lead.st === "working" && READING.test(lead.task || "") && !backNow();
  if (v.scanning !== live._scan) lastSig = ""; // scan started or stopped: repaint so the bubble and HUD reset
  live._scan = v.scanning;
  // the reason can change while the mood stays (more hours, today's numbers just loaded): update it every poll
  window.tinyPalMood = v.mood;
  const moodLine = document.getElementById("mood"); // full screen: shown under today's numbers
  if (moodLine && v.mood) moodLine.innerHTML = `<b>${tr("ตอนนี้รู้สึก", "Mood right now: ")}${esc(v.mood.name)}</b> ${esc(v.mood.why)}`;
  const openKey = live.querySelector(".card.pop")?.dataset.key;
  if (v.sig === lastSig) {
    setScan(live, v.scanning, lead?.task, lead?.name);
    const open = liveDetail.get(openKey), dd = live.querySelector(".card.pop .wrap");
    if (open && dd) dd.textContent = taskText(open.task) || "-"; // keep the open card current
    paintSide(live, v.sessions); // and the list beside the character (large window)
    return;
  }
  if (+(live.dataset.hold || 0) > Date.now()) return; // an answer is on screen: repaint on a later poll
  lastSig = v.sig;
  for (let i = orbs.length - 1; i >= 0; i--) if (orbs[i].win === live) orbs.splice(i, 1);
  live.className = `win s-${v.state}${backNow() ? " welcoming" : ""}`;
  live.dataset.state = v.state;
  live.dataset.mood = backNow()?.face || v.mood?.key || "";
  live.dataset.sessions = JSON.stringify(v.sessions);
  live.dataset.lead = v.leadKey;
  live.innerHTML = v.html;
  live.dataset.say = live.querySelector(".bubble .txt")?.textContent || ""; // voice.js puts this line back after it says something else
  const edge = document.createElement("div");
  edge.className = "edge";
  live.append(edge);
  setup(live, 90);
  setPace(live, livePace);
  setScan(live, v.scanning, lead?.task, lead?.name);
  // a repaint rebuilds the window; put back the card that was open so it does not vanish under the finger
  if (openKey && liveDetail.has(openKey)) openCard(live, liveDetail.get(openKey), true);
}

// ---- a wait takes the place of the jobs: today's logs being read, an update, a server that does not answer ----
// It says how far it is and never guesses. One wait: { key, say, look: the state it is drawn in, parts and at: the arc on the
// pedestal, screen and tool: words on the projected screen, button and copy: a text to take along }
let readingDay = null; // today's first numbers are on their way: { read, of } logs, or { failed: true }
let updating = null;   // an install under way, from any page or by itself: { tag, step, mine: pressed here, asking: no answer yet }
let missed = 0, missWhy = "", missAt = 0; // polls in a row without an answer, and why: "off", "slow" or "unread"
let heardAt = null, startInfo = null; // the last answer, and how the server comes back when it stops (server.py start_again)
let copied = null; // the text a person took along: { key, ok, at: missed at that moment }
// counted in polls (4 seconds each), not by the clock: a laptop that wakes up has not waited
const SAY_AFTER = 2, BY_HAND_AFTER = 8, BY_ITSELF_AFTER = 15;
const STEPS = ["download", "check", "restart"];
const stepName = i => [tr("ดาวน์โหลด", "Downloading"), tr("ตรวจลายเซ็น", "Checking the signature"), tr("เปิดใหม่", "Restarting")][i];
const stepNow = () => Math.max(0, STEPS.indexOf(updating?.step));

function busyNow(v) {
  if (missed && (updating || missed >= SAY_AFTER)) return awayNow();
  if (updating) return { key: "update", look: "work", parts: 3, at: (stepNow() + .5) / 3, screen: updating.tag, tool: "NEW",
    say: stepNow() === 2 ? tr("กำลังเปิดตัวเองใหม่ เดี๋ยวกลับมา", "Restarting, back in a moment") : tr(`กำลังอัปเดตเป็น ${updating.tag} รอแป๊บนะ`, `Updating to ${updating.tag}, one moment`) };
  // a job that needs a person comes before the reading: the panel shows how far that is
  if (!readingDay || readingDay.failed || v.state === "wait" || v.state === "trouble" || backNow()) return null;
  const { read, of } = readingDay, alone = of && (document.documentElement.classList.contains("calm") || window.tinyPalFloating || !document.getElementById("ring"));
  return { key: "logs", look: "work", parts: 1, at: of ? Math.min(1, read / of) : 0, tool: "LOG",
    say: alone ? tr(`อ่าน log ของวันนี้แล้ว ${read} จาก ${of} ไฟล์`, `Read ${read} of today's ${of} log files`) : tr("กำลังอ่าน log ของวันนี้", "Reading today's logs") };
}
function awayNow() {
  const wait = say => ({ key: "away", look: "sleep", parts: 1, at: 0, say });
  if (missWhy === "slow") return wait(tr("server ตอบช้า รอแป๊บนะ", "The server is slow to answer, one moment")); // still running: a second one could not start beside it
  if (missWhy === "unread") return missed < BY_ITSELF_AFTER ? wait(tr("ยังอ่านข้อมูลงานไม่ได้ กำลังลองใหม่", "Can't read the jobs yet, trying again")) : askClaude();
  if (updating && missed < SAY_AFTER + 1) return { key: "update", look: "work", parts: 3, at: 2.5 / 3, screen: updating.tag, tool: "NEW", say: tr("กำลังเปิดตัวเองใหม่ เดี๋ยวกลับมา", "Restarting, back in a moment") };
  if (missed < (startInfo?.auto ? BY_ITSELF_AFTER : BY_HAND_AFTER)) return wait(updating ? tr("กำลังเปิดใหม่ให้ รอแป๊บนะ", "Starting again, one moment") : tr("กำลังต่อกับ server ใหม่ รอแป๊บนะ", "Reconnecting to the server, one moment"));
  if (startInfo?.auto || (copied?.key === "command" && missed - copied.at >= BY_ITSELF_AFTER) || copied?.key === "claude") return askClaude();
  const copy = startInfo?.command || "python3 server.py", took = copied?.key === "command" && copied;
  return { key: "command", look: "wait", parts: 1, at: 0, copy, button: took ? took.ok ? tr("คัดลอกอีกครั้ง", "Copy again") : "" : tr("คัดลอกคำสั่ง", "Copy command"),
    say: took ? took.ok ? tr("คัดลอกแล้ว วางใน Terminal แล้วกด Enter", "Copied. Paste it in Terminal and press Enter") : tr(`เปิด Terminal แล้วรัน ${copy}`, `Open Terminal and run ${copy}`)
      : updating ? tr("ลงรุ่นใหม่แล้ว เปิดเราอีกครั้งก็ใช้ได้เลย", "The new version is in. Start me again to use it")
      : tr("ตอนนี้เราหลุดอยู่ เตือนให้ไม่ได้ แต่ไม่กระทบงาน Claude", "I'm cut off and can't alert you. Claude's jobs are not affected") };
}
// it did not come back: a message for Claude Code, which everyone here has. Asked to say what it would change first, because
// files edited here make the next update skip
function askClaude() {
  const first = tr("แล้วบอกก่อนว่าจะแก้อะไร", "and tell me what you would change first"), log = "~/Library/Logs/tiny-pal.log", cmd = startInfo?.command || "python3 server.py";
  const copy = missWhy === "unread" ? tr(`tiny-pal อ่านข้อมูลงานไม่ได้ ช่วยดูสาเหตุ${startInfo?.auto ? `ใน ${log}` : `จาก error ของ ${cmd}`} ${first}`, `tiny-pal can't read my jobs. Please find out why ${startInfo?.auto ? `in ${log}` : `from the errors of ${cmd}`}, ${first}`)
    : startInfo?.auto ? tr(`tiny-pal เปิดไม่ขึ้น ช่วยดูสาเหตุใน ${log} ${first}`, `tiny-pal does not start. Please find out why in ${log}, ${first}`)
    : tr(`tiny-pal เปิดไม่ขึ้น ช่วยรัน ${cmd} ดูว่าติดอะไร ${first}`, `tiny-pal does not start. Please run ${cmd} to find out why, ${first}`);
  const took = copied?.key === "claude" && copied;
  return { key: "claude", look: "trouble", parts: 1, at: 0, copy, button: took ? took.ok ? tr("คัดลอกอีกครั้ง", "Copy again") : "" : tr("คัดลอกข้อความ", "Copy message"),
    say: took ? took.ok ? tr("คัดลอกแล้ว วางในแชทของ Claude Code ได้เลย", "Copied. Paste it into a Claude Code chat") : copy
      : missWhy === "unread" ? tr("ยังอ่านข้อมูลงานไม่ได้ ให้ Claude ช่วยดูได้", "I still can't read the jobs. Claude can take a look")
      : tr("เรายังเปิดไม่ขึ้น ให้ Claude ช่วยดูได้", "I still can't start. Claude can take a look") };
}
async function takeCopy() {
  const b = live._busy;
  if (!b?.copy) return;
  let ok = true;
  try { await live.ownerDocument.defaultView.navigator.clipboard.writeText(b.copy); } catch { ok = false; }
  copied = { key: b.key, ok, at: copied?.key === b.key ? copied.at : missed };
  repaint();
}
function paintBusy(b, v) {
  const was = live._busy, same = was && was.key === b.key && was.look === b.look && was.button === b.button && was.parts === b.parts;
  if (!same) {
    if (b.key === "logs" && +(live.dataset.hold || 0) > Date.now()) return; // the greeting first
    const openKey = live.querySelector(".card.pop")?.dataset.key;
    for (let i = orbs.length - 1; i >= 0; i--) if (orbs[i].win === live) orbs.splice(i, 1);
    delete live.dataset.hold;
    live.className = `win s-${b.look} no-rate`; // the calls a minute are not known now
    Object.assign(live.dataset, { state: b.look, mood: "", sessions: "[]", lead: "", say: b.say });
    live.innerHTML = `<div class="bubble"><span class="txt">${esc(b.say)}</span>${b.button ? `<button type="button" data-copy>${esc(b.button)}</button>` : ""}</div>
      <div class="stage"><div class="body"></div></div><div class="hud"></div><div class="edge"></div>`;
    setup(live, 90);
    paintSide(live, v.sessions);
    if (b.look === "work") setScan(live, true, "Read: ", "");
    const pad = live.querySelector(".pad"), sweep = pad.querySelector(".sweep");
    for (let i = 0; i < b.parts; i++) {
      const e = document.createElementNS(NS, "ellipse");
      for (const [k, x] of Object.entries({ class: "arc", cx: 0, cy: 70, rx: 59, ry: 11.4, fill: "none", stroke: "#00E5FF", "stroke-width": 5, pathLength: 100, filter: "url(#pglow90)" })) e.setAttribute(k, x);
      pad.insertBefore(e, sweep);
    }
    sweep.remove(); // a light running round the same ring would read as progress
    if (openKey && liveDetail.has(openKey)) openCard(live, liveDetail.get(openKey), true);
  }
  live._busy = b; lastSig = "";
  const txt = live.querySelector(".bubble .txt");
  live.dataset.say = b.say;
  if (txt && txt.textContent !== b.say && !txt.dataset.orig && !live.classList.contains("aside")) txt.textContent = b.say;
  live.querySelectorAll(".scantext").forEach(t => t.textContent = b.screen || "");
  live.querySelectorAll(".scantool").forEach(t => t.textContent = b.tool || "");
  const each = 100 / b.parts;
  live.querySelectorAll(".pad .arc").forEach((e, i) => {
    const full = Math.max(0, Math.min(1, b.at * b.parts - i)), len = b.parts > 1 ? full > 0 ? each - 3 : 0 : each * full;
    e.setAttribute("stroke-dasharray", `${len} ${100 - len}`); e.setAttribute("stroke-dashoffset", -i * each);
    e.style.visibility = len ? "" : "hidden";
    e.classList.toggle("at", b.parts > 1 && full > 0 && full < 1);
  });
}
const repaint = () => { if (live) paintLive(lastCity ? viewOf(lastCity) : liveView([])); };

// how far it is, asked twice a second and only while something is under way
let watching = false;
async function watchProgress() {
  if (watching) return;
  watching = true;
  while (updating || (readingDay && !readingDay.failed)) {
    await new Promise(r => setTimeout(r, 500));
    try {
      const p = await (await fetch("/api/progress", { cache: "no-store", signal: AbortSignal.timeout?.(5000) })).json();
      if (p.step && updating) updating.step = p.step;
      else if (updating && !updating.asking) poll(); // done or stopped: the status says which
      if (p.reading && readingDay && !readingDay.failed) { readingDay = { read: p.reading.read, of: p.reading.of }; }
      paintBar(); repaint(); tellReading();
    } catch { if (updating && !updating.asking) poll(); }
  }
  watching = false;
}
const tellReading = () => dispatchEvent(new CustomEvent("tinypal:reading", { detail: readingDay })); // index.html draws it in the panels

const READING = /^(Read|Grep|Glob|WebFetch|WebSearch|LS)\b/;
// "Read: menu.html" -> tool READ, target menu.html; shown on the projected screen and in the bubble
function setScan(win, on, task, name) {
  win.classList.toggle("scanning", !!on);
  if (!on) return;
  const [, tool = "Read", what = ""] = /^(\w+):\s*(.*)$/.exec(task || "") || [];
  const short = what.length > 16 ? what.slice(0, 15) + "…" : what;
  win.querySelectorAll(".scantext").forEach(t => t.textContent = short);
  win.querySelectorAll(".scantool").forEach(t => t.textContent = tool.toUpperCase());
  const doing = /Grep|Glob|Search/.test(tool) ? tr("กำลังค้น", "Searching") : tr("กำลังอ่าน", "Reading");
  const hud = win.querySelector(".hud .say");
  if (hud) hud.textContent = doing;
  const txt = win.querySelector(".bubble .txt");
  if (txt && name && !txt.dataset.orig) txt.textContent = tr(`${name} ${doing} ${what}`, `${name}: ${inLine(doing)} ${what}`);
}

// work pace: tool calls in the last minute, from the running total in /api/today
const toolSamples = [];
let livePace = null;
function setPace(win, p) {
  if (!p) return;
  win.style.setProperty("--pace", p.pace.toFixed(2));
  win.dataset.rate = p.rate;
  const t = win.querySelector(".pad .rate");
  if (t) t.textContent = `${p.rate} ${tr("ขั้นตอน/นาที", "steps/min")}`;
}
let dayFails = 0;
let askingToday = false; // with many logs the first answer after a restart takes a while: one request at a time
async function pollPace() {
  if (askingToday) return;
  askingToday = true;
  // a short wait shows nothing, so nothing flickers
  const slow = today || readingDay ? 0 : setTimeout(() => { readingDay = { read: 0, of: null }; repaint(); tellReading(); watchProgress(); }, 400);
  try {
    const r = await fetch("/api/today", { cache: "no-store", signal: AbortSignal.timeout?.(180000) });
    if (r.ok === false) { // the logs could not be read: say so instead of "reading" for ever. It asks again on the next round
      clearTimeout(slow);
      if (!today && ++dayFails >= 2) { readingDay = { failed: true }; repaint(); tellReading(); }
      return;
    }
    const d = await r.json();
    today = d; dayFails = 0;
    clearTimeout(slow);
    if (readingDay) { readingDay = null; repaint(); tellReading(); }
    dispatchEvent(new CustomEvent("tinypal:today", { detail: d })); // pages that show today's numbers draw from this one fetch
    const moodLine = document.getElementById("mood"); // today's numbers just came in: give the mood line its real reason now, not on the next poll
    if (moodLine && liveDetail.size) { const m = moodOf([...liveDetail.values()], window.tinyPalConflicts || []); window.tinyPalMood = m; moodLine.innerHTML = `<b>${tr("ตอนนี้รู้สึก", "Mood right now: ")}${esc(m.name)}</b> ${esc(m.why)}`; }
    const now = Date.now();
    toolSamples.push([now, d.tools]);
    while (toolSamples.length > 2 && now - toolSamples[1][0] >= 60000) toolSamples.shift();
    const [t0, n0] = toolSamples[0], span = (now - t0) / 60000;
    if (span < 8 / 60) return;
    const rate = Math.max(0, Math.round((d.tools - n0) / span));
    livePace = { rate, pace: Math.min(4, .4 + rate / 12) };
    setPace(live, livePace);
  } catch { // no answer at all: poll() says what is wrong with the server
    clearTimeout(slow);
    if (readingDay && !readingDay.failed) { readingDay = null; repaint(); tellReading(); }
  } finally { askingToday = false; }
}

let lastCity = null; // the latest answer, for turns between two polls
const viewOf = city => ({ ...liveView(city.people || [], city.conflicts || []), closed: city.closed || [], conflicts: city.conflicts || [], away: city.away || null, update: city.update || null });
function takeTurns() {
  if (lastCity && !live._busy && turn.key && Date.now() >= turn.until) paintLive(viewOf(lastCity));
}

// tiny-pal was updated while this page was open: load the new files, so an old page never runs beside the new ones.
// Not while the character floats (that window would close and only a click can open it again): then once it is back
function reloadIfStale(city) {
  if (!window.tinyPalWeb || !city.web || city.web === window.tinyPalWeb || updating || window.tinyPalFloating) return false;
  location.reload();
  return true;
}

window.tinyPalPage = Math.random().toString(36).slice(2); // tells open pages apart, for pop-ups (voice.js)
let polling = null; // one at a time: a server that hangs must not collect requests
function poll() { return polling ??= askStatus().finally(() => { polling = null; }); }
function miss(why) {
  if (missed && Date.now() - missAt < 3500) return; // asked again early: counts once
  missed = why === missWhy ? missed + 1 : Math.min(missed, 1) + 1;
  missWhy = why; missAt = Date.now();
  if (why === "off" && updating && !updating.asking && updating.step !== "restart") updating = null; // it stopped before the restart: not part of the update
  paintBar(); repaint(); // the last picture stays; a single miss says nothing
}
async function askStatus() {
  let city, why = "off";
  try {
    const r = await fetch(`/api/status?web=${window.tinyPalWeb || ""}${!document.hidden && document.hasFocus() ? `&looking=${window.tinyPalPage}` : ""}`, { cache: "no-store", signal: AbortSignal.timeout?.(12000) }); // "web" tells the server this page knows how to stay up to date; "looking": a person sees this one, so no other page needs a pop-up
    why = "unread"; // the server is there but could not read the logs
    if (r.ok === false) throw new Error(`status ${r.status}`);
    city = await r.json();
  } catch (e) { miss(e?.name === "TimeoutError" ? "slow" : why); return; }
  missed = 0; missWhy = ""; copied = null;
  heardAt = new Date(); startInfo = city.start || startInfo;
  // the server answered: anything that fails from here is a drawing bug, not a lost server
  try {
    // waiting and what for come from Claude Code's own session files, the same for every app
    const people = city.people || [];
    // jobs closed with a close command (config close_commands) leave the list; voice.js says so once
    // conflicts: open jobs that edited the same file within 30 minutes (server.py finds them)
    window.tinyPalConflicts = city.conflicts || [];
    window.tinyPalConfig = city.config_problems || []; // settings the server could not use; index.html lists them
    if (followUpdate(city.update)) return;
    showUpdate(city.update);
    if (reloadIfStale(city)) return;
    window.tinyPalBodies?.sync(city.pal); // the character, name or "met" may have changed in another browser
    lastCity = city;
    paintLive(viewOf(city));
    window.onLive?.(people, liveDetail);
  } catch (e) {
    console.error("tiny-pal: drawing failed", e);
    const txt = live?.querySelector(".bubble .txt");
    if (txt) { txt.textContent = tr("หน้านี้แสดงผลสะดุด ลองรีเฟรชหน้า", "This page got stuck. Try reloading it"); txt.title = `${e?.name || "Error"}: ${String(e?.message || e).slice(0, 200)}`; }
  }
}
// ---- newer release on GitHub (server.py checks once an hour; config "update") ----
// why an update was skipped or failed (updater.py _why)
const BY_HAND = () => tr(" ดูวิธีอัปเดตเองใน README", ". See \"update by hand\" in the README");
const UPDATE_WHY = {
  "no-clone": () => tr("ติดตั้งแบบไม่ได้ใช้ git clone อัปเดตเองไม่ได้", "Not installed with git clone, so it can't update itself"),
  "no-git": () => tr("เรียก git ไม่ได้", "Can't run git") + BY_HAND(),
  branch: w => tr(`เครื่องนี้อยู่บน branch ${w} ข้ามการอัปเดต`, `Skipped: this copy is on branch ${w}`),
  edits: () => tr("มีไฟล์ที่แก้ค้างในเครื่อง ข้ามการอัปเดตเพื่อไม่ทับงาน", "Skipped, so files edited here are not overwritten"),
  check: w => tr(`เช็กรุ่นใหม่ไม่ได้ (${w}) จะลองใหม่เองใน 1 ชั่วโมง`, `Can't check for a new version (${w}). It tries again in an hour`),
  tag: () => tr("รุ่นไม่ถูกต้อง", "Not a valid version"),
  fetch: () => tr("ยังดาวน์โหลดไม่ได้", "Couldn't download it yet"),
  checkout: () => tr("เปลี่ยนรุ่นไม่ได้", "Can't switch to the new version") + BY_HAND(),
  restart: () => tr("ลงรุ่นใหม่แล้ว แต่เปิดใหม่เองไม่ได้ ปิดแล้วเปิด server อีกครั้ง", "The new version is in, but it couldn't restart by itself. Stop the server and start it again"),
  signature: () => tr("ไม่ได้ติดตั้ง เพราะยืนยันไม่ได้ว่ารุ่นนี้มาจากผู้ทำ tiny-pal จริง", "Not installed: can't confirm this version comes from the makers of tiny-pal"),
  "old-git": w => tr(`ตรวจลายเซ็นของรุ่นใหม่ไม่ได้ อัปเดต git เป็น 2.34 ขึ้นไปก่อน${w ? ` (ตอนนี้ ${w})` : ""}`, `Can't check the new version's signature. Update git to 2.34 or newer first${w ? ` (now ${w})` : ""}`),
  "no-ssh": () => tr("ตรวจลายเซ็นของรุ่นใหม่ไม่ได้ ต้องติดตั้ง OpenSSH (ssh-keygen) ก่อน", "Can't check the new version's signature. Install OpenSSH (ssh-keygen) first"),
  none: () => tr("ไม่มีรุ่นใหม่ให้อัปเดต", "There is no new version"),
};
const updateWhy = n => UPDATE_WHY[n?.why]?.(n.what || "") || tr("อัปเดตไม่สำเร็จ", "The update failed") + BY_HAND();
const TRY_AGAIN = ["fetch", "checkout", "no-git"]; // a new try can help. Not with a signature that does not fit: that is a warning
let updateBox = null, lastUpdate = null;
function showUpdate(u) {
  window.onPalUpdate?.(u); // the settings (voice.js)
  lastUpdate = u;
  paintBar();
}
function paintBar() { // the bar at the top: an old picture, an install under way, or a new version
  const u = lastUpdate, cut = missed >= SAY_AFTER && heardAt, failed = !u?.note && u?.failed;
  let html = "", noted = false;
  if (updating) {
    const at = stepNow(), left = cut && missed >= BY_HAND_AFTER;
    html = left ? `<span>${tr("ลงรุ่นใหม่แล้ว รอเปิดใหม่", "Installed, waiting to start")}</span>`
      : `<span class="steps" aria-hidden="true">${STEPS.map((_, i) => `<i class="${i < at ? "ok" : i === at ? "at" : ""}"></i>`).join("")}</span><span>${stepName(at)} ${at + 1}/3</span>`;
  } else if (cut) {
    const at = heardAt.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false });
    html = `<span>${tr(`ข้อมูลเมื่อ ${at}`, `As of ${at}`)}</span>`;
  } else if (u && u.available && u.latest) {
    noted = !!failed;
    const keeps = failed && failed.why !== "restart" && u.current ? tr(` ${u.current} ยังใช้ได้ตามปกติ`, `. ${u.current} keeps working`) : "";
    html = failed ? `<span title="${esc(failed.what || "")}">${esc(updateWhy(failed) + keeps)}</span>${TRY_AGAIN.includes(failed.why) ? `<button type="button">${tr("ลองใหม่", "Try again")}</button>` : ""}`
      : `<span>${tr("มีรุ่นใหม่", "New version")} <b>${esc(u.latest)}</b>${u.current ? ` <small>${tr("ตอนนี้", "now")} ${esc(u.current)}</small>` : ""}</span>`
        + (u.note ? `<small class="why" title="${esc(u.note.what || "")}">${esc(updateWhy(u.note))}</small>` : `<button type="button">${tr("อัปเดต", "Update")}</button>`)
        + (u.url ? `<a href="${esc(u.url)}" target="_blank" rel="noopener">${tr("มีอะไรใหม่", "What's new")}</a>` : "");
  }
  if (!html) { updateBox?.remove(); updateBox = null; return; }
  if (!updateBox) {
    // a page can mark a slot with data-update (index.html: the top bar); otherwise a chip in the corner
    const slot = document.querySelector("[data-update]");
    updateBox = document.createElement("div");
    updateBox.className = slot ? "pal-update inline" : "pal-update";
    updateBox.setAttribute("role", "status");
    (slot || document.body).append(updateBox);
  }
  if (updateBox._html === html) return;
  updateBox._html = html;
  updateBox.innerHTML = html;
  updateBox.classList.toggle("noted", noted);
  updateBox.querySelector("button")?.addEventListener("click", () => runUpdate(lastUpdate.latest));
}
// what the server says about an install, also one that another page or the server itself began. True when this page loads again
function followUpdate(u) {
  if (!u) return false;
  if (u.step) { updating ??= { tag: u.latest }; updating.step = u.step; watchProgress(); return false; }
  if (!updating || updating.asking) return false;
  const { tag, mine } = updating;
  updating = null;
  if (u.current !== tag || (window.tinyPalFloating && !mine)) return false; // floating: reloadIfStale waits until it is back
  location.reload();
  return true;
}
async function runUpdate(tag) {
  if (updating) return;
  updating = { tag, step: "download", mine: true, asking: true };
  const mine = updating;
  paintBar(); repaint(); watchProgress();
  try {
    const r = await (await fetch("/update", { method: "POST", headers: { "Content-Type": "application/json", "X-Tiny-Pal": "1" }, body: JSON.stringify({ tag }) })).json();
    mine.asking = false;
    if (r.ok) mine.step = "restart";
    else if (r.error?.why !== "busy") { updating = null; lastUpdate = { ...lastUpdate, failed: r.error || {} }; } // busy: another page began it, so follow that one
  } catch { updating = null; poll(); }
  paintBar(); repaint();
}

// first paint after the page opens: the character introduces itself for 6 seconds
const INTRO = () => tr(`${palVoice().hello} ${palOwn() ? `เราคือ ${PAL} ชื่อ${palCalled()}` : `เราชื่อ ${PAL}`} จะคอยดู AI ในเครื่องนี้ให้นะ`,
  `${palVoice().hello} I'm ${palName()}, and I'll keep an eye on the AI on this machine`);
function introduce() {
  const txt = live.querySelector(".bubble .txt");
  if (!txt) return;
  if (window.tinyPalMeeting) return; // choosing a character comes first (meet.js)
  txt.textContent = INTRO();
  live.classList.add("aside"); // a greeting: hide the go button until the real status comes back
  live.dataset.hold = String(Date.now() + 6000);
  setTimeout(() => { lastSig = ""; live.classList.remove("aside"); poll(); }, 6000); // repaint with the real status on the next poll
}
if (live) { poll().then(introduce); setInterval(poll, 4000); pollPace(); setInterval(pollPace, 4000); }
window.tinyPalPoll = () => { poll(); pollPace(); }; // float.js runs this from the floating window, whose timers are not slowed down

// ---- tap an orb: detail card, or a one-line note in the bubble on a narrow screen ----
const NARROW = 300, WIDE = 500;
async function goTo(key, note) {
  if (!key) { note(tr("อันนี้แค่ตัวอย่าง เลยไม่มีงานให้เปิด", "This is an example, so there is no real job to open")); return; }
  try {
    const r = await (await fetch(`/open?key=${encodeURIComponent(key)}`, { method: "POST", headers: { "X-Tiny-Pal": "1" } })).json();
    if (r.opened) { note({ desktop: tr("เปิดในแอป Claude แล้ว", "Opened in the Claude app"), vscode: tr("เปิดใน VS Code แล้ว", "Opened in VS Code") }[r.app] || tr("เปิดใน T3 แล้ว", "Opened in T3")); return; }
    // could not open it where it runs: say why, so a link that stopped working after an app update gets noticed
    const app = { "t3-code": "T3", "claude-desktop": tr("แอป Claude", "the Claude app") }[r.from] || (/vscode/.test(r.from || "") ? "VS Code" : "");
    // VS Code opens the link in the focused window, so it is tried only with one window open on the job's folder
    const why = app === "VS Code" ? tr("เปิดใน VS Code ให้ตรงได้ตอนเปิด VS Code หน้าต่างเดียวที่โฟลเดอร์ของงานนี้", "VS Code can open it only when a single window is open, on this job's folder.")
      : app ? tr(`เปิดใน ${app} ไม่ได้ (ลิงก์ของแอปอาจเปลี่ยน แจ้งได้ที่ Issues)`, `Couldn't open it in ${app} (its links may have changed, tell us in Issues).`)
      : tr("งานนี้เปิดให้ตรงไม่ได้", "This job can't be opened from here.");
    // still open somewhere: go back there. Resuming it again would have two Claudes write one log and lose messages
    if (r.running) {
      note(app ? tr(`${why} งานนี้ยังเปิดอยู่ กลับไปที่ ${app}`, `${why} The job is still open, so go back to ${app}`)
        : tr(`งานนี้เปิดอยู่ใน${r.from === "cli" ? " terminal" : "หน้าต่างอื่น"}${r.folder ? ` ที่โฟลเดอร์ ${r.folder}` : ""} กลับไปที่หน้าต่างนั้นได้เลย`,
          `This job is open in ${r.from === "cli" ? "a terminal" : "another window"}${r.folder ? `, in the folder ${r.folder}` : ""}. Go back to that window`));
      return;
    }
    if (!r.resume) { note(why); return; }
    try { await navigator.clipboard.writeText(r.resume); note(`${why} ${tr("คัดลอกคำสั่ง resume ให้แทนแล้ว", "The resume command is copied instead")}`); }
    catch { note(`${why} ${tr("ใช้คำสั่ง", "Run")} ${r.resume}`); }
  } catch { note(tr("ตอนนี้ยังเปิดให้ไม่ได้ ลองใหม่อีกครั้ง", "Can't open it right now. Please try again")); }
}

function sayFor(win, text) {
  const txt = win.querySelector(".bubble .txt");
  if (!txt) return;
  txt.dataset.orig ??= txt.textContent;
  txt.textContent = text;
  clearTimeout(win._sayT);
  win._sayT = setTimeout(() => { txt.textContent = txt.dataset.orig; delete txt.dataset.orig; }, 4000);
}

// an open card closes by itself after a while, unless the pointer or the keyboard is on it
const CARD_SEC = 20;
const closeOldCards = () => everywhere(".win > .card.pop").forEach(card => {
  const win = card.parentNode;
  if (card.matches(":hover") || card.querySelector(":focus-visible")) win._cardUntil = Math.max(win._cardUntil || 0, Date.now() + 5000);
  else if (Date.now() > (win._cardUntil || 0)) card.remove();
});
const everySecond = () => { closeOldCards(); takeTurns(); dressTab(); if (reduce) { drawScene(); drawSeason(); } };
setInterval(everySecond, 1000);
window.tinyPalEverySecond = everySecond;

// a card closed by hand
function shutCards(root) {
  const open = root.querySelectorAll(".card.pop");
  open.forEach(c => c.remove());
  if (open.length) window.tinyPalSound?.("close");
}
function openCard(win, s, keep = false) {
  win.querySelector(".card.pop")?.remove();
  if (!keep) { window.tinyPalCardRoom?.(win); window.tinyPalSound?.("card"); }
  if (win.clientWidth < NARROW) { sayFor(win, `${s.name} · ${sayOf(s)}`); return; }
  const card = document.createElement("div");
  card.className = keep ? "card pop keep" : "card pop";
  card.dataset.key = s.key || "";
  card.setAttribute("role", "group"); card.setAttribute("aria-label", `${s.name}, ${sayOf(s)}`);
  card.style.setProperty("--c", DOT[seenAs(s)]);
  card.innerHTML = `<button class="x" type="button" aria-label="${tr("ปิด", "Close")}">×</button>
    <h3>${esc(s.name)}<span>${sayOf(s)}</span></h3>
    <dl><dt>${tr("ทำอยู่", "Doing")}</dt><dd class="wrap">${esc(taskText(s.task)) || "-"}</dd><dt>${tr("ตัวช่วย", "Helpers")}</dt><dd>${s.subs ? tr(`${s.subs} ตัว`, s.subs) : tr("ไม่มี", "None")}</dd><dt>${tr("แอป", "App")}</dt><dd>${esc(appName(s.app)) || "-"}</dd><dt>${tr("ความจำ", "Context")}</dt><dd class="wrap">${s.at ? tr(`ใช้ไป ${s.atp}% (${kTok(s.tok)} จาก ${kTok(s.at)})${s.full ? " ใกล้เต็ม" : ""}`, `${s.atp}% used (${kTok(s.tok)} of ${kTok(s.at)})${s.full ? ", nearly full" : ""}`) : "-"}</dd></dl>
    <div class="acts"><button class="go" type="button">${goLabel(s)}</button>${win === live ? `<button class="pin" type="button" title="${tr("ปักหมุดแล้วงานนี้จะอยู่บนสุด เสร็จเมื่อไรมีพลุ", "Pinned jobs come first, with fireworks when done")}">${icon("pin")}${s.pin ? tr("เลิกปัก", "Unpin") : tr("ปักหมุด", "Pin")}</button>` : ""}</div><div class="msg"></div>`;
  card.querySelector(".pin")?.addEventListener("click", e => { e.stopPropagation(); togglePin(s.key); });
  card.querySelector(".x").onclick = e => { e.stopPropagation(); shutCards(win); };
  // callout: the card opens beside the orb that was tapped, a leader line follows the orb as it circles
  const o = orbs.find(o => o.win === win && o.data.key === s.key && o.x !== undefined);
  if (o) {
    card.classList.add("callout");
    const line = document.createElementNS(NS, "svg");
    line.setAttribute("class", "leader");
    line.innerHTML = `<line/><circle r="3"/>`;
    line._card = card;
    line.style.setProperty("--c", DOT[seenAs(s)]);
    card._orb = o; card._leader = line;
    o.paused = true; o.el.classList.add("sel"); // the tapped orb waits beside its card, the others keep circling
  }
  card.querySelector(".go").onclick = async e => {
    e.stopPropagation();
    await goTo(s.key, t => card.querySelector(".msg").textContent = t);
    setTimeout(() => card.remove(), 2500); // leave the result on screen a moment, then close
  };
  if (!keep) win._cardUntil = Date.now() + CARD_SEC * 1000; // a repaint reopens the card but keeps its time
  card.onclick = e => e.stopPropagation();
  win.querySelectorAll(".leader").forEach(l => { release(l._card._orb); l.remove(); });
  win.append(card);
  if (card._orb) { win.append(card._leader); placeCard(win, card); drawLeader(card._leader); }
}

function orbInWin(win, o) {
  const st = win.querySelector(".stage").getBoundingClientRect(), wr = win.getBoundingClientRect();
  const k = st.width || 1;
  return [st.left - wr.left + o.x * k, st.top - wr.top + o.y * k];
}
function placeCard(win, card) {
  const oy = orbInWin(win, card._orb)[1];
  const st = win.querySelector(".stage").getBoundingClientRect(), wr = win.getBoundingClientRect();
  const k = st.width || 1, half = 72 * k; // half the width of the character with some room
  const cx = win.querySelector(".stage").offsetLeft; // its centre when it has not stepped aside
  const W = win.clientWidth, H = win.clientHeight, cw = card.offsetWidth, ch = card.offsetHeight, gap = 40;
  // the card goes on the outer side of the character, the side the orb is on, so it never covers the face
  const onLeft = card._orb.x < 0;
  const ox = cx + card._orb.x * k;
  const x = onLeft ? Math.max(10, Math.min(ox - gap - cw, cx - half - cw)) : Math.min(W - cw - 10, Math.max(ox + gap, cx + half));
  const y = Math.max(52, Math.min(H - ch - 10, oy - ch / 2));
  card.style.left = `${x}px`; card.style.top = `${y}px`;
  card._side = onLeft ? "right" : "left"; // card edge that faces the orb
  // no room for both: the character steps away from the card, as far as its own body still fits in the window
  const body = (FRAME.bodyW / 2 + 5) * UNIT * k;
  const sx = onLeft ? Math.min(Math.max(0, x + cw + body - cx), Math.max(0, W - body - cx)) : -Math.min(Math.max(0, cx + body - x), Math.max(0, cx - body));
  win.style.setProperty("--sx", `${sx.toFixed(1)}px`);
  // the tapped orb parks just off that edge, in stage units
  const dx = onLeft ? x + cw + 26 : x - 26;
  card._orb.dock = { x: (dx - cx - sx) / k, y: (y + 18 - (st.top - wr.top)) / k };
}
function release(o) {
  if (!o) return;
  o.paused = false; o.dock = null; o.el.classList.remove("sel");
}
function drawLeader(leader) {
  const card = leader._card, win = leader.parentNode;
  if (!card.isConnected || card.parentNode !== win) { release(card._orb); leader.remove(); return; } // card closed
  const [ox, oy] = orbInWin(win, card._orb);
  const ax = card.offsetLeft + (card._side === "left" ? 0 : card.offsetWidth), ay = card.offsetTop + 18; // card edge facing the orb
  const l = leader.querySelector("line"), c = leader.querySelector("circle");
  l.setAttribute("x1", ax); l.setAttribute("y1", ay); l.setAttribute("x2", ox); l.setAttribute("y2", oy);
  c.setAttribute("cx", ox); c.setAttribute("cy", oy);
}

// The frame: every character, whatever it does or holds or (later) wears, stays inside it. In drawing units (the
// viewBox of the characters, 80 across is the middle, 140 down is the floor); the body alone is at most bodyW x bodyH,
// what is left around it is for raised arms, jumps, things in its hands and outfits. tests/frame.html checks it.
const FRAME = { left: 0, right: 160, top: 20, floor: 140, bottom: 150, bodyW: 100, bodyH: 90 };
window.tinyPalFrame = FRAME;
const UNIT = 1.1, STAGE_Y = 88; // one drawing unit on the stage, and the unit that sits on the stage's own point
// scale and place the stage so the whole frame and the pedestal fit between the bubble and the bottom strip
function fitStage(win) {
  const w = win.clientWidth, h = win.clientHeight, tier = win.dataset.tier;
  if (!w || !h || !tier) return;
  const bubble = win.querySelector(".bubble"), hud = win.querySelector(".hud");
  const ceil = bubble ? bubble.offsetTop + bubble.offsetHeight + 3 : 0;
  const ground = hud?.offsetHeight ? hud.offsetTop : h;
  const up = (STAGE_Y - FRAME.top) * UNIT, down = 84; // the pedestal
  // large: the character has the left 60%, so it scales to that part and its orbs stay clear of the list
  const kw = tier === "large" ? w * .6 : w, kmax = tier === "large" ? 2.6 : +(win.dataset.kmax || 1.3);
  const k = Math.max(.2, Math.min(Math.max(.6, Math.min(kmax, kw / 340, h / 260)), (ground - ceil) / (up + down)));
  const y = Math.max(ceil + up * k, Math.min(ground - down * k, h * .52));
  win.style.setProperty("--k", k.toFixed(3));
  win.style.setProperty("--sy", `${y.toFixed(1)}px`);
}
// the bubble grows and shrinks with its text; watched from the window it is in, as the floating one runs on its own
function watchBubble(win) {
  const bubble = win.querySelector(".bubble"), RO = win.ownerDocument.defaultView?.ResizeObserver;
  if (!bubble || !RO || (win._bubble === bubble && win._RO === RO)) return;
  win._bubbleRO?.disconnect();
  win._bubble = bubble; win._RO = RO;
  win._bubbleRO = new RO(() => fitStage(win));
  win._bubbleRO.observe(bubble);
}

// tier and character scale follow the window size (PiP windows get resized by hand)
const onResize = entries => entries.forEach(({ target: win }) => {
  const w = win.clientWidth, h = win.clientHeight;
  if (!w || !h) return;
  const tier = w < NARROW ? "small" : w >= WIDE && h >= 300 && win.dataset.layout !== "full" ? "large" : "medium";
  win.dataset.tier = tier;
  win.toggleAttribute("data-short", h < 230); // no room for a second line in the bubble
  watchBubble(win);
  fitStage(win);
  if (win.dataset.tier === "small") win.querySelector(".card.pop")?.remove();
  const callout = win.querySelector(".card.callout");
  if (callout) placeCard(win, callout);
});
const ro = new ResizeObserver(onResize);
window.tinyPalOnResize = onResize;
document.querySelectorAll(".win").forEach(w => ro.observe(w));

// ---- pointing: a job's light and its name shine together, whichever of the two the pointer is on ----
let pointerAt = null; // pointerAt: over a window with lights, as they move under a pointer that stands still
const shineIn = new WeakMap(); // one style per document, so rows drawn again by the next poll keep it
function shine(doc) {
  let st = shineIn.get(doc);
  if (!st) { st = doc.createElement("style"); doc.head.append(st); shineIn.set(doc, st); }
  const is = `[data-key="${CSS.escape(pointed)}"]`;
  st.textContent = pointed ? `:is(.jobs, .feed, .jobs-side) li${is} b, .alert .ask:has(${is}) > span { color: var(--cyan); } :is(.jobs, .feed, .jobs-side) li${is} { background: linear-gradient(90deg, rgba(0, 229, 255, .16), transparent); } .tl-track i${is} { opacity: 1; outline: 1px solid #fff; }` : "";
}
function setPointed(key) {
  if (key === pointed) return;
  pointed = key;
  orbs.forEach(o => o.el.classList.toggle("lit", !!key && o.data.key === key));
  new Set([document, live?.ownerDocument || document]).forEach(shine);
}
const COVERS = ".card.pop, .bubble, .jobs-side, .meet"; // drawn over the character and its lights
const onStage = (win, x, y) => { const st = win.querySelector(".stage").getBoundingClientRect(), k = st.width || 1; return [(x - st.left) / k, (y - st.top) / k]; }; // the stage is 1px wide, so its rendered width is the scale
const orbAt = (win, x, y) => {
  const [px, py] = onStage(win, x, y);
  return orbs.filter(o => o.win === win && o.x !== undefined)
    .map(o => ({ o, d: Math.hypot(px - o.x, py - o.y) }))
    .filter(h => h.d < (h.o.r + 12) * h.o.sc)
    .sort((a, b) => a.d - b.d)[0]?.o;
};
const nearBody = (win, x, y) => { const [px, py] = onStage(win, x, y); return Math.abs(px) <= 60 && py >= -62 && py <= 66; };
// on the character itself, by the outline it is drawn with, wherever its pose has moved that; EDGE: a little room around it
const EDGE = 5, AROUND = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)])];
function onBody(win, x, y) {
  if (!nearBody(win, x, y)) return false;
  const outline = win.querySelector(".body .skin")?.previousElementSibling, edge = EDGE * (win.querySelector(".stage").getBoundingClientRect().width || 1);
  return [...outline?.querySelectorAll("path, circle, ellipse, rect") || []].some(e => {
    const b = e.getBBox(), r = e.getBoundingClientRect(); // from the screen to the shape's own units
    if (!r.width || !r.height || x < r.left - edge || x > r.right + edge || y < r.top - edge || y > r.bottom + edge) return false;
    return AROUND.some(([dx, dy]) => e.isPointInFill(new DOMPoint(b.x + (x + dx * edge - r.left) / r.width * b.width, b.y + (y + dy * edge - r.top) / r.height * b.height)));
  });
}
let handWin = null; // the window whose cursor is a hand: a pointing one over a light, an open one over the character, which can be stroked
function setHand(win, cursor) {
  if (handWin && handWin !== win) handWin.style.cursor = "";
  handWin = win;
  if (win && win.style.cursor !== cursor) win.style.cursor = cursor;
}
function lookUnderPointer() {
  if (!pointerAt) return setHand(null);
  const { win, x, y } = pointerAt, o = orbAt(win, x, y);
  setPointed(o?.data.key || "");
  setHand(win, o ? "pointer" : onBody(win, x, y) ? "grab" : "");
}
function onPoint(e) {
  const t = e.target, win = t.closest?.(".win"), free = win?.querySelector(".stage") && !t.closest(COVERS);
  if (win?._press) win._press.far = Math.max(win._press.far, Math.hypot(e.clientX - win._press.x, e.clientY - win._press.y));
  if (free) rub(win, e); else if (win) win._rub = null;
  if (e.pointerType === "touch") return; // a finger does not hover
  pointerAt = free ? { win, x: e.clientX, y: e.clientY } : null;
  lookUnderPointer();
  if (!free) setPointed((t.closest?.("[data-key]") || t.closest?.(".ask")?.querySelector("[data-key]"))?.dataset.key || "");
}

// ---- stroking the character: back and forth over it, not just passing by. Each one enjoys it in its own way (bodies.js) ----
const PET_MS = 4000;
function rub(win, e) {
  const [x] = onStage(win, e.clientX, e.clientY), now = Date.now();
  if (!nearBody(win, e.clientX, e.clientY)) { win._rub = null; return; }
  if (orbAt(win, e.clientX, e.clientY) || !onBody(win, e.clientX, e.clientY)) return; // following a light is not stroking; a stroke may slip over the edge and come back
  const r = win._rub;
  if (!r || now - r.t > 2500) { win._rub = { x, dir: 0, turns: 0, t: now }; return; }
  if (Math.abs(x - r.x) < 10) return;
  const dir = Math.sign(x - r.x);
  if (r.dir && dir !== r.dir) r.turns++;
  r.dir = dir; r.x = x;
  if (r.turns >= 2) { win._rub = null; pet(win); }
}
function pet(win) {
  if (Date.now() < (win._petUntil || 0)) return;
  win._petUntil = Date.now() + PET_MS;
  const stage = win.querySelector(".stage"), eyes = stage.querySelector(".eyes"), mouth = stage.querySelector(".mouth");
  const kept = [eyes?.innerHTML, mouth?.innerHTML], happy = window.tinyPalBodies?.petFace?.();
  if (eyes && mouth && happy) { eyes.innerHTML = happy[0] + happy[1]; mouth.innerHTML = happy[2]; }
  win.dataset.pet = palChar()?.id || "nebula";
  win.classList.add("petted");
  const hearts = document.createElementNS(NS, "svg");
  hearts.setAttribute("class", "layer hearts"); hearts.setAttribute("width", 1); hearts.setAttribute("height", 1); hearts.setAttribute("aria-hidden", "true");
  hearts.innerHTML = [[-46, -22, 1, 0], [50, -30, 1.3, .5], [-60, 4, .8, 1.1], [62, 0, .9, 1.6]].map(([x, y, s, d]) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="heart" style="animation-delay:${d}s" d="M0,5 L-6,-1 Q-7,-6 -3,-6 Q0,-6 0,-3 Q0,-6 3,-6 Q7,-6 6,-1 Z"/></g>`).join("");
  stage.append(hearts);
  const lines = palVoice().pets, line = lines[win._petN = ((win._petN ?? -1) + 1) % lines.length];
  // the bubble may be saying something that matters more: then it is only the face and the hearts
  const quiet = win.matches(".aside, .welcoming") || win.querySelector(".bubble .txt[data-orig]") || +(win.dataset.hold || 0) > Date.now();
  if (!quiet) { sayFor(win, line); window.onCharacterPet?.(win, line); }
  (window.tinyPalTimerHost || window).setTimeout(() => {
    if (eyes && mouth && happy) { eyes.innerHTML = kept[0]; mouth.innerHTML = kept[1]; }
    win.classList.remove("petted"); hearts.remove();
  }, PET_MS);
}

// taps: wired on this page, and again on the floating window's document by float.js
function wire(doc) {
doc.addEventListener("click", e => {
  const btn = e.target.closest(".win .bubble button");
  if (btn?.dataset.copy !== undefined) takeCopy();
  else if (btn) goTo(btn.dataset.key, t => sayFor(btn.closest(".win"), t));
});
// Esc closes the job cards; an open chat or settings panel with the focus takes the key first (voice.js)
doc.addEventListener("keydown", e => { if (e.key === "Escape") shutCards(doc); });
doc.addEventListener("pointermove", onPoint);
doc.documentElement.addEventListener("pointerleave", () => { pointerAt = null; setPointed(""); setHand(null); });
doc.addEventListener("pointerdown", e => { const win = e.target.closest?.(".win"); if (win) win._press = { x: e.clientX, y: e.clientY, far: 0 }; });
// orbs: hit-test on pointerup by position, so it works even while the orb moves between layers mid-press
doc.addEventListener("pointerup", e => {
  if (e.button !== 0) return;
  const win = e.target.closest(".win"), slid = win?._press?.far > 15;
  if (win) win._press = null;
  if (!win || e.target.closest(".card.pop, .bubble, .jobs-side")) return;
  const hit = orbAt(win, e.clientX, e.clientY);
  if (win.classList.contains("petted") && (slid || !hit)) return; // the end of a stroke is not a tap, but a light can be tapped right after one
  if (hit) openCard(win, win === live ? liveDetail.get(hit.data.key) || hit.data : hit.data);
  else {
    shutCards(win);
    // voice.js: say the bubble out loud; checked by position because rings and layers sit on top of the body
    const br = win.querySelector(".body")?.getBoundingClientRect();
    if (br && e.clientX >= br.left && e.clientX <= br.right && e.clientY >= br.top && e.clientY <= br.bottom) window.onCharacterTap?.(win);
  }
});
}
wire(document);
window.tinyPalWire = wire;

// the wish card stands right of the character: a light that passes there goes behind it, so the year and the tree stay readable
const overCard = (win, x, y) => win.classList.contains("projecting") && x > 36 && x < 126 && y > -58 && y < 34;

let frames = 0;
function tick(t) {
  const sec = t / 1000;
  drawParty(); drawScene(); drawSeason();
  if (++frames % 6 === 0) lookUnderPointer();
  orbs.forEach(o => {
    let x, y, sc, behind = false;
    if (o.paused && o.x !== undefined) { // glide to its dock beside the card; resume later from the same angle
      o.pauseT ??= sec;
      if (o.dock) {
        o.x += (o.dock.x - o.x) * .2; o.y += (o.dock.y - o.y) * .2; o.sc += (1.1 - o.sc) * .2;
        o.el.setAttribute("transform", `translate(${o.x},${o.y}) scale(${o.sc})`);
        o.el.setAttribute("opacity", 1);
        if (o.el.parentNode !== o.front) o.front.append(o.el);
      }
      o.subs.forEach((d, i) => {
        const b = sec * 3 + i * Math.PI * 2 / o.subs.length;
        d.setAttribute("cx", Math.cos(b) * (o.r + 8)); d.setAttribute("cy", Math.sin(b) * (o.r + 8) * .45);
      });
      return;
    }
    if (o.pauseT !== undefined) { o.phase -= o.speed * (sec - o.pauseT); o.pauseT = undefined; o.back0 = [o.x, o.y]; o.blend = 1; }
    if (o.held) { // held up in front of the raised hand
      x = -54; y = -40 + Math.sin(sec * 6) * 3; sc = 1 + Math.sin(sec * 8) * .08;
    } else {
      const a = o.phase + sec * o.speed;
      const x0 = Math.cos(a) * o.rx, y0 = Math.sin(a) * o.ry;
      x = x0 * Math.cos(o.tilt) - y0 * Math.sin(o.tilt);
      y = x0 * Math.sin(o.tilt) + y0 * Math.cos(o.tilt) - 6;
      behind = Math.sin(a) < 0; sc = o.sleepy ? .7 : behind ? .75 : 1.1;
      if (!behind && !o.sleepy) y += Math.sin(a) * 26; // the front pass dips to the feet, so an orb stays off the eyes
    }
    if (o.blend > 0) { // ease back from the dock into the orbit
      x += (o.back0[0] - x) * o.blend; y += (o.back0[1] - y) * o.blend;
      o.blend = Math.max(0, o.blend - .05);
    }
    o.x = x; o.y = y; o.sc = sc;
    o.el.setAttribute("transform", `translate(${x},${y}) scale(${sc})`);
    o.el.setAttribute("opacity", o.sleepy ? (behind ? .25 : .4) : behind ? .6 : 1);
    o.subs.forEach((d, i) => {
      const b = sec * 3 + i * Math.PI * 2 / o.subs.length;
      d.setAttribute("cx", Math.cos(b) * (o.r + 8)); d.setAttribute("cy", Math.sin(b) * (o.r + 8) * .45);
    });
    // move the orb between layers only when it crosses; re-appending every frame detaches the node and the browser drops the click
    const layer = (behind || overCard(o.win, x, y)) && o.data.key !== pointed ? o.back : o.front; // the one pointed at is never hidden by the character
    if (o.el.parentNode !== layer) layer.append(o.el);
  });
  everywhere(".win > .leader").forEach(drawLeader);
  if (!reduce) loop();
}
// frames come from the window that is on screen: this page, or the floating window when the live view is there
// (a hidden tab gets no frames). Time comes from this page's clock so orbits do not jump when the host changes
let frameHost = window;
function loop() {
  const h = frameHost;
  h.requestAnimationFrame(() => { if (h === frameHost) tick(performance.now()); });
}
window.tinyPalFrameHost = w => { frameHost = w; loop(); };
loop();
