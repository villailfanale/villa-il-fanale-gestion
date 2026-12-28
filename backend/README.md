# Conector gratuito de solicitudes

Este Google Apps Script recibe las solicitudes de la página pública en una hoja de cálculo y permite que la aplicación administrativa las consulte mediante una clave privada.

La URL de implementación se coloca en `reservar/config.js` y en **Conexiones** dentro de la aplicación.

Propiedades privadas necesarias en Apps Script:

- `ADMIN_KEY`: clave larga y privada para que la app de gestión pueda leer solicitudes.
- `NOTIFY_EMAIL`: correo que recibirá cada solicitud nueva. Para Villa il Fanale: `juanleonflesca@gmail.com`.

Después de actualizar `Code.gs`, crear una nueva implementación o editar la implementación web existente para que la URL pública use la versión nueva del script.

## Remitente institucional
La implementación debe ejecutarse como villailfanale@gmail.com, con acceso a la hoja y autorización de MailApp. Mantener NOTIFY_EMAIL como juanleonflesca@gmail.com y ADMIN_KEY existente. El nombre y replyTo no cambian por sí solos el remitente real. Verificar una solicitud de prueba antes de retirar la implementación anterior.

## Aviso por mail (diciembre 2026)
- El mail de aviso sale de la cuenta que **ejecuta** la implementación. Para que llegue desde villailfanale@gmail.com, el script tiene que estar implementado desde esa cuenta ("Ejecutar como: Yo").
- Destino: propiedad NOTIFY_EMAIL, o juanleonflesca@gmail.com si no está cargada.
- El mail no le responde nada al huésped: solo avisa y trae el botón "Ver solicitud en el sistema" (?solicitud=ID), que abre la solicitud en la app para aceptarla o escribirle por WhatsApp.
- Antes de guardar, el script revisa reservar/ocupado.json y ocupado-externo.json en GitHub y rechaza fechas ocupadas. Máximo 4 huéspedes.
