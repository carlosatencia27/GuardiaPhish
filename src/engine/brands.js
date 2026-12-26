/**
 * Marcas que más se suplantan y sus dominios oficiales.
 * countries: la marca usa el mismo nombre en muchos países (google.com.co, amazon.es).
 * generic: también es una palabra común; sola no basta para sospechar.
 */
export const BRANDS = [
  { name: 'google', countries: true, domains: ['google.com', 'gmail.com', 'youtube.com', 'googleapis.com', 'googleusercontent.com', 'google-analytics.com', 'withgoogle.com'] },
  { name: 'microsoft', domains: ['microsoft.com', 'live.com', 'outlook.com', 'office.com', 'microsoftonline.com', 'windows.com', 'azure.com'] },
  { name: 'apple', generic: true, domains: ['apple.com', 'icloud.com'] },
  { name: 'paypal', domains: ['paypal.com', 'paypal.me'] },
  { name: 'netflix', domains: ['netflix.com'] },
  { name: 'facebook', domains: ['facebook.com', 'fb.com', 'meta.com'] },
  { name: 'instagram', domains: ['instagram.com'] },
  { name: 'whatsapp', domains: ['whatsapp.com', 'whatsapp.net', 'wa.me'] },
  { name: 'amazon', countries: true, domains: ['amazon.com', 'amazonaws.com'] },
  { name: 'github', domains: ['github.com', 'githubusercontent.com', 'github.dev', 'github.blog'] },
  { name: 'mercadolibre', countries: true, domains: ['mercadolibre.com'] },
  { name: 'bancolombia', domains: ['bancolombia.com', 'bancolombia.com.co', 'grupobancolombia.com'] },
  { name: 'davivienda', domains: ['davivienda.com'] },
  { name: 'daviplata', domains: ['daviplata.com'] },
  { name: 'nequi', domains: ['nequi.com.co', 'nequi.com'] },
  { name: 'bbva', countries: true, domains: ['bbva.com'] },
  { name: 'bancodebogota', domains: ['bancodebogota.com', 'bancodebogota.com.co'] }
];

/** Palabras que un sitio falso suele poner en su dirección para dar confianza o apuro. */
export const LURE_WORDS = [
  'login', 'signin', 'verify', 'secure', 'account', 'update', 'billing', 'support', 'confirm', 'recover', 'wallet', 'bank',
  'verificar', 'verificacion', 'seguro', 'seguridad', 'cuenta', 'actualizar', 'pago', 'pagos', 'soporte', 'confirmar',
  'clave', 'banco', 'premio', 'bloqueo', 'desbloquear', 'ingreso', 'sucursal'
];

export const RISKY_TLDS = ['xyz', 'top', 'zip', 'click', 'icu', 'cfd', 'sbs', 'rest'];

/** Segundo nivel habitual en dominios de país: com.co, gov.co, co.uk... */
const SECOND_LEVEL = new Set(['com', 'co', 'net', 'org', 'gov', 'gob', 'edu', 'mil', 'ac', 'nom', 'ne', 'or']);

/** Dominio que alguien registró: "a.b.tienda.com.co" -> "tienda.com.co". */
export function registrableDomain(host) {
  const parts = host.split('.');
  const country = parts.length > 2 && parts.at(-1).length === 2 && SECOND_LEVEL.has(parts.at(-2));
  return parts.slice(country ? -3 : -2).join('.');
}

export function isOfficial(brand, host) {
  const domain = registrableDomain(host);
  if (brand.domains.includes(domain)) return true;
  return Boolean(brand.countries) && new RegExp(`^${brand.name}\\.([a-z]{2}|com?\\.[a-z]{2})$`).test(domain);
}
