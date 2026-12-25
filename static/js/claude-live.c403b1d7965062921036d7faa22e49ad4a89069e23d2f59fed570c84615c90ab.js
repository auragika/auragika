"use strict";
/* Made-up sessions for the website, in the same shape the local server sends.
   Nothing here comes from a real session. */
function demoSource() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const DO = {
    run: ["Run the test suite", "Build the site", "Start the dev server", "Check the logs", "Install packages"],
    edit: ["Editing home.html", "Editing server.go", "Writing board_test.go", "Editing styles.css", "Writing README.md"],
    read: ["Reading main.go", "Reading package.json", "Reading routes.py", "Reading notes.md"],
    search: ["Searching for handleLogin", "Searching for TODO", "Searching for timezone"],
    web: ["Searching the web: css grid gaps", "Reading a web page", "Searching the web: go embed files"],
    tool: ["Stopping a background task", "calendar: list events", "design: export image"],
    think: ["Thinking"],
    agents: ["Subagent: review the changes"],
  };
  const FLOW = ["think", "read", "think", "search", "edit", "edit", "run", "think", "web", "edit", "tool", "agents", "run"];
  const HELPERS = ["Review the changes", "Check on a phone", "Look for old copies"];
  const start = Date.now();
  let next = 0;
  const make = (project, name, prompt, model, at, done, flow) => ({
    at, flow, left: 2 + Math.random() * 4,
    s: { id: `demo-${next++}`, name, project, dir: `~/code/${project}`, state: "working", activity: "think", now: "Thinking", since: start - at * 9000,
      prompt, promptAt: start - at * 9000, model, context: 24000 + done * 1900, done, agents: [], steps: [{ id: `p${next}`, kind: "prompt", label: prompt, start: start - at * 9000, end: start - at * 9000 }] },
  });
  const all = [
    make("bakery-site", "Order form for cakes", "add an order form with a pickup date", "claude-opus-5-6", 12, 34, 4),
    make("chess-engine", "Faster move search", "make the move search faster and prove it with a benchmark", "claude-opus-5-6", 30, 71, 6),
    make("weather-bot", "Rain alerts", "send me a message an hour before it rains", "claude-sonnet-5-6", 5, 9, 1),
    make("recipe-app", "Shopping list from recipes", "turn the recipes I pick into one shopping list", "claude-sonnet-5-6", 8, 19, 10),
    make("photo-sorter", "Find duplicate photos", "find duplicate photos and show them side by side", "claude-opus-5-6", 16, 45, 8),
    make("garden-log", "Watering reminders", "remind me which plants need water today", "claude-haiku-5-5", 3, 5, 2),
    make("notes-cli", "Search notes by tag", "let me search my notes by tag", "claude-sonnet-5-6", 20, 28, 11),
  ];
  const rest = (d, state, activity, now, age) => { Object.assign(d.s, { state, activity, now, since: Date.now() - age, agents: [] }); };
  const finish = (d) => {
    d.s.steps.push({ id: `w${next++}`, kind: "write", label: "Done. It works, the tests pass, and here is what changed.", start: Date.now(), end: Date.now() });
    rest(d, "idle", "idle", "Waiting for your next message", 0);
    d.left = 14 + Math.random() * 8;
  };
  finish(all[6]);
  rest(all[5], "needs", "wait", "permission prompt", 21000); all[5].left = 9;
  for (const [i, project] of ["budget-sheet", "band-website", "quiz-night", "old-blog", "map-tiles"].entries()) {
    const d = make(project, "Paused for now", "pick this up again next week", "claude-sonnet-5-6", 1, 12, 0);
    rest(d, "idle", "idle", "Waiting for your next message", (i + 2) * 86400000);
    d.left = Infinity;
    all.push(d);
  }

  function advance(d) {
    const s = d.s, now = Date.now(), last = s.steps.at(-1);
    if (last && !last.end) { last.end = now; s.done++; s.context += 1900; }
    if (s.state === "needs") { s.state = "working"; s.since = now; }
    else if (s.state === "idle") { // a new prompt
      Object.assign(s, { state: "working", since: now, promptAt: now, done: 0, context: 21000 });
      s.steps = [{ id: `p${next++}`, kind: "prompt", label: s.prompt, start: now, end: now }];
      d.flow = 0;
    } else if (s.done > 14 && Math.random() < 0.05) return finish(d);
    else if (Math.random() < 0.05) { rest(d, "needs", "wait", pick(["permission prompt", "input needed"]), 0); d.left = 9 + Math.random() * 5; return; }
    const kind = FLOW[d.flow++ % FLOW.length];
    s.activity = kind;
    s.now = pick(DO[kind]);
    s.agents = kind === "agents" ? HELPERS.slice(0, 2 + Math.round(Math.random())) : [];
    d.left = kind === "agents" ? 9 : 3 + Math.random() * 4;
    if (kind !== "think") s.steps = [...s.steps.slice(-20), { id: `t${next++}`, kind, label: s.now, start: now }];
  }

  const source = {};
  const send = () => source.onmessage({ data: JSON.stringify(all.map((d) => d.s)) });
  setTimeout(() => { source.onopen(); send(); }, 0);
  setInterval(() => {
    if (document.hidden) return;
    let changed = false;
    for (const d of all) if ((d.left -= 0.5) <= 0) { advance(d); changed = true; }
    if (changed) send();
  }, 500);
  return source;
}

"use strict";
/* The town: one canvas where every session is a robot. Its status decides where it walks
   and what it does there; its building gains a brick for each step it finishes. */
function createTown(root, onPick) {
  const W = 1400, H = 580, BASE = 325; // BASE is the ground line of the buildings
  const FLOOR = 6; // finished steps per storey
  const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d");
  const tip = root.querySelector("#tip");
  const bots = new Map(), plots = new Map();
  let bricks = [], bits = [], list = [];
  let t = 0, last = 0, still = false, visible = true, hover = null, scale = 1, night = true;
  const TAU = Math.PI * 2;
  const hsl = (h, s, l, a = 1) => `hsl(${h} ${s}% ${l}% / ${a})`;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const wave = (speed, phase = 0) => Math.sin(t * speed + phase);

  const STATIONS = { run: 340, read: 520, search: 700, web: 700, tool: 880, needs: 1045 };

  // ---------- Drawing helpers ----------
  const box = (x, y, w, h, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  const disc = (x, y, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.fill(); };
  const line = (pts, color, width) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  };
  const text = (s, x, y, color, weight = 600, size = 12) => {
    ctx.font = `${weight} ${size / Math.min(1, scale)}px Inter, ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.fillStyle = color; ctx.fillText(s, x, y);
  };
  const short = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

  // ---------- State ----------
  function update(sessions) {
    list = sessions;
    root.hidden = !sessions.length;
    const live = new Set(sessions.map((s) => s.id));
    for (const id of bots.keys()) if (!live.has(id)) bots.delete(id);
    for (const s of sessions) {
      let b = bots.get(s.id);
      const fresh = !b;
      if (fresh) bots.set(s.id, (b = { x: 0, y: 0, dir: 1, phase: Math.random() * 9, place: "", until: 0 }));
      const finished = !fresh && b.s.group === "working" && s.group === "idle";
      b.s = s;
      updatePlot(s, b, finished);
      if (fresh) b.isNew = true;
    }
    for (const [id] of plots) if (!live.has(id) || !hasPlot(bots.get(id).s)) plots.delete(id);
    assignPlaces();
    if (still) { settle(); draw(); }
  }

  // A session that was cleared or never used has nothing to build yet.
  const hasPlot = (s) => s.group === "working" || (s.group !== "asleep" && s.done > 0);

  function updatePlot(s, b, finished) {
    if (!hasPlot(s)) return;
    let p = plots.get(s.id);
    if (!p) {
      plots.set(s.id, (p = { slot: 0, x: 0, shown: 0, done: s.done, rising: true })); // rises from the ground at first
    }
    if (s.done < p.done) { p.shown = 0; p.rising = true; puff(p.x, BASE, 16); } // a new prompt starts a new building
    else if (s.done > p.done && !p.rising) {
      const n = Math.min(5, s.done - p.done);
      for (let i = 0; i < n; i++) bricks.push({ id: s.id, x: b.x, y: b.y - 40, sx: b.x, sy: b.y - 40, k: -i * 0.18, add: (s.done - p.done) / n, hue: s.hue });
    }
    p.done = s.done;
    p.s = s;
    if (finished) for (let i = 0; i < 60; i++) bits.push({ x: p.x, y: BASE - 110, vx: rnd(-130, 130), vy: rnd(-210, -40), g: 240, life: rnd(1.2, 2.4), size: rnd(2, 5), color: hsl(rnd(0, 360), 85, 65) });
  }

  // Where each robot should be. A robot finishes its walk and stays a moment before it
  // changes plans, so a burst of half-second tools doesn't make it run in circles.
  function assignPlaces() {
    const n = Math.max(1, plots.size);
    let next = 0;
    const gap = Math.min(165, 850 / n);
    for (const p of plots.values()) {
      p.slot = next++;
      p.gap = gap;
      p.w = gap * 0.5;
      p.goal = 675 + (p.slot - (n - 1) / 2) * gap + gap * 0.12;
      if (!p.x || still) p.x = p.goal;
    }
    const counts = {};
    const sleepers = list.filter((s) => s.group === "asleep").length;
    const cols = 4, rows = Math.max(1, Math.ceil(sleepers / cols)), rowGap = Math.min(48, 145 / rows);
    for (const s of list) {
      const b = bots.get(s.id);
      const want = s.group === "asleep" ? "camp" : s.group === "idle" ? "coffee" : s.group === "needs" ? "needs"
        : s.act in STATIONS ? s.act : "plot";
      if (want !== b.place && (t >= b.until || b.isNew || still)) { b.place = want; b.until = Infinity; b.act = s.act; }
      if (b.place === want) b.act = s.act;
      const key = b.place === "web" ? "search" : b.place;
      const i = (counts[key] = (counts[key] ?? -1) + 1);
      b.slot = i;
      if (key === "camp") [b.tx, b.ty] = [1178 + (i % cols) * 58, 424 + Math.floor(i / cols) * rowGap];
      else if (key === "coffee") [b.tx, b.ty] = [55 + (i % 3) * 74, 480 + (Math.floor(i / 3) % 3) * 34];
      else if (key === "plot") { const p = plots.get(s.id); [b.tx, b.ty] = p ? [p.goal - p.w / 2 - 15, BASE + 14] : [675, BASE + 14]; }
      else [b.tx, b.ty] = [STATIONS[key] + [0, -56, 56][i % 3] + (Math.floor(i / 3) % 2) * 28, 518 + Math.floor(i / 3) * 22];
      if (b.isNew) { b.x = b.tx; b.y = b.ty; b.isNew = false; b.until = t + 1; }
    }
  }

  function settle() {
    bricks = []; bits = [];
    for (const p of plots.values()) { p.shown = p.done; p.rising = false; p.x = p.goal; }
    for (const b of bots.values()) { b.x = b.tx; b.y = b.ty; b.walking = false; b.until = 0; }
  }

  const puff = (x, y, n) => { for (let i = 0; i < n; i++) bits.push({ x: x + rnd(-20, 20), y, vx: rnd(-40, 40), vy: rnd(-35, -5), g: 10, life: rnd(0.4, 0.9), size: rnd(3, 7), color: night ? "#3b4460" : "#cfc7b4", soft: true }); };

  function step(dt) {
    for (const [id, p] of plots) {
      p.x += (p.goal - p.x) * Math.min(1, dt * 4);
      if (p.rising) {
        p.shown = Math.min(p.done, p.shown + Math.max(6, p.done) * dt / 1.4);
        if (p.shown >= p.done) p.rising = false;
      }
      const b = bots.get(id);
      if (b.s.group === "working" && b.place === "plot" && !b.walking && b.act === "edit" && Math.random() < dt * 9)
        bits.push({ x: p.x - p.w / 2, y: BASE - 12, vx: rnd(-90, 10), vy: rnd(-90, -20), g: 260, life: 0.45, size: 2, color: "#fbbf24" });
    }
    for (const b of bots.values()) {
      const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy);
      b.walking = d > 2;
      if (b.walking) {
        const go = Math.min(d, dt * (d > 350 ? 260 : 150));
        b.x += (dx / d) * go; b.y += (dy / d) * go;
        if (Math.abs(dx) > 2) b.dir = Math.sign(dx);
        if (Math.random() < dt * 5) bits.push({ x: b.x, y: b.y, vx: rnd(-12, 12), vy: -10, g: 0, life: 0.4, size: 3, color: night ? "#3b4460" : "#cfc7b4", soft: true });
      } else {
        b.dir = 1;
        if (b.until === Infinity) b.until = t + 1.8;
      }
    }
    for (const k of bricks) {
      k.k += dt * 1.15;
      const p = plots.get(k.id);
      if (!p) { k.dead = true; continue; }
      const u = Math.max(0, Math.min(1, k.k)), top = BASE - height(p);
      k.x = k.sx + (p.x - k.sx) * u;
      k.y = k.sy + (top - k.sy) * u - Math.sin(u * Math.PI) * 90;
      if (k.k >= 1) { k.dead = true; p.shown = Math.min(p.done, p.shown + k.add); puff(p.x, top, 7); }
    }
    bricks = bricks.filter((k) => !k.dead);
    if (!bricks.length) for (const p of plots.values()) if (!p.rising) p.shown = p.done;
    for (const m of bits) { m.life -= dt; m.vy += m.g * dt; m.x += m.vx * dt; m.y += m.vy * dt; }
    bits = bits.filter((m) => m.life > 0);
  }

  // ---------- Scenery ----------
  const stars = Array.from({ length: 70 }, () => [rnd(0, W), rnd(0, 190), rnd(0.6, 1.7), rnd(0, 9)]);
  const clouds = Array.from({ length: 5 }, (_, i) => [i * 330 + rnd(0, 120), rnd(30, 120), rnd(0.7, 1.3), rnd(5, 11)]);

  function sky() {
    const g = ctx.createLinearGradient(0, 0, 0, 270);
    (night ? ["#0b1026", "#1b2450", "#3a3566"] : ["#8fd0f5", "#c4e8fb", "#fdf1d8"]).forEach((c, i) => g.addColorStop(i / 2, c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 275);
    if (night) {
      for (const [x, y, r, p] of stars) disc(x, y, r, `rgba(255,255,255,${0.45 + 0.4 * wave(1.6, p)})`);
      const s = (t * 0.11) % 1; // now and then a shooting star
      if (s < 0.07) line([[300 + s * 6000, 30 + s * 1400], [270 + s * 6000, 23 + s * 1400]], "rgba(255,255,255,.7)", 1.6);
      disc(1190, 74, 30, "#f3ecd2"); disc(1202, 66, 26, "#161d43");
    } else {
      ctx.save(); ctx.translate(1190, 78); ctx.rotate(t * 0.12);
      for (let i = 0; i < 10; i++) { ctx.rotate(TAU / 10); line([[42, 0], [54, 0]], "#fbbf24", 5); }
      ctx.restore(); disc(1190, 78, 32, "#fcd34d");
      for (let i = 0; i < 4; i++) {
        const x = (t * 38 + i * 26) % (W + 200) - 100, y = 105 + Math.abs(i - 1.5) * 13, f = wave(9, i) * 5;
        line([[x - 8, y - f], [x, y], [x + 8, y - f]], "#475569", 2);
      }
    }
    for (const [x0, y, s, v] of clouds) {
      const x = (x0 + t * v) % (W + 240) - 120, c = night ? "rgba(150,165,220,.16)" : "rgba(255,255,255,.85)";
      ctx.fillStyle = c; ctx.beginPath();
      for (const [dx, dy, r] of [[-30, 4, 16], [-8, -6, 23], [20, 0, 18], [40, 6, 12]]) { ctx.moveTo(x + dx * s + r * s, y + dy * s); ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU); }
      ctx.fill();
    }
    const hill = (y, amp, f, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, 340); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y + Math.sin(x * f) * amp + Math.sin(x * f * 2.3) * amp * 0.4); ctx.lineTo(W, 340); ctx.fill(); };
    hill(225, 24, 0.006, night ? "#232a55" : "#a9d6b4");
    hill(255, 15, 0.009, night ? "#1c2447" : "#86c497");
    const gr = ctx.createLinearGradient(0, 280, 0, H);
    gr.addColorStop(0, night ? "#1d2944" : "#b5dca0"); gr.addColorStop(1, night ? "#121a2e" : "#94c883");
    ctx.fillStyle = gr; ctx.fillRect(0, 285, W, H - 285);
    // the road, and a truck that brings bricks while anybody is working
    box(0, 368, 1125, 34, 0, night ? "#2a3048" : "#c9c4b8");
    for (let x = 14; x < 1110; x += 52) box(x, 384, 24, 3, 1, night ? "#4a5270" : "#f5f1e6");
    if (list.some((s) => s.group === "working")) truck((t * 75) % 1700 - 150);
  }

  function truck(x) {
    if (x > 1075) return;
    const y = 392 + wave(16) * 0.8;
    if (night) { const g = ctx.createLinearGradient(x + 66, 0, x + 170, 0); g.addColorStop(0, "rgba(253,230,138,.4)"); g.addColorStop(1, "rgba(253,230,138,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + 66, y - 14); ctx.lineTo(x + 170, y - 24); ctx.lineTo(x + 170, y + 6); ctx.fill(); }
    for (let i = 0; i < 6; i++) box(x + 4 + (i % 3) * 13, y - 27 - Math.floor(i / 3) * 8, 12, 7, 2, i % 2 ? "#e58a5b" : "#d9764a");
    box(x, y - 19, 44, 12, 3, "#64748b"); box(x + 44, y - 33, 24, 26, 6, "#f59e0b"); box(x + 54, y - 28, 11, 10, 3, "#dbeafe");
    for (const w of [11, 55]) { disc(x + w, y - 4, 7, "#111827"); disc(x + w + Math.cos(t * 12) * 3, y - 4 + Math.sin(t * 12) * 3, 1.6, "#9ca3af"); }
  }

  const height = (p) => {
    const floors = Math.floor(p.shown / FLOOR);
    return floors * Math.min(20, 130 / (Math.ceil(p.shown / FLOOR) || 1)) + 4;
  };

  function building(p) {
    const s = p.s, floors = Math.floor(p.shown / FLOOR), part = Math.floor(p.shown % FLOOR);
    const fh = Math.min(20, 130 / (Math.ceil(p.shown / FLOOR) || 1));
    const l = p.x - p.w / 2, r = p.x + p.w / 2, wall = hsl(s.hue, 42, night ? 42 : 62), edge = hsl(s.hue, 42, night ? 32 : 50);
    const working = s.group === "working";
    box(l - 6, BASE - 4, p.w + 12, 8, 3, night ? "#4b5573" : "#a8a294");
    let y = BASE - 4;
    for (let f = 0; f < floors; f++) {
      y -= fh;
      box(l, y, p.w, fh + 0.5, 1, wall);
      box(l, y + fh - 2, p.w, 2, 0, edge);
      const cols = Math.max(2, Math.floor(p.w / 17));
      if (fh > 6) for (let i = 0; i < cols; i++) {
        const lit = Math.sin(f * 7.3 + i * 3.1 + p.slot + Math.floor(t * 0.4 + i * 0.37 + f * 0.21)) > -0.2;
        box(l + (i + 0.5) * (p.w / cols) - 4, y + fh * 0.22, 8, fh * 0.48, 1.5, lit ? "#fde68a" : night ? "#1e293b" : "#e0f2fe");
      }
    }
    for (let i = 0; i < part; i++) box(l + i * (p.w / FLOOR) + 0.5, y - fh * 0.55, p.w / FLOOR - 1, fh * 0.55, 1.5, hsl(s.hue, 50, i % 2 ? 58 : 52));
    if (!working && p.shown >= 1) { // a finished building gets a roof and a flag
      if (part) y -= fh * 0.55;
      ctx.fillStyle = edge; ctx.beginPath(); ctx.moveTo(l - 5, y); ctx.lineTo(p.x, y - 15); ctx.lineTo(r + 5, y); ctx.fill();
      line([[p.x, y - 14], [p.x, y - 38]], night ? "#94a3b8" : "#64748b", 2);
      ctx.fillStyle = s.group === "needs" ? "#fbbf24" : "#4ade80"; ctx.beginPath(); ctx.moveTo(p.x, y - 38);
      ctx.quadraticCurveTo(p.x + 9, y - 42 + wave(5) * 3, p.x + 20, y - 34 + wave(5, 1) * 3); ctx.lineTo(p.x, y - 27); ctx.fill();
    }
    if (working) {
      const top = y - 48, mast = r + 9, c = "#f59e0b";
      for (let sy = BASE - 4; sy > y - 6; sy -= 22) line([[l - 5, sy], [l - 5, Math.max(y - 8, sy - 22)]], night ? "#64748b" : "#94a3b8", 1.6);
      line([[mast, BASE], [mast, top - 10]], c, 3.5);
      const reach = p.w * (0.62 + 0.3 * wave(0.9, p.slot)); // the jib turns towards and away from us
      line([[mast + 14, top], [mast - reach, top]], c, 3); line([[mast, top - 10], [mast - reach, top]], c, 1.2); box(mast + 8, top - 1, 9, 9, 2, "#475569");
      const hx = mast - reach + 5, drop = 20 + 9 * wave(1.4, p.slot);
      line([[hx, top], [hx + wave(2) * 2, top + drop]], night ? "#cbd5e1" : "#475569", 1.2); box(hx - 6 + wave(2) * 2, top + drop, 12, 7, 2, "#e58a5b");
      disc(mast, top - 12, 2.6, `rgba(248,113,113,${0.5 + 0.5 * wave(4)})`);
    }
    text(`${short(s.project, Math.max(5, Math.floor((p.gap * Math.min(1, scale)) / 6.4 - 5)))} · ${p.done}`, p.x, BASE + 25, night ? "#cbd5e1" : "#1f3a2a", 600, 11);
  }

  function stations() {
    const busy = (k) => [...bots.values()].some((b) => b.place === k && !b.walking);
    const ink = night ? "#aebbd6" : "#1f3a2a", wood = night ? "#6b4f3a" : "#a47551", dark = "#0d1220";
    // terminal
    for (let i = 0; i < 3; i++) {
      box(284 + i * 38, 424, 34, 52, 4, night ? "#3b4460" : "#64748b");
      for (let j = 0; j < 4; j++) { box(288 + i * 38, 429 + j * 11, 26, 8, 2, dark); for (let k = 0; k < 3; k++) disc(293 + i * 38 + k * 6, 433 + j * 11, 1.6, busy("run") && Math.sin(t * 9 + i * 5 + j * 3 + k * 7) > 0 ? "#4ade80" : "#334155"); }
    }
    text("Terminal", 340, 418, ink);
    // library
    box(466, 424, 108, 54, 4, wood);
    for (let j = 0; j < 2; j++) { box(470, 428 + j * 25, 100, 21, 2, night ? "#2b2119" : "#6f4d34"); for (let i = 0; i < 14; i++) { const h = 13 + ((i * 7 + j * 3) % 6); const up = busy("read") && Math.floor(t * 1.5) % 14 === i && j === 0 ? 5 : 0; box(472 + i * 7, 449 + j * 25 - h - up, 6, h, 1, hsl((i * 67 + j * 90) % 360, 50, 60)); } }
    text("Library", 520, 418, ink);
    // lookout: a dish that sweeps the sky
    line([[700, 476], [700, 446]], night ? "#94a3b8" : "#64748b", 6); line([[684, 477], [716, 477]], night ? "#94a3b8" : "#64748b", 6);
    ctx.save(); ctx.translate(700, 446); ctx.rotate(-0.5 + (busy("search") || busy("web") ? 0.6 * wave(1.1) : 0));
    ctx.fillStyle = night ? "#cbd5e1" : "#f8fafc"; ctx.beginPath(); ctx.arc(0, -10, 23, 0, Math.PI); ctx.fill(); line([[0, -8], [0, -28]], "#94a3b8", 2); disc(0, -29, 3, "#f87171");
    if (busy("search") || busy("web")) for (let i = 0; i < 3; i++) { const q = (t * 0.8 + i / 3) % 1; ctx.strokeStyle = `rgba(34,211,238,${1 - q})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -29, 7 + q * 34, -2.2, -0.94); ctx.stroke(); }
    ctx.restore(); text("Lookout", 764, 440, ink);
    // workbench with gears
    const spin = busy("tool") ? t * 1.6 : 0;
    box(828, 462, 104, 9, 3, wood); box(836, 470, 7, 18, 1, wood); box(917, 470, 7, 18, 1, wood);
    for (const [x, y, r, d] of [[858, 446, 14, 1], [882, 440, 10, -1.4], [902, 450, 9, 1.55]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(spin * d); for (let i = 0; i < 8; i++) { ctx.rotate(TAU / 8); box(r - 2, -2.5, 6, 5, 1, "#94a3b8"); } disc(0, 0, r, "#94a3b8"); disc(0, 0, r * 0.4, dark); ctx.restore();
    }
    text("Workbench", 880, 418, ink);
    // help desk
    const calls = busy("needs");
    box(1000, 456, 90, 28, 5, calls ? "#b45309" : night ? "#3b4460" : "#94a3b8"); box(996, 450, 98, 8, 3, calls ? "#fbbf24" : night ? "#56607f" : "#cbd5e1");
    ctx.save(); ctx.translate(1045, 436); ctx.rotate(calls ? 0.3 * wave(14) * Math.max(0, wave(2)) : 0); ctx.fillStyle = "#fcd34d"; ctx.beginPath(); ctx.arc(0, 4, 11, Math.PI, 0); ctx.lineTo(14, 10); ctx.lineTo(-14, 10); ctx.fill(); disc(0, 12, 3, "#b45309"); ctx.restore();
    text("Help desk", 1045, 418, ink);
    // coffee cart
    box(84, 420, 84, 32, 5, night ? "#7c5a43" : "#c08a63"); for (let i = 0; i < 6; i++) box(78 + i * 16, 398, 16, 12, 3, i % 2 ? "#f8fafc" : "#fb7185");
    line([[88, 410], [88, 422]], wood, 3); line([[164, 410], [164, 422]], wood, 3); disc(98, 454, 8, dark); disc(154, 454, 8, dark);
    for (let i = 0; i < 3; i++) { const q = (t * 0.45 + i / 3) % 1; disc(126 + Math.sin(q * 7 + i) * 4, 416 - q * 34, 2 + q * 4, `rgba(226,232,240,${0.4 * (1 - q)})`); }
    text("Coffee", 126, 440, "#fff");
    // camp
    for (const [x, c] of [[1192, "#0f766e"], [1338, "#7c3aed"]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 32, 350); ctx.lineTo(x, 302); ctx.lineTo(x + 32, 350); ctx.fill(); ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(x - 10, 350); ctx.lineTo(x, 320); ctx.lineTo(x + 10, 350); ctx.fill(); }
    const g = ctx.createRadialGradient(1265, 344, 4, 1265, 344, 120 + 8 * wave(7)); g.addColorStop(0, `rgba(251,146,60,${night ? 0.4 : 0.2})`); g.addColorStop(1, "rgba(251,146,60,0)"); ctx.fillStyle = g; ctx.fillRect(1130, 230, 270, 240);
    line([[1251, 353], [1279, 347]], "#6b4f3a", 6); line([[1251, 347], [1279, 353]], "#7c5a43", 6);
    for (const [w, h, c] of [[13, 34, "#f97316"], [9, 24, "#fbbf24"], [5, 14, "#fef3c7"]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(1265 - w, 346); ctx.quadraticCurveTo(1265 - w, 346 - h * 0.5, 1265 + wave(8, h) * 5, 346 - h - wave(11, w) * 4); ctx.quadraticCurveTo(1265 + w, 346 - h * 0.5, 1265 + w, 346); ctx.fill(); }
    for (let i = 0; i < 4; i++) { const q = (t * 0.5 + i / 4) % 1; disc(1265 + Math.sin(q * 6 + i * 2) * 12, 320 - q * 60, 1.6, `rgba(253,186,116,${1 - q})`); }
    text("Camp", 1265, 290, ink);
  }

  // ---------- Robots ----------
  function robot(b) {
    const s = b.s, p = b.phase, h = s.hue, skin = hsl(h, 60, 62), limb = hsl(h, 45, 42);
    const at = b.walking ? "walk" : b.place, asleep = at === "camp", needs = at === "needs";
    const hammer = at === "plot" && b.act === "edit", think = s.group === "working" && !b.walking && s.act === "think";
    const hop = needs ? Math.abs(wave(5, p)) * 9 : at === "walk" ? Math.abs(wave(11, p)) * 3 : 0;
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(0, 1, 16 - hop * 0.4, 4, 0, 0, TAU); ctx.fill();
    ctx.translate(0, -hop);
    if (b === hover) disc(0, -26, 34, hsl(h, 70, 65, 0.25));
    if (asleep) ctx.translate(0, 7);
    else { const a = at === "walk" ? wave(11, p) * 5 : 0; line([[-5, -9], [-5 + a, -2]], limb, 5); line([[5, -9], [5 - a, -2]], limb, 5); }
    box(-11, -27 + (asleep ? 1 : 0), 22, 19, 7, skin); disc(0, -18, 2.2, limb);
    // arms
    const swing = at === "walk" ? wave(11, p) * 6 : 0;
    if (needs) { line([[10, -23], [20, -34 + wave(9, p) * 4], [18 + wave(9, p) * 5, -46]], limb, 4.5); line([[-10, -23], [-15, -13]], limb, 4.5); }
    else if (hammer) {
      const a = -1.1 + Math.abs(wave(6.5, p)) * 1.5;
      line([[-10, -23], [-14, -13]], limb, 4.5);
      ctx.save(); ctx.translate(10, -22); ctx.rotate(a); line([[0, 0], [11, 0]], limb, 4.5); line([[11, 3], [11, -13]], "#a47551", 3); box(5, -19, 13, 7, 2, "#cbd5e1"); ctx.restore();
    } else if (["run", "tool"].includes(at)) { line([[-10, -23], [-13, -28 + wave(16, p) * 3]], limb, 4.5); line([[10, -23], [13, -28 - wave(16, p) * 3]], limb, 4.5); }
    else if (at === "read") { line([[-10, -22], [-6, -14]], limb, 4.5); line([[10, -22], [6, -14]], limb, 4.5); const f = Math.abs(wave(2.2, p)) * 9; box(-10, -20, 9.5, 12, 1.5, "#f8fafc"); box(0.5, -20, 9.5, 12, 1.5, "#f8fafc"); box(0.5, -20, f, 12, 1.5, "#cbd5e1"); }
    else if (at === "coffee") { const sip = Math.max(0, wave(0.9, p)) * 8; line([[-10, -23], [-14, -13]], limb, 4.5); line([[10, -23], [15, -16 - sip]], limb, 4.5); box(12, -23 - sip, 8, 8, 2, "#f8fafc"); }
    else { line([[-10, -23], [-14 - swing * 0.4, -13 + Math.abs(swing) * 0.3]], limb, 4.5); line([[10, -23], [14 - swing * 0.4, -13]], limb, 4.5); }
    // head
    ctx.save(); ctx.translate(0, -28); ctx.rotate(asleep ? 0.16 + wave(1, p) * 0.03 : think ? -0.1 + wave(1.2, p) * 0.06 : wave(1.3, p) * 0.04);
    line([[0, -21], [0, -28]], limb, 2.2); disc(0, -30, 3.2, needs ? "#fbbf24" : s.group === "working" ? `rgba(34,211,238,${0.65 + 0.35 * wave(6, p)})` : limb);
    box(-17, -22, 34, 23, 9, skin); box(-13, -18, 26, 15, 6, "#0d0f16");
    const look = b.walking ? b.dir * 3 : hammer ? 3 : wave(0.7, p) * 1.5, blink = Math.sin(t * 1.1 + p) > 0.985;
    if (asleep) { for (const x of [-6, 6]) { ctx.strokeStyle = "#eafcff"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, -11, 2.6, 0.2, Math.PI - 0.2); ctx.stroke(); } }
    else for (const x of [-5, 5]) box(x - 1.8 + look, blink ? -11 : -13.5, 3.6, blink ? 1.4 : 6, 1.8, "#eafcff");
    if (s.group === "working") { ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.arc(0, -21, 12, Math.PI, 0); ctx.fill(); box(-15, -22, 30, 3, 1.5, "#f59e0b"); } // hard hat
    ctx.restore();
    // above the head
    if (needs) { box(-9, -91 - wave(5, p) * 2, 18, 24, 7, "#fbbf24"); text("!", 0, -73 - wave(5, p) * 2, "#2a1a00", 800, 17); }
    if (think) for (let i = 0; i < 3; i++) disc(16 + i * 8, -58 - i * 8, (2 + i * 1.7) * (0.75 + 0.25 * wave(3.2, -i)), night ? "#67e8f9" : "#0e7490");
    if (asleep) for (let i = 0; i < 2; i++) { const q = (t * 0.28 + p + i / 2) % 1; ctx.globalAlpha = Math.sin(q * Math.PI); text("z", 16 + q * 9, -42 - q * 18, night ? "#cbd5e1" : "#1f3a2a", 700, 11 + i * 2); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  // Plots carry the project's name; away from them a robot needs its own label. Only the
  // front row gets one, or they'd overlap; hovering shows the rest.
  function label(b, crowd) {
    const s = b.s, needs = b.place === "needs";
    if (["camp", "plot"].includes(b.place) || b.walking || crowd[b.place] > 3) return;
    text(short(s.name, 14), b.x, b.y + 15 + (b.slot === 0 || b.place === "coffee" && b.slot === 2 ? 0 : 13), needs ? (night ? "#fcd34d" : "#7c2d12") : night ? "#e2e8f0" : "#14281c", 600, 11);
  }

  // Subagents: little robots that carry bricks from the road to the building.
  function helpers(b) {
    const p = plots.get(b.s.id);
    if (!p || b.s.group !== "working") return;
    for (let i = 0; i < Math.min(5, b.s.agents); i++) {
      const q = (t * 0.32 + i / Math.min(5, b.s.agents)) % 1, out = q < 0.5, u = out ? q * 2 : 2 - q * 2;
      const x = p.x + p.w * 0.45 - u * p.w * 0.7 + i * 3, y = BASE + 40 - u * 26 - Math.abs(wave(12, i)) * 3;
      box(x - 6, y - 14, 12, 11, 4, hsl(b.s.hue, 60, 68)); box(x - 4.5, y - 12, 9, 5, 2, "#0d0f16"); disc(x - 2, y - 9.5, 1, "#eafcff"); disc(x + 2, y - 9.5, 1, "#eafcff");
      if (out) box(x - 5, y - 21, 10, 6, 1.5, "#e58a5b");
    }
  }

  function draw() {
    night = document.documentElement.dataset.theme !== "light";
    const w = canvas.clientWidth, dpr = window.devicePixelRatio || 1;
    if (!w) return;
    const pw = Math.round(w * dpr), ph = Math.round((w * H / W) * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    scale = w / W;
    ctx.setTransform(pw / W, 0, 0, pw / W, 0, 0);
    sky();
    for (const p of plots.values()) building(p);
    stations();
    for (const b of [...bots.values()].sort((a, c) => a.y - c.y)) { helpers(b); robot(b); }
    const crowd = {};
    for (const b of bots.values()) crowd[b.place] = (crowd[b.place] || 0) + 1;
    for (const b of bots.values()) label(b, crowd);
    for (const k of bricks) if (k.k > 0) { ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.k * 7); box(-7, -4, 14, 8, 2, hsl(k.hue, 60, 62)); ctx.restore(); }
    for (const m of bits) { ctx.globalAlpha = Math.min(1, m.life * 2) * (m.soft ? 0.5 : 1); m.soft ? disc(m.x, m.y, m.size, m.color) : box(m.x, m.y, m.size, m.size, 1, m.color); }
    ctx.globalAlpha = 1;
    placeTip();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (still || !visible || root.hidden || now - last < 30) return; // about 30 frames a second is enough
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now; t += dt;
    assignPlaces(); step(dt); draw();
  }

  // ---------- Pointer ----------
  function find(e) {
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
    const near = [...bots.values()].filter((b) => Math.abs(b.x - x) < 22 && y < b.y + 6 && y > b.y - 64).sort((a, c) => c.y - a.y)[0];
    if (near) return near;
    for (const [id, p] of plots) if (Math.abs(p.x - x) < p.w / 2 + 8 && y < BASE + 28 && y > BASE - height(p) - 20) return bots.get(id);
    return null;
  }
  function placeTip() {
    if (hover && bots.get(hover.s.id) !== hover) hover = null;
    tip.hidden = !hover;
    if (!hover) return;
    tip.firstElementChild.textContent = `${hover.s.project}: ${hover.s.name}`;
    tip.lastElementChild.textContent = hover.s.now;
    const top = (hover.y - 70) * scale, half = tip.offsetWidth / 2 + 6;
    tip.style.left = Math.max(half, Math.min(canvas.clientWidth - half, hover.x * scale)) + "px";
    tip.style.top = Math.max(tip.offsetHeight + 6, top) + "px";
  }
  canvas.addEventListener("pointermove", (e) => { hover = find(e); canvas.style.cursor = hover ? "pointer" : ""; if (still) draw(); });
  canvas.addEventListener("pointerleave", () => { hover = null; placeTip(); if (still) draw(); });
  canvas.addEventListener("click", (e) => { const b = find(e); if (b) onPick(b.s.id); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  new ResizeObserver(() => { if (still) draw(); }).observe(root);
  new MutationObserver(() => { if (still) draw(); }).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  requestAnimationFrame(frame);

  return { update, setStill(v) { still = v; if (v) { assignPlaces(); settle(); draw(); } }, debug: { bots, plots } };
}

"use strict";
const $ = (s, root = document) => root.querySelector(s);
const ASLEEP_AFTER = 60 * 60 * 1000;
const GROUPS = ["needs", "working", "idle", "asleep"];
const HUES = [190, 328, 215, 168, 272, 300, 245, 350, 230];
const hues = new Map(); // project -> hue
const cards = new Map(); // session id -> card element
let sessions = [];
let openId = null;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };
// A project keeps its colour. Two projects share one only when every colour is taken.
function hue(project) {
  if (!hues.has(project)) {
    const first = [...project].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length;
    const order = HUES.map((_, i) => HUES[(first + i) % HUES.length]);
    const used = [...hues.values()];
    hues.set(project, order.find((h) => !used.includes(h)) ?? order[0]);
  }
  return hues.get(project);
}

function ago(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return `${Math.floor(s / 86400)}d`;
}
const groupOf = (s) => s.state === "idle" && Date.now() - s.since > ASLEEP_AFTER ? "asleep" : s.state;

// One robot at a desk. CSS shows the props that match data-act on the card.
const BOT = `
<svg class="scene" viewBox="0 0 240 132" aria-hidden="true">
  <ellipse class="shade" cx="120" cy="124" rx="104" ry="5"/>
  <g class="bot">
    <g class="head">
      <path class="stem" d="M76 30V18"/><circle class="bulb" cx="76" cy="15" r="4.5"/>
      <rect class="skin" x="46" y="30" width="60" height="44" rx="16"/>
      <rect class="face" x="53" y="38" width="46" height="28" rx="11"/>
      <g class="eyes"><rect x="63" y="46" width="7" height="11" rx="3.5"/><rect x="82" y="46" width="7" height="11" rx="3.5"/></g>
      <path class="lids" d="M62 52q4 4 8 0M82 52q4 4 8 0"/>
    </g>
    <rect class="skin" x="54" y="77" width="44" height="36" rx="13"/>
    <circle class="heart" cx="76" cy="92" r="4"/>
    <path class="arm arm-l" d="M57 86q-10 12 2 22"/>
    <path class="arm arm-r" d="M95 86q16 4 18 20"/>
    <path class="arm arm-up" d="M95 86q18-6 17-30"/>
  </g>
  <g class="p p-zzz"><text x="112" y="44">z</text><text x="122" y="32">z</text><text x="134" y="18">z</text></g>
  <g class="p p-think"><circle cx="112" cy="30" r="3"/><circle cx="121" cy="22" r="4.5"/><circle cx="134" cy="13" r="6.5"/></g>
  <g class="p p-say"><path d="M112 14h38a7 7 0 0 1 7 7v10a7 7 0 0 1-7 7h-30l-10 8 2-10a7 7 0 0 1-5-6v-9a7 7 0 0 1 5-7z"/><circle cx="122" cy="26" r="2.6"/><circle cx="132" cy="26" r="2.6"/><circle cx="142" cy="26" r="2.6"/></g>
  <g class="monitor">
    <path class="stand" d="M184 100v14M172 114h24"/>
    <rect class="bezel" x="142" y="48" width="84" height="54" rx="8"/>
    <svg x="147" y="53" width="74" height="44" viewBox="0 0 74 44">
      <rect class="glass" width="74" height="44" rx="4"/>
      <g class="p p-run"><path d="M6 8h30M6 16h46M6 24h22M6 32h52M6 40h34M6 48h30M6 56h46M6 64h22M6 72h52M6 80h34"/></g>
      <g class="p p-edit"><path style="--w:40" d="M8 9h40"/><path style="--w:54" d="M14 18h54"/><path style="--w:30" d="M14 27h30"/><path style="--w:44" d="M8 36h44"/></g>
      <g class="p p-read"><path d="M8 9h58M8 18h50M8 27h56M8 36h38"/><rect class="scan" x="4" y="4" width="66" height="10" rx="3"/></g>
      <g class="p p-search"><path d="M8 9h24M8 18h40M8 27h30M8 36h44"/><g class="lens"><circle cx="26" cy="18" r="9"/><path d="M33 25l7 7"/></g></g>
      <g class="p p-web"><circle cx="37" cy="22" r="15"/><path d="M22 22h30M37 7v30"/><ellipse class="spin" cx="37" cy="22" rx="8" ry="15"/></g>
      <g class="p p-tool"><rect x="12" y="15" width="14" height="14" rx="4"/><rect x="30" y="15" width="14" height="14" rx="4"/><rect x="48" y="15" width="14" height="14" rx="4"/></g>
      <g class="p p-alert"><path d="M37 10v15"/><circle cx="37" cy="33" r="1.6"/></g>
      <g class="p p-done"><path d="M26 23l8 8 15-18"/></g>
    </svg>
  </g>
  <g class="p p-agents"><g><rect x="110" y="102" width="16" height="14" rx="5"/><path d="M115 109h.1M121 109h.1"/></g><g><rect x="128" y="102" width="16" height="14" rx="5"/><path d="M133 109h.1M139 109h.1"/></g><g><rect x="146" y="102" width="16" height="14" rx="5"/><path d="M151 109h.1M157 109h.1"/></g></g>
  <path class="desk" d="M14 117h212"/>
</svg>`;

function makeCard(s) {
  const c = el("button", "desk-card");
  c.type = "button";
  c.dataset.id = s.id;
  c.style.setProperty("--h", hue(s.project));
  c.style.viewTransitionName = "s-" + s.id;
  c.innerHTML = BOT; // constant markup; all session text goes in through textContent
  const body = el("span", "body");
  const top = el("span", "top");
  top.append(el("span", "project"), el("span", "clock mono"));
  body.append(top, el("span", "name"), el("span", "now"), el("span", "ask"), el("span", "trail"));
  c.append(body);
  c.addEventListener("click", () => openDrawer(s.id));
  return c;
}

const STATE_WORD = { needs: "Needs you", working: "Working", idle: "Finished", asleep: "Asleep" };

function nowLine(s) {
  if (s.state === "needs") {
    const pending = s.steps.findLast((x) => !x.end);
    const what = s.now.charAt(0).toUpperCase() + s.now.slice(1);
    return pending ? `${what}: ${pending.label}` : what;
  }
  if (s.state === "idle") {
    const said = s.steps.findLast((x) => x.kind === "write");
    return said ? said.label : "Waiting for your first message";
  }
  return s.now;
}

function patchCard(c, s, group) {
  c.dataset.group = group;
  c.dataset.act = group === "asleep" ? "sleep" : s.agents.length ? "agents" : s.activity;
  // Asleep tiles are small, so show only the robot and not the desk around it.
  $(".scene", c).setAttribute("viewBox", group === "asleep" ? "34 4 112 116" : "0 0 240 132");
  setText($(".project", c), s.project);
  setText($(".name", c), s.name || s.project);
  setText($(".now", c), s.agents.length ? `${s.agents.length} subagent${s.agents.length > 1 ? "s" : ""}: ${s.agents.join(", ")}` : nowLine(s));
  setText($(".ask", c), s.prompt ? `You asked: ${s.prompt}` : "No message yet");
  const trail = $(".trail", c);
  const done = s.steps.filter((x) => x.end && x.kind !== "prompt" && x.kind !== "write").slice(-3).reverse();
  const key = done.map((x) => x.id).join();
  if (trail.dataset.key !== key) {
    const old = new Set((trail.dataset.key || "").split(","));
    trail.dataset.key = key;
    trail.replaceChildren(...done.map((x) => {
      const n = el("span", x.error ? "failed" : "", (x.error ? "Failed: " : "") + x.label);
      if (!old.has(x.id)) n.classList.add("fresh");
      return n;
    }));
  }
}

function layout() {
  for (const g of GROUPS) {
    const section = $(`[data-group="${g}"]`);
    const list = sessions.filter((s) => groupOf(s) === g);
    if (g !== "working") list.sort((a, b) => b.since - a.since);
    section.hidden = !list.length;
    setText($(".n", section), String(list.length));
    const floor = $(".floor", section);
    list.forEach((s, i) => {
      const c = cards.get(s.id);
      patchCard(c, s, g);
      if (floor.children[i] !== c) floor.insertBefore(c, floor.children[i] || null);
    });
  }
  const count = (g) => sessions.filter((s) => groupOf(s) === g).length;
  const needs = count("needs"), working = count("working");
  setText($("#headline"), !sessions.length ? "All quiet"
    : needs ? `${needs} session${needs > 1 ? "s need" : " needs"} you, ${working} working`
    : working ? `${working} of ${sessions.length} sessions working` : `${sessions.length} sessions open, none working`);
  document.title = needs ? `(${needs}) needs you · Claude Live` : working ? `${working} working · Claude Live` : "Claude Live";
  $("#empty").hidden = sessions.length > 0;
  town.update(sessions.map((s) => {
    const group = groupOf(s);
    return { id: s.id, project: s.project, name: s.name || s.project, hue: hue(s.project), group, now: `${STATE_WORD[group]}: ${s.agents.length ? s.agents.join(", ") : nowLine(s)}`,
      act: group === "working" && s.agents.length ? "agents" : s.activity, agents: s.agents.length, done: s.done };
  }));
  tick();
  if (openId) drawDrawer();
}

let lastPlaces = "";
function update() {
  const live = new Set(sessions.map((s) => s.id));
  const apply = () => {
    for (const [id, c] of cards) if (!live.has(id)) { c.remove(); cards.delete(id); }
    for (const s of sessions) if (!cards.has(s.id)) cards.set(s.id, makeCard(s));
    layout();
  };
  // Glide cards only when one changes group, appears or leaves.
  const places = sessions.map((s) => s.id + groupOf(s)).join();
  const moved = lastPlaces && places !== lastPlaces;
  lastPlaces = places;
  const still = document.documentElement.classList.contains("still");
  if (moved && !still && !document.hidden && !openId && document.startViewTransition) {
    const t = document.startViewTransition(apply);
    t.ready.catch(() => {}); // a newer update may skip the animation; the change still applies
    t.finished.catch(() => {});
  } else apply();
}

function tick() {
  const now = Date.now();
  for (const s of sessions) {
    const c = cards.get(s.id);
    if (c) setText($(".clock", c), ago(now - s.since) + (s.state === "idle" ? " ago" : ""));
  }
  if (openId) for (const n of document.querySelectorAll("#d-steps [data-running]")) setText(n, ago(now - n.dataset.running));
}

const town = createTown($("#town"), openDrawer);
const drawer = $("#drawer");
let drawn = "";
function openDrawer(id) {
  openId = id;
  drawn = "";
  drawDrawer();
  drawer.showModal();
  drawer.scrollTop = 0;
}
function drawDrawer() {
  const s = sessions.find((x) => x.id === openId);
  if (!s) return drawer.close();
  const key = JSON.stringify(s);
  if (key === drawn) return;
  drawn = key;
  drawer.style.setProperty("--h", hue(s.project));
  setText($("#d-project"), s.project);
  setText($("#d-name"), s.name || s.project);
  const facts = [
    ["Status", STATE_WORD[groupOf(s)] + (s.state === "idle" ? "" : `: ${nowLine(s)}`)],
    ["You asked", s.prompt || "No message yet"],
    ["Folder", s.dir],
    ["Model", s.model || "Not used yet"],
    ["Context", s.context ? `${Math.round(s.context / 1000)}k tokens` : "Empty"],
  ];
  if (s.agents.length) facts.push(["Subagents", s.agents.join(", ")]);
  $("#d-facts").replaceChildren(...facts.flatMap(([k, v]) => [el("dt", "", k), el("dd", "", v)]));
  $("#d-steps").replaceChildren(...s.steps.toReversed().map((x) => {
    const li = el("li", x.error ? "failed" : x.end ? "" : "running");
    const time = el("span", "mono when");
    if (x.end) {
      const took = x.end - x.start;
      time.textContent = new Date(x.start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + (took >= 1000 ? ` · ${ago(took)}` : "");
    } else {
      time.dataset.running = x.start;
      time.textContent = ago(Date.now() - x.start);
    }
    const who = x.kind === "prompt" ? "You: " : x.kind === "write" && x.end ? "Claude: " : x.error ? "Failed: " : "";
    li.append(time, el("span", "what", who + x.label));
    if (x.detail && x.detail !== x.label) li.append(el("code", "", x.detail));
    return li;
  }));
}
drawer.addEventListener("close", () => {
  const c = cards.get(openId);
  openId = null;
  if (c) c.focus({ preventScroll: true });
});
drawer.addEventListener("click", (e) => { if (e.target === drawer) drawer.close(); });
$("#d-close").addEventListener("click", () => drawer.close());

$("#theme").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("claude_live_theme", next);
});

const calm = matchMedia("(prefers-reduced-motion: reduce)");
let paused = localStorage.getItem("claude_live_paused");
function setMotion() {
  const still = paused ? paused === "yes" : calm.matches;
  document.documentElement.classList.toggle("still", still);
  setText($("#motion"), still ? "Play motion" : "Pause motion");
  town.setStill(still);
}
$("#motion").addEventListener("click", () => {
  paused = document.documentElement.classList.contains("still") ? "no" : "yes";
  localStorage.setItem("claude_live_paused", paused);
  setMotion();
});
calm.addEventListener("change", setMotion);
setMotion();

function setLink(ok) {
  const n = $("#link");
  n.className = "pill " + (ok ? "pill-accent live" : "pill-bad");
  setText(n, ok ? "Live" : "Disconnected");
  $("#lost").hidden = ok;
}
// The website version (site/) supplies made-up sessions instead of the local server.
const source = typeof demoSource === "function" ? demoSource() : new EventSource("events");
source.onopen = () => setLink(true);
source.onerror = () => setLink(false);
source.onmessage = (e) => { sessions = JSON.parse(e.data); update(); };

setInterval(() => {
  const places = sessions.map((s) => s.id + groupOf(s)).join();
  if (places !== lastPlaces) update(); else tick();
}, 1000);
