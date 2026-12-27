// Plays the Agent Factory examples. The workflow lists stay visible without JS.
(() => {
  const STEP_MS = 2400;
  const HOLD_MS = 2000;

  const demo = document.querySelector("[data-factory-demo]");
  if (!demo) return;

  const flows = Array.from(demo.querySelectorAll(".demo-flow"));
  const tabs = Array.from(demo.querySelectorAll("[data-demo-tabs] button"));
  const parts = Array.from(demo.querySelectorAll("[data-part]"));
  const toggle = demo.querySelector("[data-demo-toggle]");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let flow = 0;
  let step = 0;
  let paused = false;
  let visible = false;
  let picked = false; // once a visitor picks a workflow, stay on it
  let timer;
  let startedAt = 0;
  let remaining = 0;

  const stations = () => Array.from(flows[flow].querySelectorAll(".station"));
  const running = () => visible && !paused && !reducedMotion.matches;

  function render() {
    flows.forEach((element, index) => element.classList.toggle("is-current", index === flow));
    tabs.forEach((tab, index) => tab.setAttribute("aria-pressed", String(index === flow)));

    const animated = !reducedMotion.matches;
    demo.classList.toggle("is-animated", animated);
    toggle.hidden = !animated;

    const current = stations();
    current.forEach((station, index) => {
      station.classList.toggle("is-done", index < step);
      station.classList.toggle("is-active", animated && index === step);
    });
    const used = animated ? (current[step]?.dataset.uses ?? "").split(" ") : [];
    for (const part of parts) part.classList.toggle("is-used", used.includes(part.dataset.part));
  }

  function advance() {
    if (step < stations().length) {
      step += 1;
    } else {
      step = 0;
      if (!picked) flow = (flow + 1) % flows.length;
    }
    show();
  }

  function show() {
    render();
    remaining = step < stations().length ? STEP_MS : HOLD_MS;
    sync();
  }

  // Start or stop the clock, keeping the time left in the current step.
  function sync() {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
      remaining = Math.max(0, remaining - (performance.now() - startedAt));
    }
    demo.classList.toggle("is-paused", !running());
    if (!running()) return;
    startedAt = performance.now();
    timer = setTimeout(() => {
      timer = undefined;
      advance();
    }, remaining);
  }

  tabs.forEach((tab, index) => tab.addEventListener("click", () => {
    clearTimeout(timer);
    timer = undefined;
    picked = true;
    flow = index;
    step = 0;
    show();
  }));

  toggle.addEventListener("click", () => {
    paused = !paused;
    toggle.textContent = paused ? toggle.dataset.playLabel : toggle.dataset.pauseLabel;
    sync();
  });

  reducedMotion.addEventListener("change", () => {
    render();
    sync();
  });

  new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  }, { threshold: 0.25 }).observe(demo);

  demo.style.setProperty("--step", `${STEP_MS}ms`);
  demo.querySelector("[data-demo-tabs]").hidden = false;
  demo.classList.add("is-live");
  show();
})();
