"use strict";

const siteLanguage = (() => {
  const manualKey = "moyutime-manual-language";
  const sessionKey = "moyutime-ip-language";
  const cookieName = "moyutime_lang";
  const endpoint = "/.netlify/functions/locale";
  const root = document.documentElement;

  const LANGUAGES = [
    { code: "zh-CN", label: "简体中文" },
    { code: "en", label: "English" },
    { code: "ja", label: "日本語" },
    { code: "ko", label: "한국어" },
  ];

  const LABELS = Object.fromEntries(LANGUAGES.map(({ code, label }) => [code, label]));

  const entries = [
    ...Array.from(document.querySelectorAll("[data-en], [data-ja], [data-ko]"), element => ({
      "zh-CN": element.textContent,
      en: element.dataset.en,
      ja: element.dataset.ja,
      ko: element.dataset.ko,
      write: (value) => { element.textContent = value; },
    })),
    ...["aria-label", "content", "title", "placeholder"].flatMap(attribute =>
      Array.from(
        document.querySelectorAll(
          `[data-en-${attribute}], [data-ja-${attribute}], [data-ko-${attribute}]`,
        ),
        element => ({
          "zh-CN": element.getAttribute(attribute),
          en: element.getAttribute("data-en-" + attribute),
          ja: element.getAttribute("data-ja-" + attribute),
          ko: element.getAttribute("data-ko-" + attribute),
          write: (value) => element.setAttribute(attribute, value),
        }),
      ),
    ),
  ];

  const pickers = Array.from(document.querySelectorAll("[data-language-select]"));
  const legacyToggles = Array.from(document.querySelectorAll(".language-toggle"));

  let language;
  let hasManualChoice = false;

  function normalizeLanguage(value) {
    if (value === "en" || value === "zh-CN" || value === "ja" || value === "ko") return value;
    if (typeof value !== "string") return null;
    if (/^zh(?:-|$)/i.test(value)) return "zh-CN";
    if (/^en(?:-|$)/i.test(value)) return "en";
    if (/^(?:ja(?:-|$)|jp$)/i.test(value)) return "ja";
    if (/^(?:ko(?:-|$)|kr$)/i.test(value)) return "ko";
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

  function readManualLanguage() {
    try {
      return normalizeLanguage(localStorage.getItem(manualKey));
    } catch {
      return null;
    }
  }

  function saveManualLanguage(value) {
    try {
      localStorage.setItem(manualKey, value);
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
    try {
      sessionStorage.setItem(sessionKey, value);
    } catch {
      // Ignore storage errors.
    }
    try {
      document.cookie = `${cookieName}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax`;
    } catch {
      // Ignore cookie errors.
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
    if (/^zh(?:-|$)/i.test(preferred)) return "zh-CN";
    if (/^ja(?:-|$)/i.test(preferred)) return "ja";
    if (/^ko(?:-|$)/i.test(preferred)) return "ko";
    return "en";
  }

  function ensureMenuOptions(menu) {
    const existing = new Set(
      Array.from(menu.querySelectorAll(".lang-option[data-lang]"), el => el.dataset.lang),
    );
    for (const { code, label } of LANGUAGES) {
      if (existing.has(code)) continue;
      const option = document.createElement("button");
      option.className = "lang-option";
      option.type = "button";
      option.setAttribute("role", "menuitemradio");
      option.dataset.lang = code;
      option.setAttribute("aria-checked", "false");
      option.textContent = label;
      menu.append(option);
    }
  }

  function closeAllMenus() {
    for (const picker of pickers) {
      const trigger = picker.querySelector(".lang-trigger");
      const menu = picker.querySelector(".lang-menu");
      if (trigger) trigger.setAttribute("aria-expanded", "false");
      if (menu) menu.hidden = true;
      picker.classList.remove("is-open");
    }
  }

  function syncControls() {
    for (const picker of pickers) {
      if (picker.tagName === "SELECT") {
        if (picker.value !== language) picker.value = language;
        continue;
      }
      const label = picker.querySelector(".lang-label");
      if (label) label.textContent = LABELS[language] || LABELS["zh-CN"];
      for (const option of picker.querySelectorAll(".lang-option[data-lang]")) {
        const selected = option.dataset.lang === language;
        option.setAttribute("aria-checked", String(selected));
        option.classList.toggle("is-selected", selected);
      }
    }
    for (const toggle of legacyToggles) {
      const isEn = language === "en";
      toggle.hidden = false;
      toggle.textContent = isEn ? "中文" : "EN";
      toggle.setAttribute("lang", isEn ? "zh-CN" : "en");
      toggle.setAttribute("aria-label", isEn ? "切换到中文" : "Switch to English");
    }
  }

  function resolveEntryValue(entry, lang) {
    if (lang === "zh-CN") return entry["zh-CN"];
    return entry[lang] ?? entry.en ?? entry["zh-CN"];
  }

  function apply(next) {
    const normalized = normalizeLanguage(next);
    if (!normalized) return;
    const changed = normalized !== language;
    language = normalized;
    root.lang = language;
    if (changed) {
      for (const entry of entries) {
        const value = resolveEntryValue(entry, language);
        if (value !== null && value !== undefined) entry.write(value);
      }
    }
    syncControls();
    if (changed) {
      document.dispatchEvent(new Event("site-language-change"));
    }
  }

  function setManual(next) {
    const normalized = normalizeLanguage(next);
    if (!normalized) return;
    hasManualChoice = true;
    saveManualLanguage(normalized);
    apply(normalized);
  }

  // Stop pointer/mouse/touch events on language switchers from leaking to fullscreen game canvases.
  function isolatePointerEvents(el) {
    for (const evt of ["pointerdown", "mousedown", "touchstart", "click"]) {
      el.addEventListener(evt, (e) => e.stopPropagation());
    }
  }

  for (const picker of pickers) {
    const wrap = picker.closest(".lang-switch") || picker;
    isolatePointerEvents(wrap);

    if (picker.tagName === "SELECT") {
      picker.addEventListener("change", () => {
        setManual(picker.value);
        picker.blur();
      });
      continue;
    }

    const trigger = picker.querySelector(".lang-trigger");
    const menu = picker.querySelector(".lang-menu");
    if (!trigger || !menu) continue;

    ensureMenuOptions(menu);

    trigger.addEventListener("click", () => {
      const willOpen = menu.hidden;
      closeAllMenus();
      if (willOpen) {
        menu.hidden = false;
        trigger.setAttribute("aria-expanded", "true");
        picker.classList.add("is-open");
      }
    });

    for (const option of menu.querySelectorAll(".lang-option[data-lang]")) {
      option.addEventListener("click", () => {
        setManual(option.dataset.lang);
        closeAllMenus();
        trigger.blur();
      });
    }
  }

  if (pickers.length > 0) {
    document.addEventListener("pointerdown", (event) => {
      if (!event.target.closest?.(".lang-switch")) {
        closeAllMenus();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeAllMenus();
      }
    });
  }

  for (const toggle of legacyToggles) {
    isolatePointerEvents(toggle);
    toggle.addEventListener("click", () => {
      setManual(language === "en" ? "zh-CN" : "en");
      toggle.blur();
    });
  }

  async function syncFromIp() {
    if (hasManualChoice) return;
    try {
      const response = await fetch(endpoint, {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok || hasManualChoice) return;
      const data = await response.json();
      const detected = normalizeLanguage(data?.language);
      if (data?.source === "ip" && detected && !hasManualChoice) {
        saveSessionLanguage(detected);
        apply(detected);
      }
    } catch {
      // Keep the browser-detected fallback when the locale endpoint is unavailable.
    }
  }

  function text(zhOrMap, en, ja, ko) {
    if (zhOrMap && typeof zhOrMap === "object") {
      if (language === "zh-CN") return zhOrMap["zh-CN"] ?? zhOrMap.zh ?? zhOrMap.en ?? "";
      return zhOrMap[language] ?? zhOrMap.en ?? zhOrMap["zh-CN"] ?? zhOrMap.zh ?? "";
    }
    if (language === "zh-CN") return zhOrMap;
    if (language === "ja") return ja ?? en ?? zhOrMap;
    if (language === "ko") return ko ?? en ?? zhOrMap;
    return en ?? zhOrMap;
  }

  const override = readQueryOverride();
  const manual = readManualLanguage();
  if (override) {
    hasManualChoice = true;
    apply(override);
  } else if (manual) {
    hasManualChoice = true;
    apply(manual);
  } else {
    const initial = readCookieLanguage() || readSessionLanguage() || browserDefault();
    apply(initial);
    void syncFromIp();
  }

  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    const latestOverride = readQueryOverride();
    const latestManual = readManualLanguage();
    if (latestOverride) {
      hasManualChoice = true;
      apply(latestOverride);
    } else if (latestManual) {
      hasManualChoice = true;
      apply(latestManual);
    } else {
      void syncFromIp();
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== manualKey) return;
    const next = normalizeLanguage(event.newValue);
    if (next) {
      hasManualChoice = true;
      apply(next);
    }
  });

  return {
    current: () => language,
    get: () => language,
    set: setManual,
    text,
    onChange: (listener) => document.addEventListener("site-language-change", listener),
  };
})();
