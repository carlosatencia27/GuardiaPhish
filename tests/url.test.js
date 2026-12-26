import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { domainToASCII } from 'node:url';
import { registrableDomain } from '../src/engine/brands.js';
import { mixesScripts, oneEditApart, skeleton } from '../src/engine/lookalike.js';
import { decodeLabel } from '../src/engine/punycode.js';
import { evaluate } from '../src/engine/risk.js';

const level = (url, options) => evaluate(url, options).level;

test('punycode: decodifica igual que codifica Node', () => {
  for (const text of ['españa', 'bücher', 'раураӏ', 'pаypal', '例え', 'münchen-café']) assert.equal(decodeLabel(domainToASCII(text)), text);
  assert.equal(decodeLabel('normal'), 'normal');
  assert.equal(decodeLabel('xn--!!'), 'xn--!!');
});

test('dominio registrable, también en dominios de país', () => {
  assert.equal(registrableDomain('a.b.tienda.com'), 'tienda.com');
  assert.equal(registrableDomain('www.tienda.com.co'), 'tienda.com.co');
});

test('siluetas y letras cambiadas', () => {
  assert.equal(skeleton('PAYPA1'), skeleton('paypal'));
  assert.equal(skeleton('rnicrosoft'), skeleton('microsoft'));
  assert.ok(oneEditApart('amazom', 'amazon') && oneEditApart('payapl', 'paypal') && oneEditApart('nettflix', 'netflix'));
  assert.ok(!oneEditApart('gitlab', 'github') && !oneEditApart('paypal', 'paypal'));
  assert.ok(mixesScripts('pаypal') && !mixesScripts('paypal'));
});

test('regresión v1: una @ en la ruta no es un engaño', () => {
  assert.equal(level('https://www.youtube.com/@NASA'), 'green');
  assert.equal(level('https://google.com@malo.example/'), 'red');
});

test('regresión v1: terminar igual que una marca no vuelve oficial a un dominio', () => {
  assert.notEqual(level('https://login-paypal.com/'), 'green');
  assert.notEqual(level('https://verify.secure-paypal.com/'), 'green');
});

test('la decisión de la persona manda sobre el análisis', () => {
  assert.equal(level('https://paypa1.example/', { trusted: ['paypa1.example'] }), 'green');
  assert.equal(level('https://wikipedia.org/', { blocked: ['wikipedia.org'] }), 'red');
});

test('cada aviso explica su motivo', () => {
  for (const url of corpus.phishing) { const r = evaluate(url); if (r.level !== 'green') assert.ok(r.reasons.length > 0, url); }
});

const corpus = JSON.parse(readFileSync(new URL('./corpus.json', import.meta.url), 'utf8'));
test('corpus: ningún sitio legítimo se bloquea y la detección no baja', () => {
  const by = (urls, want) => urls.filter((u) => want.includes(level(u)));
  const falseBlocks = by(corpus.legit, ['red']);
  const falseWarnings = by(corpus.legit, ['yellow']);
  const caught = by(corpus.phishing, ['red', 'yellow']);
  const missed = by(corpus.phishing, ['green']);
  console.log(`legítimos: ${corpus.legit.length}, bloqueados por error: ${falseBlocks.length}, avisos de más: ${falseWarnings.length} ${falseWarnings.join(' ')}`);
  console.log(`engañosos: ${corpus.phishing.length}, detectados: ${caught.length} (bloqueados ${by(corpus.phishing, ['red']).length}), sin detectar: ${missed.join(' ')}`);
  assert.deepEqual(falseBlocks, []);
  assert.ok(falseWarnings.length <= 2);
  assert.ok(caught.length / corpus.phishing.length >= 0.9);
});
