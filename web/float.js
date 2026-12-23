// float: move the live character into a small window that stays on top of every app
// uses Document Picture-in-Picture (Chrome and Edge); load after tiny-pal.js and voice.js
(() => {
  const live = window.tinyPalLive;
  if (!live) return;
  const can = "documentPictureInPicture" in window;
  const buttons = [];
  let pip = null, spot = null;

  const paint = () => buttons.forEach(b => {
    const tip = !b.disabled ? (pip ? tr(`เรียก ${palName()} กลับมาที่หน้านี้`, `Bring ${palName()} back to this page`) : tr(`ลอย ${palName()} ไว้บนสุดของจอ`, `Float ${palName()} on top of the screen`)) : b.dataset.tip;
    b.innerHTML = icon("float");
    b.dataset.tip = tip; b.setAttribute("aria-label", tip);
    b.classList.toggle("on", !!pip);
  });

  async function open() {
    try {
      pip = await documentPictureInPicture.requestWindow({ width: 360, height: 300 });
    } catch (e) { pip = null; console.warn("floating window refused:", e); return; }
    const d = pip.document;
    // same look: copy this page's stylesheets and fonts
    document.querySelectorAll('link[rel="stylesheet"], style').forEach(n => d.head.append(n.cloneNode(true)));
    d.title = palName();
    d.documentElement.lang = LANG;
    d.body.className = "pip";
    const box = d.createElement("div");
    box.className = "pip-box";
    // leave a note where the character was, with a way to call it back
    spot = document.createElement("div");
    spot.className = "float-spot";
    spot.innerHTML = `<p>${esc(palName())} ${tr("ลอยอยู่บนจอ", "is floating on the screen")}</p><button type="button">${tr("เรียกกลับมา", "Bring back")}</button>`;
    spot.querySelector("button").onclick = () => pip?.close();
    live.before(spot);
    // the full screen marks its character (data-layout="full") to keep the side list off, since the page has
    // its own; floating, it is a window like any other and gets the layout of its size
    const layout = live.dataset.layout;
    delete live.dataset.layout;
    box.append(live);
    d.body.append(box);
    // taps, resizing, animation and polling now run from the floating window
    window.tinyPalWire(d);
    new pip.ResizeObserver(window.tinyPalOnResize).observe(live);
    window.tinyPalFrameHost(pip);
    window.tinyPalTimerHost = pip;
    pip.setInterval(window.tinyPalPoll, 4000);
    pip.setInterval(window.tinyPalEverySecond, 1000);
    pip.addEventListener("pagehide", () => {
      live.querySelector(".card.pop")?.remove();
      spot.replaceWith(live);
      if (layout) live.dataset.layout = layout;
      window.tinyPalOnResize([{ target: live }]); // back on the page: its own layout again
      spot = null; pip = null;
      window.tinyPalTimerHost = null;
      window.tinyPalFrameHost(window);
      paint();
    });
    paint();
  }

  document.querySelectorAll("[data-voice]").forEach(host => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "float-btn ic-btn";
    if (!can) { b.disabled = true; b.dataset.tip = tr("ลอยบนจอใช้ได้ใน Chrome หรือ Edge", "Floating needs Chrome or Edge"); }
    b.onclick = () => pip ? pip.close() : open();
    host.before(b);
    buttons.push(b);
  });
  paint();
})();
