(() => {
  const campaignKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  const campaignTag = /^[a-z0-9][a-z0-9_.-]{0,79}$/i;
  const scrollMilestones = [25, 50, 75, 90];
  const domains = ["asimovcode.com", "www.asimovcode.com"];

  // Keep campaign labels and the referring site, without free-form query data.
  window.asimovAnalyticsPayload = (_type, payload) => {
    if (navigator.globalPrivacyControl === true) return false;

    const url = new URL(payload.url, location.origin);
    const campaign = new URLSearchParams();
    for (const key of campaignKeys) {
      const value = url.searchParams.get(key);
      if (value && campaignTag.test(value)) campaign.set(key, value);
    }
    url.search = campaign.toString();
    url.hash = "";

    return {
      ...payload,
      url: url.pathname + url.search,
      referrer: payload.referrer ? new URL(payload.referrer, location.origin).origin : "",
    };
  };

  document.addEventListener("DOMContentLoaded", () => {
    if (!domains.includes(location.hostname) || !window.umami?.track) return;

    const sections = Array.from(document.querySelectorAll("[data-analytics-section]"));
    const seenSections = new Set();
    const reachedMilestones = new Set();
    const sectionTimes = new Map();
    let activeSection;
    let lastSample = null;
    let visibleTime = 0;
    let framePending = false;

    const track = (name, data) => window.umami.track(name, data);

    for (const button of document.querySelectorAll("[data-analytics-booking]")) {
      button.addEventListener("click", () => {
        track("discovery_call_click", { placement: button.dataset.analyticsBooking });
      });
    }

    function accrue(now) {
      if (lastSample === null) return;

      const elapsed = now - lastSample;
      lastSample = now;
      visibleTime += elapsed;

      if (activeSection) {
        sectionTimes.set(activeSection, (sectionTimes.get(activeSection) ?? 0) + elapsed);
      }
    }

    function updateView() {
      framePending = false;
      if (document.visibilityState !== "visible") return;

      const now = performance.now();
      accrue(now);
      lastSample = now;
      const middle = window.innerHeight / 2;
      const section = sections.find(element => {
        const bounds = element.getBoundingClientRect();
        return bounds.top <= middle && bounds.bottom > middle;
      });
      activeSection = section?.dataset.analyticsSection;

      if (activeSection && !seenSections.has(activeSection)) {
        seenSections.add(activeSection);
        track("section_view", { section: activeSection });
      }

      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable <= 0) return;

      const depth = 100 * window.scrollY / scrollable;
      for (const percent of scrollMilestones) {
        if (depth >= percent && !reachedMilestones.has(percent)) {
          reachedMilestones.add(percent);
          track("scroll_depth", { percent });
        }
      }
    }

    function scheduleViewUpdate() {
      if (framePending) return;
      framePending = true;
      requestAnimationFrame(updateView);
    }

    // Report foreground time in segments. Returning to the tab starts a new segment.
    function reportVisibleTime() {
      if (lastSample === null) return;

      accrue(performance.now());
      lastSample = null;
      const seconds = Math.round(visibleTime / 1000);
      const duration = seconds < 5 ? "under_5s"
        : seconds < 15 ? "5_to_14s"
        : seconds < 30 ? "15_to_29s"
        : "30s_or_more";
      track("page_attention", { seconds, duration });

      for (const [section, time] of sectionTimes) {
        if (time >= 1000) {
          track("section_attention", { section, seconds: Math.round(time / 1000) });
        }
      }
      visibleTime = 0;
      sectionTimes.clear();
    }

    window.addEventListener("scroll", scheduleViewUpdate, { passive: true });
    window.addEventListener("resize", scheduleViewUpdate);
    window.addEventListener("pagehide", reportVisibleTime);
    window.addEventListener("pageshow", scheduleViewUpdate);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") updateView();
      else reportVisibleTime();
    });

    updateView();
  });
})();
