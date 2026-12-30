"use strict";

const siteLanguage = (() => {
  const sessionKey = "moyutime-ip-language";
  const cookieName = "moyutime_lang";
  const endpoint = "/.netlify/functions/locale";
  const root = document.documentElement;
  const toggle = document.querySelector(".language-toggle");
  if (toggle) toggle.hidden = true;

  const entries = [
    ...Array.from(document.querySelectorAll("[data-en]"), element => ({
      zh: element.textContent,
      en: element.dataset.en,
      write: (value) => { element.textContent = value; },
    })),
    ...["aria-label", "content", "title"].flatMap(attribute =>
      Array.from(document.querySelectorAll("[data-en-" + attribute + "]"), element => ({
        zh: element.getAttribute(attribute),
        en: element.getAttribute("data-en-" + attribute),
        write: (value) => element.setAttribute(attribute, value),
      })),
    ),
  ];

  let language;

  function normalizeLanguage(value) {
    if (value === "en" || value === "zh-CN") return value;
    if (typeof value === "string" && /^zh(?:-|$)/i.test(value)) return "zh-CN";
    if (typeof value === "string" && /^en(?:-|$)/i.test(value)) return "en";
    return null;
  }

  function readQueryOverride() {
    try {
      const param = new URLSearchParams(window.location.search).get("lang");
      return normalizeLanguage(param);
    } catch {
      return null;
    }
  }

  function readCookieLanguage() {
    try {
      const parts = document.cookie ? document.cookie.split(";") : [];
      for (const part of parts) {
        const [name, ...rest] = part.trim().split("=");
        if (name === cookieName) {
          return normalizeLanguage(decodeURIComponent(rest.join("=")));
        }
      }
    } catch {
      // Ignore cookie access errors.
    }
    return null;
  }

  function readSessionLanguage() {
    try {
      return normalizeLanguage(sessionStorage.getItem(sessionKey));
    } catch {
      return null;
    }
  }

  function saveSessionLanguage(value) {
    try {
      sessionStorage.setItem(sessionKey, value);
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
  }

  function browserDefault() {
    const preferred = navigator.languages?.[0] || navigator.language || "zh-CN";
    return /^zh(?:-|$)/i.test(preferred) ? "zh-CN" : "en";
  }

  function apply(next) {
    if (!next || next === language) return;
    language = next;
    const english = language === "en";
    root.lang = language;
    for (const entry of entries) entry.write(english ? entry.en : entry.zh);
    document.dispatchEvent(new Event("site-language-change"));
  }

  async function syncFromIp() {
    try {
      const response = await fetch(endpoint, {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) return;
      const data = await response.json();
      const detected = normalizeLanguage(data?.language);
      if (data?.source === "ip" && detected) {
        saveSessionLanguage(detected);
        apply(detected);
      }
    } catch {
      // Keep the browser-detected fallback when the locale endpoint is unavailable.
    }
  }

  const override = readQueryOverride();
  if (override) {
    apply(override);
  } else {
    const initial = readCookieLanguage() || readSessionLanguage() || browserDefault();
    apply(initial);
    void syncFromIp();
  }

  window.addEventListener("pageshow", (event) => {
    if (event.persisted && !readQueryOverride()) {
      void syncFromIp();
    }
  });

  return {
    current: () => language,
    text: (zh, en) => language === "en" ? en : zh,
    onChange: (listener) => document.addEventListener("site-language-change", listener),
  };
})();
