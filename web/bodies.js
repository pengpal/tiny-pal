// More characters in the same family as the nebula: things from space in the same hologram material
// (soft edge, scan lines, a sweep of light, glints). Each has its own shape, proportions, limbs, eyes, idle motion
// and way of talking, so they read as different characters, not one character in five shapes.
// Each draw(state, id, mood) returns an SVG with the nebula's viewBox, so every page can swap them in.
// Load after lang.js and before tiny-pal.js; drawing uses its nebula, face, scanScreen, HOLO, BEAM and LAMP when called.
(() => {
  const INK = "#06202E";
  const EYES = [67, 93];

  // eyes that show personality; used while working or waiting (the done face stays the shared one; resting ones are in REST)
  const LOOKS = {
    // big eyes with a star inside
    sparkle: (x, y) => `<ellipse cx="${x}" cy="${y}" rx="7.5" ry="9" fill="${INK}"/>
      <path d="M${x + 2.5},${y - 7} Q${x + 2.5},${y - 3} ${x + 6.5},${y - 3} Q${x + 2.5},${y - 3} ${x + 2.5},${y + 1} Q${x + 2.5},${y - 3} ${x - 1.5},${y - 3} Q${x + 2.5},${y - 3} ${x + 2.5},${y - 7} Z" fill="#fff"/>
      <circle cx="${x - 3}" cy="${y + 4}" r="1.6" fill="#FFF6B0"/>`,
    // eyes half shut under a heavy lid that hangs down at the outer corner (a flat lid looks cross)
    sleepy: (x, y) => { const d = x < 80 ? -1 : 1; return `<path d="M${x - d * 6.5},${y - .5} Q${x},${y - 3.5} ${x + d * 6.5},${y + 1} Q${x + d * 6},${y + 8} ${x},${y + 8} Q${x - d * 6},${y + 8} ${x - d * 6.5},${y - .5} Z" fill="${INK}"/><circle cx="${x + 1.8}" cy="${y + 1.8}" r="2" fill="#fff"/><circle cx="${x - 2.4}" cy="${y + 5}" r="1.1" fill="#7FF3FF"/>
      <path d="M${x - 5},${y - 6.5} Q${x},${y - 9} ${x + 5},${y - 6}" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".6"/>`; },
    // small bead eyes
    bead: (x, y) => `<ellipse cx="${x}" cy="${y + 1}" rx="3.6" ry="4.6" fill="${INK}"/><circle cx="${x + 1.2}" cy="${y - .6}" r="1.3" fill="#fff"/>`,
    // round eyes glancing up and aside, curious
    peek: (x, y) => `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="7.5" fill="${INK}"/><circle cx="${x + 2.6}" cy="${y - 3.2}" r="2.6" fill="#fff"/><circle cx="${x - 2.4}" cy="${y + 3}" r="1" fill="#fff"/>`,
    // wide open eyes looking ahead
    eager: (x, y) => `<ellipse cx="${x + 1.5}" cy="${y}" rx="6.5" ry="8" fill="${INK}"/><circle cx="${x + 4}" cy="${y - 3}" r="2.8" fill="#fff"/><circle cx="${x - .5}" cy="${y + 3.5}" r="1.3" fill="#7FF3FF"/>`,
  };
  // brows: eager slants down to the middle, worried slants up to the middle
  const BROWS = {
    eager: `<g stroke="${INK}" stroke-width="2.6" stroke-linecap="round"><path d="M60,88 L73,91"/><path d="M100,88 L87,91"/></g>`,
    worried: `<g stroke="${INK}" stroke-width="2.2" stroke-linecap="round"><path d="M62,93 L71,90"/><path d="M98,93 L89,90"/></g>`,
  };
  const MOUTHS = {
    grin: `<path d="M73,109 Q80,119 87,109 Z" fill="${INK}"/><ellipse cx="80" cy="113.5" rx="3" ry="1.6" fill="#FF7FB8"/>`,
    wobble: `<path d="M76,112 q1,-1.6 2,0 q1,1.6 2,0 q1,-1.6 2,0 q1,1.6 2,0" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
    pout: `<path d="M76,113.5 Q80,109.5 84,113.5" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
    small: `<ellipse cx="80" cy="112" rx="2.2" ry="1.6" fill="${INK}"/>`,
  };

  // resting, each in its own way: [left eye, right eye, mouth, extra]
  const shut = x => `<path d="M${x - 5},100 Q${x},105 ${x + 5},100" stroke="${INK}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
  const REST = {
    // cannot help looking: one eye open a little
    peek: [shut(67), `<path d="M86,99 Q93,95.5 100,99 Q99,106 93,106 Q87,106 86,99 Z" fill="${INK}"/><circle cx="95.5" cy="100.8" r="2" fill="#fff"/>
      <path d="M85,99 Q93,94.5 101,99" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`, `<path d="M77,111 Q80,113 83.5,110.5" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`, ""],
    // fast asleep: mouth open, a bubble, z z z
    deep: [shut(67), shut(93), `<ellipse cx="80" cy="113" rx="4.6" ry="4" fill="${INK}"/><ellipse cx="80" cy="115" rx="2.6" ry="1.4" fill="#FF7FB8"/>`,
      `<circle class="c-bubble" cx="86" cy="118" r="5" fill="#DDF6FF" fill-opacity=".45" stroke="#fff" stroke-width="1.1"/>
      ${[[112, 72, 9], [120, 62, 12], [130, 50, 15]].map(([x, y, s], i) => `<text class="c-zz" style="animation-delay:${i * .5}s" x="${x}" y="${y}" font-family="Chakra Petch" font-size="${s}" font-weight="700" fill="#DDE3FF">z</text>`).join("")}`],
    // smiling in a good dream: a small star in a dream cloud
    dream: [shut(67), shut(93), `<path d="M73,109 Q80,118 87,109 Z" fill="${INK}"/><ellipse cx="80" cy="112.8" rx="2.8" ry="1.4" fill="#FF7FB8"/>`,
      `<g fill="#DDE3FF"><circle cx="106" cy="74" r="1.8" opacity=".8"/><circle cx="111" cy="67" r="2.6" opacity=".8"/><path d="M112,57 a7,7 0 0 1 5,-11 a8,8 0 0 1 14,1 a6,6 0 0 1 1,11 Z" opacity=".35" stroke="#DDE3FF" stroke-width="1"/></g>
      <path class="c-twk" d="M122,45 Q122,51 128,51 Q122,51 122,57 Q122,51 116,51 Q122,51 122,45 Z" fill="#FFF6B0"/>`],
    // sits and keeps watch: small calm eyes, a little smile
    watch: [...EYES.map(x => `<ellipse cx="${x}" cy="101" rx="3.4" ry="4" fill="${INK}"/><circle cx="${x + 1.2}" cy="99.6" r="1.2" fill="#fff"/><path d="M${x - 5},95 Q${x},91.5 ${x + 5},95" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`),
      `<path d="M76.5,111 Q80,113.5 83.5,111" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`, ""],
  };

  // done and waiting, each in its own way: [left eye, right eye, mouth, extra]
  const joy = x => `<path d="M${x - 6},102 Q${x},93 ${x + 6},102" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
  const softJoy = x => `<path d="M${x - 6},101 Q${x},96 ${x + 6},101" stroke="${INK}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
  const plead = x => `<ellipse cx="${x}" cy="100" rx="8.5" ry="9.5" fill="${INK}"/><circle cx="${x + 2.6}" cy="96" r="3.4" fill="#fff"/><circle cx="${x - 3}" cy="104" r="2" fill="#fff"/><path d="M${x - 5},106.5 Q${x},109.5 ${x + 5},106.5" stroke="#7FF3FF" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  const lookAt = (x, dx, dy, r = 7.5) => `<circle cx="${x}" cy="100" r="${r}" fill="#fff"/><circle cx="${x + dx}" cy="${100 + dy}" r="${r * .68}" fill="${INK}"/><circle cx="${x + dx + 1.4}" cy="${100 + dy - 1.6}" r="${r * .22}" fill="#fff"/>`;
  const openSmile = `<path d="M71,108 Q80,123 89,108 Z" fill="${INK}"/><ellipse cx="80" cy="114.8" rx="4" ry="2" fill="#FF7FB8"/>`;
  const POSE = {
    share: [joy(67), joy(93), openSmile, ""],
    plead: [plead(67), plead(93), `<path d="M76,111 Q80,117 84,111 Z" fill="${INK}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,
      `<g stroke="${INK}" stroke-width="2.2" stroke-linecap="round"><path d="M60,89 L69,85.5"/><path d="M100,89 L91,85.5"/></g>`],
    wow: [LOOKS.sparkle(67, 100), LOOKS.sparkle(93, 100), openSmile, ""],
    search: [lookAt(67, 2.4, -2.4), lookAt(93, 2.4, -2.4), `<ellipse cx="80" cy="112" rx="2.8" ry="3.2" fill="${INK}"/>`, ""],
    mellow: [softJoy(67), softJoy(93), `<path d="M75,110 Q80,115 85,110" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`, ""],
    yawn: [`<path d="M61,99.5 Q67,95 73,99.5" stroke="${INK}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`, LOOKS.sleepy(93, 99), `<ellipse cx="80" cy="111" rx="4.6" ry="5.6" fill="${INK}"/><ellipse cx="80" cy="114" rx="2.8" ry="1.8" fill="#FF7FB8"/>`, `<path d="M102,101 q3.4,4.4 0,6.4 q-3.4,-2 0,-6.4 Z" fill="#BFF4FF"/>`],
    hope: [...EYES.map(x => `<ellipse cx="${x}" cy="100" rx="8" ry="9.5" fill="${INK}"/><circle cx="${x + 2.4}" cy="95.6" r="3.2" fill="#fff"/><circle cx="${x - 2.8}" cy="104" r="1.7" fill="#FFF6B0"/>`), `<ellipse cx="80" cy="112.5" rx="2.6" ry="3" fill="${INK}"/>`,
      `<g fill="none" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"><path d="M61,87 Q66,83 72,85"/><path d="M99,87 Q94,83 88,85"/></g>`],
    cheer: [LOOKS.sparkle(67, 100), LOOKS.sparkle(93, 100), openSmile, ""],
    bashful: [joy(67), joy(93), MOUTHS.wobble, ""],
    aside: [lookAt(67, 2.6, 2, 5.5), lookAt(93, 2.6, 2, 5.5), MOUTHS.wobble, ""],
  };

  // the face: the shared one from tiny-pal.js, with this character's eyes, brows and mouth put in
  function faceOf(state, id, mood, p) {
    mood = moodShown(state, mood);
    let f = face(state, id, mood);
    // the mood's own brows and marks, placed for this character: only one pair of brows at a time
    const at = f.indexOf('<g class="mood">'), marks = f.slice(at);
    const moodBrows = (marks.match(/<path d="M(?:59|60|88|89),[^>]*\/>/g) || []).join("");
    const rest = marks.replace(/<path d="M(?:59|60|88|89),[^>]*\/>/g, "");
    let brows = mood === "impatient" && p.gentle ? BROWS.worried : moodBrows; // too shy or too calm to glare
    if (p.browInk) brows = brows && `<g transform="translate(0 -3)">${brows.replaceAll(INK, p.browInk)}</g>`;
    f = f.slice(0, at) + (state === "sleep" ? "" : brows) + `<g transform="translate(${!["proud", "excited", "tired", "spent"].includes(mood) && p.marksAt?.[state] || "0 0"})">${rest}</g>`;
    const own = state === "work" || state === "wait";
    const moodEyes = ["tired", "spent", "sleepy", "lonely", "excited"].includes(mood) && !(p.look === "sleepy" && !["tired", "spent", "sleepy"].includes(mood)); // sleepy eyes stay sleepy
    if (own && p.look && !moodEyes && !(state === "wait" && p.look === "sleepy"))
      f = f.replace(/<g class="eyes">[^]*?<\/g><g class="mouth">/, `<g class="eyes">${EYES.map(x => LOOKS[p.look](x, 100)).join("")}</g><g class="mouth">`);
    if (state === "sleep" && p.rest) {
      const [l, r, m, more] = REST[p.rest];
      f = f.replace(/<g class="eyes">[^]*?<\/g><g class="mouth">[^]*?<\/g>/, `<g class="eyes">${l}${r}</g><g class="mouth">${m}</g>`) + more;
    }
    const pose = p.poses?.[state];
    if (pose && !(state === "wait" && moodEyes)) {
      let [l, r, m, more] = POSE[pose];
      if (brows) more = ""; // the mood brings its own brows
      f = f.replace(/<g class="eyes">[^]*?<\/g><g class="mouth">[^]*?<\/g>/, `<g class="eyes">${l}${r}</g><g class="mouth">${m}</g>`) + more;
    }
    if (state === "work" && p.mouth && !["tired", "spent", "sleepy"].includes(mood)) f = f.replace(/<g class="mouth">[^]*?<\/g>/, `<g class="mouth">${MOUTHS[p.mouth]}</g>`);
    const feltMouth = state === "work" && { worried: "wobble", impatient: "pout", lonely: "pout" }[mood];
    if (feltMouth) f = f.replace(/<g class="mouth">[^]*?<\/g>/, `<g class="mouth">${MOUTHS[feltMouth]}</g>`);
    if (state !== "sleep" && p.brows && !brows) f += BROWS[p.brows];
    return p.faceAt ? `<g transform="translate(${p.faceAt[0]} ${p.faceAt[1]})">${f}</g>` : f;
  }

  // the shared hologram body. p: shape = silhouette (shapes without fill), back = behind the body, skin = marks on
  // the body (clipped to it), front = over everything, top = y of the head top (crown when done), glint = two
  // colours of the sparkles, arms / feet = "" to leave them out or svg using {f} for the fur fill, idle = motion name
  function holo(state, id, mood, p) {
    const rim = BEAM[state], [g1, g2] = p.glint || ["#7FF3FF", "#FF8BDD"];
    let seed = 7;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const glints = Array.from({ length: 12 }, () => {
      const a = rnd() * Math.PI * 2, r = 18 + Math.sqrt(rnd()) * 16;
      return `<circle cx="${80 + Math.cos(a) * r * 1.3}" cy="${100 + Math.sin(a) * r}" r="${.8 + rnd() * 1.1}" fill="${rnd() > .5 ? g1 : g2}"/>`;
    }).join("");
    const furf = `class="fur" fill="url(#furfill${id})" filter="url(#fur${id})"`;
    const fill = s => s.replaceAll("{f}", furf);
    const armL = state === "wait"
      ? `<ellipse cx="44" cy="84" rx="7" ry="10" transform="rotate(-35 44 84)" {f}/>`
      : `<ellipse cx="46" cy="116" rx="7" ry="9" transform="rotate(30 46 116)" {f}/>`;
    const armR = state === "done"
      ? `<ellipse cx="116" cy="84" rx="7" ry="10" transform="rotate(35 116 84)" {f}/>`
      : `<ellipse cx="114" cy="116" rx="7" ry="9" transform="rotate(-30 114 116)" {f}/>`;
    const arms = typeof p.arms === "function" ? p.arms(state) : p.arms ?? armL + armR;
    const feet = p.feet ?? `<ellipse cx="70" cy="134" rx="9" ry="6" {f}/><ellipse cx="90" cy="134" rx="9" ry="6" {f}/>`;
    const top = p.top ?? 64;
    const crown = state === "done" && !p.poses
      ? `<g filter="url(#neon${id})" fill="#FFE45C">${[62, 71, 89, 98].map((x, i) => { const y = top - 4 - [0, 5, 5, 0][i]; return `<rect x="${x - 2.5}" y="${y - 2.5}" width="5" height="5" transform="rotate(45 ${x} ${y})"/>`; }).join("")}</g>`
      : "";
    return `<svg viewBox="20 36 120 104" class="act act-${p.act}-${state} feel-${mood || "calm"}">
    <defs>
      <filter id="neon${id}" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <filter id="halo${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
      <filter id="soft${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
      <filter id="blush${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter>
      <filter id="fur${id}" x="-25%" y="-25%" width="150%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4"/>
        <feDisplacementMap in="SourceGraphic" scale="${p.fuzz ?? 6}" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <radialGradient id="furfill${id}" cx="35%" cy="25%" r="85%">
        <stop offset="0" stop-color="${HOLO[state][0]}" stop-opacity=".95"/><stop offset=".55" stop-color="${HOLO[state][1]}" stop-opacity=".75"/><stop offset="1" stop-color="${HOLO[state][2]}" stop-opacity=".55"/>
      </radialGradient>
      <linearGradient id="trail${id}" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${HOLO[state][1]}" stop-opacity=".85"/><stop offset="1" stop-color="${HOLO[state][1]}" stop-opacity="0"/></linearGradient>
      <clipPath id="clip${id}">${p.shape}</clipPath>
      ${p.cover ? `<clipPath id="ground${id}"><rect x="-40" y="-60" width="240" height="200"/></clipPath>` : ""}
      <pattern id="lines${id}" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1.1" fill="#02141F" opacity=".45"/></pattern>
      <linearGradient id="band${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <g class="idle-${p.idle || "bob"}${state === "sleep" ? " idle-rest" : ""}">
    ${fill(p.under || "")}<g${p.cover ? ` class="ground" clip-path="url(#ground${id})"` : ""}><g class="fig"><g transform="${p.stance || ""}">
    <g fill="${rim}" opacity=".5" filter="url(#halo${id})" transform="translate(80 100) scale(1.08) translate(-80 -100)">${p.shape}</g>
    ${fill(p.back || "")}
    ${fill(feet)}${fill(arms)}
    <g ${furf}>${p.shape}</g>
    <g class="skin" clip-path="url(#clip${id})">
      ${p.skin || ""}
      <rect x="20" y="36" width="120" height="104" fill="url(#lines${id})"/>
      <rect class="scan" x="20" y="134" width="120" height="14" fill="url(#band${id})"/>
      <path d="M40,124 Q80,146 120,124" stroke="${rim}" stroke-width="6" fill="none" opacity=".35" filter="url(#soft${id})"/>
      <g style="transform-origin:80px 100px;${state === "work" ? "animation:spin 5s linear infinite" : ""}">${glints}</g>
    </g>
    ${crown}
    ${faceOf(state, id, mood, p)}
    ${fill(p.front || "")}
    </g>
    </g></g>${fill(p.cover || "")}</g>
    ${scanScreen(state, id)}
  </svg>`;
  }

  // a star with round tips: points around (cx, cy), tips bent with quadratic curves
  function softStar(cx, cy, R, r, n = 5, lift = 0) { // lift: how far the two side tips are raised, in tenths of a turn
    const pt = (i, d) => { const a = Math.PI / n * i - Math.PI / 2; return [cx + Math.cos(a) * d, cy + Math.sin(a) * d]; };
    let d = "";
    for (let i = 0; i < n * 2; i += 2) {
      const up = i === 2 ? -lift : i === n * 2 - 2 ? lift : 0;
      const [ix, iy] = pt(i - 1, r), [tx, ty] = pt(i + up, up ? R * 1.1 : R), [jx, jy] = pt(i + 1, r);
      const [ax, ay] = pt(i + up - .3, R * (up ? .97 : .86)), [bx, by] = pt(i + up + .3, R * (up ? .97 : .86));
      d += `${i ? "L" : "M"}${ix.toFixed(1)},${iy.toFixed(1)} L${ax.toFixed(1)},${ay.toFixed(1)} Q${tx.toFixed(1)},${ty.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)} L${jx.toFixed(1)},${jy.toFixed(1)} `;
    }
    return d + "Z";
  }

  const EDGE = `stroke="${INK}" stroke-opacity=".55" stroke-width="1.6"`; // keeps a hand readable in front of the body
  const twinkle = (x, y, r, d = 0) => `<path class="c-twk" style="animation-delay:${d}s" d="M${x},${y - r * 2} Q${x},${y} ${x + r * 2},${y} Q${x},${y} ${x},${y + r * 2} Q${x},${y} ${x - r * 2},${y} Q${x},${y} ${x},${y - r * 2} Z"/>`;

  // worn out while working: each one slumps in its own way (the rest is in the styles, .feel-spent)
  const limp = (state, mood) => state === "work" && mood === "spent";

  // Blip, the UFO: a glass dome on a saucer, floats over a faint beam, curious eyes looking around, rim lights
  const ufo = (state, id, mood) => holo(state, id, mood, {
    shape: `<path d="M47,116 A33,33 0 0 1 113,116 Z"/><ellipse cx="80" cy="122" rx="50" ry="10"/>`,
    top: 84, idle: "hover", look: "peek", rest: "peek", mouth: "small", faceAt: [0, -4], act: "ufo", browInk: "#DDF6FF", marksAt: { wait: "-68 6" }, poses: { done: "wow", wait: "search" },
    stance: { done: "translate(0 -8) rotate(-11 80 116)", wait: "rotate(-8 80 116)" }[state], glint: ["#D8FFF8", "#B9A8FF"], fuzz: 3,
    back: limp(state, mood) ? "" : state === "work" ? `<g class="a-beam"><path d="M70,130 L90,130 L108,150 L52,150 Z" fill="${BEAM[state]}" opacity=".32"/><ellipse cx="80" cy="150" rx="28" ry="4" fill="#E9FEFF" opacity=".55"/></g>` : `<path d="M64,130 L96,130 L110,142 L50,142 Z" fill="${BEAM[state]}" opacity=".18"/>`,
    skin: `<rect x="20" y="116" width="120" height="3" fill="#04101E" opacity=".35"/>`,
    arms: "", feet: "",
    front: `<g fill="${LAMP[state]}">${[40, 58, 80, 102, 120].map((x, i) => `<circle ${limp(state, mood) && i !== 2 ? 'opacity=".22"' : `class="c-blink" style="animation-delay:${i * .25}s"`} cx="${x}" cy="${[123, 127, 129, 127, 123][i]}" r="2.3"/>`).join("")}</g>`
      // waiting: a searchlight from the top of the dome finds the question; done: spins, light trails around the rim
      + (state === "wait" ? `<g class="a-light"><path d="M84,83 L115,53 L133,78 Z" fill="#FFF1C9" opacity=".4"/><circle cx="127" cy="67" r="15" fill="#FFF1C9" opacity=".92"/><text x="127" y="75" text-anchor="middle" font-family="Chakra Petch" font-size="24" font-weight="700" fill="#7A2606">?</text></g><rect x="77" y="79" width="9" height="7" rx="2" fill="#FFF1C9"/>` : "")
      + (state === "done" ? `<g class="a-trail" fill="none" stroke="#FFF6B0" stroke-width="2.6" stroke-linecap="round" filter="url(#neon${id})"><path d="M23,112 Q18,124 36,132"/><path d="M137,112 Q142,124 124,132"/><path d="M29,108 Q12,126 40,138" opacity=".55"/><path d="M131,108 Q148,126 120,138" opacity=".55"/></g>` : ""),
  });

  // Moonmoon, the moon: wide and squat, sleepy eyes, tiny limbs, craters, sways slowly, a "z" floats up while it works
  const moon = (state, id, mood) => holo(state, id, mood, {
    shape: `<ellipse cx="80" cy="106" rx="38" ry="31"/>`,
    top: 75, idle: "sway", look: "sleepy", rest: "deep", mouth: "small", faceAt: [0, 3], act: "moon", gentle: true, marksAt: { sleep: "-68 6" }, poses: { done: "mellow", wait: "yawn" }, glint: ["#FFF6D0", "#C9D4FF"], fuzz: 4,
    skin: `<ellipse cx="124" cy="100" rx="36" ry="34" fill="#04101E" opacity=".35" filter="url(#blush${id})"/>
      ${[[58, 86, 9.5], [95, 82, 6.5], [109, 125, 8.5], [49, 121, 6], [82, 133, 4.5]].map(([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="${HOLO[state][2]}" opacity=".95"/><circle cx="${x}" cy="${y - r * .15}" r="${r * .8}" fill="#04101E" opacity=".3"/><path d="M${x - r},${y} A${r},${r} 0 0 0 ${x + r},${y}" fill="none" stroke="#fff" stroke-width="1.2" opacity=".75"/>`).join("")}
      <g fill="none" stroke="${LAMP[state]}" stroke-width="2.6" stroke-linecap="round" filter="url(#neon${id})">${[[58, 86, 9.5], [95, 82, 6.5], [109, 125, 8.5], [49, 121, 6]].map(([x, y, r]) => `<path d="M${x - r * .75},${y + r * .1} A${r * .75},${r * .75} 0 0 0 ${x + r * .75},${y + r * .1}"/>`).join("")}</g>`,
    arms: s => s === "wait" ? `<ellipse cx="118" cy="118" rx="5" ry="6" {f}/>`
      : s === "done" ? `<ellipse cx="42" cy="118" rx="5" ry="6" {f}/><g class="a-slowR"><ellipse cx="126" cy="94" rx="6.5" ry="14" transform="rotate(56 126 94)" {f}/></g>`
      : `<ellipse cx="42" cy="118" rx="5" ry="6" {f}/><ellipse cx="118" cy="118" rx="5" ry="6" {f}/>`,
    feet: `<ellipse cx="68" cy="137" rx="7" ry="4" {f}/><ellipse cx="92" cy="137" rx="7" ry="4" {f}/>`,
    front: state === "work" && (!mood || mood === "calm") ? `<text class="c-zz" x="118" y="72" font-family="Chakra Petch" font-size="11" font-weight="700" fill="#DDE3FF">z</text>`
      : state === "done" ? `<g fill="#FFF6B0" filter="url(#neon${id})">${twinkle(134, 66, 4.5)}</g>`
      // waiting: just woken up, yawns and rubs one eye
      : state === "wait" ? `<g class="a-rub"><ellipse cx="60" cy="110" rx="8" ry="10.5" transform="rotate(28 60 110)" {f} ${EDGE}/></g>` : "",
  });

  // Nova, the star: big star, its points are its arms, sparkly eyes, open smile, hops; twinkles around it
  const hang = (x, y) => y > 118 ? y : y + (Math.abs(x - 80) / 46) ** 2 * 17; // worn out: the further out a point, the lower it hangs
  const star = (state, id, mood) => holo(state, id, mood, {
    shape: `<path d="${softStar(80, 102, state === "done" ? 50 : 46, 28, 5, state === "wait" ? .4 : state === "done" || state === "work" ? .2 : 0)
      .replace(/(-?[\d.]+),(-?[\d.]+)/g, (at, x, y) => limp(state, mood) ? `${x},${hang(+x, +y).toFixed(1)}` : at)}"/>`,
    top: 58, idle: "hop", look: "sparkle", rest: "dream", mouth: "grin", act: "star", marksAt: { sleep: "-68 6" }, poses: { done: "cheer", wait: "hope" },
    stance: state === "done" ? "translate(0 -4)" : "", glint: ["#FFF6B0", "#FFB8E8"],
    // the tips of its three upper points glow
    skin: (() => {
      const lift = { wait: .4, done: .2, work: .2 }[state] || 0, R = (state === "done" ? 50 : 46) * (lift ? 1 : .92);
      return `<g fill="${LAMP[state]}" filter="url(#neon${id})">${[0, 2 - lift, lift - 2].map((i, k) => { const a = Math.PI / 5 * i - Math.PI / 2, d = k ? R : (state === "done" ? 50 : 46) * .86, x = 80 + Math.cos(a) * d, y = 102 + Math.sin(a) * d; return `<circle class="c-tip" style="animation-delay:${k * .3}s" cx="${x.toFixed(1)}" cy="${(limp(state, mood) ? hang(x, y) : y).toFixed(1)}" r="5"/>`; }).join("")}</g>`;
    })(),
    arms: "",
    feet: `<g class="a-stepL"><ellipse cx="66" cy="136" rx="7" ry="5" {f}/></g><g class="a-stepR"><ellipse cx="94" cy="136" rx="7" ry="5" {f}/></g>`,
    // done: a burst around the jump; waiting: both side points up, waving
    front: state === "done" ? `<g stroke="#FFF6B0" stroke-width="3.2" stroke-linecap="round" filter="url(#neon${id})">${[-54, -126, 14, 166].map(a => { const c = Math.cos(a * Math.PI / 180), n = Math.sin(a * Math.PI / 180); return `<path d="M${80 + c * 46},${102 + n * 40} L${80 + c * 57},${102 + n * 50}"/>`; }).join("")}</g><g fill="#FFF6B0">${twinkle(30, 58, 4)}${twinkle(131, 56, 4, .4)}${twinkle(136, 128, 3, .8)}${twinkle(25, 128, 3, 1.1)}</g>`
      : state === "wait" ? `<g class="a-wave" fill="none" stroke="#FFF1E8" stroke-width="2.6" stroke-linecap="round"><path d="M34,65 Q29,71 29,79"/><path d="M27,62 Q21,70 21,80" opacity=".6"/><path d="M126,65 Q131,71 131,79"/><path d="M133,62 Q139,70 139,80" opacity=".6"/></g>`
      : state === "sleep" || ["tired", "spent"].includes(mood) ? "" : `<g fill="#FFF6B0">${[[30, 60, 3], [128, 50, 2.4], [132, 120, 2]].map(([x, y, r], i) =>
      `<path class="c-twk" style="animation-delay:${i * .5}s" d="M${x},${y - r * 2} Q${x},${y} ${x + r * 2},${y} Q${x},${y} ${x},${y + r * 2} Q${x},${y} ${x - r * 2},${y} Q${x},${y} ${x},${y - r * 2} Z"/>`).join("")}</g>`,
  });

  // Pebble, the space rock: a tall, leaning boulder of flat faces, one big glowing crack, chips of stone floating around it
  const chip = (x, y, r, a, d) => `<g class="a-chip" style="animation-delay:${d}s"><g transform="translate(${x} ${y}) rotate(${a}) scale(${r})"><path d="M-1,-.3 L-.2,-1 L.9,-.6 L1,.4 L.1,1 L-.8,.6 Z" {f}/><path d="M-1,-.3 L-.2,-1 L.9,-.6 L0,0 Z" fill="#fff" opacity=".55"/><path d="M1,.4 L.1,1 L0,0 L.9,-.6 Z" fill="#04101E" opacity=".4"/></g></g>`;
  // its own stone, always there, always the same size and place: it stands in front of it, hides behind it or sits on it
  const STONE = "M-52,5 L-42,-10 L-22,-16 L0,-10 L24,-18 L42,-11 L52,6 L42,17 L-40,17 Z";
  const stone = (state, shade = 0) => `<g transform="translate(80 124) scale(1.12 1.08)"><path d="${STONE}" fill="${HOLO[state][2]}"/><path d="${STONE}" {f} ${EDGE}/>
      <path d="M-52,5 L-42,-10 L-22,-16 L0,-10 L-14,0 Z" fill="#fff" opacity=".34"/><path d="M0,-10 L24,-18 L42,-11 L18,-1 Z" fill="#fff" opacity=".2"/><path d="M42,-11 L52,6 L42,17 L12,17 L18,-1 Z" fill="#04101E" opacity=".42"/><path d="M-52,5 L-14,0 L-8,17 L-40,17 Z" fill="#04101E" opacity=".2"/>${shade ? `<path d="${STONE}" fill="#04101E" opacity="${shade}"/>` : ""}</g>`;
  const rock = (state, id, mood) => holo(state, id, mood, {
    shape: `<path d="M43,106 L54,70 L87,50 L111,74 L118,114 L101,137 L59,137 Z" stroke-linejoin="round"/>`,
    top: 50, idle: "still", look: "bead", rest: "watch", brows: "worried", mouth: "wobble", glint: ["#B8FFEA", "#FFC79A"], fuzz: 1.6, act: "rock", gentle: true, poses: { done: "bashful", wait: "aside" },
    skin: `<path d="M54,70 L87,50 L82,76 L56,88 Z" fill="#fff" opacity=".38"/><path d="M87,50 L111,74 L104,86 L82,76 Z" fill="#04101E" opacity=".12"/>
      <path d="M111,74 L118,114 L101,137 L106,112 L104,86 Z" fill="#04101E" opacity=".46"/><path d="M43,106 L59,137 L101,137 L106,122 L62,124 Z" fill="#04101E" opacity=".28"/>
      <path d="M54,70 L56,88 L82,76 L104,86 M82,76 L87,50 M104,86 L111,74 M106,112 L104,86" fill="none" stroke="#fff" stroke-width="1.1" opacity=".6"/>
      <path d="M92,50 L85,59 L93,67 L84,76 L89,84" fill="none" stroke="${INK}" stroke-width="6" stroke-linejoin="round" opacity=".55"/>
      <path d="M92,50 L85,59 L93,67 L84,76 L89,84 M93,67 L101,70" fill="none" stroke="${LAMP[state]}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" filter="url(#neon${id})"/>`,
    back: limp(state, mood) ? chip(27, 134, 7.5, 0, 0) + chip(133, 134, 6, 40, -1.3) // its floating chips lie on the ground
      : chip(33, 82, 7.5, 0, 0) + chip(129, 66, 6, 40, -1.3),
    under: state === "wait" ? "" : stone(state, state === "sleep" ? .15 : .5), // in the shade behind it, so the two stay apart
    stance: state === "sleep" ? "translate(0 -19)" : "", // resting: sits up on its stone, keeping watch
    arms: s => s === "wait" || s === "done" ? ""
      : `<g class="a-stepR"><rect x="35" y="110" width="11" height="13" rx="2" {f}/></g><g class="a-stepL"><rect x="115" y="110" width="11" height="13" rx="2" {f}/></g>`,
    // done: hides its glowing cheeks behind both hands
    front: state === "done" ? `<g fill="#FF5FB0" opacity=".85" filter="url(#blush${id})"><ellipse cx="57" cy="106" rx="10" ry="6"/><ellipse cx="103" cy="106" rx="10" ry="6"/></g>
      <rect x="44" y="107" width="17" height="18" rx="4" transform="rotate(14 52 116)" {f} ${EDGE}/><rect x="99" y="107" width="17" height="18" rx="4" transform="rotate(-14 108 116)" {f} ${EDGE}/>` : "",
    // waiting: too shy to call out, so it hides behind its stone and keeps peeking over it
    cover: state === "wait" ? `${stone(state)}<rect x="50" y="102" width="14" height="13" rx="4" {f} ${EDGE}/><rect x="97" y="100" width="14" height="13" rx="4" {f} ${EDGE}/>` : "",
    feet: `<g class="a-stepL"><rect x="60" y="132" width="17" height="8" rx="2" {f}/></g><g class="a-stepR"><rect x="85" y="132" width="17" height="8" rx="2" {f}/></g>`,
  });

  // name: what the character is called; kind: what it is; trait: its personality in a few words;
  // says: sample lines for the draft page; voice: the lines tiny-pal.js and voice.js say; how it sounds is in sounds.js;
  // pets: what it says when it is stroked, one after the other
  // days: what it says on a special day, one line after another, by month and day (a new day goes here and in PLAIN_VOICE, in both languages)
  const CHARACTERS = [
    { id: "nebula", name: "เนบบี้", kind: "หมอกเนบิวลา", trait: "ขี้อ้อน ชอบกอดดาว งานเสร็จทีไรต้องชวนไปดูด้วยกัน",
      says: ["เสร็จแล้วน้า มาดูด้วยกันนะ", "มีงานรอตอบอยู่น้า ไปหาหน่อยนะ", "เงียบ ๆ แบบนี้ก็ดีเหมือนกันน้า"], voice: { meet: "สวัสดีน้า เราคือ P.A.L. ชื่อเนบบี้ เรียกชื่ออื่นก็ได้น้า เราจะคอยดูงานให้อย่างดีเลย", hello: "สวัสดีน้า", rest: "ไม่มีงานเหลือ พักก่อนน้า", restAfter: n => `${n} เสร็จไปแล้ว พักก่อนน้า`, done: n => `${n} เสร็จแล้วน้า มาดูด้วยกันนะ`,
        wait: (n, w) => `${n} ${w}อยู่น้า`, waitSay: (n, w) => `${n} ${w}อยู่น้า ไปหาหน่อยนะ`, days: { "12-25": ["เมอร์รี่คริสต์มาสน้า ขอให้วันนี้อบอุ่นน้า", "ได้ของขวัญคริสต์มาสหรือยังน้า เราเอาแสงอุ่น ๆ มาฝาก", "คริสต์มาสทั้งที พักกอดผ้าห่มสักนิดน้า"], "01-01": ["สวัสดีปีใหม่น้า ปีนี้ก็อยู่ด้วยกันอีกนะ", "ขอให้ปีใหม่เป็นปีที่ใจดีน้า ทั้งปีเลย", "ปีเก่าเหนื่อยมาเยอะแล้ว กอดต้อนรับปีใหม่น้า"] }, pets: ["อบอุ่นจังเลยน้า", "ลูบอีกได้ไหมน้า"] },
      draw: (s, i, m) => nebula(s, i, m, s === "sleep" ? "" : faceOf(s, i, m, { poses: { done: "share", wait: "plead" } })) },
    { id: "ufo", name: "บลิป", kind: "ยูเอฟโอ", trait: "ขี้สงสัย เห็นอะไรก็อยากส่องไฟดู ตอนพักยังแอบลืมตาข้างหนึ่ง",
      says: ["เสร็จแล้ว! ขอส่องดูหน่อย", "มีงานรอตอบอยู่ ไปดูกันไหม", "ไปสำรวจโปรเจคอื่นกันไหม"], voice: { meet: "หวัดดี! เราคือ P.A.L. ชื่อบลิป อยากเรียกชื่ออื่นก็ได้ จะคอยส่องทุกงานให้เลย", hello: "หวัดดี!", rest: "เงียบจัง ไปสำรวจที่อื่นกันไหม", restAfter: n => `${n} เสร็จไปแล้ว ไปสำรวจอะไรต่อดี`, done: n => `${n} เสร็จแล้ว! ขอส่องดูหน่อย`,
        wait: (n, w) => `${n} ${w}อยู่ ไปดูกันไหม`, waitSay: (n, w) => `${n} ${w}อยู่ ไปดูกันไหม`, days: { "12-25": ["เมอร์รี่คริสต์มาส! ส่องเจอซาน\u2060ต้าแล้วจะรีบบอกเลย", "คริสต์มาสบนโลกมีไฟเต็มเลย มองจากข้างบนสวยมาก!", "ตรวจเจอของขวัญคริสต์มาสหนึ่งกล่อง เปิดเลยไหม!"], "01-01": ["สวัสดีปีใหม่! ปีนี้ไปสำรวจอะไรกันดี", "โลกโคจรครบอีกรอบแล้ว สวัสดีปีใหม่!", "แผนที่ปีใหม่ยังว่างอยู่เลย ไปเติมกัน!"] }, pets: ["โอ๊ะ! สัญญาณอะไรเนี่ย", "เจอแล้ว ตรงนี้จั๊กจี้!"] },
      draw: ufo },
    { id: "moon", name: "มุนมุน", kind: "ดวงจันทร์", trait: "ง่วงทั้งวัน พูดช้า ชอบบอกให้ค่อย ๆ ทำ",
      says: ["อ้อ... เสร็จแล้วล่ะ", "มีงานรออยู่นะ... ค่อย ๆ ไปก็ได้", "ขอหลับแป๊บนึงนะ..."], voice: { meet: "สวัสดี... เราคือ P.A.L. ชื่อมุนมุน เรียกอะไรก็ได้... ง่วงนิดหน่อย แต่จะคอยดูงานให้นะ", hello: "สวัสดี... ง่วงนิดหน่อยนะ", rest: "ไม่มีงานแล้ว... ขอหลับแป๊บนึงนะ", restAfter: n => `${n} เสร็จไปแล้ว... นอนต่อนะ`, done: n => `อ้อ... ${n} เสร็จแล้วล่ะ`,
        wait: (n, w) => `${n} ${w}อยู่นะ...`, waitSay: (n, w) => `${n} ${w}อยู่นะ... ค่อย ๆ ไปก็ได้`, days: { "12-25": ["เมอร์รี่คริสต์มาส... รอซาน\u2060ต้าทั้งคืนเลย ง่วงจัง", "วันคริสต์มาสเงียบดีจัง... ดูหิมะด้วยกันนะ", "ของขวัญคริสต์มาสของเรา... ขอเป็นงีบหนึ่งนะ"], "01-01": ["สวัสดีปีใหม่... ปีนี้ก็ค่อย ๆ ทำไปนะ", "อยู่รอปีใหม่จนดึกเลย... ขอหลับต่อนะ", "ปีใหม่แล้ว... ขอให้หลับสบายทั้งปีนะ"] }, pets: ["อืม... สบายจัง", "จะหลับแล้วนะ..."] },
      draw: moon },
    { id: "star", name: "โนวา", kind: "ดาวน้อย", trait: "กองเชียร์ประจำเครื่อง งานเล็กแค่ไหนเสร็จก็กระโดดฉลอง",
      says: ["เย้! เสร็จแล้ว เก่งมาก", "มีงานรอตอบอยู่ ตอบแล้วลุยต่อ!", "วันนี้ก็ทำได้ดีมากเลยนะ"], voice: { meet: "สวัสดี! เราคือ P.A.L. ชื่อโนวา ตั้งชื่อใหม่ให้ก็ได้นะ จะคอยดูและเชียร์ทุกงานเลย!", hello: "สวัสดี! วันนี้ก็สู้ ๆ นะ", rest: "วันนี้ทำได้ดีมากเลย พักก่อนนะ", restNew: "วันนี้ยังไม่มีงานเลย พร้อมเมื่อไรก็เริ่มได้นะ", restAfter: n => `${n} เสร็จไปแล้ว เก่งมาก พักก่อนนะ`, done: n => `เย้! ${n} เสร็จแล้ว เก่งมาก`,
        wait: (n, w) => `${n} ${w}อยู่ สู้ ๆ`, waitSay: (n, w) => `${n} ${w}อยู่ ตอบแล้วลุยต่อ!`, days: { "12-25": ["เมอร์รี่คริสต์มาส! ปีนี้เก่งมากเลยนะ!", "ดาวบนต้นคริสต์มาสปีนี้ ขอเป็นเราเอง!", "คริสต์มาสนี้ให้ดาวไปเลยเต็มกล่อง เก่งมาก!"], "01-01": ["สวัสดีปีใหม่! ปีนี้ก็ลุยไปด้วยกันนะ!", "ปีใหม่แล้ว! พลังเต็ม พร้อมลุย!", "ปีใหม่นี้ต้องเป็นปีที่เจิดจ้าแน่นอน!"] }, pets: ["เย้! พลังเต็มแล้ว!", "ฮ่า ๆ จั๊กจี้! เอาอีก!"] },
      draw: star },
    { id: "rock", name: "เปบเบิ้ล", kind: "อุกกาบาต", trait: "ขี้อาย พูดน้อย แต่นั่งเฝ้างานให้จนจบ",
      says: ["เอ่อ... เสร็จแล้วนะ", "ขอโทษนะ... มีงานรอตอบอยู่", "เราเฝ้าให้เอง ไม่ต้องห่วง"], voice: { meet: "เอ่อ... สวัสดี เราคือ P.A.L. ชื่อเปบเบิ้ล เรียกชื่ออื่นก็ได้นะ เราจะเฝ้างานให้เอง", hello: "เอ่อ... สวัสดี", rest: "ไม่มีงานแล้ว เราเฝ้าให้เอง", restAfter: n => `${n} เสร็จไปแล้ว... เราเฝ้าต่อนะ`, done: n => `เอ่อ... ${n} เสร็จแล้วนะ`,
        wait: (n, w) => `ขอโทษนะ... ${n} ${w}อยู่`, waitSay: (n, w) => `ขอโทษนะ... ${n} ${w}อยู่`, days: { "12-25": ["เอ่อ... เมอร์รี่คริสต์มาสนะ วันนี้เราเฝ้างานให้เอง", "เอ่อ... มีของขวัญคริสต์มาสให้ ไม่รู้จะชอบไหม", "คริสต์มาสปีนี้... ดีใจนะที่ได้อยู่ตรงนี้"], "01-01": ["เอ่อ... สวัสดีปีใหม่นะ ปีนี้เราก็จะเฝ้างานให้", "เอ่อ... ปีใหม่แล้วนะ เราจะกล้าขึ้นอีกนิด", "ขอบใจนะที่อยู่มาด้วยกัน สวัสดีปีใหม่..."] }, pets: ["เอ่อ... ไม่ต้องหยุดก็ได้นะ", "ขอบใจนะ..."] },
      draw: rock },
  ];

  // the same characters in English: written for each personality, not translated word for word
  const IN_ENGLISH = {
    nebula: { name: "Nebby", kind: "nebula", trait: "Clingy and sweet. Loves to hug stars, and wants you to come and look every time a job is done",
      says: ["It's done! Come look at it with me", "A job needs a reply. Can you check on it, please?", "It's nice when it's quiet, too"],
      voice: { meet: "Hiii! I'm P.A.L., and my name is Nebby. You can call me something else. I'll take good care of your jobs", hello: "Hiii!", rest: "No jobs left. Let's rest a little", restAfter: n => `${n} is done. Let's rest a little`,
        done: n => `${n} is done! Come look at it with me`, wait: (n, w) => `${n} ${w}`, waitSay: (n, w) => `${n} ${w}. Can you check on it, please?`,
        days: { "12-25": ["Merry Christmas! Stay warm and cozy today", "Any Christmas presents yet? I brought you some warm light", "It's Christmas. Go hug a blanket for a bit"], "01-01": ["Happy New Year! Let's stay together this year, too", "I hope the New Year is kind to you, all year long", "Last year was a lot. A warm hug for the New Year"] }, pets: ["So warm and cozy", "Again, please?"] } },
    ufo: { name: "Blip", kind: "UFO", trait: "Curious. Wants to shine a light on everything, and peeks with one eye even while resting",
      says: ["Done! Let me take a peek", "A job needs a reply. Want to go see?", "Want to explore another project?"],
      voice: { meet: "Hey! I'm P.A.L., and my name is Blip. Or what would you like to call me? I'll shine a light on every job", hello: "Hey!", rest: "So quiet. Want to explore somewhere else?", restAfter: n => `${n} is done. What should we explore next?`,
        done: n => `${n} is done! Let me take a peek`, wait: (n, w) => `${n} ${w}. Want to go see?`, waitSay: (n, w) => `${n} ${w}. Want to go see?`,
        days: { "12-25": ["Merry Christmas! If I spot Santa, you'll be the first to know", "Christmas on Earth is full of lights. So pretty from up here!", "One Christmas present detected. Shall we open it?"], "01-01": ["Happy New Year! What should we explore this year?", "Earth made it around the sun again. Happy New Year!", "The New Year map is still blank. Let's fill it in!"] }, pets: ["Ooh! What was that signal?", "Found it. That tickles!"] } },
    moon: { name: "Moonmoon", kind: "moon", trait: "Sleepy all day. Talks slowly, and likes to tell you to take your time",
      says: ["Oh... it's done", "A job is waiting... no rush", "I'll just nap for a bit..."],
      voice: { meet: "Hello... I'm P.A.L., and my name is Moonmoon. Call me anything... I'm a bit sleepy, but I'll watch your jobs", hello: "Hello... I'm a bit sleepy.", rest: "No jobs left... I'll just nap for a bit", restAfter: n => `${n} is done... back to sleep`,
        done: n => `Oh... ${n} is done`, wait: (n, w) => `${n} ${w}...`, waitSay: (n, w) => `${n} ${w}... no rush`,
        days: { "12-25": ["Merry Christmas... I waited up all night for Santa. So sleepy", "Christmas is so quiet... let's watch the snow", "All I want for Christmas... is a nap"], "01-01": ["Happy New Year... let's take this one slowly, too", "I stayed up for the New Year... back to sleep now", "It's the New Year... sleep well all year long"] }, pets: ["Mmm... so nice", "I'm falling asleep..."] } },
    star: { name: "Nova", kind: "little star", trait: "Your own cheer squad. Jumps for joy when a job is done, however small",
      says: ["Yay! It's done, great work", "A job needs a reply. Answer it and keep going!", "You did really well today"],
      voice: { meet: "Hi! I'm P.A.L., and my name is Nova! You can give me a new one. I'll watch every job and cheer for all of them!", hello: "Hi! You've got this today!", rest: "You did really well today. Time for a rest", restNew: "No jobs yet today. Start when you're ready!", restAfter: n => `${n} is done, great work. Time for a rest`,
        done: n => `Yay! ${n} is done, great work`, wait: (n, w) => `${n} ${w}. You've got this`, waitSay: (n, w) => `${n} ${w}. Answer it and keep going!`,
        days: { "12-25": ["Merry Christmas! You did so well this year!", "The star on the Christmas tree this year? That's me!", "A whole box of stars for you this Christmas. Well done!"], "01-01": ["Happy New Year! Let's go for it together!", "It's the New Year! Fully charged and ready!", "This New Year is going to shine, I just know it!"] }, pets: ["Yay! Fully charged!", "Haha, that tickles! More!"] } },
    rock: { name: "Pebble", kind: "space rock", trait: "Shy and quiet, but sits and guards your jobs to the end",
      says: ["Um... it's done", "Sorry... a job needs a reply", "I'll keep watch. Don't worry"],
      voice: { meet: "Um... hi. I'm P.A.L., and my name is Pebble. Another name is fine, too. I'll keep watch over your jobs", hello: "Um... hi.", rest: "No jobs left. I'll keep watch", restAfter: n => `${n} is done... I'll keep watching`,
        done: n => `Um... ${n} is done`, wait: (n, w) => `Sorry... ${n} ${w}`, waitSay: (n, w) => `Sorry... ${n} ${w}`,
        days: { "12-25": ["Um... Merry Christmas. I'll watch the jobs today", "Um... I got you a Christmas present. I hope you like it", "This Christmas... I'm glad I get to be here"], "01-01": ["Um... Happy New Year. I'll keep watch this year, too", "Um... it's the New Year. I'll try to be a bit braver", "Thanks for staying with me. Happy New Year..."] }, pets: ["Um... you don't have to stop", "Thanks..."] } },
  };
  if (EN) CHARACTERS.forEach(c => { const e = IN_ENGLISH[c.id]; Object.assign(c, e, { voice: { ...c.voice, ...e.voice } }); });

  // idle motions, one per personality; kept still for people who turn motion off
  const css = document.createElement("style");
  css.textContent = `@media (prefers-reduced-motion: no-preference) {
    [class^="idle-"] { transform-box: view-box; transform-origin: 80px 138px; }
    .idle-hover { animation: c-hover 3s ease-in-out infinite; }
    .c-blink { animation: c-blink 1.25s steps(1) infinite; }
    .c-tip { animation: p-blink 1.8s ease-in-out infinite; }
    .c-twk { transform-box: fill-box; transform-origin: center; animation: c-twk 1.6s ease-in-out infinite; }
    .idle-sway { animation: c-sway 4.5s ease-in-out infinite; }
    .idle-hop { animation: c-hop 1s ease-in-out infinite; }
    .idle-still { animation: c-still 6s ease-in-out infinite; }
    .idle-rest { animation-duration: 6s; }
    .c-bubble { transform-box: fill-box; transform-origin: 0% 50%; animation: c-bubble 3.6s ease-in-out infinite; }
    @keyframes c-bubble { 0%, 100% { transform: scale(.45); } 50% { transform: scale(1.1); } }
    .c-zz { animation: c-zz 2.4s ease-in infinite; }
    @keyframes c-twk { 0%, 100% { transform: scale(.6); opacity: .5; } 50% { transform: scale(1.1); opacity: 1; } }
    @keyframes c-hover { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-4px) rotate(3deg); } }
    @keyframes c-blink { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
    @keyframes c-sway { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
    @keyframes c-hop { 0%, 100% { transform: translateY(0) scale(1.04, .96); } 40% { transform: translateY(-6px) scale(.97, 1.03); } 60% { transform: translateY(-6px); } }
    @keyframes c-still { 0%, 88%, 100% { transform: none; } 91% { transform: rotate(-3deg); } 94% { transform: rotate(3deg); } 97% { transform: rotate(-1deg); } }
    /* done and waiting: each character moves in its own way, in place of the leap and the shake every one shared.
       Kept low enough that nothing reaches the bubble above */
    .s-done .body:has(.act) { animation: none; }
    .s-wait .body:has(.act) { animation: glitch 1.3s steps(1) infinite; }
    .act { transform-origin: 50% 90%; }
    .act-star-done .idle-hop { animation: none; } /* the leap is enough */
    .act g[class^="a-"] { transform-box: view-box; }
    .body svg.act-nebula-done { animation: p-bounce 1.3s ease-in-out infinite, flicker 3.2s steps(1) infinite; }
    .a-star { transform-origin: 80px 80px; animation: p-show 1.3s ease-in-out infinite; }
    .body svg.act-nebula-wait { animation: p-lean 1.8s ease-in-out infinite, flicker 3.2s steps(1) infinite; }
    .a-hugL { transform-origin: 44px 102px; animation: p-hugL .9s ease-in-out infinite; }
    .a-hugR { transform-origin: 116px 102px; animation: p-hugR .9s ease-in-out infinite; }
    .body svg.act-ufo-done { animation: p-spin 1.3s linear infinite, flicker 3.2s steps(1) infinite; }
    .act-ufo-done .c-blink { animation-duration: .4s; }
    .a-trail { animation: p-trail .65s ease-in-out infinite; }
    .body svg.act-ufo-wait { animation: p-lean 2.4s ease-in-out infinite, flicker 3.2s steps(1) infinite; }
    .a-light { transform-origin: 82px 82px; animation: p-light 2.4s ease-in-out infinite; }
    .act-moon-wait .mouth, .feel-sleepy:is([class*="-work"], [class*="-wait"]) .mouth { transform-box: fill-box; transform-origin: 50% 30%; animation: p-yawn 4s ease-in-out infinite; }
    @keyframes p-yawn { 0%, 15%, 100% { transform: scale(.5, .35); } 40%, 70% { transform: scale(1.15, 1.2); } }
    .act .a-rub { animation: p-rub 4s ease-in-out infinite; }
    @keyframes p-rub { 0%, 30%, 100% { transform: none; } 6%, 18% { transform: translate(3px, -3px); } 12%, 24% { transform: translate(-2px, 0); } }
    .a-slowR { transform-origin: 114px 102px; animation: p-slowR 3.4s ease-in-out infinite; }
    .body svg.act-star-done { animation: p-leap 1.8s cubic-bezier(.3, 0, .3, 1) infinite, flicker 3.2s steps(1) infinite; }
    .body svg.act-star-wait { animation: p-wag .7s ease-in-out infinite, flicker 3.2s steps(1) infinite; }
    .a-wave { animation: p-blink .7s ease-in-out infinite; }
    .body svg.act-rock-done { animation: p-shy 1.6s ease-in-out infinite, flicker 3.2s steps(1) infinite; }
    .act-rock-wait .fig { animation: p-hide 3.2s cubic-bezier(.4, 0, .2, 1) infinite; }
    .act-rock-wait .idle-still { animation: none; }
    .act .a-chip { transform-box: fill-box; transform-origin: center; animation: c-chip 4s ease-in-out infinite; }
    @keyframes c-chip { 0%, 100% { transform: translateY(2px) rotate(-8deg); } 50% { transform: translateY(-4px) rotate(10deg); } }
    /* working: speed follows the work pace (--pace) and the mood (--slow) */
    .feel-tired, .feel-sleepy { --slow: 1.7; } .feel-lonely { --slow: 1.4; } .feel-excited, .feel-impatient { --slow: .75; }
    .s-work .body:has(.act), .s-sleep .body:has(.act) { animation: none; }
    .act { --beat: calc(var(--slow, 1) / clamp(.7, var(--pace, 1), 1.7)); }
    .fig { transform-box: view-box; transform-origin: 80px 136px; }
    .act-nebula-work .fig { animation: w-nod calc(1.2s * var(--beat)) ease-in-out infinite; }
    .act .a-make { transform-origin: 80px 126px; animation: w-make calc(1.2s * var(--beat)) ease-in-out infinite; }
    @keyframes w-make { 0%, 100% { transform: scale(.88, 1.06) rotate(-6deg); } 50% { transform: scale(1.06, .9) rotate(6deg); } }
    .a-patL { animation: w-pat calc(.6s * var(--beat)) ease-in-out infinite; }
    .a-patR { animation: w-pat calc(.6s * var(--beat)) ease-in-out calc(-.3s * var(--beat)) infinite; }
    .act-ufo-work .fig { animation: w-patrol calc(3.6s * var(--beat)) ease-in-out infinite; }
    .a-beam { transform-origin: 80px 130px; animation: w-sweep calc(1.8s * var(--beat)) ease-in-out infinite; }
    .act-moon-work .fig { animation: w-doze calc(5s * var(--beat)) ease-in-out infinite; }
    .act-moon-work .eyes { transform-box: fill-box; transform-origin: 50% 70%; animation: w-lids calc(5s * var(--beat)) ease-in-out infinite; }
    .act-star-work .fig { animation: w-dance calc(1.4s * var(--beat)) ease-in-out infinite; }
    .act-star-work .idle-hop { animation: none; }
    .act-rock-work .fig { animation: w-march calc(1.5s * var(--beat)) ease-in-out infinite; }
    .act-rock-work .idle-still { animation: none; }
    .act:is(.act-star-work, .act-rock-work) .a-stepL { animation: w-step calc(1.5s * var(--beat)) ease-in-out infinite; }
    .act:is(.act-star-work, .act-rock-work) .a-stepR { animation: w-step calc(1.5s * var(--beat)) ease-in-out calc(-.75s * var(--beat)) infinite; }
    /* worn out: no more work moves, only slow, deep breaths */
    .act.feel-spent[class*="-work"] :is([class^="idle-"], [class^="a-"], .eyes) { animation: none; }
    .act.feel-spent[class*="-work"] .fig { animation: w-spent 5.5s ease-in-out infinite; }
    .feel-spent .puff { animation-duration: 5.5s; }
    @keyframes w-spent { 0%, 100% { transform: var(--slump); } 45% { transform: var(--slump) scale(.985, 1.045); } }
    /* reading: the feet and paws stop, each reads the projected screen in its own way */
    .scanning .act :is(.a-patL, .a-patR, .a-stepL, .a-stepR, .a-beam) { animation: none; }
    .scanning .act .fig { translate: -8px 0; } /* clear of the screen */
    .scanning .act-nebula-work .fig { animation: r-lean 3s ease-in-out infinite; }
    .scanning .act-ufo-work .fig { animation: r-inspect 2.4s ease-in-out infinite; }
    .scanning .act-moon-work .fig { animation: w-doze 6s ease-in-out infinite; }
    .scanning .act-star-work .fig { animation: r-eager 1s ease-in-out infinite; }
    .scanning .act-rock-work .fig { animation: r-peer 4s ease-in-out infinite; }
    /* stroked: each enjoys it in its own way; low moves, so nothing reaches the bubble */
    .win.petted .body { animation: pet-nuzzle 1.1s ease-in-out infinite !important; transform-origin: 50% 88%; }
    .win.petted[data-pet="ufo"] .body { animation: pet-tickle .5s ease-in-out infinite !important; }
    .win.petted[data-pet="moon"] .body { animation: pet-melt 2.4s ease-in-out infinite !important; }
    .win.petted[data-pet="star"] .body { animation: pet-bounce .45s ease-in-out infinite !important; }
    .win.petted[data-pet="rock"] .body { animation: pet-shy 1.8s ease-in-out infinite !important; }
    @keyframes pet-nuzzle { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg) scale(1.03, .98); } }
    @keyframes pet-tickle { 0%, 100% { transform: translateX(-3px) rotate(-4deg); } 50% { transform: translateX(3px) rotate(4deg); } }
    @keyframes pet-melt { 0%, 100% { transform: scale(1.02, .98); } 50% { transform: scale(1.1, .88); } }
    @keyframes pet-bounce { 0%, 100% { transform: scale(1.06, .93); } 50% { transform: translateY(-5px) scale(.97, 1.03); } }
    @keyframes pet-shy { 0%, 100% { transform: scale(.98); } 25%, 60% { transform: rotate(-3deg) scale(.95); } 40% { transform: rotate(2deg) scale(.95); } }
    /* resting */
    .s-sleep .body:has(.act) { scale: .84; opacity: .7; }
    .act-nebula-sleep .fig { animation: z-cradle 5s ease-in-out infinite; }
    .act-ufo-sleep .fig { animation: z-land 6s ease-in-out infinite; }
    .act-moon-sleep .fig { animation: z-breathe 4.5s ease-in-out infinite; }
    .act-star-sleep .fig { animation: z-float 5s ease-in-out infinite; }
    .act-rock-sleep .eyes { animation: z-watch 7s ease-in-out infinite; }
    .act-rock-sleep .fig, .act-rock-sleep .idle-still, .act-moon-sleep .idle-sway, .act-ufo-sleep .idle-hover, .act-star-sleep .idle-hop { animation: none; }
    @keyframes w-nod { 0%, 100% { transform: rotate(-2deg) scale(1.02, .98); } 50% { transform: translateY(-3px) rotate(2deg); } }
    @keyframes w-pat { 0%, 100% { transform: translateY(1.5px); } 50% { transform: translateY(-5px); } }
    @keyframes w-patrol { 0%, 100% { transform: translate(-13px, -3px) rotate(-5deg); } 25% { transform: translate(0, -7px); } 50% { transform: translate(13px, -3px) rotate(5deg); } 75% { transform: translate(0, 0); } }
    @keyframes w-sweep { 0%, 100% { transform: skewX(14deg); } 50% { transform: skewX(-14deg); } }
    @keyframes w-doze { 0%, 12% { transform: none; } 62% { transform: translateY(3px) rotate(9deg) scale(1.03, .96); } 68% { transform: translateY(-4px) rotate(-3deg); } 76%, 100% { transform: none; } }
    @keyframes w-lids { 0%, 12% { transform: scaleY(1); } 55%, 62% { transform: scaleY(.25); } 68%, 100% { transform: scaleY(1); } }
    @keyframes w-dance { 0%, 100% { transform: translateX(-5px) rotate(-8deg); } 25%, 75% { transform: translateY(-9px); } 50% { transform: translateX(5px) rotate(8deg); } }
    @keyframes w-march { 0%, 100% { transform: rotate(-3deg); } 25%, 75% { transform: translateY(-2px); } 50% { transform: rotate(3deg); } }
    @keyframes w-step { 0%, 50%, 100% { transform: none; } 25% { transform: translateY(-5px); } }
    @keyframes r-lean { 0%, 100% { transform: rotate(3deg); } 50% { transform: rotate(7deg); } }
    @keyframes r-inspect { 0%, 100% { transform: translate(4px, 3px) rotate(8deg); } 50% { transform: translate(4px, -7px) rotate(4deg); } }
    @keyframes r-eager { 0%, 100% { transform: rotate(5deg) scale(1.03, .97); } 50% { transform: translateY(-4px) rotate(7deg); } }
    @keyframes r-peer { 0%, 100% { transform: rotate(0); } 30%, 70% { transform: translateX(3px) rotate(5deg); } }
    @keyframes z-cradle { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
    @keyframes z-land { 0%, 100% { transform: translateY(5px) rotate(-5deg); } 50% { transform: translateY(2px) rotate(-3deg); } }
    @keyframes z-breathe { 0%, 100% { transform: scale(1.02, .95); } 50% { transform: scale(.99, 1.06); } }
    @keyframes z-float { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-9px) rotate(4deg); } }
    @keyframes z-watch { 0%, 20%, 100% { transform: translateX(0); } 30%, 50% { transform: translateX(-4px); } 60%, 85% { transform: translateX(4px); } }
    @keyframes p-bounce { 0%, 100% { transform: scale(1.05, .95); } 45% { transform: translateY(-7px) scale(.98, 1.02); } }
    @keyframes p-show { 0%, 100% { transform: translateY(3px) rotate(-5deg); } 50% { transform: translateY(-2px) rotate(5deg); } }
    @keyframes p-lean { 0%, 100% { transform: scale(1.08) rotate(-4deg); } 50% { transform: scale(1.08) rotate(4deg); } }
    @keyframes p-hugL { 0%, 100% { transform: rotate(-12deg); } 50% { transform: rotate(16deg); } }
    @keyframes p-hugR { 0%, 100% { transform: rotate(12deg); } 50% { transform: rotate(-16deg); } }
    /* a round saucer looks the same from every side, so the spin shows as a top's wobble with the rim lights racing */
    @keyframes p-spin { 0%, 100% { transform: rotate(0); } 25% { transform: translate(4px, -4px) rotate(11deg); } 50% { transform: rotate(22deg); } 75% { transform: translate(-4px, 3px) rotate(11deg); } }
    @keyframes p-trail { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
    @keyframes p-light { 0%, 100% { transform: rotate(-9deg); } 50% { transform: rotate(13deg); } }
    @keyframes p-slowR { 0%, 100% { transform: rotate(30deg); } 45%, 75% { transform: rotate(-12deg); } }
    @keyframes p-leap { 0%, 100% { transform: scale(1.1, .9); } 22% { transform: translateY(-14px) scale(.97, 1.03); } 45% { transform: translateY(-14px) rotate(12deg); } 65% { transform: scale(1.12, .88); } 80% { transform: none; } }
    @keyframes p-wag { 0%, 100% { transform: scale(1.08) rotate(-9deg); } 50% { transform: scale(1.08) rotate(9deg); } }
    @keyframes p-blink { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
    @keyframes p-shy { 0%, 100% { transform: rotate(-4deg); } 25%, 75% { transform: scale(1.03, .97); } 50% { transform: rotate(4deg); } }
    @keyframes p-hide { 0%, 12%, 100% { transform: translateY(17px); } 28%, 48% { transform: none; } 56% { transform: translateY(7px); } 66%, 86% { transform: translateY(-2px) rotate(3deg); } }
    @keyframes c-zz { 0% { opacity: 0; transform: translate(0, 4px); } 30% { opacity: 1; } 100% { opacity: 0; transform: translate(6px, -10px); } }
  }`;
  // worn out while working: how each one slumps, also with motion off
  css.textContent += `
  .act.feel-spent[class*="-work"] .fig { transform-box: view-box; transform-origin: 80px 136px; transform: var(--slump); }
  .act-nebula-work { --slump: scale(1.06, .84); }
  .act-nebula-work:is(.feel-tired, .feel-spent, .feel-sleepy) .mouth { translate: 0 -5px; } /* clear of the star */
  .act-ufo-work { --slump: translateY(5px) rotate(7deg); }
  .act-moon-work { --slump: rotate(9deg) scale(1.08, .86); }
  .act-star-work { --slump: scale(1.03, .9); }
  .act-rock-work { --slump: translateX(3px) rotate(8deg) scale(1.02, .9); }`;
  // these bring their own sign of sleep, or keep watch and do not sleep at all
  css.textContent += `
  .s-sleep .stage:has(.act-moon-sleep, .act-star-sleep, .act-rock-sleep) .z { display: none; }`;
  document.head.append(css);

  // Picked once at random the first time, then kept; pick again only when asked. The server keeps the character, its
  // name, whether it has introduced itself and how it sounds (pal.json), so every browser and address shows the same one; /pal.js hands
  // them over before this file runs. This browser keeps a copy, which is also what it uses without the server.
  const KEY = "tinyPal.character", VOICE = "tinyPal.voice", MET = "tinyPal.met";
  // names used before the first release: copy what this browser kept, once.
  // The old ones stay: a tab still running older code would take their removal as "sound back on"
  for (const k of ["character", "voice", "met", "voice.rest", "voice.sit"]) try {
    const old = localStorage.getItem(`companion.${k}`);
    if (old === null) continue;
    if (localStorage.getItem(`tinyPal.${k}`) === null) localStorage.setItem(`tinyPal.${k}`, old);
  } catch {}
  const read = k => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const voiceCfg = () => { try { return JSON.parse(read(VOICE) || "{}"); } catch { return {}; } };
  const me = { character: read(KEY), name: String(voiceCfg().name || ""), met: !!read(MET), sound: null };
  // the sound: "all", "alerts" or "off". Versions before 0.1.7 only knew on and off
  const modeOf = (mode, on) => ["all", "alerts", "off"].includes(mode) ? mode : typeof on === "boolean" ? (on ? "all" : "off") : null;
  const keepSound = mode => { me.sound = mode; write(VOICE, JSON.stringify({ ...voiceCfg(), sound: mode, on: mode !== "off" })); };
  me.sound = modeOf(voiceCfg().sound, voiceCfg().on);
  const known = id => CHARACTERS.some(x => x.id === id);

  // settings every browser shares; this one keeps a copy, in the settings of voice.js (its name there, its name on the
  // server) or beside them (index.html)
  const IN_VOICE = [["breakEvery", "breakEvery"], ["stopAt", "stopAt"], ["volume", "volume"], ["popup", "popups"], ["autoFloat", "autoFloat"]];
  const IN_PAGE = ["timelineRange", "timelineAll", "calm"], PINS = "tinyPal.pins", PINS_SENT = "tinyPal.pinsShared";
  // versions before 0.1.7 kept pins in each browser: they are sent once and put together with the others, and until
  // that has worked the server's list does not replace them
  const pinList = () => { try { const p = JSON.parse(read(PINS) || "[]"); return Array.isArray(p) ? p.filter(k => typeof k === "string") : []; } catch { return []; } };
  let ownPins = !read(PINS_SENT) && pinList().length ? pinList() : null;

  // take in what the server has; returns what changed
  function adopt(d) {
    const changed = {};
    if (known(d.character) && d.character !== me.character) { me.character = d.character; write(KEY, d.character); changed.character = true; }
    if (typeof d.name === "string" && d.name !== me.name) { me.name = d.name; write(VOICE, JSON.stringify({ ...voiceCfg(), name: d.name })); changed.name = true; }
    if (d.met && !me.met) { me.met = true; write(MET, "1"); changed.met = true; }
    const mode = modeOf(d.soundMode, d.sound);
    if (mode && mode !== me.sound) { keepSound(mode); changed.sound = true; }
    for (const [k, at] of IN_VOICE) if (at in d && d[at] !== voiceCfg()[k]) { write(VOICE, JSON.stringify({ ...voiceCfg(), [k]: d[at] })); (changed.settings ||= {})[k] = d[at]; }
    for (const k of IN_PAGE) if (k in d && String(+d[k]) !== read(`tinyPal.${k}`)) { write(`tinyPal.${k}`, String(+d[k])); changed.page = true; }
    if (Array.isArray(d.pins) && !ownPins && JSON.stringify(d.pins) !== read(PINS)) { write(PINS, JSON.stringify(d.pins)); changed.pins = true; }
    return changed;
  }
  function show(changed) {
    if (changed.character) window.palRedraw?.();
    if (changed.name) window.onPalName?.(me.name);
    if (changed.met) window.onPalMet?.();
    if (changed.sound) window.onPalSound?.(me.sound);
    if (changed.settings) window.onPalSettings?.(changed.settings);
    if (changed.page) window.onPalPage?.();
    if (changed.pins) window.onPalPins?.();
  }
  let busyUntil = 0; // just changed here: an answer from before the change must not undo it
  let line = Promise.resolve(), unsent = null; // one at a time, in the order they were pressed; what did not arrive is sent again
  const both = (a, b) => ({ ...a, ...b, ...(a?.pins || b.pins ? { pins: { ...a?.pins, ...b.pins } } : {}) }); // b on top of a
  const post = body => line = line.then(() => {
    busyUntil = Date.now() + 5000;
    return fetch("/pal", { method: "POST", headers: { "Content-Type": "application/json", "X-Tiny-Pal": "1" }, body: JSON.stringify(body) })
      .then(r => r.ok ? r.json() : null).catch(() => { if (!body.first) unsent = both(unsent, body); return null; });
  });
  let laterT, later = {}; // typed a letter at a time, or slid: sent once that stops
  function save(patch) {
    if ("character" in patch) { me.character = patch.character; write(KEY, patch.character); }
    if (patch.met) { me.met = true; write(MET, "1"); }
    if ("sound" in patch) me.sound = patch.sound;
    busyUntil = Date.now() + 5000; // the page that changed it keeps the copy in this browser
    const { name, volume, sound, popup, ...now } = patch;
    if (name !== undefined) { me.name = later.name = name; write(VOICE, JSON.stringify({ ...voiceCfg(), name })); }
    if (volume !== undefined) later.volume = volume;
    if (name !== undefined || volume !== undefined) { clearTimeout(laterT); laterT = setTimeout(() => { post(later); later = {}; }, 400); }
    if (popup !== undefined) now.popups = popup;
    if (now.pins && ownPins) ownPins = pinList(); // not sent yet: with what was just pinned or unpinned
    if (sound) Object.assign(now, { soundMode: sound, sound: sound !== "off" }); // sound: for tabs still running an older version
    if (Object.keys(now).length) post(now);
  }
  // called with every status answer: another browser may have changed something
  const sync = d => {
    if (!d || Date.now() <= busyUntil) return;
    if (unsent) { const again = unsent; unsent = null; post(again); return; }
    if (d.lang && d.lang !== LANG) return location.reload(); // the language too: every line is written when the page loads
    if (ownPins) sharePins();
    show(adopt(d));
  };
  let sharing = false;
  function sharePins() {
    if (sharing) return;
    sharing = true;
    post({ first: true, pins: Object.fromEntries(ownPins.map(k => [k, true])) }).then(d => {
      sharing = false;
      if (!Array.isArray(d?.pins)) return; // tried again on a later look
      ownPins = null; write(PINS_SENT, "1"); show(adopt(d));
    });
  }
  const setLang = lang => post({ lang }).then(d => { if (d?.lang === lang && lang !== LANG) location.reload(); });

  const saved = window.tinyPalSaved || {};
  const usedBefore = known(saved.character) || known(me.character) || me.met || saved.met;
  adopt(saved);
  // nobody picked a sound yet: whoever used it before keeps all of it, someone new starts with alerts only
  if (voiceCfg().sound !== me.sound || !me.sound) keepSound(me.sound || (usedBefore ? "all" : "alerts"));
  // what the server does not have yet and this browser does: offered once, the first browser's stays
  const offer = saved.soundMode ? {} : { soundMode: me.sound, sound: me.sound !== "off" };
  for (const [k, at] of IN_VOICE) if (!(at in saved) && voiceCfg()[k] !== undefined) offer[at] = voiceCfg()[k];
  if (!("timelineRange" in saved) && read("tinyPal.timelineRange")) offer.timelineRange = +read("tinyPal.timelineRange");
  if (!("timelineAll" in saved) && read("tinyPal.timelineAll")) offer.timelineAll = read("tinyPal.timelineAll") === "1";
  if (Object.keys(offer).length) post({ first: true, ...offer }).then(d => d && show(adopt(d)));
  if (ownPins) sharePins(); else write(PINS_SENT, "1");
  if (!known(me.character)) { me.character = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)].id; write(KEY, me.character); }
  // the server has none yet: offer this one; if another page was quicker, take that page's
  if (!known(saved.character)) post({ first: true, character: me.character, met: me.met, ...(me.name ? { name: me.name } : {}) }).then(d => d && show(adopt(d)));

  const mine = () => CHARACTERS.find(x => x.id === me.character);
  function pickAgain() {
    const rest = CHARACTERS.filter(x => x.id !== me.character);
    const c = rest[Math.floor(Math.random() * rest.length)];
    save({ character: c.id });
    return c;
  }
  // changed in another tab of this browser: follow it at once
  addEventListener("storage", e => {
    if (e.key === KEY && known(e.newValue) && e.newValue !== me.character) { me.character = e.newValue; show({ character: true }); }
    if (e.key === VOICE) { me.name = String(voiceCfg().name || ""); me.sound = modeOf(voiceCfg().sound, voiceCfg().on) || me.sound; }
    if (e.key === MET && e.newValue && !me.met) { me.met = true; show({ met: true }); }
  });

  // the face while it is stroked: left eye, right eye, mouth
  const petFace = () => POSE[{ nebula: "share", ufo: "wow", moon: "mellow", star: "share", rock: "bashful" }[mine()?.id] || "share"];
  window.tinyPalBodies = { CHARACTERS, petFace, asleep: EYES.map(x => shut(x)).join(""), mine, pickAgain, save, sync, setLang, met: () => me.met, sound: () => me.sound, modeOf };
})();
