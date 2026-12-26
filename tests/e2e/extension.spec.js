import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';

/** Prueba la extensión instalada en Chromium. Todos los sitios son locales: *.example apunta a este servidor. */
const root = fileURLToPath(new URL('../../', import.meta.url));
const PAGES = {
  'tienda.example': '<title>Tienda</title><h1>Tienda</h1><p>Hola</p>',
  'foro.example': '<title>Foro</title><h1>Entrar al foro</h1><form action="/entrar"><label>Clave <input type="password"></label></form>',
  'promo.example': '<title>PayPal: inicia sesión</title><h1>PayPal</h1><p>Su cuenta fue suspendida</p><form action="http://recolector.example/x"><input type="password"></form>'
};
let server, context, extension;

test.beforeAll(async () => {
  server = createServer((req, res) => {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(PAGES[req.headers.host] ?? `<title>Falso</title><h1>Sitio de prueba</h1>`);
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    viewport: { width: 1000, height: 560 },
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`, `--host-resolver-rules=MAP *.example 127.0.0.1:${server.address().port}`]
  });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  extension = { worker, base: `chrome-extension://${new URL(worker.url()).host}/` };
  mkdirSync(`${root}docs`, { recursive: true });
});
test.afterAll(async () => { await context?.close(); server?.close(); });

const lastResult = (host) => extension.worker.evaluate(async (h) => {
  const all = await chrome.storage.session.get(null);
  const [key, value] = Object.entries(all).filter(([k, v]) => k.startsWith('tab:') && v.host === h).at(-1) ?? [];
  return key ? { tab: Number(key.slice(4)), ...value } : null;
}, host);
const banners = (page) => page.evaluate(() => [...document.documentElement.children].filter((e) => e.tagName === 'DIV').length);

test('un sitio normal abre sin avisos', async () => {
  const page = await context.newPage();
  await page.goto('http://tienda.example/');
  await expect(page.getByRole('heading')).toHaveText('Tienda');
  await expect.poll(async () => (await lastResult('tienda.example'))?.level).toBe('green');
  expect(await banners(page)).toBe(0);
  await page.close();
});

test('una imitación se detiene, explica el motivo y respeta la decisión de entrar', async () => {
  const page = await context.newPage();
  await page.goto('http://paypal-verificar.example/').catch(() => {}); // la extensión corta esta carga
  await expect(page).toHaveURL(/blocked\.html/);
  await expect(page.locator('#host')).toHaveText('paypal-verificar.example');
  await expect(page.locator('#reasons li')).toContainText(['Usa el nombre de paypal']);
  await page.screenshot({ path: `${root}docs/bloqueo.png` });
  await page.getByRole('button', { name: 'Entrar de todos modos' }).click();
  await expect(page.getByRole('heading')).toHaveText('Sitio de prueba');
  await expect.poll(() => banners(page)).toBe(1); // entra, pero con el aviso a la vista
  await page.close();
});

test('una contraseña sin cifrar muestra un aviso y deja seguir', async () => {
  const page = await context.newPage();
  await page.goto('http://foro.example/');
  await expect.poll(() => banners(page)).toBe(1);
  expect((await lastResult('foro.example')).level).toBe('yellow');
  await page.screenshot({ path: `${root}docs/aviso.png` });
  await page.close();
});

test('la dirección parece normal, pero el contenido delata la suplantación', async () => {
  const page = await context.newPage();
  await page.goto('http://promo.example/').catch(() => {});
  await expect(page).toHaveURL(/blocked\.html/);
  await expect(page.locator('#reasons')).toContainText('Se presenta como paypal');
  await page.close();
});

test('el panel muestra el estado real y permite confiar en un sitio', async () => {
  const site = await context.newPage();
  await site.goto('http://foro.example/');
  await expect.poll(async () => (await lastResult('foro.example'))?.level).toBe('yellow');
  const { tab } = await lastResult('foro.example');
  const popup = await context.newPage();
  await popup.goto(`${extension.base}src/ui/popup.html?tab=${tab}`);
  await expect(popup.locator('#level')).toHaveText('Revisa antes de escribir tus datos');
  await popup.getByRole('button', { name: 'Confiar en este sitio' }).click();
  await expect.poll(async () => (await lastResult('foro.example'))?.level).toBe('green');
  await site.close();
});

test('el historial guarda solo sitios con riesgo y exporta cifrado', async () => {
  const page = await context.newPage();
  await page.goto(`${extension.base}src/ui/history.html`);
  await expect(page.locator('#rows')).toContainText('paypal-verificar.example');
  await expect(page.locator('#rows')).not.toContainText('tienda.example');
  await page.locator('#password').fill('una clave de prueba');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Guardar copia' }).click()]);
  const path = await download.path();
  await page.locator('#file').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: readFileSync(path) });
  await expect(page.locator('#status')).toContainText('Estás viendo la copia');
  await expect(page.locator('#rows')).toContainText('paypal-verificar.example');
  await page.close();
});
