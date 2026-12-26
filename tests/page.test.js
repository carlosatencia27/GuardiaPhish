import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open, seal } from '../src/engine/crypto.js';
import { evaluate } from '../src/engine/risk.js';

const page = (url, extra = {}) => evaluate(url, { features: { title: '', text: '', hasPassword: true, formTargets: [], ...extra } });

test('contraseña sin cifrar: avisa', () => assert.equal(page('http://tienda.example/').level, 'yellow'));
test('login normal en HTTPS: no molesta', () => assert.equal(page('https://tienda.example/', { formTargets: ['https://tienda.example/entrar'] }).level, 'green'));
test('página que se hace pasar por una marca y envía a otro sitio: bloquea', () => {
  const r = page('https://promo.example/', { title: 'PayPal - Inicia sesión', formTargets: ['https://recolector.example/x'] });
  assert.equal(r.level, 'red');
  assert.equal(r.reasons.length, 2);
});
test('envío a una IP o por correo suma riesgo', () => {
  assert.equal(page('https://a.example/', { formTargets: ['http://203.0.113.5/x'] }).level, 'yellow');
  assert.equal(page('https://a.example/', { formTargets: ['mailto:x@y.example'] }).level, 'yellow');
});
test('noticia que habla de un banco y no pide contraseña: no molesta', () => {
  assert.equal(page('https://noticias.example/', { hasPassword: false, title: 'Bancolombia anuncia cambios', text: 'su cuenta fue suspendida' }).level, 'green');
});
test('sitio oficial con su propio nombre: no molesta', () => assert.equal(page('https://www.paypal.com/signin', { title: 'PayPal' }).level, 'green'));

test('la copia cifrada solo abre con su contraseña y detecta cambios', async () => {
  const data = [{ host: 'ñandú.example', reasons: ['ok'] }];
  const file = await seal(data, 'una clave larga');
  assert.ok(!file.includes('example'));
  assert.deepEqual(await open(file, 'una clave larga'), data);
  await assert.rejects(open(file, 'otra clave larga'), /incorrecta/);
  const changed = JSON.parse(file); changed.data = (changed.data[0] === 'A' ? 'B' : 'A') + changed.data.slice(1);
  await assert.rejects(open(JSON.stringify(changed), 'una clave larga'), /alterado/);
  await assert.rejects(seal(data, 'corta'), /al menos/);
  await assert.rejects(open('{}', 'una clave larga'), /no es un historial/);
});
