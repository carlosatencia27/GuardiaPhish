import { pageSignals } from './page.js';
import { urlSignals } from './url.js';

export const RED = 70;
export const YELLOW = 35;

export const hostOf = (url) => new URL(url).hostname.replace(/^www\./, '');

/** Suma las señales y decide el nivel. Cada punto tiene un motivo que se muestra a la persona. */
export function verdict(host, signals) {
  const score = Math.min(100, signals.reduce((sum, s) => sum + s.points, 0));
  return { host, score, level: score >= RED ? 'red' : score >= YELLOW ? 'yellow' : 'green', reasons: signals.map((s) => s.text) };
}

/** Lo que la persona decidió manda sobre el análisis. */
export function evaluate(url, { trusted = [], blocked = [], features = null } = {}) {
  const host = hostOf(url);
  if (blocked.includes(host)) return { host, score: 100, level: 'red', reasons: ['Tú bloqueaste este sitio'] };
  if (trusted.includes(host)) return { host, score: 0, level: 'green', reasons: ['Tú marcaste este sitio como confiable'] };
  return verdict(host, [...urlSignals(url), ...(features ? pageSignals({ ...features, url }) : [])]);
}
