/** Caracteres que a simple vista se confunden con una letra latina. */
const CONFUSABLE = {
  0: 'o', 1: 'l', 3: 'e', 4: 'a', 5: 's', 7: 't', i: 'l', '|': 'l',
  а: 'a', с: 'c', ԁ: 'd', е: 'e', һ: 'h', і: 'l', ј: 'j', к: 'k', ӏ: 'l', м: 'm', н: 'h', о: 'o', р: 'p', ѕ: 's', т: 't', у: 'y', х: 'x', в: 'b',
  α: 'a', ε: 'e', ι: 'l', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x', ı: 'l', ɡ: 'g'
};

/** Reduce un texto a su "silueta": dos textos con la misma silueta se ven casi iguales. */
export function skeleton(text) {
  const plain = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  return [...plain].map((c) => CONFUSABLE[c] ?? c).join('').replaceAll('rn', 'm').replaceAll('vv', 'w');
}

/** true si a y b difieren en una sola letra: cambiada, sobrante, faltante o intercambiada con la vecina. */
export function oneEditApart(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) [a, b] = [b, a];
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  if (a.slice(i + 1) === b.slice(i + 1)) return true;
  return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

/** Mezclar alfabetos en una misma palabra casi nunca es legítimo. */
export function mixesScripts(text) {
  return [/\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u].filter((s) => s.test(text)).length > 1;
}
