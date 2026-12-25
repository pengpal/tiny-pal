// every sound of the page, made with Web Audio only: glass bells for events, a wordless voice for each character,
// and soft hologram sounds for touches. All notes come from one scale (C D E G A), so sounds that overlap still fit.
// Load before voice.js, which decides what is played and when.
// PalSounds(ctx, out).play(name, { mode: "full" | "low" | "off", who, text, mood, at, cut }) gives back { len, voice }: how many
// seconds it takes, and for the voice [when it starts, how long it takes, how many syllables]. cut: silence what is playing first
(() => {
  const SCALE = [0, 2, 4, 7, 9];
  const N = Object.fromEntries("C D E G A".split(" ").flatMap((n, k) => [2, 3, 4, 5, 6, 7].map(o => [n + o, 440 * 2 ** ((SCALE[k] + 12 * (o + 1) - 69) / 12)])));
  const LADDER = Object.values(N).sort((a, b) => a - b); // low to high

  // how each character sounds, all about as loud to the ear, also on laptop speakers, which play little below 300 Hz. at: its middle note on the ladder, pace: seconds between syllables, bend: pitch at the start and end of a syllable
  const VOICES = {
    nebula: { at: LADDER.indexOf(N.E5) - 2, pace: .1, vol: .42, bend: [.94, 1.02], len: 1.25 },
    ufo:    { at: LADDER.indexOf(N.G4), pace: .082, vol: 1.75, bend: [.8, 1.12], len: .85 },
    moon:   { at: LADDER.indexOf(N.G3), pace: .175, vol: .5, bend: [1.06, .92], len: 1.5 },
    star:   { at: LADDER.indexOf(N.A4), pace: .076, vol: .68, bend: [1, 1.06], len: .9 },
    rock:   { at: LADDER.indexOf(N.C4) + 1, pace: .14, vol: .8, bend: [1.3, .95], len: .8 },
  };
  // where the voice goes along a sentence (0 to 1), in steps of the scale
  const TUNE = {
    calm: k => 0, happy: k => 2 * k + (k > .8 ? 1 : 0), ask: k => k > .75 ? 3 : 0, worry: k => 1 - 3 * k, sleepy: k => -k * 2,
  };
  const syllables = text => Math.max(3, Math.min(16, Math.round(String(text).replace(/[ัิ-ฺ็-๎\s]/g, "").length / 2.8)));

  window.PalSounds = (ctx, dest) => {
    const out = ctx.createGain(); out.connect(dest);
    // a small glass room around every sound
    const room = ctx.createConvolver(), wet = ctx.createGain(), len = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * .45; d[i] = lp * (1 - i / len) ** 3.2; } }
    room.buffer = ir; wet.gain.value = .5; room.connect(wet); wet.connect(out);
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

    let bus = null, live = []; // bus: the sound being made now. live: the last few, so a new one can cut them short
    const hush = () => { live.forEach(b => { b.gain.cancelScheduledValues(ctx.currentTime); b.gain.setTargetAtTime(0, ctx.currentTime, .02); }); live = []; };
    const env = (g, at, vol, up, len) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + up); g.gain.exponentialRampToValueAtTime(.0004, at + Math.max(up + .02, len)); };
    function tone(type, f, at, len, vol, { to = 0, up = .005, via = bus } = {}) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
      env(g, at, vol, up, len); o.connect(g); g.connect(via); o.start(at); o.stop(at + len + .05);
      return o;
    }
    function noise(at, len, vol, { type = "bandpass", f = 2000, to = 0, q = 1, up = .004, via = bus } = {}) {
      const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, at); if (to) b.frequency.exponentialRampToValueAtTime(to, at + len);
      env(g, at, vol, up, len); s.connect(b); b.connect(g); g.connect(via); s.start(at, Math.random() * .5); s.stop(at + len + .05);
    }
    // the main instrument: a glass struck with something soft, so little of it is up where the ear is sharpest (2 to 6 kHz)
    function glass(f, at, len = .9, vol = .5) {
      for (const [mul, v, l] of [[1, .68, 1], [2.003, .1, .6], [3.01, .025, .35]]) tone("sine", f * mul, at, len * l, vol * v, { up: .009 });
      noise(at, .018, vol * .05, { f: Math.min(2400, f * 2), q: .8 });
    }
    const run = (list, at, vol = .5) => { let end = 0; for (const [n, t, l = .8] of list) { glass(N[n], at + t, l, vol); end = Math.max(end, t + l * .55); } return end; };
    const pad = (notes, at, len, vol = .07) => notes.forEach(n => tone("triangle", N[n], at, len, vol, { up: .12 }));

    // one firework: glass sparks that open as the light does and drift down, no hiss and no bang
    function firework(at, size = 1) {
      for (let k = 0; k < 11; k++) {
        const f = LADDER[LADDER.length - 8 - k - (k % 3 === 1 ? 2 : 0)], t = at + .45 + k * .055 + k * k * .004;
        tone("sine", f, t, .55, .13 * size * (1 - k / 15), { up: .01 }); tone("sine", f * 2.003, t, .3, .012 * size * (1 - k / 15), { up: .01 });
      }
      return .45;
    }

    // ---- the wordless voice ----
    function babble(who, text, mood, at, soft = 1) {
      const V = VOICES[who] || VOICES.nebula, n = syllables(text), sleepy = mood === "sleepy" ? 1.3 : mood === "worry" ? 1.12 : 1, gap = V.pace * sleepy;
      let near = 0;
      for (let i = 0; i < n; i++) {
        near = [0, 1, -1, 0, 2, -1, 1][(i * 3 + n) % 7]; // a little melody that is the same for the same sentence
        const step = Math.round(TUNE[mood](i / Math.max(1, n - 1)) + near * (i === n - 1 ? 0 : .8)), f = LADDER[Math.max(0, Math.min(LADDER.length - 1, V.at + step))];
        const t = at + i * gap, l = gap * V.len, v = V.vol * soft * (i === n - 1 ? 1 : .85), [a, b] = V.bend;
        if (who === "nebula") { // soft, with breath
          tone("sine", f * a, t, l, v, { to: f * b, up: .025 }); tone("triangle", f * a, t, l * .8, v * .22, { to: f * b, up: .02 }); noise(t, l * .7, v * .13, { f: f * 3, q: 2, up: .02 });
        } else if (who === "ufo") { // a small radio
          const bp = ctx.createBiquadFilter(), ring = ctx.createGain(), lfo = ctx.createOscillator(); bp.type = "bandpass"; bp.frequency.value = 1000; bp.Q.value = 1.1; ring.gain.value = .75;
          lfo.frequency.value = 30; const depth = ctx.createGain(); depth.gain.value = .25; lfo.connect(depth); depth.connect(ring.gain); lfo.start(t); lfo.stop(t + l + .05);
          bp.connect(ring); ring.connect(bus); tone("triangle", f * a, t, l, v, { to: f * b, via: bp }); tone("square", f * a, t, l, v * .3, { to: f * b, via: bp }); if (i === n - 1) tone("sine", f * 3, t + l, .07, v * .08);
        } else if (who === "moon") { // slow and round, sinking
          tone("sine", f * a, t, l, v, { to: f * b, up: .06 }); tone("sine", f * 2 * a, t, l * .9, v * .75, { to: f * 2 * b, up: .06 });
        } else if (who === "star") { // bright, with a sparkle on top
          tone("triangle", f * a, t, l, v, { to: f * b }); tone("sine", f * 2, t, l * .6, v * .3); if (i % 3 === 2 || i === n - 1) glass(f * 2, t + .01, .3, v * .3);
        } else { // rock: two stones, and a low hum
          tone("triangle", f * a, t, l, v, { to: f * b, up: .003 }); tone("sine", f * 2 * a, t, l * .9, v * .85, { to: f * 2 * b, up: .008 }); noise(t, .03, v * .35, { f: 900 + (i % 3) * 260, q: 4, up: .001 });
        }
      }
      return [n * gap + .05, n];
    }

    // ---- events: [full, low]. Each gets the start time and gives back when the voice may begin ----
    const EVENTS = {
      ask: [t => run([["G5", 0, .5], ["D6", .15, .7], ["G5", .56, .5], ["D6", .71, 1.2]], t, .48), t => run([["G5", 0, .5], ["D6", .15, 1]], t, .3)], // two notes up that stay open, like a question; the same two when low. Its first note is not the first of done
      done: [t => { pad(["C4", "E4", "G4"], t + .24, 1.3); return run([["E5", 0, .5], ["G5", .11, .6], ["C6", .24, 1.4]], t, .5); }, t => run([["C6", 0, 1.1]], t, .2)], // comes home
      trouble: [t => { [["A4", 0], ["G4", .2], ["D4", .42]].forEach(([n, d], k) => { tone("triangle", N[n], t + d, k === 2 ? .8 : .32, .42, { to: N[n] * .975, up: .012 }); tone("sine", N[n] * 1.012, t + d, k === 2 ? .8 : .32, .2, { up: .012 }); }); return .85; },
        t => { tone("triangle", N.A4, t, .3, .28, { up: .012 }); tone("triangle", N.D4, t + .2, .6, .3, { to: N.D4 * .975, up: .012 }); return .6; }], // low, sinking, no glass
      party: [t => { firework(t, .8); run([["C5", .45, .5], ["E5", .53, .5], ["G5", .61, .5], ["C6", .69, .6], ["E6", .79, 1.4]], t, .42); pad(["C4", "G4", "E5"], t + .45, 1.8); return 1.3; },
        t => run([["C5", 0, .5], ["G5", .1, .6], ["E6", .22, 1.2]], t, .28)],
      christmas: [t => { for (let k = 0; k < 9; k++) noise(t + k * .17, .05, k % 2 ? .025 : .045, { f: 7000, q: 2.5 }); run([["E5", 0, .3], ["E5", .17, .3], ["E5", .34, .5], ["E5", .68, .3], ["E5", .85, .3], ["G5", 1.02, .6]], t, .5);
          for (let k = 0; k < 12; k++) glass(LADDER[LADDER.length - 6 - ((k * 5) % 9)], t + 1.4 + k * .06, .5, .1 * (1 - k / 16)); tone("sine", 220, t + 1.38, .12, .3, { to: 520 }); pad(["C4", "E4", "G4"], t + 1.4, 1.8); return 1.42; }, // the lid flies off at 1.4
        t => run([["E5", 0, .3], ["E5", .17, .3], ["E5", .34, .8]], t, .28)],
      newyear: [t => { ["G5", "G5", "G5"].forEach((n, k) => { glass(N[n], t + k * .5, .3, .3 + k * .08); noise(t + k * .5, .03, .05, { f: 1500, q: 2 }); }); firework(t + 1.05, 1); run([["C5", 1.5, .8], ["G5", 1.56, .8], ["C6", 1.62, 1], ["E6", 1.68, 1.6]], t, .42); pad(["C3", "C4", "G4", "E5"], t + 1.5, 2.4, .09); firework(t + 1.7, .6); return 2.7; },
        t => run([["C5", 0, .6], ["G5", .1, .6], ["C6", .2, 1.2]], t, .28)],
    };
    // ---- touches, only in full ----
    const TOUCH = {
      tap: t => { glass(N.G5, t, .25, .16); return .1; },
      tick: (t, who, note) => { glass(N[note || { nebula: "C5", ufo: "E5", moon: "G5", star: "A5", rock: "C6" }[who]] || N.G5, t, note ? .5 : .24, .5); return .06; }, // the light passes a projector (meet.js): each has its own note, and the last ones climb
      pet: t => { for (let k = 0; k < 9; k++) tone("triangle", 74, t + k * .07, .06, .3, { up: .02 }); ["E5", "G5", "A5"].forEach((n, k) => tone("sine", N[n], t + .12 + k * .16, .22, .14, { to: N[n] * 1.05, up: .04 })); return .3; },
      send: t => { tone("sine", N.E5, t, .09, .22, { to: N.A5 }); return .55; },
      card: t => { noise(t, .12, .06, { f: 1800, to: 4200, q: 3, up: .03 }); glass(N.E6, t + .05, .3, .1); return .3; },
      close: t => { noise(t, .1, .05, { f: 3600, to: 1500, q: 3, up: .02 }); glass(N.A5, t + .03, .2, .07); return .3; },
      pin: t => { noise(t, .02, .22, { f: 1500, q: 2, up: .001 }); glass(N.C6, t + .03, .5, .18); glass(N.E6, t + .1, .5, .1); return .4; },
      unpin: t => { glass(N.G5, t, .3, .12); noise(t + .08, .02, .12, { f: 1000, q: 2, up: .001 }); return .3; },
    };

    function play(name, { mode = "full", who = "nebula", text = "", mood = "calm", note = "", at = ctx.currentTime + .03, cut = true } = {}) {
      if (mode === "off") return { len: 0, voice: null };
      const ev = EVENTS[name], full = mode === "full";
      if (!full && !ev) return { len: 0, voice: null }; // low: events only, no voice
      if (cut) hush();
      bus = ctx.createGain(); bus.connect(out); live = [...live.slice(-3), bus]; const send = ctx.createGain(); send.gain.value = ev ? .5 : .28; bus.connect(send); send.connect(room);
      const wait = ev ? ev[full ? 0 : 1](at) : TOUCH[name] ? TOUCH[name](at, who, note) : 0;
      if (!full || !text) return { len: wait + .5, voice: null };
      const [said, n] = babble(who, text, mood, at + wait, name === "tap" || name === "pet" ? .85 : 1);
      return { len: wait + said, voice: [wait, said, n] };
    }
    return { play, stop: hush, out };
  };
  window.PalSounds.syllables = syllables;
  window.PalSounds.names = ["ask", "done", "trouble", "party", "christmas", "newyear", "say", "tap", "tick", "pet", "send", "card", "close", "pin", "unpin"];
})();
