# TshStudio — Publicación de visualizadores para clientes

## Objetivo
Permitir que la aplicación de escritorio administre múltiples proyectos independientes. Cada cliente recibe un enlace web estable que muestra únicamente su proyecto.

## Identidad del proyecto
- Cada proyecto tiene un `publicationId` UUID.
- El identificador se guarda dentro del archivo `.tshstudio`.
- Al actualizar una publicación se reutiliza el mismo identificador y, por tanto, el mismo enlace.
- Dos proyectos distintos nunca comparten el identificador.

## Estado preparado en esta versión
El módulo `modules/project-publishing.js` ofrece un registro local de fichas. Guarda solamente metadatos (ID, nombre, cliente, archivo asociado y fechas); no copia modelos ni texturas a localStorage. El archivo `.tshstudio` continúa siendo la fuente de los datos completos.

La interfaz distingue estos proyectos como **PREPARADOS**. No los llama publicados y no muestra una URL hasta que exista un proveedor remoto real.

## Contrato del futuro proveedor remoto
La integración de escritorio debe conectar un servicio con operaciones equivalentes a:

- `create(payload)` → recibe `publicationId`, metadatos, OBJ y atlas; devuelve `publicUrl`.
- `update(publicationId, payload)` → actualiza el contenido sin cambiar `publicUrl`.
- `get(publicationId)` → recupera estado y metadatos.
- `remove(publicationId)` → elimina la publicación remota.

El payload de publicación se construye desde el proyecto abierto: OBJ exportado y atlas PNG generado por el editor. No se debe enviar la biblioteca completa ni recursos de otros clientes.

## Requisitos de seguridad y aislamiento
- El servidor debe validar permisos antes de crear, actualizar o eliminar.
- Los tokens privados deben residir en el proceso principal de Electron o en un servicio seguro, nunca en el JavaScript visible del renderer.
- Cada ruta pública debe resolver un único `publicationId`.
- Los recursos de un proyecto no deben poder enumerarse desde la página pública.
- Eliminar una ficha local no debe eliminar automáticamente una publicación remota.
- Eliminar una publicación remota debe ser una acción explícita y separada.

## Restricciones de la etapa actual
No cambiar GitHub Pages, no configurar dominios, no contratar ni configurar hosting y no publicar datos reales todavía. La vista `client-view.html` existente se conserva para la previsualización local mediante `postMessage`.
