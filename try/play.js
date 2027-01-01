// The wall of the try-it page. Every call hangs at its true pitch; it only ever moves sideways.
"use strict";
const $ = s => document.querySelector(s), CALLS = TRY.calls, BATS = TRY.bats, YOURS = 10;
const calm = matchMedia("(prefers-reduced-motion: reduce)"), narrow = matchMedia("(max-width: 680px)"), touch = matchMedia("(hover: none)").matches;
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const SHORT = { "Rhinolophus affinis": "Horse\u00adshoe", "Hipposideros griffini": "Griffin's", "Hipposideros gentilis": "Ander\u00adsen's", "Scotophilus kuhlii": "House bat", "Myotis horsfieldii": "Hors\u00adfield's" };   // for the narrow columns of a phone
const nameOf = latin => BATS.find(b => b.latin === latin).name, many = (n, one, more) => n === 1 ? one : more;
// phase: hang (the visitor names ten), pile (the others wait), sorting (they are on their way), sorted. hung: call -> { bat, by: "you" | "program" }
const G = { phase: "hang", round: 0, asked: [], rest: [], hung: new Map(), shown: null, rows: null, sound: null };

// ---------- the numbers the program learns from ----------
const ready = fetch("try/calls.bin").then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => {
  const v = new Int16Array(b), w = v.length / CALLS.length;
  G.rows = CALLS.map((_, i) => [...Array.from(v.subarray(i * w, i * w + w), x => x * TRY.scale), ...TRY.measures[i], ...TRY.measures[i], ...TRY.measures[i]]);
});
ready.catch(() => { });

// ---------- the wall ----------
const tick = (k, head) => `<i style="top:calc(${head} + var(--h) * ${1 - k / TRY.top})">${k}</i>`;
function build() {
  $(".axis.a .ticks").innerHTML = [140, 120, 100, 80, 60, 40, 20].map(k => tick(k, "var(--head)")).join("");
  $(".axis.b").innerHTML = [120, 80, 40].map(k => tick(k, "var(--head)")).join("");
  $("#wall").insertAdjacentHTML("beforeend", BATS.map((b, k) => `<div class="col" data-bat="${k}"><div class="name"><kbd>${k + 1}</kbd><span class="long">${b.name}</span><span class="short" aria-hidden="true">${SHORT[b.latin]}</span><em>${b.latin}</em></div>
    <div class="hang lines"><img class="ghost" alt=""></div><div class="foot2"></div><button class="pick" aria-label="Hang this call with ${b.name}, whose example is at about ${Math.round(CALLS.find(c => c.example && c.bat === b.latin).khz)} kilohertz"></button></div>`).join(""));
  $("#ids").textContent = CALLS.map(c => c.id).sort().join(", ");
}
const column = bat => $(`.col[data-bat="${BATS.findIndex(b => b.latin === bat)}"]`);
const tile = i => { const e = document.createElement(G.phase === "sorted" ? "button" : "span"); e.className = "tile"; e.dataset.call = i; e.innerHTML = `<img src="try/${i}.webp" alt="" draggable="false">`; return e; };

function start() {
  const open = CALLS.map((_, i) => i).filter(i => !CALLS[i].example);
  const two = mix(BATS.flatMap(b => mix(open.filter(i => CALLS[i].bat === b.latin)).slice(0, 2)));
  const easy = two.findIndex(i => CALLS[i].khz > 70); two.unshift(...two.splice(easy, 1));   // not one of the two that call at the same height
  Object.assign(G, { phase: "hang", asked: two, rest: mix(open.filter(i => !two.includes(i))), hung: new Map(), shown: null, round: G.round + 1 });
  quiet(); draw();
}

/** Puts every call where it belongs on the wall. Those that have moved slide there from where they were. Gives the milliseconds until the last one hangs. */
function draw() {
  const on = e => { const r = e.getBoundingClientRect(), w = $("#wall").getBoundingClientRect(); return { left: r.left - w.left, top: r.top - w.top, width: r.width, height: r.height }; };   // on the wall, wherever the page has moved it
  const was = new Map([...document.querySelectorAll(".tile")].map(e => [+e.dataset.call, on(e)])), sheet = on($("#sheet"));
  document.querySelectorAll(".tile, .hang .rule").forEach(e => e.remove());
  const t = parseFloat(getComputedStyle($(".try")).getPropertyValue("--tile")), order = [];
  BATS.forEach(b => {
    const col = column(b.latin), hang = col.querySelector(".hang"), here = [...G.hung].filter(([, h]) => h.bat === b.latin), ex = CALLS.findIndex(c => c.example && c.bat === b.latin), W = hang.clientWidth;
    const first = tile(ex); first.classList.add("example"); first.style.left = "4px"; hang.append(first);
    hang.insertAdjacentHTML("beforeend", `<span class="rule" style="left:${t + 7}px"></span>`);
    const from = t + 10, step = Math.min(t, here.length > 1 ? (W - from - t - 2) / (here.length - 1) : t);
    here.forEach(([i, h], n) => {
      const e = tile(i), wrong = G.phase === "sorted" && h.bat !== CALLS[i].bat; if (wrong) e.style.setProperty("--pic", `url("try/${i}.webp")`); e.style.left = `${from + n * step}px`; e.classList.toggle("you", h.by === "you"); e.classList.toggle("wrong", wrong); e.classList.toggle("picked", i === G.shown);
      if (e.tagName === "BUTTON") e.setAttribute("aria-label", `${nameOf(CALLS[i].bat)}, ${Math.round(CALLS[i].khz)} kilohertz, hung ${wrong ? "in the wrong place " : ""}by ${h.by === "you" ? "you" : "the program"}. Listen to it`);
      hang.append(e); order.push([e, i]);
    });
    col.querySelector(".ghost").style.left = `${Math.max(from, Math.min(from + here.length * step, W - t - 2))}px`;
    col.querySelector(".foot2").textContent = here.length ? `${here.length} ${many(here.length, "call", "calls")}` : "";
    col.querySelector(".pick").hidden = G.phase !== "hang"; col.classList.toggle("open", G.phase === "hang");
  });
  if (G.phase === "pile") G.rest.forEach((i, n) => { const e = tile(i); e.style.left = `${6 + n * (sheet.width - 12 - t) / (G.rest.length - 1)}px`; $("#sheet").append(e); });
  words();
  if (calm.matches) return 0;
  let wait = 0, last = 0;
  for (const [e, i] of G.phase === "sorting" ? order.sort((a, b) => G.rest.indexOf(a[1]) - G.rest.indexOf(b[1])) : order) {
    const now = on(e), then = was.get(i) || { left: sheet.left + sheet.width / 2 - t / 2, top: sheet.top, height: sheet.height }, dx = then.left - now.left, dy = then.top - now.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    const far = then.height && now.height ? then.height / now.height : 1;
    e.animate([{ transform: `translate(${dx}px, ${dy}px) scaleY(${far})`, transformOrigin: "top" }, { transform: "none", transformOrigin: "top" }], { duration: 520, delay: wait, easing: "cubic-bezier(.3, .75, .25, 1)", fill: "backwards" });
    last = wait + 520; if (G.phase === "sorting") wait += 55;   // one after the other
  }
  return last;
}

// ---------- what stands beside it ----------
function words() {
  const say = (text, small = "") => { $("#text").innerHTML = text + (small ? `<small>${small}</small>` : ""); }, go = (text, f) => { $("#go").hidden = !text; $("#go").textContent = text || ""; $("#go").onclick = f || null; };
  const done = G.hung.size, last = [...G.hung].at(-1), hanging = G.phase === "hang";
  $("#back").hidden = !done || G.phase === "sorted" || G.phase === "sorting"; $("#again").hidden = G.phase !== "sorted";
  if (hanging) {
    G.shown = G.asked[done]; show(G.shown); for (const i of G.asked.slice(done + 1, done + 3)) new Image().src = `try/${i}_row.webp`;   // the next two are on their way already
    $("#title").textContent = "Which bat calls like this?";
    score(`${done} of ${YOURS}`, "calls hung by you"); go();
    say(last ? `Hung with ${nameOf(last[1].bat)}. And this one?` : `Look at the height and the shape, then ${touch ? "tap" : "click"} the column where it belongs.`, last ? "" : "The first call in each column is the example." + (touch ? "" : " Keys 1 to 5 work too, and the space bar plays the sound."));
  } else if (G.phase === "pile") {
    const kinds = new Set([...G.hung.values()].map(h => h.bat)).size; show(null); $("#title").textContent = `${G.rest.length} calls nobody has named`;
    score(`${YOURS} of ${YOURS}`, "calls hung by you");
    if (kinds < 2) { say("All ten hang in one column, so there is nothing to tell apart.", "Take some back and try again."); go(); }
    else { say("Your ten hang. The program now learns from them, and from nothing else."); go(`Let it sort the other ${G.rest.length}`, sort); seen($("#go")); }
  } else if (G.phase === "sorting") {
    const you = [...G.hung.values()].filter(h => h.by === "you").length; show(null); $("#title").textContent = "On their way"; go();
    score(String(G.hung.size - you), "calls for the program"); say(`It compares every call with the ${you} you have named.`);
  } else {
    const by = [...G.hung].filter(([, h]) => h.by === "program"), you = [...G.hung].filter(([, h]) => h.by === "you"), off = ([i, h]) => h.bat !== CALLS[i].bat, bad = by.filter(off), mine = you.filter(off), never = BATS.filter(b => !you.some(([, h]) => h.bat === b.latin));
    score(`${by.length - bad.length} of ${by.length}`, "hung right by the program");
    const own = mine.length ? ` You hung ${mine.length} of yours in another column than Neil Furey, who recorded them, and it has learned that too.` : "", gap = never.length ? ` It never hangs anything with ${never.map(b => b.name).join(" or ")}, because you have not named one.` : "";
    say(bad.length ? `From your ${you.length} answers it hung ${by.length - bad.length} of ${by.length} right. The ${many(bad.length, "orange one hangs", `${bad.length} orange ones hang`)} in the wrong column.` : `From your ${you.length} answers it hung all ${by.length} right.`, (own + gap + (bad.length + mine.length || you.length > YOURS ? "" : " That happens about one time in three.")).trim() || (finger() ? "Tap a column to go through its calls." : "Click any call to see and hear it."));
    const next = [...mine, ...bad][0];
    go(next ? "Put one right and let it learn again" : "", () => { G.hung.delete(next[0]); G.hung.set(next[0], { bat: CALLS[next[0]].bat, by: "you" }); G.shown = next[0]; sort(); });
    G.shown ??= next ? next[0] : by[0][0]; show(G.shown); seen($("#go"));
  }
}
const seen = e => { if (!e.hidden) e.scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" }); };   // on a small phone the big button would lie below the edge
const score = (n, what) => { $("#count").textContent = n; $("#what").textContent = what; };

function show(i) {
  quiet(); const c = CALLS[i], none = i === null || i === undefined;
  $("#row").hidden = $("#play").hidden = none; if (none) return;
  const row = $("#row"); row.onload = row.onerror = () => { row.style.visibility = ""; }; row.src = `try/${i}_row.webp`; row.style.visibility = row.complete ? "" : "hidden";   // with a slow connection the picture before would stay, under the new question
  row.alt = `The call, at about ${Math.round(c.khz)} kilohertz`;
  document.querySelectorAll(".ghost").forEach(g => { g.src = `try/${i}.webp`; });
  if (G.phase === "sorted") { const h = G.hung.get(i); const wrong = h && h.bat !== c.bat, name = b => wrong && narrow.matches ? SHORT[b].replace("\u00ad", "") : nameOf(b); $("#title").textContent = name(c.bat) + (wrong ? `, hung with ${name(h.bat)}` : ""); }
  document.querySelectorAll(".tile").forEach(e => e.classList.toggle("picked", +e.dataset.call === i));
}

function hang(k) {
  if (G.phase !== "hang") return;
  G.hung.set(G.shown, { bat: BATS[k].latin, by: "you" });
  if (G.hung.size === YOURS) G.phase = "pile";
  draw();
}
function back() {
  if (!G.hung.size || G.phase === "sorted" || G.phase === "sorting") return;
  G.hung.delete([...G.hung.keys()].at(-1)); G.phase = "hang"; draw();
}
async function sort() {
  const round = G.round, hung = G.hung.size;
  $("#go").disabled = true; if (!G.rows) $("#text").textContent = "One moment, the numbers of the calls are still on their way.";
  try { await ready; } catch (e) { $("#text").textContent = "The numbers of the calls did not load. Please check your connection and reload the page."; $("#go").disabled = false; return; }
  $("#go").disabled = false;
  if (G.round !== round || G.hung.size !== hung || G.phase === "sorting") return;   // the visitor has gone on while it loaded
  const named = new Map([...G.hung].filter(([, h]) => h.by === "you").map(([i, h]) => [i, h.bat])), ask = [...G.asked, ...G.rest].filter(i => !named.has(i));
  if (G.phase === "pile") G.shown = null;   // then the first one in the wrong place is shown
  for (const [i, chance] of learn(G.rows, named, ask)) { G.hung.delete(i); G.hung.set(i, { bat: Object.keys(chance).reduce((a, b) => chance[b] > chance[a] ? b : a), by: "program" }); }
  G.phase = "sorting";
  await new Promise(r => setTimeout(r, draw() + (calm.matches ? 0 : 450)));   // first they all hang, then the wrong ones light up
  if (G.round === round) { G.phase = "sorted"; draw(); }
}

// ---------- sound: starts quietly, one at a time, and the same button stops it ----------
const PLAY = "M7 4.5v15l12.5-7.5z", STOP = "M6 6h12v12H6z";
function quiet() { if (G.sound) { G.sound.pause(); G.sound = null; } $("#sign").setAttribute("d", PLAY); $("#play").setAttribute("aria-label", `Play this call, ${TRY.slower} times slower`); $("#head").style.opacity = 0; }
function play() {
  if (G.sound) return quiet();
  if (G.shown === null || $("#play").hidden) return;
  const a = G.sound = new Audio(`try/${G.shown}.mp3`), over = () => { if (G.sound === a) quiet(); };   // not the next one, when this one is cut off while it loads
  a.onended = a.onerror = over;
  $("#sign").setAttribute("d", STOP); $("#play").setAttribute("aria-label", "Stop");
  a.play().catch(over);
  (function follow() { if (G.sound !== a) return; const d = TRY.row * TRY.slower; $("#head").style.opacity = a.currentTime > 0 ? 1 : 0; $("#head").style.left = `${Math.min(100, 100 * a.currentTime / d)}%`; requestAnimationFrame(follow); })();
}

let clicked = 0;
document.addEventListener("click", e => {
  const pick = e.target.closest(".pick"), t = e.target.closest("button.tile"), col = finger() && e.detail && G.phase === "sorted" && e.target.closest(".col");
  if (pick) { if (!e.detail || e.timeStamp - clicked > 300) hang(+pick.parentElement.dataset.bat); clicked = e.timeStamp; }   // the second half of a double click would hang a call nobody has seen
  else if (col || t) { G.shown = col ? reached(col, e.clientX) : +t.dataset.call; show(G.shown); play(); }
  if (e.detail && document.activeElement) document.activeElement.blur();   // after a click with the mouse no button keeps the focus, so the space bar plays the sound
});
/** With a finger, or on a narrow screen, the calls hang closer than one can aim. There the first tap takes the nearest one, and every further tap in the same column the next. */
const finger = () => narrow.matches || touch;
function reached(col, x) {
  const line = [...col.querySelectorAll(".tile")], at = line.findIndex(t => +t.dataset.call === G.shown), off = t => { const r = t.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - x); };
  return +(at < 0 ? line.reduce((a, b) => off(b) < off(a) ? b : a) : line[(at + 1) % line.length]).dataset.call;
}
document.addEventListener("keydown", e => {
  if (e.repeat && e.target.closest("button")) e.preventDefault();   // held down, a button is pressed once
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const k = +e.key - 1;
  if (k >= 0 && k < BATS.length) hang(k);
  else if (e.key === " " && !e.target.closest("button, a")) { e.preventDefault(); play(); }
  else if (e.key === "Backspace") { e.preventDefault(); back(); }
});
$("#play").onclick = play; $("#back").onclick = back; $("#again").onclick = start;
let size; addEventListener("resize", () => { if (size !== innerWidth) { size = innerWidth; draw(); } }); size = innerWidth;
build(); start();
