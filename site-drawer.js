"use strict";

(() => {
  const menuBtn = document.querySelector("[data-sidebar-toggle]");
  const sidebar = document.querySelector("#site-sidebar");
  const backdrop = document.querySelector("#site-sidebar-backdrop");
  if (!menuBtn || !sidebar) return;

  let isOpen = false;

  function setOpen(next, { restoreFocus = false } = {}) {
    if (isOpen === next) return;
    isOpen = next;
    sidebar.classList.toggle("is-open", isOpen);
    sidebar.setAttribute("aria-hidden", String(!isOpen));
    menuBtn.setAttribute("aria-expanded", String(isOpen));
    document.body.classList.toggle("sidebar-open", isOpen);
    if (backdrop) {
      backdrop.classList.toggle("is-open", isOpen);
      backdrop.hidden = !isOpen;
    }
    if (!isOpen && restoreFocus) {
      menuBtn.focus();
    }
  }

  menuBtn.addEventListener("click", () => {
    setOpen(!isOpen);
  });

  if (backdrop) {
    backdrop.addEventListener("click", () => {
      setOpen(false);
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      setOpen(false, { restoreFocus: true });
    }
  });

  // Close drawer after clicking any navigation link inside it.
  for (const link of sidebar.querySelectorAll("a[href]")) {
    link.addEventListener("click", () => {
      setOpen(false);
    });
  }

  // Sync any total game progress counters ("N / 10000") with game-registry.json.
  const totalCounters = [...document.querySelectorAll("[data-total-game-count]")];
  if (totalCounters.length > 0) {
    const GOAL = 10000;
    const registryUrl = new URL("game-registry.json", document.currentScript?.src || window.location.href);
    const renderCounters = (total) => {
      const label = typeof siteLanguage !== "undefined"
        ? siteLanguage.text(
          `共 ${total} / ${GOAL} 款小游戏`,
          `${total} of ${GOAL} games`,
          `全 ${total} / ${GOAL} 本`,
          `총 ${total} / ${GOAL}개 게임`,
        )
        : `${total} / ${GOAL}`;
      for (const el of totalCounters) {
        el.innerHTML = `<span class="count-current">${total}</span><span class="count-goal"> / ${GOAL}</span>`;
        el.setAttribute("aria-label", label);
      }
    };
    fetch(registryUrl, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((list) => {
        if (!Array.isArray(list)) return;
        const total = list.length;
        renderCounters(total);
        if (typeof siteLanguage !== "undefined" && siteLanguage.onChange) {
          siteLanguage.onChange(() => renderCounters(total));
        }
      })
      .catch(() => {});
  }
})();
