const $ = (id) => document.getElementById(id);
const LEVEL = { red: 'Riesgo alto', yellow: 'Revisa antes de escribir tus datos', green: 'Sin señales de engaño' };

const asked = Number(new URLSearchParams(location.search).get('tab'));
const tabId = asked || (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id;
const key = `tab:${tabId}`;
const result = (await chrome.storage.session.get(key))[key];

if (result) {
  $('host').textContent = result.host;
  $('level').textContent = LEVEL[result.level];
  $('level').className = result.level;
  $('reasons').append(...result.reasons.map((text) => Object.assign(document.createElement('li'), { textContent: text })));
  $('actions').hidden = false;
  for (const type of ['trust', 'block', 'forget']) {
    $(type).addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type, host: result.host });
      await chrome.tabs.update(tabId, { url: result.url });
      window.close();
    });
  }
}
