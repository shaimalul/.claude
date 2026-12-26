// The page script: the rail and its section index, the finding a diff row belongs to, linked words, and copy buttons.
// Nothing moves on its own: every figure is static.
const root = document.documentElement;
const $$ = (sel, scope = document) => [...scope.querySelectorAll(sel)];

function indexEntry(section, i) {
  if (!section.id) section.setAttribute("id", `s${i + 1}`);
  const link = document.createElement("a");
  link.href = `#${section.getAttribute("id")}`;
  const num = document.createElement("span");
  num.className = "n";
  num.textContent = String(i + 1).padStart(2, "0");
  const name = document.createElement("span");
  name.textContent = section.querySelector("h2").textContent;
  link.append(num, name);
  const item = document.createElement("li");
  item.append(link);
  return item;
}

function trackCurrent(links, sections) {
  const mark = (i) => links.forEach((link, j) => (j === i ? link.setAttribute("aria-current", "true") : link.removeAttribute("aria-current")));
  const seen = new IntersectionObserver((entries) => {
    entries.forEach((entry) => { if (entry.isIntersecting) mark(sections.indexOf(entry.target)); });
  }, { rootMargin: "-25% 0px -65% 0px" });
  sections.forEach((section) => seen.observe(section));
}

// The rail: the lead's facts and a numbered index of the sections, shown beside main on wide screens.
function rail() {
  const aside = document.querySelector("aside.rail");
  if (!aside) return;
  const facts = document.querySelector(".lead .facts");
  if (facts) aside.append(facts.cloneNode(true));
  const sections = $$("main > section").filter((s) => !s.classList.contains("lead") && s.querySelector("h2"));
  if (sections.length) {
    const nav = document.createElement("nav");
    nav.className = "toc";
    nav.setAttribute("aria-label", "Sections");
    const list = document.createElement("ol");
    list.append(...sections.map(indexEntry));
    nav.append(list);
    aside.append(nav);
    trackCurrent($$("a", nav), sections);
  }
  root.classList.add("has-rail");
}

rail();

// A linked word and every drawn part that shares one of its refs light together
const refsOf = (el) => el.dataset.ref.split(/\s+/).filter(Boolean);
$$("[data-ref]").forEach((el) => {
  const peers = () => $$("[data-ref]").filter((other) => refsOf(other).some((ref) => refsOf(el).includes(ref)));
  const set = (on) => () => peers().forEach((peer) => peer.classList.toggle("lit", on));
  el.addEventListener("pointerenter", set(true));
  el.addEventListener("pointerleave", set(false));
  el.addEventListener("focusin", set(true));
  el.addEventListener("focusout", set(false));
});

$$(".fl > li[data-line]").forEach((item) => {
  const row = document.getElementById("L" + item.dataset.line);
  if (!row) return;
  const set = (on) => () => { row.classList.toggle("lit", on); item.classList.toggle("lit", on); };
  item.addEventListener("pointerenter", set(true));
  item.addEventListener("pointerleave", set(false));
  item.addEventListener("focusin", set(true));
  item.addEventListener("focusout", set(false));
});

// A canvas figure fills the screen on request; Escape leaves it
$$('[data-act="fullscreen"]').forEach((button) => {
  button.addEventListener("click", () => button.closest("figure").requestFullscreen?.());
});

$$("[data-copy]").forEach((box) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "copy";
  const label = box.dataset.copy || "Copy";
  btn.textContent = label;
  btn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(box.querySelector("p").textContent.trim()); btn.textContent = "Copied"; }
    catch { btn.textContent = "Select the text"; }
    setTimeout(() => { btn.textContent = label; }, 1600);
  });
  box.appendChild(btn);
});
