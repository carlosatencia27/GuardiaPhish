/** Cifra el historial exportado con una contraseña que solo conoce la persona (PBKDF2 + AES-256-GCM). */
const ITERATIONS = 600_000;
export const MIN_PASSWORD = 10;

const toBase64 = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function deriveKey(password, salt, iterations) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function seal(data, password) {
  if (password.length < MIN_PASSWORD) throw new Error(`Usa una contraseña de al menos ${MIN_PASSWORD} caracteres.`);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITERATIONS);
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(data)));
  return JSON.stringify({ app: 'GuardiaPhish', version: 2, iterations: ITERATIONS, salt: toBase64(salt), iv: toBase64(iv), data: toBase64(new Uint8Array(body)) });
}

export async function open(text, password) {
  let file;
  try { file = JSON.parse(text); } catch { file = null; }
  if (file?.app !== 'GuardiaPhish' || file.version !== 2) throw new Error('Este archivo no es un historial de GuardiaPhish 2.');
  if (!(file.iterations >= 100_000 && file.iterations <= 5_000_000)) throw new Error('El archivo tiene parámetros no válidos.');
  try {
    const key = await deriveKey(password, fromBase64(file.salt), file.iterations);
    const body = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(file.iv) }, key, fromBase64(file.data));
    return JSON.parse(new TextDecoder().decode(body));
  } catch { throw new Error('Contraseña incorrecta o archivo alterado.'); }
}
