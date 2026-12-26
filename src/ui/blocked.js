const $ = (id) => document.getElementById(id);
const tab = await chrome.tabs.getCurrent();
const key = `tab:${tab?.id}`;
const result = (await chrome.storage.session.get(key))[key];

if (result) {
  $('host').textContent = result.host;
  $('reasons').append(...result.reasons.map((text) => Object.assign(document.createElement('li'), { textContent: text })));
}
$('back').addEventListener('click', () => chrome.tabs.update({ url: 'chrome://newtab/' }));
$('continue').hidden = !result;
$('continue').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'allow-once', host: result.host });
  location.replace(result.url);
});
