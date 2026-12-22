// shared by hologram.html (drafts) and full.html (full screen)
const HOLO = {
  work: ["#E9FEFF", "#5CEBFF", "#0B6F92"], done: ["#FFFCE6", "#FFE45C", "#8F7408"],
  wait: ["#FFF1E8", "#FF9A66", "#962F0A"], sleep: ["#E2E6FF", "#8C96D8", "#34407A"],
};
const BEAM = { work: "#00E5FF", done: "#FFE45C", wait: "#FF7A3D", sleep: "#5E6AA8" };
const LAMP = { work: "#39FF9E", done: "#FFE45C", wait: "#FF7A3D", sleep: "#5E6AA8" };
const NS = "http://www.w3.org/2000/svg";

// window edge: neon outline with heavier HUD corners, follows the cut corners
document.querySelectorAll(".win").forEach(win => {
  const edge = document.createElement("div");
  edge.className = "edge";
  edge.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none">
    <path vector-effect="non-scaling-stroke" d="M4.2,0.6 H99.4 V94.4 L95.8,99.4 H0.6 V5.6 Z"/></svg>`;
  win.append(edge);
});

function face(state, id, mood = "") {
  const INKF = "#06202E";
  const eye = (x) => {
    const y = 100;
    if (state === "done") return `<path d="M${x - 6},${y + 2} Q${x},${y - 7} ${x + 6},${y + 2}" stroke="${INKF}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
    if (state === "sleep") return `<path d="M${x - 5},${y} Q${x},${y + 5} ${x + 5},${y}" stroke="${INKF}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    if (mood === "tired" || mood === "sleepy") // half-shut: the lower half of the eye under a flat lid line
      return `<path d="M${x - 6.5},${y} A6.5,5.5 0 0 0 ${x + 6.5},${y} Z" fill="${INKF}"/><circle cx="${x + 2}" cy="${y + 2}" r="1.6" fill="#fff"/>
        <path d="M${x - 8},${y - .5} L${x + 8},${y - .5}" stroke="${INKF}" stroke-width="2.4" stroke-linecap="round"/>`;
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
  const mouth = {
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
    sleepy: `<text class="zz" x="112" y="70" font-family="Chakra Petch" font-weight="700" font-size="10" fill="#DDE3FF">z</text>`,
    tired: `<g class="puff" fill="#fff" opacity=".7"><circle cx="95" cy="116" r="2.2"/><circle cx="99" cy="114" r="2.8"/><circle cx="103.5" cy="115.5" r="2.2"/></g>`,
    proud: star(48, 66, 5, 0) + star(114, 62, 4, .5) + star(121, 92, 3.5, 1),
    excited: `<g stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"><path d="M36,88 h-6"/><path d="M35,96 h-8"/><path d="M124,88 h6"/><path d="M125,96 h8"/></g>`,
    fresh: `<text class="note" x="110" y="70" font-size="12" fill="#FFF6B0">&#9834;</text>`,
    lonely: dots,
  }[mood] || "";
  const blush = mood === "proud" || mood === "excited" ? 1 : .75;
  return `<g class="eyes">${eye(67)}${eye(93)}</g><g class="mouth">${mouth}</g>
    <ellipse cx="55" cy="110" rx="6.5" ry="4" fill="#FF6FC8" opacity="${blush}" filter="url(#blush${id})"/>
    <ellipse cx="105" cy="110" rx="6.5" ry="4" fill="#FF6FC8" opacity="${blush}" filter="url(#blush${id})"/>
    <g class="mood">${extra}</g>`;
}

// mood of the day, from /api/today (polled with the pace) and what the jobs are doing now; the first match wins
let today = null;
const TIRED_HOURS = 8; // clock hours of AI work in a day: tired face, and the voice suggests a break once
function moodOf(sessions, conflicts = []) {
  const T = today || {}, h = (T.wall || 0) / 3600, hour = new Date().getHours();
  const hrs = h >= 1 ? `${Math.floor(h)} ชั่วโมง${h % 1 >= .5 ? "ครึ่ง" : ""}` : `${Math.round(h * 60)} นาที`;
  const m = (key, name, lead, why) => ({ key, name, why, say: `${lead} ${why}` });
  const stuck = sessions.filter(s => s.stuck).length, full = sessions.filter(s => s.full).length;
  const waits = sessions.filter(s => s.st === "waiting"), long = waits.find(s => s.age >= 600);
  const working = sessions.filter(s => s.st === "working").length, rate = livePace?.rate || 0;
  if (stuck || conflicts.length || full)
    return m("worried", "กังวล", "กังวลนิดหน่อย", [stuck && `มีงานติดอยู่นาน ${stuck} งาน`, conflicts.length && "มีงานแก้ไฟล์ชนกัน", full && "มีงานความจำใกล้เต็ม"].filter(Boolean).join(" "));
  if (long || waits.length >= 2)
    return m("impatient", "ใจร้อน", "ใจร้อนแล้ว", long ? `${long.name} รอตอบมา ${Math.floor(long.age / 60)} นาที` : `มีงานรอตอบ ${waits.length} งาน`);
  if ((hour >= 23 || hour < 5) && h > 0) return m("sleepy", "ง่วง", "ง่วงแล้ว", "ดึกแล้วยังมีงานอยู่");
  if (h >= TIRED_HOURS) return m("tired", "เหนื่อย", "เหนื่อยแล้ว", `วันนี้ AI ทำงานมา ${hrs}`);
  if (T.done_hour >= 3) return m("proud", "ภูมิใจ", "ภูมิใจ", `ชั่วโมงที่ผ่านมาทำเสร็จไป ${T.done_hour} รอบ`);
  if (working >= 3 || rate >= 30) return m("excited", "ตื่นเต้น", "ตื่นเต้น", working >= 3 ? `ทำพร้อมกัน ${working} งาน` : `ใช้เครื่องมือ ${rate} ครั้งต่อนาที`);
  if (T.first) {
    const [fh, fm] = T.first.split(":").map(Number), since = hour * 60 + new Date().getMinutes() - (fh * 60 + fm);
    if (since >= 0 && since < 60) return m("fresh", "สดชื่น", "สดชื่น", `เพิ่งเริ่มงานแรกของวันตอน ${T.first}`);
  }
  if (today && hour >= 8 && hour < 20 && (T.idle == null || T.idle >= 7200))
    return m("lonely", "เหงา", "เหงาจัง", T.idle == null ? "วันนี้ยังไม่มีงานเลย" : `ไม่มีงานมา ${Math.floor(T.idle / 3600)} ชั่วโมงแล้ว`);
  return m("calm", "สบาย ๆ", "สบาย ๆ", h > 0 ? `วันนี้ AI ทำงานไป ${hrs}` : "วันนี้ยังไม่มีงาน");
}

function nebula(state, id, mood = "") {
  const cloud = [[60, 100, 24], [80, 88, 30], [100, 100, 24], [80, 110, 26]];
  const circles = cloud.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const glints = Array.from({ length: 12 }, () => {
    const a = rnd() * Math.PI * 2, r = 18 + Math.sqrt(rnd()) * 16;
    return `<circle cx="${80 + Math.cos(a) * r * 1.3}" cy="${100 + Math.sin(a) * r}" r="${.8 + rnd() * 1.1}" fill="${rnd() > .5 ? "#7FF3FF" : "#FF8BDD"}"/>`;
  }).join("");
  const rim = BEAM[state];
  const furf = `class="fur" fill="url(#furfill${id})" filter="url(#fur${id})"`;
  const armL = state === "wait"
    ? `<ellipse cx="44" cy="84" rx="7" ry="10" transform="rotate(-35 44 84)" ${furf}/>`
    : `<ellipse cx="46" cy="114" rx="7" ry="9" transform="rotate(30 46 114)" ${furf}/>`;
  const armR = state === "done"
    ? `<ellipse cx="116" cy="84" rx="7" ry="10" transform="rotate(35 116 84)" ${furf}/>`
    : `<ellipse cx="114" cy="114" rx="7" ry="9" transform="rotate(-30 114 114)" ${furf}/>`;
  const crown = state === "done"
    ? `<g filter="url(#neon${id})" fill="#FFE45C">${[62, 71, 89, 98].map((x, i) => `<rect x="${x - 2.5}" y="${60 - [0, 5, 5, 0][i]}" width="5" height="5" transform="rotate(45 ${x} ${62.5 - [0, 5, 5, 0][i]})"/>`).join("")}</g>`
    : "";
  const limbs = `<ellipse cx="70" cy="132" rx="9" ry="6" ${furf}/><ellipse cx="90" cy="132" rx="9" ry="6" ${furf}/>${armL}${armR}`;
  // scan mode (AI is reading files): a hologram screen projected beside the character, a beam sweeps the page
  const page = [40, 30, 46, 36, 44, 24, 40].map((w, i) => `<rect x="128" y="${68 + i * 5.4}" width="${w}" height="2" fill="${rim}" opacity=".7"/>`).join("");
  const wire = `<g class="wire">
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
  return `<svg viewBox="20 36 120 104">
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
    <g fill="${rim}" opacity=".5" filter="url(#halo${id})" transform="translate(80 100) scale(1.08) translate(-80 -100)">${circles}</g>
    <path d="M80,62 Q78,52 84,44" stroke="#C9B6FF" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <g class="${state === "wait" ? "" : ""}"><circle cx="84" cy="42" r="9" fill="${LAMP[state]}" opacity=".3"/><circle cx="84" cy="42" r="4.5" fill="${LAMP[state]}" filter="url(#neon${id})"/></g>
    ${limbs}
    <g ${furf}>${circles}</g>
    <g class="skin" clip-path="url(#clip${id})">
      <rect x="20" y="36" width="120" height="104" fill="url(#lines${id})"/>
      <rect class="scan" x="20" y="134" width="120" height="14" fill="url(#band${id})"/>
      <path d="M40,124 Q80,146 120,124" stroke="${rim}" stroke-width="6" fill="none" opacity=".35" filter="url(#soft${id})"/>
      <g style="transform-origin:80px 100px;${state === "work" ? "animation:spin 5s linear infinite" : ""}">${glints}</g>
    </g>
    ${crown}
    ${face(state, id, mood)}
    ${wire}
  </svg>`;
}

const style = document.createElement("style");
style.textContent = "@keyframes spin { to { transform: rotate(360deg); } }";
document.head.append(style);

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const orbs = [];
const DOT = { working: "#39FF9E", waiting: "#FF7A3D", done: "#FFE45C", sleeping: "#7C86C4" };
const SAY = { working: "กำลังทำ", waiting: "รอตอบ", done: "เพิ่งเสร็จ", sleeping: "พัก" };
// waiting comes in two kinds: a question to answer, or a tool call to allow (wf = "approval")
const sayOf = s => s.st === "waiting" && s.wf === "approval" ? "รอกดอนุญาต" : SAY[s.st];
// tool names in plain Thai, shared by the card, the full screen and the voice
const VERB = { Read: "อ่าน", Grep: "ค้น", Glob: "หาไฟล์", Edit: "แก้", Write: "เขียน", Bash: "รันคำสั่ง", WebFetch: "เปิดเว็บ", WebSearch: "ค้นเว็บ", Task: "ส่งตัวช่วย", Agent: "ส่งตัวช่วย", TodoWrite: "จดรายการงาน", Skill: "ใช้ skill", AskUserQuestion: "ถามคำถาม", ToolSearch: "หาเครื่องมือ" };
const taskParts = task => {
  const t = String(task || ""), m = t.match(/^(\w+):\s*(.*)$/);
  if (m) return [VERB[m[1]] || m[1], m[2]];
  return /^[\w.-]+_[\w.-]+$/.test(t) ? ["ใช้เครื่องมือ", t] : ["", t]; // a bare tool name such as some_tool_name
};
const taskText = task => { const [v, rest] = taskParts(task); return v ? `${v} ${rest}`.trim() : rest; };
const goLabel = s => s.st !== "waiting" ? "ไปที่ thread" : s.wf === "approval" ? "ไปอนุญาต" : "ไปตอบ";
const kTok = n => n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1e3)}K`; // 88K, 400K, 1M
const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function setup(win, wi) {
  const state = win.dataset.state;
  const stage = win.querySelector(".stage");
  stage.querySelector(".body").innerHTML = nebula(state, wi, win.dataset.mood || "");

  const sessions = JSON.parse(win.dataset.sessions || "[]");
  const back = document.createElementNS(NS, "svg");
  const front = document.createElementNS(NS, "svg");
  [back, front].forEach(el => { el.setAttribute("class", "layer"); el.setAttribute("width", 1); el.setAttribute("height", 1); });
  back.innerHTML = `<defs><filter id="oglow${wi}" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  stage.prepend(back); stage.append(front);
  // resting sessions drift small and faint on a wide outer orbit, away from the busy ones
  const free = sessions.filter(o => o.st !== "waiting" && o.st !== "sleeping");
  const resting = sessions.filter(o => o.st === "sleeping");
  sessions.forEach(o => {
    const col = DOT[o.st], held = o.st === "waiting";
    const r = held ? 11 : o.st === "done" ? 10 : o.st === "sleeping" ? 6 : 8;
    const g = document.createElementNS(NS, "g");
    // one session = one glowing orb; its helpers are tiny sparks circling it
    g.innerHTML = `<title>${esc(o.name)} · ${sayOf(o)}${o.subs ? ` · ตัวช่วย ${o.subs}` : ""}</title>
      <circle r="${r + 7}" fill="${col}" opacity=".18"/>
      <circle class="selring" r="${r + 9}" fill="none" stroke="${col}" stroke-width="1.5"/>
      <g filter="url(#oglow${wi})"><circle r="${r}" fill="${col}"/><circle r="${r * .45}" cx="${-r * .25}" cy="${-r * .25}" fill="#fff" opacity=".85"/></g>
      <ellipse rx="${r + 4}" ry="${(r + 4) * .35}" fill="none" stroke="${held ? "#fff" : col}" stroke-width="${held ? 1.6 : 1}" opacity="${held ? 1 : .7}"/>
      ${held ? `<circle r="${r + 3}" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="3 3"/>` : ""}
      ${Array.from({ length: o.subs || 0 }, () => `<circle class="sub" r="1.8" fill="#fff" style="filter:drop-shadow(0 0 2px ${col})"/>`).join("")}`;
    g.style.cursor = "pointer";
    front.append(g);
    const far = o.st === "sleeping", k = far ? resting.indexOf(o) : free.indexOf(o), ring = Math.max(k, 0) % 2;
    orbs.push({
      el: g, back, front, win, held, data: o, sleepy: o.st === "sleeping", r,
      subs: [...g.querySelectorAll(".sub")],
      rx: far ? 138 : 96 + ring * 14, ry: far ? 30 : 22 + ring * 6, tilt: far ? -.08 : [-.18, .22][ring],
      speed: far ? .12 : 1 + ring * .2, phase: k * (Math.PI * 2 / Math.max((far ? resting : free).length, 1)),
    });
  });

  // projector pedestal and light beam, always the furthest-back layer
  const c = BEAM[state];
  const n = sessions.length, busy = sessions.filter(o => o.st === "working").length;
  const big = `${busy}/${n}`, label = "ACTIVE";
  // gauge split into one segment per session, coloured by its state
  // one segment per session, except that all resting sessions share one grey stretch at the end
  const ord = [...sessions.filter(o => o.st !== "sleeping"), ...sessions.filter(o => o.st === "sleeping")];
  const groups = [];
  ord.forEach(o => { const g = groups.at(-1); if (o.st === "sleeping" && g?.st === "sleeping") g.n++; else groups.push({ st: o.st, n: 1 }); });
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
    <ellipse class="sweep" cx="0" cy="70" rx="51" ry="9.9" fill="none" stroke="${state === "wait" ? "#fff" : "#FF6A3D"}" stroke-width="2.5" pathLength="100" stroke-dasharray="7 93" filter="url(#pglow${wi})"/>
    <ellipse class="rev" cx="0" cy="69" rx="42" ry="8.1" fill="none" stroke="${c}" stroke-width="1.6" pathLength="100" stroke-dasharray="9 3.5" opacity=".9"/>
    <ellipse cx="0" cy="68" rx="30" ry="5.8" fill="${c}" opacity=".85" filter="url(#pglow${wi})"/>
    <ellipse cx="0" cy="68" rx="18" ry="3.2" fill="#fff" opacity=".85"/>
    <text x="-80" y="75" text-anchor="end" font-family="Chakra Petch" font-weight="700" font-size="15" fill="${c}">${big}</text>
    <text x="-80" y="88" text-anchor="end" font-family="Chakra Petch" font-size="10" fill="${c}" opacity=".7" letter-spacing=".08em">${label}</text>
    <text class="rate" x="-80" y="101" text-anchor="end" font-family="Chakra Petch" font-size="10" fill="${c}" opacity=".7">${win.dataset.rate ? `${win.dataset.rate} ครั้ง/นาที` : ""}</text>`;
  stage.prepend(pad);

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
window.tinyPalLive = live; // float.js may move it into a picture-in-picture window, where getElementById no longer finds it
// a query over this page and over the floating window when the live view sits there
const everywhere = sel => [...document.querySelectorAll(sel), ...(live && live.ownerDocument !== document ? live.ownerDocument.querySelectorAll(sel) : [])];
// a finished session: the character talks about it for 90 seconds, its orb stays yellow for 5
const DONE_SAY_SEC = 90, DONE_ORB_SEC = 300;
const wasWorking = new Set(), doneAt = new Map();
let lastSig = "", liveDetail = new Map();

function liveView(people, conflicts = []) {
  const now = Date.now();
  people.forEach(p => {
    if (p.state === "working") { wasWorking.add(p.key); doneAt.delete(p.key); }
    else if (p.state === "sleeping" && wasWorking.has(p.key)) { wasWorking.delete(p.key); doneAt.set(p.key, now); }
  });
  const list = people.map(p => ({ name: p.name, subs: p.subs || 0, age: p.age, key: p.key, model: p.model || "", task: p.task || "", app: p.app || "", stuck: p.stuck || null, wf: p.waiting_for || null,
    ctx: p.context || 0, full: !!p.context_full, tok: p.tokens || 0, win: p.window || 0, at: p.compact_at || 0, atp: p.compact_pct || 0, // context used (%) and near the auto-compact point
    st: p.state === "sleeping" && now - (doneAt.get(p.key) || 0) < DONE_ORB_SEC * 1000 ? "done" : p.state,
    fresh: now - (doneAt.get(p.key) || 0) < DONE_SAY_SEC * 1000 }));
  const rank = o => ({ waiting: 0, done: o.fresh ? 1 : 3, working: 2, sleeping: 4 })[o.st];
  list.sort((a, b) => rank(a) - rank(b) || a.key.localeCompare(b.key));
  const main = list[0];
  const oldDone = main && main.st === "done" && !main.fresh; // nothing else going on: rest, mention it quietly
  const working = list.filter(p => p.st === "working").length;
  const waiting = list.filter(p => p.st === "waiting").length;
  const subs = list.reduce((n, p) => n + p.subs, 0);
  const state = !main || oldDone ? "sleep" : { waiting: "wait", done: "done", working: "work", sleeping: "sleep" }[main.st];
  const say = !main ? "ไม่มีงานเหลือ พักก่อนนะ" : {
    wait: `${main.name} ${sayOf(main)}อยู่`,
    done: `${main.name} เสร็จแล้ว!`,
    work: working > 1 ? `ทำอยู่ ${working} งาน${subs ? ` มีตัวช่วยอีก ${subs} ตัว` : ""}` : `${main.name}${subs ? ` เรียกตัวช่วยมา ${subs} ตัว` : ""}`,
    sleep: oldDone ? `${main.name} เสร็จไปแล้ว พักก่อนนะ` : "ไม่มีงานเหลือ พักก่อนนะ",
  }[state];
  const hud = { work: "SYS ONLINE", done: "TASK COMPLETE", wait: main?.wf === "approval" ? "APPROVAL REQUIRED" : "INPUT REQUIRED", sleep: "STANDBY" }[state];
  const sessions = list.map(({ name, st, subs, key, task, app, wf, stuck, fresh, ctx, full, tok, win, at, atp, age, model }) => ({ name, st, subs, key, task, app, wf, stuck, fresh, ctx, full, tok, win, at, atp, age, model }));
  return {
    state, sessions, waitKey: main && main.st === "waiting" ? main.key : "",
    mood: moodOf(sessions, conflicts),
    sig: JSON.stringify([state, say, moodOf(sessions, conflicts).key, sessions.map(({ name, st, subs, key, wf }) => [name, st, subs, key, wf])]),
    html: `<div class="bubble"><span class="txt">${esc(say)}</span>${state === "wait" ? `<button type="button" data-key="${esc(main.key)}">${goLabel(main)}</button>` : ""}</div>
      <div class="stage">${state === "wait" ? '<div class="ring"></div><div class="ring r2"></div>' : ""}${state === "done" ? '<svg class="layer fx" width="1" height="1"></svg>' : ""}${state === "sleep" ? '<span class="z">z</span><span class="z b">z</span><span class="z c">Z</span>' : ""}<div class="body"></div></div>
      <div class="hud"><span>${hud}</span><span>${waiting ? `รอ ${waiting} งาน` : `${list.length} งาน`}</span></div>`,
  };
}

function paintLive(v) {
  liveDetail = new Map(v.sessions.map(o => [o.key, o]));
  window.onLiveView?.(v); // voice.js listens for events (waiting, done, stuck)
  const lead = v.sessions[0];
  v.scanning = v.state === "work" && lead && lead.st === "working" && READING.test(lead.task || "");
  if (v.scanning !== live._scan) lastSig = ""; // scan started or stopped: repaint so the bubble and HUD reset
  live._scan = v.scanning;
  // the reason can change while the mood stays (more hours, today's numbers just loaded): update it every poll
  window.tinyPalMood = v.mood;
  const moodLine = document.getElementById("mood"); // full screen: shown under today's numbers
  if (moodLine && v.mood) moodLine.innerHTML = `<b>อารมณ์วันนี้: ${esc(v.mood.name)}</b> ${esc(v.mood.why)}`;
  const openKey = live.querySelector(".card.pop")?.dataset.key;
  if (v.sig === lastSig) {
    setScan(live, v.scanning, lead?.task, lead?.name);
    const open = liveDetail.get(openKey), dd = live.querySelector(".card.pop .wrap");
    if (open && dd) dd.textContent = taskText(open.task) || "-"; // keep the open card current
    return;
  }
  if (+(live.dataset.hold || 0) > Date.now()) return; // an answer is on screen: repaint on a later poll
  lastSig = v.sig;
  for (let i = orbs.length - 1; i >= 0; i--) if (orbs[i].win === live) orbs.splice(i, 1);
  live.className = `win s-${v.state}`;
  live.dataset.state = v.state;
  live.dataset.mood = v.mood?.key || "";
  live.dataset.sessions = JSON.stringify(v.sessions);
  live.innerHTML = v.html;
  live.dataset.say = live.querySelector(".bubble .txt")?.textContent || ""; // voice.js puts this line back after it says something else
  const edge = document.createElement("div");
  edge.className = "edge";
  edge.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="M4.2,0.6 H99.4 V94.4 L95.8,99.4 H0.6 V5.6 Z"/></svg>`;
  live.append(edge);
  setup(live, 90);
  setPace(live, livePace);
  setScan(live, v.scanning, lead?.task, lead?.name);
  // a repaint rebuilds the window; put back the card that was open so it does not vanish under the finger
  if (openKey && liveDetail.has(openKey)) openCard(live, liveDetail.get(openKey), true);
}

const READING = /^(Read|Grep|Glob|WebFetch|WebSearch|LS)\b/;
// "Read: menu.html" -> tool READ, target menu.html; shown on the projected screen and in the bubble
function setScan(win, on, task, name) {
  win.classList.toggle("scanning", !!on);
  if (!on) return;
  const [, tool = "Read", what = ""] = /^(\w+):\s*(.*)$/.exec(task || "") || [];
  const short = what.length > 16 ? what.slice(0, 15) + "…" : what;
  win.querySelectorAll(".scantext").forEach(t => t.textContent = short);
  win.querySelectorAll(".scantool").forEach(t => t.textContent = tool.toUpperCase());
  const hud = win.querySelector(".hud span");
  if (hud) hud.textContent = "SCANNING";
  const txt = win.querySelector(".bubble .txt");
  if (txt && name && !txt.dataset.orig) txt.textContent = `${name} ${/Grep|Glob|Search/.test(tool) ? "กำลังค้น" : "กำลังอ่าน"} ${what}`;
}

// work pace: tool calls in the last minute, from the running total in /api/today
const toolSamples = [];
let livePace = null;
function setPace(win, p) {
  if (!p) return;
  win.style.setProperty("--pace", p.pace.toFixed(2));
  win.dataset.rate = p.rate;
  const t = win.querySelector(".pad .rate");
  if (t) t.textContent = `${p.rate} ครั้ง/นาที`;
}
async function pollPace() {
  try {
    const d = await (await fetch("/api/today", { cache: "no-store" })).json();
    today = d;
    const moodLine = document.getElementById("mood"); // today's numbers just came in: give the mood line its real reason now, not on the next poll
    if (moodLine && liveDetail.size) { const m = moodOf([...liveDetail.values()], window.tinyPalConflicts || []); window.tinyPalMood = m; moodLine.innerHTML = `<b>อารมณ์วันนี้: ${esc(m.name)}</b> ${esc(m.why)}`; }
    const now = Date.now();
    toolSamples.push([now, d.tools]);
    while (toolSamples.length > 2 && now - toolSamples[1][0] >= 60000) toolSamples.shift();
    const [t0, n0] = toolSamples[0], span = (now - t0) / 60000;
    if (span < 8 / 60) return;
    const rate = Math.max(0, Math.round((d.tools - n0) / span));
    livePace = { rate, pace: Math.min(4, .4 + rate / 12) };
    setPace(live, livePace);
  } catch {}
}

async function poll() {
  try {
    const [r, pend] = await Promise.all([fetch("/api/status", { cache: "no-store" }),
      fetch("/pending", { cache: "no-store" }).then(r => r.json()).catch(() => ({}))]);
    // T3 threads: a pending request in T3 is the surest sign of what the session waits for
    const city = await r.json();
    const people = (city.people || []).map(p => pend[p.key] ? { ...p, state: "waiting", waiting_for: pend[p.key] } : p);
    // jobs closed with a close command (/end-session by default) leave the list; voice.js says so once
    // conflicts: open jobs that edited the same file within 30 minutes (server.py finds them)
    window.tinyPalConflicts = city.conflicts || [];
    showUpdate(city.update);
    paintLive({ ...liveView(people, window.tinyPalConflicts), closed: city.closed || [], conflicts: window.tinyPalConflicts });
    window.onLive?.(people, liveDetail);
  } catch {
    const v = liveView([]);
    paintLive({ ...v, sig: "offline", html: v.html.replace("ไม่มีงานเหลือ พักก่อนนะ", "ต่อ server ไม่ได้ รัน python3 server.py ก่อน") });
  }
}
// ---- newer release on GitHub (server.py checks once an hour; config "update") ----
let updateBox = null, updating = false;
function showUpdate(u) {
  if (updating) return;
  const on = u && u.available && u.latest;
  if (!on) { updateBox?.remove(); updateBox = null; return; }
  if (!updateBox) {
    // a page can mark a slot with data-update (full.html: the top bar); otherwise a chip in the corner
    const slot = document.querySelector("[data-update]");
    updateBox = document.createElement("div");
    updateBox.className = slot ? "pal-update inline" : "pal-update";
    updateBox.setAttribute("role", "status");
    (slot || document.body).append(updateBox);
  }
  const sig = JSON.stringify([u.latest, u.note]);
  if (updateBox.dataset.sig === sig) return;
  updateBox.dataset.sig = sig;
  updateBox.innerHTML = `<span>มีรุ่นใหม่ <b>${esc(u.latest)}</b>${u.current ? ` <small>ตอนนี้ ${esc(u.current)}</small>` : ""}</span>`
    + (u.note ? `<small class="why">${esc(u.note)}</small>` : `<button type="button">อัปเดต</button>`)
    + (u.url ? `<a href="${esc(u.url)}" target="_blank" rel="noopener">มีอะไรใหม่</a>` : "");
  updateBox.querySelector("button")?.addEventListener("click", () => runUpdate(u.latest));
}
async function runUpdate(tag) {
  const msg = t => { updateBox.innerHTML = `<span>${esc(t)}</span>`; };
  updating = true;
  msg(`กำลังอัปเดตเป็น ${tag}…`);
  try {
    const r = await (await fetch("/update", { method: "POST", headers: { "Content-Type": "application/json", "X-Companion": "1" }, body: JSON.stringify({ tag }) })).json();
    if (!r.ok) { msg(r.error || "อัปเดตไม่สำเร็จ"); setTimeout(() => { updating = false; updateBox.dataset.sig = ""; }, 8000); return; }
  } catch { msg("ต่อ server ไม่ได้"); updating = false; return; }
  // the server restarts on the new code: wait for it, then load the new pages
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 1000));
    try { const s = await (await fetch("/api/status", { cache: "no-store" })).json(); if (s.update?.current === tag) return location.reload(); } catch {}
  }
  msg("เปิด server ใหม่ไม่ขึ้น ลองรัน python3 server.py เอง");
}

// first paint after the page opens: the character introduces itself for 6 seconds
const INTRO = "สวัสดี เราชื่อ P.A.L. จะคอยดู AI ในเครื่องนี้ให้นะ";
function introduce() {
  const txt = live.querySelector(".bubble .txt");
  if (!txt) return;
  txt.textContent = INTRO;
  live.dataset.hold = String(Date.now() + 6000);
  setTimeout(() => { lastSig = ""; }, 6000); // repaint with the real status on the next poll
}
if (live) { poll().then(introduce); setInterval(poll, 4000); pollPace(); setInterval(pollPace, 4000); }
window.tinyPalPoll = () => { poll(); pollPace(); }; // float.js runs this from the floating window, whose timers are not slowed down

// ---- tap an orb: detail card, or a one-line note in the bubble on a narrow screen ----
const NARROW = 300;
async function goTo(key, note) {
  if (!key) { note("ร่างตัวอย่าง ยังไม่มี thread จริง"); return; }
  try {
    const r = await (await fetch(`/open?key=${encodeURIComponent(key)}`, { method: "POST" })).json();
    if (r.opened) { note("เปิด thread ใน T3 แล้ว"); return; }
    await navigator.clipboard.writeText(r.resume);
    note("ไม่ได้เปิดใน T3 คัดลอกคำสั่ง resume ให้แล้ว");
  } catch { note("เปิดไม่ได้ ต้องเปิดหน้านี้ผ่าน server.py"); }
}

function sayFor(win, text) {
  const txt = win.querySelector(".bubble .txt");
  if (!txt) return;
  txt.dataset.orig ??= txt.textContent;
  txt.textContent = text;
  clearTimeout(win._sayT);
  win._sayT = setTimeout(() => { txt.textContent = txt.dataset.orig; delete txt.dataset.orig; }, 4000);
}

// an open card closes by itself after a while, unless the pointer is on it
const CARD_SEC = 20;
const closeOldCards = () => everywhere(".win > .card.pop").forEach(card => {
  const win = card.parentNode;
  if (card.matches(":hover")) win._cardUntil = Math.max(win._cardUntil || 0, Date.now() + 5000);
  else if (Date.now() > (win._cardUntil || 0)) card.remove();
});
setInterval(closeOldCards, 1000);
window.tinyPalCloseCards = closeOldCards;

function openCard(win, s, keep = false) {
  win.querySelector(".card.pop")?.remove();
  if (win.clientWidth < NARROW) { sayFor(win, `${s.name} · ${sayOf(s)}`); return; }
  const card = document.createElement("div");
  card.className = keep ? "card pop keep" : "card pop";
  card.dataset.key = s.key || "";
  card.style.setProperty("--c", DOT[s.st]);
  card.innerHTML = `<button class="x" type="button" aria-label="ปิด">×</button>
    <h3>${esc(s.name)}<span>${sayOf(s)}</span></h3>
    <dl><dt>ทำอยู่</dt><dd class="wrap">${esc(taskText(s.task)) || "-"}</dd><dt>ตัวช่วย</dt><dd>${s.subs ? `${s.subs} ตัว` : "ไม่มี"}</dd><dt>แอป</dt><dd>${esc(s.app) || "-"}</dd><dt>ความจำ</dt><dd>${s.at ? `ใช้ไป ${s.atp}% (${kTok(s.tok)} จาก ${kTok(s.at)})${s.full ? " ใกล้เต็ม" : ""}` : "-"}</dd></dl>
    <button class="go" type="button">${goLabel(s)}</button><div class="msg"></div>`;
  card.querySelector(".x").onclick = e => { e.stopPropagation(); card.remove(); };
  // callout: the card opens beside the orb that was tapped, a leader line follows the orb as it circles
  const o = orbs.find(o => o.win === win && o.data.key === s.key && o.x !== undefined);
  if (o) {
    card.classList.add("callout");
    const line = document.createElementNS(NS, "svg");
    line.setAttribute("class", "leader");
    line.innerHTML = `<line/><circle r="3"/>`;
    line._card = card;
    line.style.setProperty("--c", DOT[s.st]);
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
  const [ox, oy] = orbInWin(win, card._orb);
  const st = win.querySelector(".stage").getBoundingClientRect(), wr = win.getBoundingClientRect();
  const cx = st.left - wr.left, half = 72 * (st.width || 1); // character centre and half its width
  const W = win.clientWidth, H = win.clientHeight, cw = card.offsetWidth, ch = card.offsetHeight, gap = 40;
  // the card goes on the outer side of the character, the side the orb is on, so it never covers the face
  const onLeft = ox < cx;
  const x = onLeft ? Math.max(10, Math.min(ox - gap - cw, cx - half - cw)) : Math.min(W - cw - 10, Math.max(ox + gap, cx + half));
  const y = Math.max(52, Math.min(H - ch - 10, oy - ch / 2));
  card.style.left = `${x}px`; card.style.top = `${y}px`;
  card._side = onLeft ? "right" : "left"; // card edge that faces the orb
  // the tapped orb parks just off that edge, in stage units
  const k = st.width || 1, dx = onLeft ? x + cw + 26 : x - 26;
  card._orb.dock = { x: (dx - cx) / k, y: (y + 18 - (st.top - wr.top)) / k };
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

// tier and character scale follow the window size (PiP windows get resized by hand)
const sizeLabel = document.querySelector(".now-size");
const onResize = entries => entries.forEach(({ target: win }) => {
  const w = win.clientWidth, h = win.clientHeight;
  win.dataset.tier = w < NARROW ? "small" : "medium";
  win.style.setProperty("--k", Math.max(.6, Math.min(+(win.dataset.kmax || 1.3), w / 340, h / 260)).toFixed(3));
  if (win.dataset.tier === "small") win.querySelector(".card.pop")?.remove();
  const callout = win.querySelector(".card.callout");
  if (callout) placeCard(win, callout);
  if (win === live && sizeLabel) sizeLabel.textContent = `ตอนนี้ ${w}×${h} · ${w < NARROW ? "จอเล็ก" : "จอกลาง"}`;
});
const ro = new ResizeObserver(onResize);
window.tinyPalOnResize = onResize;
document.querySelectorAll(".win").forEach(w => ro.observe(w));
document.querySelectorAll(".sizes button").forEach(b => b.onclick = () => {
  const r = document.querySelector(".resizer");
  r.style.width = `${b.dataset.w}px`; r.style.height = `${b.dataset.h}px`;
});

// taps: wired on this page, and again on the floating window's document by float.js
function wire(doc) {
doc.addEventListener("click", e => {
  const btn = e.target.closest(".win .bubble button");
  if (btn) goTo(btn.dataset.key, t => sayFor(btn.closest(".win"), t));
});
// orbs: hit-test on pointerup by position, so it works even while the orb moves between layers mid-press
doc.addEventListener("pointerup", e => {
  if (e.button !== 0) return;
  const win = e.target.closest(".win");
  if (!win || e.target.closest(".card.pop, .bubble, .live-box .sizes")) return;
  const st = win.querySelector(".stage").getBoundingClientRect();
  const k = st.width || 1; // the stage is 1px wide, so its rendered width is the scale
  const px = (e.clientX - st.left) / k, py = (e.clientY - st.top) / k;
  const hit = orbs.filter(o => o.win === win && o.x !== undefined)
    .map(o => ({ o, d: Math.hypot(px - o.x, py - o.y) }))
    .filter(h => h.d < (h.o.r + 12) * h.o.sc)
    .sort((a, b) => a.d - b.d)[0];
  if (hit) openCard(win, win === live ? liveDetail.get(hit.o.data.key) || hit.o.data : hit.o.data);
  else {
    win.querySelector(".card.pop")?.remove();
    // voice.js: say the bubble out loud; checked by position because rings and layers sit on top of the body
    const br = win.querySelector(".body")?.getBoundingClientRect();
    if (br && e.clientX >= br.left && e.clientX <= br.right && e.clientY >= br.top && e.clientY <= br.bottom) window.onCharacterTap?.(win);
  }
});
}
wire(document);
window.tinyPalWire = wire;

function tick(t) {
  const sec = t / 1000;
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
    const layer = behind ? o.back : o.front;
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
