import { open, seal } from '../engine/crypto.js';

const $ = (id) => document.getElementById(id);
const LEVEL = { red: 'Alto', yellow: 'Medio' };
const say = (text) => { $('status').textContent = text; };
const cell = (text) => Object.assign(document.createElement('td'), { textContent: text });
const load = async () => (await chrome.storage.local.get({ history: [] })).history;

function show(history) {
  $('empty').hidden = history.length > 0;
  $('rows').replaceChildren(...history.map((h) => {
    const row = document.createElement('tr');
    row.append(cell(new Date(h.time).toLocaleString('es-CO')), cell(h.host), cell(LEVEL[h.level] ?? ''), cell(h.reasons.join('. ')));
    return row;
  }));
}

async function attempt(action) {
  try { await action(); } catch (error) { say(error.message); }
}

$('export').addEventListener('click', () => attempt(async () => {
  const file = await seal(await load(), $('password').value);
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([file], { type: 'application/json' })), download: 'guardiaphish-avisos.json' });
  link.click();
  URL.revokeObjectURL(link.href);
  say('Copia guardada. Sin la contraseña nadie puede abrirla, ni siquiera tú.');
}));
$('open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', () => attempt(async () => {
  const text = await $('file').files[0].text();
  $('file').value = '';
  show(await open(text, $('password').value));
  say('Estás viendo la copia. Recarga la página para volver a los avisos actuales.');
}));
$('clear').addEventListener('click', async () => {
  if (!confirm('¿Borrar todos los avisos guardados?')) return;
  await chrome.storage.local.set({ history: [] });
  show([]);
});

show(await load());
