import { BRANDS, LURE_WORDS, RISKY_TLDS, isOfficial, registrableDomain } from './brands.js';
import { mixesScripts, oneEditApart, skeleton } from './lookalike.js';
import { decodeLabel } from './punycode.js';

const isIp = (host) => /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[');

/** Equipos de la propia red: no se analizan. */
export function isLocal(host) {
  return host === 'localhost' || host.endsWith('.localhost') || host === '[::1]' || !(host.includes('.') || host.startsWith('['))
    || /^(127|10|192\.168|169\.254|172\.(1[6-9]|2\d|3[01]))\./.test(host) && isIp(host);
}

const lures = (tokens) => tokens.filter((t) => LURE_WORDS.includes(t)).length;

/** Busca la peor imitación de una marca dentro de la dirección. Devuelve una señal o null. */
function brandSignal(brand, host, labels) {
  if (isOfficial(brand, host)) return null;
  const domain = registrableDomain(host);
  const ownLabel = labels[labels.length - domain.split('.').length];
  const name = brand.name;
  const signal = (points, text) => ({ id: 'marca', points, text });

  if (brand.domains.some((d) => `.${host}`.includes(`.${d}.`))) {
    return signal(75, `Pone la dirección real de ${name} al principio, pero el sitio es de "${domain}"`);
  }

  let worst = null;
  const keep = (points, text) => { if (!worst || points > worst.points) worst = signal(points, text); };

  for (const label of labels.slice(0, -1)) {
    const tokens = label.split('-').filter(Boolean);
    const lure = lures(labels.slice(0, -1).flatMap((l) => l.split('-'))) > 0;
    for (const token of tokens) {
      if (token === name) {
        if (lure) keep(75, `Usa el nombre de ${name} junto a palabras como "verificar" o "cuenta", y no es su sitio oficial`);
        else if (!brand.generic) keep(45, `Usa el nombre de ${name}, pero no es su sitio oficial`);
      } else if (skeleton(token) === skeleton(name)) {
        keep(80, `"${token}" imita el nombre de ${name} con caracteres parecidos`);
      } else if (name.length >= 6 && oneEditApart(token, name)) {
        keep(lure ? 75 : 45, `"${token}" se parece a ${name} con una letra distinta`);
      }
    }
    const glued = label === ownLabel && label !== name && (label.startsWith(name) || label.endsWith(name));
    if (glued && LURE_WORDS.some((w) => label.replace(name, '').includes(w))) {
      keep(75, `Une el nombre de ${name} con una palabra de confianza, y no es su sitio oficial`);
    }
  }
  return worst;
}

/** Analiza solo la dirección, antes de que cargue la página. Función pura: no usa la red ni guarda nada. */
export function urlSignals(rawUrl) {
  const url = new URL(rawUrl);
  const host = url.hostname.replace(/\.$/, '');
  if (isLocal(host)) return [];
  const signals = [];

  if (url.username || url.password) {
    const disguised = decodeURIComponent(url.username).includes('.');
    signals.push({ id: 'usuario', points: disguised ? 75 : 40, text: `Lo que va antes de "@" es un disfraz: el sitio real es "${host}"` });
  }
  if (isIp(host)) {
    signals.push({ id: 'ip', points: 40, text: 'Usa una dirección IP en vez de un nombre' });
    return signals;
  }

  const labels = host.split('.').map(decodeLabel);
  const brand = BRANDS.map((b) => brandSignal(b, host, labels)).filter(Boolean).sort((a, b) => b.points - a.points)[0];
  if (brand) signals.push(brand);

  if (labels.some(mixesScripts)) signals.push({ id: 'alfabetos', points: 40, text: 'Mezcla letras de alfabetos distintos en una palabra' });

  const lureCount = lures(labels.slice(0, -1).flatMap((l) => l.split('-')));
  if (!brand && lureCount >= 2) signals.push({ id: 'palabras', points: lureCount > 2 ? 40 : 20, text: 'Acumula palabras de confianza o urgencia en su nombre' });
  if (RISKY_TLDS.includes(labels.at(-1))) signals.push({ id: 'terminacion', points: 15, text: `Termina en ".${labels.at(-1)}", frecuente en sitios desechables` });
  if (labels.length > 5) signals.push({ id: 'subdominios', points: 15, text: 'Tiene demasiados subdominios' });
  return signals;
}
