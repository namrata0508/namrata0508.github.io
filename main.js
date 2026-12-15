(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const A = window.NOS_AUDIO || { sfx() {}, setAll() {}, setMusic() {}, setSfx() {}, supported: false, state: {} };
  const sfx = (n, a) => A.sfx(n, a);

  /* ---------------- PDF: show download links only if the file exists ---------------- */
  const PDF = "assets/Namrata_Gupta_Resume.pdf";
  let hasPdf = false;
  fetch(PDF, { method: "HEAD" })
    .then((r) => { if (r.ok) { hasPdf = true; $$("[data-pdf]").forEach((el) => (el.hidden = false)); } })
    .catch(() => {});

  /* ---------------- BOOT SEQUENCE ---------------- */
  const boot = $("#boot");
  const log = $("#boot-log");
  const bootLines = [
    ["m", "namrata.os bootloader — build 2017.04 → 2026"],
    ["", ""],
    ["ok", "Mounting /dev/curiosity ............ B.Tech CSE, IGDTUW (2017)"],
    ["ok", "Loading enterprise_systems ......... Microsoft · Dynamics 365 (2017)"],
    ["ok", "Loading distributed_core ........... CasaOne · microservices (2019)"],
    ["ok", "Loading founder_mode ............... Jobget · founding engineer (2021)"],
    ["ok", "Loading agentic_intelligence ....... Microsoft Teams · AI agent (2024)"],
    ["ok", "Calibrating impact ................. $28M · $50M · 20% revenue · −90% tokens"],
    ["wait", "Starting namrata.os v4.0"],
  ];
  let bootDone = false;

  function finishBoot() {
    if (bootDone) return;
    bootDone = true;
    boot.classList.add("done");
    document.body.classList.remove("booting");
    sessionStorage.setItem("booted", "1");
    setTimeout(() => boot.remove(), 1000);
    revealInView();
  }

  function runBoot() {
    if (reduced || sessionStorage.getItem("booted")) { boot.remove(); revealInView(); return; }
    document.body.classList.add("booting");
    let i = 0;
    const step = () => {
      if (bootDone) return;
      if (i < bootLines.length) {
        const [kind, text] = bootLines[i++];
        const tag = kind === "ok" ? '<span class="ok">[  OK  ]</span> ' : kind === "wait" ? '<span class="wait">[  ..  ]</span> ' : "";
        const cls = kind === "m" ? ' class="hl"' : "";
        log.insertAdjacentHTML("beforeend", `<span${cls}>${tag}${text}</span>\n`);
        if (text) sfx("boot");
        setTimeout(step, i < 3 ? 260 : 330 + Math.random() * 180);
      } else {
        log.lastElementChild?.classList.add("cursor");
        setTimeout(() => { $("#boot-title").classList.add("show"); sfx("bootDone"); }, 350);
        setTimeout(finishBoot, 2200);
      }
    };
    setTimeout(step, 300);
    $("#boot-skip").addEventListener("click", finishBoot);
    window.addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") finishBoot(); }, { once: true });
  }

  /* ---------------- REVEAL + COUNTERS ---------------- */
  function animateCount(el) {
    if (el.dataset.done) return;
    el.dataset.done = "1";
    const to = parseFloat(el.dataset.count);
    const from = el.dataset.from ? parseFloat(el.dataset.from) : 0;
    const dec = parseInt(el.dataset.decimals || "0", 10);
    const pre = el.dataset.prefix || "";
    const suf = el.dataset.suffix || "";
    const fmt = (v) => pre + v.toFixed(dec) + suf;
    if (reduced) { el.textContent = fmt(to); return; }
    const dur = 1600;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      el.classList.add("in");
      $$("[data-count]", el).forEach(animateCount);
      if (el.matches("[data-count]")) animateCount(el);
      if (el.classList.contains("funnel")) runFunnel();
      io.unobserve(el);
    });
  }, { threshold: 0.18, rootMargin: "0px 0px -6% 0px" });

  function revealInView() { $$(".reveal").forEach((el) => io.observe(el)); }

  /* ---------------- FUNNEL (v4) ---------------- */
  const dots = $("#dots");
  for (let i = 0; i < 100; i++) dots.appendChild(document.createElement("i"));
  let funnelRan = false;
  function runFunnel() {
    if (funnelRan) return;
    funnelRan = true;
    const all = $$("i", dots);
    const keep = new Set();
    while (keep.size < 10) keep.add(Math.floor(Math.random() * 100));
    const order = all.map((_, i) => i).sort(() => Math.random() - 0.5);
    const out = $("#funnel-out");
    let passed = 100;
    out.textContent = "100";
    order.forEach((idx, n) => {
      setTimeout(() => {
        if (keep.has(idx)) all[idx].classList.add("keep");
        else { all[idx].classList.add("drop"); passed--; out.textContent = passed; }
      }, reduced ? 0 : 600 + n * 22);
    });
  }

  /* ---------------- VERSION RAIL + PARALLAX ---------------- */
  const railLinks = $$(".rail a");
  const sections = railLinks.map((a) => document.getElementById(a.dataset.rail)).filter(Boolean);
  const grid = $(".grid-bg");
  let lastSection = null;
  function onScroll() {
    const y = window.scrollY + window.innerHeight * 0.4;
    let current = sections[0];
    sections.forEach((s) => { if (s.offsetTop <= y) current = s; });
    railLinks.forEach((a) => a.classList.toggle("active", a.dataset.rail === current.id));
    if (current.id !== lastSection) { if (lastSection !== null) sfx("chapter", current.id); lastSection = current.id; }
    if (grid && !reduced) grid.style.setProperty("--gy", `${(window.scrollY * 0.25).toFixed(1)}px`);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------------- MODALS ---------------- */
  function openModal(id) {
    const d = document.getElementById(id);
    if (!d) return false;
    if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    sfx("open");
    return true;
  }
  $$("[data-open]").forEach((b) => b.addEventListener("click", () => openModal(b.dataset.open)));
  $$("dialog").forEach((d) => {
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
    d.addEventListener("close", () => sfx("close"));
  });

  /* ---------------- DIFF MARKERS ---------------- */
  $$(".diff i").forEach((i) => { if (i.textContent.trim() === "−") i.style.color = "#ff6b6b"; });

  /* ---------------- TERMINAL ---------------- */
  const out = $("#term-out");
  const input = $("#term-input");
  const history = [];
  let hIdx = 0;

  const email = "namratag0508@gmail.com";
  const linkedin = "https://www.linkedin.com/in/NamrataGupta05";

  const versions = {
    v1: `<span class="a">v1.0 · enterprise_systems</span> — Microsoft, Technical Consultant (2017–2019)
  + Replaced Farmlands' legacy supply chain with Dynamics 365 ERP → <b>$28M saved</b>
  + Retail SME for Columbia Sportswear: inventory, POS, reporting
  + Cloud solutions cutting client operating costs by up to 60%`,
    v2: `<span class="c">v2.0 · distributed_core</span> — CasaOne, Software Engineer (2019–2020)
  − monolith
  + microservices → <b>time to market halved</b>, critical bugs 10+ → 2–3/month
  + event-driven Order Management System → +50% peak load
  + credit + sale-leaseback services (TDD) → helped secure <b>$50M</b> from Credit Suisse
  <span class="m">run 'open casaone' for the case study</span>`,
    v3: `<span class="p">v3.0 · founder_mode</span> — Jobget, Senior SWE / Founding Engineer (2021–2024)
  + Stripe integration + monetization → <b>20% of marketplace revenue</b>
  + dashboards rebuilt (React + GraphQL): 3s → <b>&lt;400ms</b>
  + Elasticsearch search API for partners → <b>+32% engagement</b>
  + Kafka event backbone · XML ingestion · IaC on EKS · 3× resume service
  + hired, onboarded, mentored 2–3 engineers; owned on-call
  <span class="m">run 'open jobget' for the case study</span>`,
    v4: `<span class="g">v4.0 · agentic_intelligence</span> — Microsoft, Software Engineer 2 (2024–present)
  + two-stage pipeline: SLM relevance cascade → LLM orchestrator → tools
    → <b>−90% downstream tokens</b>, <b>−10% COGS</b>
  + tool layer: retrieval over chats, channels, meetings, transcripts; web search; planning; MCP servers
  + eval harness: synthetic data, golden sets, LLM-as-a-judge, Kusto + Power BI
  + Responsible AI: DSB safety evals, localization
  + rollout: rings, flights, feature flags, change gates
  + mentors 2 engineers · leads design reviews · owns on-call
  <span class="m">run 'open teams' for the case study</span>`,
  };

  const commands = {
    help: () => `<span class="g">available commands</span>
  whoami            who is this?
  ls versions       list every release
  cat &lt;v1..v4&gt;      read a release's changelog
  open &lt;case&gt;       case study: teams · casaone · jobget
  impact            the numbers
  skills            installed modules
  stack ai          ai/ml modules in depth
  contact           get in touch
  resume            download the PDF
  quick             the no-story résumé view
  sound on|off      music + sound effects
  music on|off      just the soundtrack
  sfx on|off        just the terminal sounds
  clear             clear the screen`,
    whoami: () => `<b>Namrata Gupta</b> — software engineer, 9+ years.
I design and build production AI systems: currently the agentic pipeline
behind a proactive Microsoft Teams AI agent. Before that: founding engineer,
distributed systems, enterprise ERP. I own things end to end.`,
    ls: (arg) => (arg && !arg.startsWith("v") && arg !== "versions")
      ? `ls: cannot access '${esc(arg)}': try 'ls versions'`
      : `<span class="a">v1.0</span>  enterprise_systems      2017  Microsoft
<span class="c">v2.0</span>  distributed_core        2019  CasaOne
<span class="p">v3.0</span>  founder_mode            2021  Jobget
<span class="g">v4.0</span>  agentic_intelligence    2024  Microsoft Teams
v5.0  <span class="m">loading…              next  your team?</span>`,
    cat: (arg) => {
      const k = (arg || "").replace(/\.0$/, "").replace(/^v?/, "v");
      if (versions[k]) return versions[k];
      if (k === "v5") return `v5.0 is still being written. <span class="m">Try 'contact'.</span>`;
      return `usage: cat v1 | v2 | v3 | v4`;
    },
    open: (arg) => {
      const map = { teams: "case-teams", agent: "case-teams", v4: "case-teams", casaone: "case-casaone", v2: "case-casaone", jobget: "case-jobget", v3: "case-jobget" };
      const id = map[(arg || "").toLowerCase()];
      if (!id) return `usage: open teams | casaone | jobget`;
      setTimeout(() => openModal(id), 250);
      return `<span class="m">opening ${id.replace("case-", "")} case study…</span>`;
    },
    impact: () => `  <span class="g">−90%</span>   downstream LLM tokens (SLM cascade)
  <span class="g">−10%</span>   COGS
  <span class="c">$50M</span>   debt financing enabled by credit services
  <span class="a">$28M</span>   saved in ERP modernization
  <span class="p">20%</span>    of marketplace revenue from payments
  <span class="p">7.5×</span>   faster dashboards (3s → &lt;400ms)
  <span class="p">+32%</span>   search engagement
  <span class="c">2×</span>     faster time to market`,
    skills: () => `<span class="g">ai_ml/</span>        LLM/SLM, cascades, agents, tool calling, RAG, MCP, evals, RAI
<span class="p">backend/</span>      REST, GraphQL, microservices, Kafka, Redis, Elasticsearch, MySQL, MongoDB
<span class="c">cloud/</span>        Azure, AWS, GCP, Docker, Kubernetes, Terraform, CI/CD, Grafana
<span class="a">languages/</span>    Python, Go, TypeScript, Node.js, C#, C, C++, X++, React, Next.js`,
    stack: () => `<span class="g">ai_ml/ (in production at Microsoft)</span>
  model cascades ........ SLM relevance gate in front of an LLM orchestrator
  orchestration ......... goal-driven iterative tool calling, structured output validation
  retrieval ............. conversation history, chats, channels, meetings, transcripts
  protocols ............. MCP servers for tools
  evaluation ............ synthetic data, golden datasets, offline + online, LLM-as-a-judge
  safety ................ DSB: hate, sexual harm, violence, self-harm, jailbreak, grounding
  shipping .............. rings, flights, feature flags, change gates, rollback`,
    contact: () => `email     <a href="mailto:${email}">${email}</a>
linkedin  <a href="${linkedin}" target="_blank" rel="noopener">linkedin.com/in/NamrataGupta05</a>
status    open to conversations · authorized to work in the US, no sponsorship needed`,
    resume: () => {
      if (!hasPdf) return `the PDF résumé isn't posted yet. <span class="m">run 'quick' for the full résumé, or 'contact' to request it.</span>`;
      const a = document.createElement("a"); a.href = PDF; a.download = ""; a.click();
      return `<span class="m">downloading Namrata_Gupta_Resume.pdf…</span>`;
    },
    quick: () => { setTimeout(() => openModal("quick"), 200); return `<span class="m">opening quick view…</span>`; },
    hire: () => { sfx("success"); return `<span class="g">✓ excellent decision.</span> run 'contact' to schedule.`; },
    sound: (arg) => audioCmd("sound", arg),
    music: (arg) => audioCmd("music", arg),
    sfx: (arg) => audioCmd("sfx", arg),
    mute: () => audioCmd("sound", "off"),
    sudo: (arg) => arg && arg.includes("hire") ? commands.hire() : `nice try. <span class="m">permission granted only to 'sudo hire namrata'.</span>`,
    clear: () => { out.innerHTML = ""; return null; },
    pwd: () => "/home/guest/namrata.os",
    date: () => new Date().toString(),
    exit: () => `<span class="m">there is no exit — only the next version. (scroll down)</span>`,
  };

  function audioCmd(kind, arg) {
    if (!A.supported) return `audio isn't supported in this browser.`;
    const s = A.state;
    const cur = kind === "music" ? s.music : kind === "sfx" ? s.sfx : (s.music || s.sfx);
    const on = arg === "on" ? true : arg === "off" ? false : !cur;
    if (kind === "music") A.setMusic(on); else if (kind === "sfx") A.setSfx(on); else A.setAll(on);
    const label = kind === "sound" ? "music + sfx" : kind;
    return on ? `<span class="g">♪ ${label} on</span>${kind !== "sfx" ? ' <span class="m">— machine-room ambience, synthesized live in your browser</span>' : ""}`
              : `<span class="m">${label} off</span>`;
  }

  function esc(s) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  function print(html, cls) {
    const div = document.createElement("div");
    if (cls) div.className = cls;
    div.innerHTML = html;
    out.appendChild(div);
    out.scrollTop = out.scrollHeight;
  }

  function run(raw) {
    const line = raw.trim();
    print(esc(line), "cmd");
    if (!line) return;
    history.push(line); hIdx = history.length;
    const [name, ...rest] = line.split(/\s+/);
    const fn = commands[name.toLowerCase()];
    sfx(fn ? "enter" : "error");
    const res = fn ? fn(rest.join(" ")) : `command not found: ${esc(name)} <span class="m">— type 'help'</span>`;
    if (res !== null && res !== undefined) print(res);
  }

  print(`<span class="g">namrata.os v4.0</span> — interactive shell
<span class="m">type 'help' to list commands, or tap a suggestion below.</span>`);

  $("#term-form").addEventListener("submit", (e) => { e.preventDefault(); run(input.value); input.value = ""; });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Backspace") sfx("back");
    else if (e.key.length === 1) sfx("key");
    if (e.key === "ArrowUp" && history.length) { hIdx = Math.max(0, hIdx - 1); input.value = history[hIdx]; e.preventDefault(); }
    if (e.key === "ArrowDown") { hIdx = Math.min(history.length, hIdx + 1); input.value = history[hIdx] || ""; e.preventDefault(); }
    if (e.key === "Tab") {
      e.preventDefault();
      const m = Object.keys(commands).filter((c) => c.startsWith(input.value));
      if (m.length === 1) input.value = m[0] + " ";
    }
  });
  $$(".term-hints button").forEach((b) => b.addEventListener("click", () => { run(b.dataset.cmd); input.focus({ preventScroll: true }); }));
  $("#term").addEventListener("click", (e) => { if (!e.target.closest("a,button")) input.focus({ preventScroll: true }); });

  // Global shortcut: "/" or "`" jumps to the terminal
  window.addEventListener("keydown", (e) => {
    if (document.activeElement === input || document.querySelector("dialog[open]")) return;
    if (e.key === "`" || e.key === "/") {
      e.preventDefault();
      $("#terminal").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
      setTimeout(() => input.focus({ preventScroll: true }), 500);
    }
  });
  $$('a[href="#terminal"]').forEach((a) => a.addEventListener("click", () => setTimeout(() => input.focus({ preventScroll: true }), 700)));

  /* ---------------- SOUND TOGGLE ---------------- */
  const soundBtn = $("#sound-toggle");
  const hint = $("#sound-hint");
  function renderSound() {
    const s = A.state;
    const any = !!(s.music || s.sfx);
    soundBtn.setAttribute("aria-pressed", String(any));
    soundBtn.classList.toggle("playing", !!s.music);
    $(".sound-lbl", soundBtn).textContent = any ? (s.music ? "Sound on" : "SFX on") : "Sound off";
    if (hint) hint.classList.toggle("gone", any);
  }
  if (!A.supported) { soundBtn.hidden = true; if (hint) hint.hidden = true; }
  soundBtn.addEventListener("click", () => A.setAll(!(A.state.music || A.state.sfx)));
  if (hint) hint.addEventListener("click", () => A.setAll(true));
  window.addEventListener("nos-audio", renderSound);
  renderSound();

  runBoot();
})();
