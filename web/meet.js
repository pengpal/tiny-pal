// The first visit: choose a character, on a screen of its own over the whole page. The five stand on their projectors,
// asleep; the one pressed wakes up, grows and introduces itself in its own voice. To pick one at random, a light runs
// along the projectors, slows down and stops at one. Before all that there is one button to start: a browser lets a page
// make no sound until something is pressed, and this is meant to be heard.
// The jobs are not read out or shown until one is chosen. Load after voice.js
(() => {
  const B = window.tinyPalBodies, root = document.documentElement;
  const over = () => { window.tinyPalMeeting = false; root.classList.remove("first-visit"); };
  if (!B || !window.tinyPalLive || B.met()) { over(); window.tinyPalPoll?.(); return; }

  // the projector, in the colour of its light (currentColor)
  const PAD = `<svg class="meet-pad" viewBox="-80 -20 160 40" aria-hidden="true">
    <path d="M-72,-1 V6 A72,13 0 0 0 72,6 V-1" fill="#121936"/><ellipse cy="-1" rx="72" ry="13" fill="#0A0F24"/>
    <g fill="none" stroke="currentColor"><ellipse cy="-1" rx="69" ry="12.4" stroke-width="2.5" pathLength="100" stroke-dasharray=".5 1" opacity=".7"/><ellipse cy="-2" rx="57" ry="10" stroke-width="3.5"/></g>
    <ellipse cy="-3" rx="32" ry="5.4" fill="currentColor" opacity=".8"/><ellipse cy="-3" rx="18" ry="2.8" fill="#fff" opacity=".85"/></svg>`;
  const box = document.createElement("div");
  box.className = "meet intro start";
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "meetTitle");
  box.innerHTML = `<div class="pal-lang meet-lang" role="group" aria-label="ภาษา Language">${[["th", "ไทย"], ["en", "English"]].map(([l, t]) => `<button type="button" data-lang="${l}" lang="${l}" aria-pressed="${l === LANG}">${t}</button>`).join("")}</div>
    <div class="meet-first"><div class="meet-stand"><i class="meet-beam"></i>${PAD}</div><p>${tr("มีเพื่อนใหม่รออยู่", "A new friend is waiting")}</p><button type="button" class="meet-begin">${tr("เริ่ม", "Start")}</button></div>
    <h1 id="meetTitle">${tr("เลือกตัวที่จะมาเฝ้างานให้", "Choose who watches your jobs")}</h1>
    <p class="meet-hint">${tr("กดที่ตัวไหน ตัวนั้นจะตื่นมาคุยด้วย", "Press one to wake it and hear it talk")}</p>
    <div class="meet-row">${B.CHARACTERS.map((c, i) => `<button type="button" class="meet-one" style="--i:${i}" data-pick="${c.id}">
      <span class="meet-stand"><i class="meet-beam"></i>${PAD}<i class="meet-ring"></i><span class="meet-motes">${"<i></i>".repeat(7)}</span><span class="meet-body"></span></span>
      <b>${esc(c.name)}</b></button>`).join("")}</div>
    <div class="meet-say"><p class="meet-line" aria-live="polite"></p><p class="meet-trait"></p></div>
    <form class="meet-do"><button type="submit" class="meet-go"></button><button type="button" class="meet-any">${tr("สุ่มให้", "Pick for me")}</button>
      <div class="meet-own"><button type="button" class="meet-name">${tr("เปลี่ยนชื่อ", "Change its name")}</button><input type="text" hidden maxlength="16" autocomplete="off" aria-label="${tr("ชื่อที่จะเรียก", "What to call it")}" placeholder="${tr("เช่น โมจิ", "Such as Mochi")}"></div></form>`;
  const ones = [...box.querySelectorAll(".meet-one")], line = box.querySelector(".meet-line"), name = box.querySelector("input"), nameIt = box.querySelector(".meet-name");
  const naming = () => { nameIt.hidden = true; name.hidden = false; };
  // the page loads again in the other language: who was awake and a name being typed come back, without the opening
  const STAY = "tinyPal.meeting";
  let stay = null;
  try { stay = JSON.parse(sessionStorage.getItem(STAY)); sessionStorage.removeItem(STAY); } catch {}
  box.querySelectorAll("[data-lang]").forEach(b => b.onclick = () => {
    if (leaving || b.dataset.lang === LANG) return;
    if (!box.classList.contains("start")) try { sessionStorage.setItem(STAY, JSON.stringify({ name: name.value })); } catch {}
    B.setLang(b.dataset.lang);
  });
  if (name.value = stay?.name || palOwn()) naming();
  nameIt.onclick = () => { naming(); name.focus(); };

  let shown = "", leaving = false, spin = 0;
  const draw = (el, state) => { if (el.dataset.now === state) return; el.dataset.now = state; el.querySelector(".meet-body").innerHTML = B.CHARACTERS.find(c => c.id === el.dataset.pick).draw(state, `meet-${el.dataset.pick}`);
    if (state === "sleep" && el.dataset.pick === "rock") el.querySelector(".eyes").innerHTML = B.asleep; // it keeps watch while resting; here all wait to be woken
  };
  // the words stand under the one who says them, as far as the page is wide
  const say = box.querySelector(".meet-say");
  function sayUnder() {
    const on = box.querySelector(".meet-one.on")?.getBoundingClientRect(), room = Math.max(0, (box.clientWidth - say.offsetWidth) / 2 - 24);
    if (on) say.style.translate = `${Math.round(Math.max(-room, Math.min(room, on.x + on.width / 2 - box.clientWidth / 2)))}px`;
  }
  addEventListener("resize", sayUnder);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // the places are laid out at once and the move is drawn with transforms only, which stays smooth on a big screen
  function glide(change) {
    const parts = ones.flatMap(el => [[el.querySelector(".meet-stand"), el.querySelector(".meet-pad")], [el.querySelector("b"), el.querySelector("b")]]);
    const seen = parts.map(([, of]) => of.getBoundingClientRect());
    change();
    if (calm) return;
    parts.forEach(([el]) => el.getAnimations().forEach(a => a.id === "glide" && a.cancel()));
    const now = parts.map(([, of]) => of.getBoundingClientRect());
    parts.forEach(([el], i) => {
      const a = seen[i], b = now[i];
      if (!a.width || !b.width) return;
      el.animate([{ transform: `translate(${a.x + a.width / 2 - b.x - b.width / 2}px, ${a.bottom - b.bottom}px) scale(${a.height / b.height})` }, { transform: "none" }], { id: "glide", duration: 620, easing: "cubic-bezier(.22, 1.25, .36, 1)" });
    });
  }
  function paint() { // also when another tab or browser chose
    const c = B.mine();
    if (leaving || spin || c.id === shown || box.classList.contains("start")) return;
    glide(() => wake(c));
  }
  function wake(c) {
    box.classList.remove("intro", "opening");
    for (const el of ones) {
      const on = el.dataset.pick === c.id;
      draw(el, on ? "work" : "sleep");
      el.classList.toggle("on", on);
      el.setAttribute("aria-pressed", String(on));
    }
    shown = c.id;
    words(c);
    sayUnder();
  }
  function words(c) {
    line.textContent = box.dataset.say = c.voice.meet;
    box.querySelector(".meet-trait").textContent = c.trait;
    box.querySelector(".meet-go").textContent = tr(`เลือก${c.name}`, `Choose ${c.name}`);
  }
  const talk = () => window.tinyPalAloud?.(box, "tap", box.dataset.say, () => !leaving);
  // two times round and on to the one it stops at, each step slower than the one before
  function pick(id) {
    if (leaving || spin) return;
    const to = ones.findIndex(x => x.dataset.pick === id), steps = ones.length * 2 + to, first = box.classList.contains("intro");
    let k = 0;
    const land = () => { stop(); choose(id); };
    if (calm) return land();
    shown = "";
    glide(() => { for (const el of ones) { draw(el, "sleep"); el.classList.remove("on"); el.setAttribute("aria-pressed", "false"); } });
    box.classList.add("spin");
    box.querySelector(".meet-go").textContent = tr("กำลังสุ่ม", "Picking");
    const step = () => {
      box.classList.remove("opening");
      const el = ones[k % ones.length];
      ones.forEach(x => x.classList.toggle("lit", x === el));
      window.tinyPalAloud?.(box, "tick", "", () => false, el.dataset.pick, ["E6", "D6", "C6", "A5", "G5"][steps - k]);
      if (k === steps) { box.classList.add("sure"); spin = setTimeout(land, 720); return; } // all the others go dark, and a breath before it wakes
      spin = setTimeout(step, 65 + 330 * (++k / steps) ** 3);
    };
    spin = setTimeout(step, first ? 1500 : 620); // once the projectors are lit, or they are asleep again
  }
  function stop() { clearTimeout(spin); spin = 0; box.classList.remove("spin", "sure"); ones.forEach(x => x.classList.remove("lit")); }
  // the projectors come on one after the other, each with its note, and then the light runs
  const begin = () => {
    if (!box.classList.contains("start")) return;
    box.classList.remove("start"); box.classList.add("opening");
    removeEventListener("keydown", enter);
    if (!calm) ones.forEach((el, i) => setTimeout(() => { if (spin) window.tinyPalAloud?.(box, "tick", "", () => false, el.dataset.pick); }, 320 + i * 130));
    pick(B.mine().id);
  };
  const enter = e => { if (e.key === "Enter" && !e.target.closest?.("button")) begin(); };
  function choose(id) {
    if (leaving || box.classList.contains("start")) return;
    if (spin) stop(); // pressed one while the light was running
    if (id !== B.mine().id) { B.save({ character: id }); window.palRedraw(); }
    paint(); talk();
  }
  let closed = false;
  // the page opens around the character: it flies from its projector to where it stands on the page
  async function close() {
    if (closed) return;
    closed = leaving = true; stop();
    removeEventListener("tinypal:character", paint);
    removeEventListener("resize", sayUnder);
    removeEventListener("keydown", enter);
    window.tinyPalMeeting = false;
    try { localStorage.setItem("tinyPal.metOn", new Date().toDateString()); } catch {}
    root.classList.add("arriving");
    // still glad on the page, it says what it will do, and then come the jobs
    if (window.tinyPalWelcome(tr("ฝากตัวด้วยนะ มีงานไหนเสร็จหรือรอคุณตอบ เดี๋ยวเราบอกเอง", "Nice to meet you! I'll tell you when a job is done or needs a reply"), 6000, "excited", true)) setTimeout(window.tinyPalPoll, 6050);
    window.tinyPalPoll();
    const wait = ms => new Promise(r => setTimeout(r, ms)), live = window.tinyPalLive,
      // where the drawing's feet are on the screen, and how large one unit of it is, and how far it leans: the same drawing in both places
      fig = el => {
        const m = el?.querySelector(".eyes")?.parentElement.getScreenCTM();
        return m && { x: m.a * 80 + m.c * 138 + m.e, y: m.b * 80 + m.d * 138 + m.f, unit: Math.hypot(m.a, m.b), tall: Math.hypot(m.c, m.d), turn: Math.atan2(m.b, m.a) };
      },
      moves = el => [...el?.querySelectorAll("svg, svg *") || []].flatMap(n => n.getAnimations());
    for (let k = 0; k < 8 && !fig(live.querySelector(".stage .body"))?.unit; k++) await wait(50); // drawn once the jobs are in
    // both hold their pose for the flight, so that it can lean into the one it lands in
    const el = box.querySelector(".meet-one.on"), held = moves(live.querySelector(".stage .body"));
    if (!calm) for (const m of [...held, ...moves(el?.querySelector(".meet-body"))]) m.pause();
    over(); // the page is there, behind this one
    await wait(40); // they stop on the next frame
    const from = fig(el?.querySelector(".meet-body")), to = fig(live.querySelector(".stage .body"));
    const fly = !calm && from?.unit && to?.unit && box.classList.contains("chosen");
    if (fly) {
      const body = el.querySelector(".meet-body"), at = body.getBoundingClientRect();
      const x = to.x - from.x, y = to.y - from.y, s = to.unit / from.unit, h = to.tall / from.tall, turn = to.turn - from.turn;
      const base = getComputedStyle(body).transform;
      body.style.transformOrigin = `${from.x - at.x}px ${from.y - at.y}px`; // turns and grows around its feet
      box.classList.add("leaving");
      const flight = body.animate([{ transform: `${base} translate(0, 0) rotate(0rad) scale(1)` }, { transform: `${base} translate(${x * .5}px, ${Math.min(0, y) - 50}px) rotate(${turn / 2}rad) scale(${(1 + s) / 2}, ${(1 + h) / 2})`, offset: .5 }, { transform: `${base} translate(${x}px, ${y}px) rotate(${turn}rad) scale(${s}, ${h})` }],
        { duration: 760, easing: "cubic-bezier(.45, 0, .2, 1)", fill: "forwards" });
      await Promise.race([flight.finished.catch(() => {}), wait(900)]); // a hidden tab draws no frames, the page opens all the same
      root.classList.remove("arriving"); // the one on the page takes over in the same place and pose
      held.forEach(m => m.play());
      return box.remove();
    }
    root.classList.remove("arriving");
    if (!calm) held.forEach(m => m.play());
    box.classList.add("gone");
    setTimeout(() => box.remove(), 300);
  }
  addEventListener("tinypal:character", paint);
  window.onPalMet = close; // chosen in another tab or browser

  ones.forEach(el => el.onclick = () => choose(el.dataset.pick));
  box.querySelector(".meet-any").onclick = () => { const rest = B.CHARACTERS.filter(c => c.id !== shown); pick(rest[Math.floor(Math.random() * rest.length)].id); };
  box.addEventListener("keydown", e => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step || e.target === name) return;
    e.preventDefault();
    const el = ones[(ones.findIndex(x => x.dataset.pick === B.mine().id) + step + ones.length) % ones.length];
    el.focus(); choose(el.dataset.pick);
  });
  box.querySelector("form").onsubmit = e => {
    e.preventDefault();
    if (leaving || spin) return;
    leaving = true;
    const own = name.value.trim();
    if (own !== palOwn()) { B.save({ name: own }); window.onPalName?.(own); }
    B.save({ met: true });
    draw(box.querySelector(".meet-one.on"), "done"); // glad to be chosen, then the page opens
    box.classList.add("chosen");
    window.tinyPalAloud?.(box, "done");
    line.textContent = palVoice().hello;
    setTimeout(close, 1100);
  };
  words(B.mine());
  document.body.append(box);
  box.querySelector(".meet-begin").onclick = begin;
  if (stay) { box.classList.remove("start"); paint(); } else addEventListener("keydown", enter);
})();
