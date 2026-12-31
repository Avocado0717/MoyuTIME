const CHINESE_COUNTRIES = new Set(['CN', 'HK', 'MO', 'TW']);
const COUNTRY_LANGUAGES = new Map([
  ['JP', 'ja'],
  ['KR', 'ko'],
]);

export function normalizeCountry(country) {
  if (typeof country !== 'string') return null;
  const code = country.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1') return null;
  return code;
}

export function languageFromAcceptLanguage(header) {
  if (typeof header !== 'string' || !header.trim()) return null;
  const preferred = header.split(',')[0]?.split(';')[0]?.trim();
  if (!preferred) return null;
  if (/^zh(?:-|$)/i.test(preferred)) return 'zh-CN';
  if (/^ja(?:-|$)/i.test(preferred)) return 'ja';
  if (/^ko(?:-|$)/i.test(preferred)) return 'ko';
  return 'en';
}

export function resolveLanguage({ country, acceptLanguage } = {}) {
  const code = normalizeCountry(country);
  if (code) {
    const language = CHINESE_COUNTRIES.has(code)
      ? 'zh-CN'
      : (COUNTRY_LANGUAGES.get(code) || 'en');
    return {
      country: code,
      language,
      source: 'ip',
    };
  }
  const headerLanguage = languageFromAcceptLanguage(acceptLanguage);
  return {
    country: null,
    language: headerLanguage || 'en',
    source: headerLanguage ? 'header' : 'default',
  };
}
