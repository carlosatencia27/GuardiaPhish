/** Decodifica una etiqueta IDN ("xn--...") a Unicode. Algoritmo de RFC 3492. */
export function decodeLabel(label) {
  if (!label.startsWith('xn--')) return label;
  const input = label.slice(4);
  const cut = input.lastIndexOf('-');
  const output = cut > 0 ? [...input.slice(0, cut)] : [];
  let n = 128, i = 0, bias = 72;

  for (let pos = cut > 0 ? cut + 1 : 0; pos < input.length;) {
    const start = i;
    for (let w = 1, k = 36; ; k += 36) {
      const c = input.charCodeAt(pos++);
      const digit = c >= 48 && c <= 57 ? c - 22 : c >= 97 && c <= 122 ? c - 97 : NaN;
      if (Number.isNaN(digit)) return label; // etiqueta mal formada: se deja como está
      i += digit * w;
      const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
      if (digit < t) break;
      w *= 36 - t;
    }
    const size = output.length + 1;
    let delta = start === 0 ? Math.floor((i - start) / 700) : Math.floor((i - start) / 2);
    delta += Math.floor(delta / size);
    let k = 0;
    for (; delta > 455; k += 36) delta = Math.floor(delta / 35);
    bias = k + Math.floor((36 * delta) / (delta + 38));
    n += Math.floor(i / size);
    i %= size;
    if (n > 0x10ffff) return label;
    output.splice(i++, 0, String.fromCodePoint(n));
  }
  return output.join('');
}
