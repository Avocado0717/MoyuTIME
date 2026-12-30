const CHINESE_COUNTRIES = new Set(['CN', 'HK', 'MO', 'TW']);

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
  return /^zh(?:-|$)/i.test(preferred) ? 'zh-CN' : 'en';
}

export function resolveLanguage({ country, acceptLanguage } = {}) {
  const code = normalizeCountry(country);
  if (code) {
    return {
      country: code,
      language: CHINESE_COUNTRIES.has(code) ? 'zh-CN' : 'en',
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
