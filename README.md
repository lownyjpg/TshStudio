# TshStudio
3D T-Shirt Design Visualizer

## Proyectos de clientes y publicación web

TshStudio mantiene una biblioteca local de proyectos preparados para publicar. Cada proyecto recibe un `publicationId` único, que se conserva dentro del archivo `.tshstudio` para que futuras publicaciones y actualizaciones puedan apuntar al mismo proyecto sin mezclar clientes.

### Estado actual
- Al guardar un proyecto, se registra su ficha en la biblioteca local.
- Se puede registrar manualmente el proyecto abierto.
- La biblioteca muestra nombre, cliente e identificador.
- Se puede quitar una ficha de la biblioteca sin borrar el archivo `.tshstudio`.
- Los proyectos antiguos siguen siendo compatibles; reciben un identificador al registrarlos o guardarlos nuevamente.
- La publicación online todavía no está conectada: no se generan enlaces falsos y no se modifican GitHub Pages, dominios ni hosting.

La biblioteca actual es un índice local de metadatos. El archivo `.tshstudio` sigue siendo el contenedor de los datos completos del proyecto.

## Arquitectura prevista para escritorio

La interfaz y el editor deben seguir independientes del proveedor de alojamiento. Al migrar a Electron, se podrá reemplazar el almacenamiento local por persistencia de escritorio sin rehacer la edición UV ni el visor.

El futuro proveedor de publicación deberá implementar estas operaciones:
1. **Crear:** subir el modelo OBJ y el atlas de textura y devolver un enlace público único.
2. **Actualizar:** reemplazar los datos de un proyecto usando el mismo `publicationId`, conservando el enlace.
3. **Consultar:** recuperar los metadatos y recursos de un proyecto publicado.
4. **Eliminar:** retirar la publicación remota sin confundirla con el archivo local.

Cada publicación debe quedar aislada por identificador. El servidor será responsable de la autorización, el almacenamiento y los enlaces públicos; no se deben incluir credenciales privadas dentro de la aplicación cliente.

Consulta `docs/CLIENT-PUBLISHING.md` para el contrato de integración previsto.
