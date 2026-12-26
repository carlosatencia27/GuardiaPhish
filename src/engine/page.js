import { BRANDS, isOfficial, registrableDomain } from './brands.js';
import { isLocal } from './url.js';

const URGENCY = ['suspendid', 'bloquead', 'últimas 24 horas', 'acción requerida', 'verifique su cuenta', 'verifica tu cuenta', 'account suspended', 'action required', 'verify your account'];

/**
 * Analiza lo que la página muestra. Solo opina si pide una contraseña:
 * una noticia que menciona a un banco no es sospechosa.
 * features = { url, title, text, hasPassword, formTargets }
 */
export function pageSignals(features) {
  const url = new URL(features.url);
  const host = url.hostname;
  if (!features.hasPassword || isLocal(host)) return [];
  const signals = [];

  if (url.protocol === 'http:') signals.push({ id: 'sin-cifrar', points: 45, text: 'Pide una contraseña en una conexión sin cifrar (HTTP)' });

  for (const target of features.formTargets) {
    if (target.startsWith('mailto:')) {
      signals.push({ id: 'correo', points: 60, text: 'El formulario envía los datos por correo electrónico' });
      continue;
    }
    if (!/^https?:/.test(target)) continue;
    const to = new URL(target).hostname;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(to) && !isLocal(to)) signals.push({ id: 'envio-ip', points: 60, text: `El formulario envía los datos a la dirección IP ${to}` });
    else if (registrableDomain(to) !== registrableDomain(host)) signals.push({ id: 'envio-externo', points: 30, text: `El formulario envía los datos a otro sitio: ${to}` });
  }

  const words = features.title.toLowerCase().split(/[^\p{L}\p{N}]+/u);
  const brand = BRANDS.find((b) => words.includes(b.name) && !isOfficial(b, host));
  if (brand) signals.push({ id: 'titulo', points: 45, text: `Se presenta como ${brand.name} y pide contraseña, pero no es su sitio oficial` });

  const text = features.text.toLowerCase();
  if (URGENCY.some((u) => text.includes(u))) signals.push({ id: 'urgencia', points: 20, text: 'Mete prisa con amenazas de bloqueo o suspensión' });

  return signals.filter((s, i) => signals.findIndex((o) => o.id === s.id) === i);
}
