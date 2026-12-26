# GuardiaPhish

[![CI](https://github.com/carlosatencia27/GuardiaPhish/actions/workflows/ci.yml/badge.svg)](https://github.com/carlosatencia27/GuardiaPhish/actions/workflows/ci.yml)

> **In English:** a Manifest V3 browser extension that detects lookalike and phishing pages (homoglyphs, typosquatting, brand names in subdomains, insecure login forms). Every warning explains its reason. Analysis runs entirely in the browser, with two permissions and no runtime dependencies. Tested with unit tests, a labeled URL corpus and end-to-end tests in real Chromium.

**Extensión de navegador que detiene páginas que se hacen pasar por tu banco o por una marca conocida.** Todo el análisis ocurre en tu navegador: no envía a ningún servidor las páginas que visitas.

![GuardiaPhish detiene una imitación de PayPal y explica el motivo](docs/bloqueo.png)

## El problema

Una página falsa casi nunca se delata por su diseño, que es una copia. Se delata por su **dirección**: `paypa1` con un uno, `bancolombia.com.ingreso.example`, o letras cirílicas que se ven iguales a las latinas. Revisar eso a ojo, con prisa y desde un mensaje de texto, falla.

## Qué detecta

| Señal | Ejemplo |
|---|---|
| Caracteres parecidos, también en otros alfabetos | `paypa1`, `rnicrosoft`, `xn--pypal-4ve` |
| Una letra cambiada, sobrante o faltante | `amazom`, `nettflix` |
| Dirección real usada como adorno | `bancolombia.com.ingreso.example` |
| Marca junto a palabras de confianza | `nequi-desbloquear.example` |
| Destino escondido tras una `@` | `https://google.com@malo.example` |
| Contraseña sin cifrar, o enviada a otro sitio, a una IP o por correo | formulario en `http://` |
| Página que se presenta como una marca y pide contraseña fuera de su sitio | título "PayPal: inicia sesión" |

Cada señal suma puntos y tiene un motivo escrito. Desde 35 puntos muestra un aviso; desde 70 detiene la página y tú decides si entras.

## Probarlo

1. Descarga el repositorio: **Code → Download ZIP**, y descomprímelo.
2. Abre `chrome://extensions` (también funciona en Edge y Brave) y activa **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y elige la carpeta.
4. Abre `http://paypal-verificar.example`. Ese dominio no existe, así que es seguro: GuardiaPhish lo detiene por su nombre.

## Arquitectura

```mermaid
flowchart LR
  N[Navegación] --> SW[Service worker]
  P[Página cargada] -->|título, texto, formularios| SW
  SW --> E[Motor de análisis<br/>funciones puras]
  E -->|puntos y motivos| SW
  SW -->|70 o más| B[Página de bloqueo]
  SW -->|35 a 69| A[Aviso en la página]
  SW -->|solo sitios con riesgo| H[(Historial local)]
```

- `src/engine/`: el análisis. No usa APIs del navegador, por eso se prueba con Node en milisegundos.
- `src/background.js`: decide y guarda. No conserva estado en variables, porque Chrome apaga los service workers.
- `src/content.js`: describe la página y muestra el aviso dentro de un Shadow DOM cerrado. No decide nada.

## Resultados medidos

Sobre [`tests/corpus.json`](tests/corpus.json), que se revisa en cada cambio:

| Conjunto | Total | Resultado |
|---|---|---|
| Direcciones legítimas | 60 | 0 bloqueadas por error, 2 avisos de más |
| Direcciones engañosas | 54 | 51 detectadas: 44 bloqueadas y 7 con aviso |

El corpus es propio y pequeño, así que mide regresiones y **no** predice la tasa de acierto en internet. Los dos avisos de más son `microsoft.github.io` y `paypay.ne.jp`: legítimos, pero idénticos en forma a una imitación.

```bash
npm ci
npm test                          # motor y cifrado
npx playwright install chromium
npm run e2e                       # la extensión instalada en Chromium
```

## Qué cambió desde la versión 1

Una revisión de la primera versión mostró estos errores. Quedan escritos para que se vea qué cambió y por qué:

| Versión 1 | Versión 2 |
|---|---|
| Bloqueaba cualquier dirección con `@`, incluidos los canales de YouTube | Solo cuenta si la `@` esconde el destino real |
| Aceptaba como oficial todo dominio terminado en `paypal.com`, como `login-paypal.com` | Compara el dominio registrado completo |
| Decía consultar Google Safe Browsing, pero lo simulaba | No afirma nada que no haga |
| El panel siempre mostraba "Sitio Seguro" | Muestra el análisis real de la pestaña |
| Exportaba con una clave fija escrita en el código | Usa una contraseña de la persona, PBKDF2 (600.000 iteraciones) y AES-256-GCM |
| Interceptaba toda navegación y rompía los formularios enviados por POST | Solo interviene cuando hay riesgo alto |
| El análisis del contenido nunca llegaba a mostrar un aviso | Funciona, y tiene prueba de punta a punta |
| Pedía 8 permisos y acceso a todos los sitios, y guardaba todo lo visitado | Pide 2 permisos y guarda solo sitios con riesgo |

## Limitaciones y qué mejoraría

- **No conoce todos los sitios falsos.** Si la dirección no imita a ninguna de las 17 marcas incluidas ni usa palabras sospechosas, no la detecta (en el corpus: `entrega-paquete`, `bit-regalo` y `multas-transito`). Una lista de amenazas actualizada cubriría parte de esto.
- El content script necesita leer las páginas para revisar sus formularios. Por eso Chrome avisa que la extensión puede leer datos de los sitios.
- El bloqueo ocurre cuando la navegación ya empezó: el sitio puede recibir la primera petición, pero no lo que escribirías en él.
- Los dominios de país se resuelven con una lista corta, no con la Public Suffix List completa.
- Complementa la protección del navegador; no la reemplaza.

## Licencia

MIT © Carlos Daniel Atencia. Los nombres de marcas se usan solo para detectar suplantaciones; este proyecto no tiene relación con ellas. Para reportar un fallo de seguridad, mira [SECURITY.md](SECURITY.md).

---

**Created By: Carlos Atencia**
