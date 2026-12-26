/** Describe la página y muestra el aviso. No decide nada: el análisis está en el service worker. */
(() => {
  const collect = () => ({
    title: document.title.slice(0, 300),
    text: (document.body?.innerText ?? '').slice(0, 20_000),
    hasPassword: Boolean(document.querySelector('input[type=password]')),
    formTargets: [...document.forms].filter((f) => f.querySelector('input[type=password]')).map((f) => f.getAttribute('action')).filter(Boolean)
      .map((a) => { try { return new URL(a, location.href).href; } catch { return ''; } }).slice(0, 20)
  });

  let banner = null;
  function warn(result) {
    banner?.remove();
    banner = document.createElement('div');
    // Shadow DOM cerrado: la página no puede leer ni modificar el aviso.
    const root = banner.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = `:host{all:initial;position:fixed;top:16px;right:16px;z-index:2147483647}
      section{font:14px/1.45 system-ui,sans-serif;width:320px;box-sizing:border-box;padding:16px;border-radius:12px;background:#1d1f27;color:#f4f4f6;border:2px solid #e08e0b;box-shadow:0 12px 32px #0008}
      strong{display:block;font-size:16px;margin-bottom:6px}ul{margin:0 0 12px;padding-left:18px}
      button{font:inherit;padding:7px 14px;border:0;border-radius:8px;background:#e08e0b;color:#1d1f27;cursor:pointer}`;
    const box = document.createElement('section');
    box.setAttribute('role', 'alert');
    const title = document.createElement('strong');
    title.textContent = 'GuardiaPhish: revisa antes de escribir tus datos';
    const list = document.createElement('ul');
    for (const reason of result.reasons) list.append(Object.assign(document.createElement('li'), { textContent: reason }));
    const close = Object.assign(document.createElement('button'), { textContent: 'Entendido' });
    close.addEventListener('click', () => { banner.remove(); dismissed = true; });
    box.append(title, list, close);
    root.append(style, box);
    document.documentElement.append(banner);
  }

  let dismissed = false;
  let lastScore = -1;
  async function check() {
    const result = await chrome.runtime.sendMessage({ type: 'page', features: collect() }).catch(() => null);
    if (!result || result.level === 'green' || (dismissed && result.score <= lastScore)) return;
    lastScore = result.score;
    warn(result);
  }

  check();
  // Muchos sitios agregan el formulario después de cargar: se vuelve a revisar justo antes de escribir la contraseña.
  document.addEventListener('focusin', (e) => { if (e.target instanceof HTMLInputElement && e.target.type === 'password') check(); }, true);
})();
