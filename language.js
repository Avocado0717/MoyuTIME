"use strict";

const siteLanguage = (() => {
  const storageKey = "moyutime-language";
  const root = document.documentElement;
  const toggle = document.querySelector(".language-toggle");
  const entries = [
    ...Array.from(document.querySelectorAll("[data-en]"), element => ({
      zh: element.textContent,
      en: element.dataset.en,
      write: (value) => { element.textContent = value; },
    })),
    ...["aria-label", "content"].flatMap(attribute =>
      Array.from(document.querySelectorAll("[data-en-" + attribute + "]"), element => ({
        zh: element.getAttribute(attribute),
        en: element.getAttribute("data-en-" + attribute),
        write: (value) => element.setAttribute(attribute, value),
      })),
    ),
  ];
  let language;

  function apply(next) {
    if (next === language) return;
    language = next;
    const english = language === "en";
    root.lang = language;
    for (const entry of entries) entry.write(english ? entry.en : entry.zh);
    toggle.lang = english ? "zh-CN" : "en";
    toggle.textContent = english ? "中文" : "EN";
    toggle.setAttribute("aria-label", english ? "切换到中文" : "Switch to English");
    document.dispatchEvent(new Event("site-language-change"));
  }

  function readPreference() {
    let saved;
    try {
      saved = localStorage.getItem(storageKey);
    } catch {
      if (language) return;
    }
    apply(saved === "en" ? "en" : "zh-CN");
  }

  toggle.addEventListener("click", () => {
    const next = language === "en" ? "zh-CN" : "en";
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // The switch still works on the current page.
    }
    apply(next);
  });
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) readPreference();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) readPreference();
  });
  readPreference();
  toggle.hidden = false;

  return {
    text: (zh, en) => language === "en" ? en : zh,
    onChange: (listener) => document.addEventListener("site-language-change", listener),
  };
})();
