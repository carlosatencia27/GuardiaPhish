import { evaluate, hostOf } from './engine/risk.js';

/**
 * Service worker. Chrome lo apaga cuando no hay trabajo, así que aquí no se guarda nada en variables:
 * lo permanente va en storage.local y lo de esta sesión del navegador en storage.session.
 */
const BADGE = { red: ['!', '#d63031'], yellow: ['?', '#e08e0b'], green: ['', '#2d9d5c'] };
const MAX_HISTORY = 200;
const isWeb = (url) => /^https?:/.test(url ?? '');

const lists = () => chrome.storage.local.get({ trusted: [], blocked: [] });

async function wasAllowed(host) {
  const { allowed } = await chrome.storage.session.get({ allowed: [] });
  return allowed.includes(host);
}

/** El historial solo guarda sitios con riesgo, y solo el dominio: no es un registro de navegación. */
async function remember(result) {
  const { history } = await chrome.storage.local.get({ history: [] });
  const last = history[0];
  if (last?.host === result.host && last.level === result.level && Date.now() - last.time < 60_000) return;
  await chrome.storage.local.set({ history: [{ time: Date.now(), ...result }, ...history].slice(0, MAX_HISTORY) });
}

async function apply(tabId, url, features) {
  const result = evaluate(url, { ...(await lists()), features });
  const allowed = await wasAllowed(result.host);
  const [text, color] = BADGE[result.level];
  await Promise.all([
    chrome.storage.session.set({ [`tab:${tabId}`]: { ...result, url } }),
    chrome.action.setBadgeText({ tabId, text }),
    chrome.action.setBadgeBackgroundColor({ tabId, color }),
    result.level === 'green' ? null : remember(result)
  ]);
  if (result.level === 'red' && !allowed) await chrome.tabs.update(tabId, { url: chrome.runtime.getURL('src/ui/blocked.html') });
  return { ...result, allowed };
}

chrome.webNavigation.onBeforeNavigate.addListener(({ frameId, tabId, url }) => {
  if (frameId === 0 && isWeb(url)) apply(tabId, url).catch(() => {}); // la pestaña pudo cerrarse mientras tanto
});

chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(`tab:${tabId}`));

async function decide({ type, host }) {
  const saved = await lists();
  const without = (list) => list.filter((h) => h !== host);
  if (type === 'allow-once') {
    const { allowed } = await chrome.storage.session.get({ allowed: [] });
    await chrome.storage.session.set({ allowed: [...new Set([...allowed, host])] });
  } else if (type === 'trust') await chrome.storage.local.set({ trusted: [...without(saved.trusted), host], blocked: without(saved.blocked) });
  else if (type === 'block') await chrome.storage.local.set({ blocked: [...without(saved.blocked), host], trusted: without(saved.trusted) });
  else if (type === 'forget') await chrome.storage.local.set({ trusted: without(saved.trusted), blocked: without(saved.blocked) });
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const fromExtension = sender.url?.startsWith(chrome.runtime.getURL(''));
  if (message.type === 'page' && sender.frameId === 0 && isWeb(sender.url)) {
    // La dirección sale del navegador, no de lo que diga la página.
    apply(sender.tab.id, sender.url, message.features).then(reply, () => reply(null));
    return true;
  }
  if (fromExtension && ['allow-once', 'trust', 'block', 'forget'].includes(message.type)) {
    decide({ type: message.type, host: hostOf(`https://${message.host}`) }).then(() => reply(true), () => reply(false));
    return true;
  }
});
