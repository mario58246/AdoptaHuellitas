# Adopta Huellitas — información general

Plataforma web para gestionar rescates, adopciones responsables, historial médico y seguimiento post-adopción durante 24 meses.

## Propósito

La aplicación reúne en un solo lugar el trabajo del refugio y el recorrido de cada adoptante: registro de mascotas rescatadas, control de su salud, recepción y revisión de solicitudes de adopción, publicación de historias y seguimiento posterior a la adopción.

## Módulos

- **Catálogo público:** lista de mascotas disponibles con foto, datos principales e historia.
- **Solicitudes de adopción:** formulario del adoptante, revisión del refugio y comunicación de la decisión.
- **Recogida:** una vez aprobada la adopción, el adoptante puede coordinar la entrega con el refugio.
- **Historias:** relatos de adopciones, enviados a revisión antes de aparecer en el muro público.
- **Seguimiento post-adopción:** 15 reportes programados durante 24 meses, con evidencia enviada por el adoptante y validación del refugio.
- **Administración:** gestión de mascotas, solicitudes, historias, reportes y usuarios.

## Arquitectura

- Backend con Django, Django REST Framework y autenticación JWT.
- Frontend con Angular, componentes standalone y estilos propios.
- Base de datos SQLite en desarrollo y PostgreSQL en producción.
- Almacenamiento de imágenes en Cloudinary cuando la aplicación está desplegada.

## Estado del proyecto

Este documento conserva únicamente la descripción funcional del proyecto. La documentación operativa, las instrucciones de instalación y despliegue se encuentran en `README.md`.
