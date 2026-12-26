# Política de seguridad

## Reportar una vulnerabilidad

Abre un aviso privado en la pestaña **Security → Report a vulnerability** de este repositorio. No publiques el detalle en un issue. Incluye los pasos para reproducirlo y su impacto.

Una dirección engañosa que GuardiaPhish no detecta no es una vulnerabilidad: abre un issue y cambia el dominio por uno terminado en `.example`.

## Decisiones de seguridad

- Dos permisos: `storage` y `webNavigation`. No tiene dependencias en ejecución ni código remoto.
- Los textos que vienen de una página se muestran con `textContent`, nunca como HTML.
- El service worker toma la dirección que informa el navegador, no la que diga la página. Las órdenes de confiar o bloquear solo se aceptan desde las pantallas de la extensión.
- El historial guarda el dominio y el motivo, no la dirección completa, y solo de sitios con riesgo.
- Las pruebas usan dominios `.example`, reservados, para no apuntar a nadie real.
