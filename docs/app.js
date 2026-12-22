import { averageExposure, damage, spread, total } from "./access.js";

const $ = (id) => document.getElementById(id);
const el = (tag, text, name) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (name) e.className = name; return e; };
const number = (x) => Math.round(x).toLocaleString("en-US");
const percent = (x) => `${Math.round(x * 100)}%`;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

let company, removed = new Set(), start = null, shown = [], run = 0;
const nodes = new Map(), names = new Map();

function line(from, to, name) {
  const box = $("map").getBoundingClientRect(), a = nodes.get(from).getBoundingClientRect(), b = nodes.get(to).getBoundingClientRect();
  const forward = a.left < b.left;
  const x1 = (forward ? a.right : a.left) - box.left, x2 = (forward ? b.left : b.right) - box.left;
  const y1 = a.top + a.height / 2 - box.top, y2 = b.top + b.height / 2 - box.top, bend = (x2 - x1) * 0.5;
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`);
  path.setAttribute("class", `${name}${forward ? "" : " back"}`);
  $("lines").append(path);
  return path;
}

function draw() {
  $("lines").replaceChildren();
  for (const g of company.grants) if (!removed.has(g.id)) line(g.who, g.system, "");
  for (const [from, to] of shown) line(from, to, "hot");
}

function paint() {
  const reached = new Set(shown.map(([, to]) => to)), all = total(company);
  const records = company.systems.filter((s) => reached.has(s.id)).reduce((sum, s) => sum + s.records, 0);
  const accounts = company.accounts.filter((a) => reached.has(a.id)).length;
  for (const [id, node] of nodes) { node.classList.toggle("hit", reached.has(id)); node.classList.toggle("start", id === start); }
  $("records").textContent = number(records);
  $("meter").style.width = percent(records / all);
  $("board").style.setProperty("--heat", records / all);
  $("detail").textContent = `${percent(records / all)} of the company's records, and ${accounts} other ${accounts === 1 ? "account" : "accounts"}`;
}

/** Explain the shortest chain from the stolen account to its worst result. */
function story() {
  const steps = spread(company, start, removed), from = new Map(steps.map(([a, b]) => [b, a]));
  const taken = company.accounts.filter((a) => from.has(a.id)).length;
  $("story").hidden = false;
  if (!steps.length) { $("story").textContent = `${names.get(start)} has no access left, so the stolen password is useless.`; return; }
  if (!taken) { $("story").textContent = "The hacker is stuck. They can see what this person sees, but they can't get into any other account."; return; }
  const goal = from.has("directory") && nodes.has("directory") ? "directory" : steps.findLast(([, to]) => company.accounts.some((a) => a.id === to))[1];
  const chain = [goal];
  while (from.has(chain[0])) chain.unshift(from.get(chain[0]));
  $("story").textContent = `How they got in deeper: ${chain.map((id) => names.get(id)).join(" → ")}.`;
}

async function hack(id, animate = true) {
  const mine = ++run;
  start = id; shown = [];
  $("story").hidden = true;
  $("status").textContent = `${names.get(id)}'s password was stolen`;
  const steps = spread(company, id, removed);
  if (!animate || still) shown = steps;
  draw(); paint();
  if (shown !== steps) {
    for (const step of steps) {
      await new Promise((done) => setTimeout(done, 190));
      if (mine !== run) return;
      shown.push(step);
      const path = line(...step, "hot"), length = path.getTotalLength();
      if (!path.classList.contains("back")) path.animate([{ strokeDasharray: `${length}`, strokeDashoffset: length }, { strokeDasharray: `${length}`, strokeDashoffset: 0 }], { duration: 260 });
      paint();
    }
  }
  story();
}

function average() {
  const value = averageExposure(company, removed);
  $("average").textContent = percent(value); $("averagebar").style.width = percent(value);
  return value;
}

function review() {
  const list = company.grants.filter((g) => g.unused > 60).sort((a, b) => names.get(a.who).localeCompare(names.get(b.who)));
  $("grants").replaceChildren(...list.map((g) => {
    const li = el("li"), button = el("button", "Remove", "btn");
    button.type = "button";
    li.dataset.id = g.id;
    const what = `${names.get(g.who)}: ${names.get(g.system)}`;
    button.setAttribute("aria-label", `Remove ${what}`);
    button.onclick = () => {
      const off = !removed.has(g.id);
      off ? removed.add(g.id) : removed.delete(g.id);
      li.classList.toggle("off", off); li.classList.remove("wrong"); li.querySelector(".note").textContent = "";
      button.textContent = off ? "Undo" : "Remove"; button.setAttribute("aria-label", `${off ? "Keep" : "Remove"} ${what}`);
      $("result").hidden = true;
      average();
      start ? hack(start, false) : draw();
    };
    li.append(el("b", what), el("span", `${g.level === "admin" ? "Admin access" : "Basic access"}, last used ${g.unused} days ago`), el("span", g.why), button, el("span", "", "note"));
    return li;
  }));
}

$("finish").onclick = () => {
  const extra = company.grants.filter((g) => !g.needed), missed = extra.filter((g) => !removed.has(g.id)), broken = company.grants.filter((g) => g.needed && removed.has(g.id));
  for (const li of $("grants").children) {
    const id = Number(li.dataset.id), miss = missed.some((g) => g.id === id), broke = broken.some((g) => g.id === id);
    li.classList.toggle("wrong", miss || broke);
    li.querySelector(".note").textContent = miss ? "This one should go" : broke ? "Still needed for their job" : "";
  }
  const before = percent(averageExposure(company, new Set())), after = percent(averageExposure(company, removed));
  const perfect = !missed.length && !broken.length;
  $("result").replaceChildren(
    el("h3", perfect ? "Perfect review" : `You caught ${extra.length - missed.length} of ${extra.length}`),
    el("p", `Average exposure went from ${before} to ${after}.${broken.length ? ` You also removed ${broken.length} ${broken.length === 1 ? "permission" : "permissions"} someone still needs.` : perfect ? " Everyone can still do their job." : ""}`),
    el("p", perfect ? `Scroll up and hack Rosa again. That account now exposes ${number(damage(company, "rosa", removed).records)} records instead of ${number(damage(company, "rosa", new Set()).records)}.` : "The marked ones above show what to change. Fix them and finish again."));
  $("result").hidden = false;
  $("result").scrollIntoView({ block: "center" });
};
$("again").onclick = () => { removed = new Set(); start = null; shown = []; run++; $("status").textContent = "Pick an account to hack"; $("result").hidden = $("story").hidden = true; review(); draw(); paint(); average(); $("detail").textContent = "Rosa in marketing is a good one to start with."; $("hack").scrollIntoView(); };

fetch("company.json").then((r) => { if (!r.ok) throw new Error("missing"); return r.json(); }).then((data) => {
  company = data;
  for (const a of data.accounts) {
    const li = el("li"), b = el("button", null, "node");
    b.type = "button"; b.onclick = () => hack(a.id); b.append(el("b", a.name), el("small", a.job)); li.append(b);
    $("accounts").append(li); nodes.set(a.id, b); names.set(a.id, a.name);
  }
  for (const s of data.systems) {
    const li = el("li"), d = el("div", null, "node");
    d.append(el("b", s.name), el("small", `${number(s.records)} records`)); li.append(d);
    $("systems").append(li); nodes.set(s.id, d); names.set(s.id, s.name);
  }
  review(); average(); draw();
  new ResizeObserver(draw).observe($("map"));
  document.fonts.ready.then(draw);
}).catch(() => { $("status").textContent = "The company didn't load. Refresh the page to try again."; });
