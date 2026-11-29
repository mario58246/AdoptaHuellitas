# Adopta Huellitas

Plataforma full stack para gestionar rescates, adopciones responsables, historial médico y seguimiento post-adopción durante 24 meses (15 reportes).

## Arquitectura

- **Backend:** Python 3.13, Django 5.1 y Django REST Framework + SimpleJWT.
- **Frontend:** Angular 21 con componentes standalone, Tailwind CSS y CSS3 (glassmorphism).
- **Base de datos:** SQLite en desarrollo; PostgreSQL en Supabase mediante `DATABASE_URL` en producción.
- **Archivos:** almacenamiento local en `/media/` durante desarrollo y Cloudinary en producción, con soporte para URLs externas de Drive/YouTube.
- **Despliegue:** Render para la API y Vercel para la SPA.

## Estructura del repositorio

```text
AdoptaHuellitas/
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── manage.py
│   ├── requirements.txt
│   ├── config/            # settings.py, urls.py, asgi.py, wsgi.py
│   └── adopciones/        # modelos, serializers, views, services, tests y comandos de purga
└── frontend/              # Angular + Tailwind
    └── src/
```

## Configuración local (Windows / PowerShell)

### Requisitos previos

- Git.
- Python 3.13 (los ejemplos usan `py -3.13`).
- Node.js 20.19+, 22.12+ o 24+, requerido por Angular 21. El proyecto declara npm 11.7.0; Node.js incluye npm.

### 1. Clonar y crear el entorno

```powershell
git clone https://github.com/mario58246/AdoptaHuellitas.git
cd AdoptaHuellitas
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r backend\requirements.txt
```

Si PowerShell bloquea la activación, la política se puede habilitar solo para la sesión actual:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

### 2. Variables de entorno

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Para trabajar con SQLite local, `DATABASE_URL`, `SUPABASE_DB_HOST` y `CLOUDINARY_URL` permanecen vacíos. Para conectar el backend con Supabase, los datos de conexión de PostgreSQL se toman de la sección **Connect** del proyecto y se registran en `SUPABASE_DB_HOST`, `SUPABASE_DB_PORT`, `SUPABASE_DB_USER` y `SUPABASE_DB_PASSWORD`. La base suele llamarse `postgres`; si la conexión directa no está disponible, se usa la opción **Session pooler**. La contraseña correspondiente es la de PostgreSQL del proyecto, no la anon key ni la service role key.

`SUPABASE_DB_SSLMODE=require` se mantiene para la conexión segura. En despliegues que ya usan `DATABASE_URL`, esa variable tiene prioridad sobre `SUPABASE_DB_*`. Después de configurar la base, las migraciones se aplican con `python manage.py migrate`. El archivo `.env` está excluido de Git y sus credenciales no forman parte del repositorio.

### 3. Backend

```powershell
cd backend
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

API: `http://127.0.0.1:8000/api/` · Admin: `http://127.0.0.1:8000/admin/`

### 4. Frontend (otra terminal)

```powershell
cd frontend
npm ci
npm start
```

SPA: `http://localhost:4200/` · Accesos: `http://localhost:4200/ingresar` · Panel: `http://localhost:4200/admin`

La sección pública incluye Inicio (`/`), catálogo (`/catalogo`), proceso de adopción (`/como-funciona`) e historias (`/historias`). El catálogo consulta las mascotas disponibles en la API. Los adoptantes autenticados pueden enviar una historia con una foto opcional; el refugio la revisa antes de publicarla.

El acceso de adoptantes permite crear una cuenta en `/adoptante/registro` e iniciar sesión en `/adoptante/ingresar`. El registro crea usuarios sin permisos administrativos y el inicio de sesión usa JWT en `/api/token/`.

Después de las migraciones, los datos de ejemplo completos se cargan desde `backend` con `python manage.py cargar_datos_demo`. El comando funciona solo con SQLite local y se niega a escribir en PostgreSQL/Supabase. Incluye cinco mascotas de muestra, una mascota para probar bajas, tres historias (publicada, pendiente y rechazada), tres solicitudes (pendiente, aprobada y rechazada), tres registros médicos y los 15 seguimientos de la adopción aprobada. También crea `demo_adoptante` con una contraseña aleatoria que se muestra una sola vez; el comando es idempotente y esa contraseña se puede restablecer con `python manage.py changepassword demo_adoptante`.

Para cargar únicamente las cinco mascotas de ejemplo, existe `python manage.py cargar_mascotas_demo`.

## Endpoints principales

| Método | Ruta | Descripción | Acceso |
|---|---|---|---|
| POST | `/api/token/` | Obtener access + refresh token | Público |
| POST | `/api/token/refresh/` | Renovar access token | Público |
| GET/POST | `/api/mascotas/` | Catálogo / alta de mascotas | Público / Admin |
| GET | `/api/mascotas/?especie=Perro&tamaño=Mediano` | Filtros combinatorios | Público |
| GET | `/api/mascotas/bajas/` | Listado de mascotas fallecidas | Admin |
| PATCH | `/api/mascotas/{id}/` | Editar ficha o cambiar estado (en bajas solo el estado) | Admin |
| GET/POST | `/api/historial-medico/` | Ficha clínica | Público / Admin |
| GET/POST | `/api/historias/` | Leer historias publicadas / enviar historia pendiente | Público / Adoptante |
| GET | `/api/historias/mis-historias/` | Consultar las propias historias | Adoptante |
| PATCH | `/api/historias/{id}/` | Modificar una historia propia; vuelve a revisión | Adoptante |
| POST | `/api/historias/{id}/aprobar/` | Publicar una historia revisada | Admin |
| POST | `/api/historias/{id}/rechazar/` | Rechazar una historia | Admin |
| GET/POST | `/api/solicitudes/` | Consultar propias / enviar postulación | Adoptante |
| PATCH | `/api/solicitudes/{id}/` | Modificar una solicitud pendiente o en revisión | Adoptante |
| DELETE | `/api/solicitudes/{id}/` | Eliminar una solicitud pendiente o en revisión | Adoptante |
| POST | `/api/solicitudes/{id}/coordinar-recogida/` | Coordinar la recogida tras la aprobación | Adoptante |
| POST | `/api/solicitudes/{id}/aprobar/` | Aprobar y generar los 15 reportes | Admin |
| POST | `/api/solicitudes/{id}/rechazar/` | Rechazar solicitud | Admin |
| PATCH | `/api/seguimientos/{id}/enviar-evidencia/` | Cargar archivo o URL | Adoptante |
| POST | `/api/seguimientos/{id}/aprobar/` | Validar evidencia | Admin |
| POST | `/api/seguimientos/{id}/solicitar-correccion/` | Pedir corrección | Admin |

## Reglas de negocio implementadas

- Microchip con norma **ISO 11784/11785**: exactamente 15 dígitos numéricos, sin letras ni guiones (por ejemplo `981000123456789`). Una entrada inválida produce HTTP 400. Los chips antiguos `CHIP-XXXX-XXXXX` se convierten automáticamente en la migración `0002`.
- Al aprobar una solicitud, en una transacción atómica la mascota pasa a `Adoptado` y se crean los 15 reportes (meses 1-12 y 16, 20, 24).
- El adoptante puede modificar o eliminar solicitudes en estado `Pendiente` o `En Revisión`. Las solicitudes aprobadas o rechazadas conservan su estado y no se pueden modificar; las rechazadas se mantienen como historial y permiten enviar una nueva postulación para la misma mascota.
- La edición de una historia publicada la devuelve a `Pendiente` y la retira del muro público hasta una nueva aprobación del refugio.
- La recogida se coordina desde la solicitud aprobada; el mensaje queda registrado y visible para el refugio.
- Semáforo calculado: verde (aprobado), azul (en revisión), amarillo (pendiente en plazo) y rojo (vencido).
- Carga híbrida de evidencias: archivo local/Cloudinary o URL externa.
- **Bajas:** no hay borrado directo (`DELETE` devuelve 405). Al pasar a `Fallecido` se registra `fecha_baja`; la mascota desaparece del catálogo, solicitudes, historial y seguimiento, pero su información se conserva en `/admin/bajas`. En esa sección solo se cambia el estado.
- **Retención:** a los cinco años de la baja se elimina la mascota junto con solicitudes, los 15 reportes y el historial médico. La purga se ejecuta al consultar mascotas y también con `python manage.py purgar_bajas` (programable con cron).

## Flujo de trabajo (GitHub Flow)

```powershell
git checkout main
git pull origin main
git checkout -b feature/admin-crud-mascotas
git add .
git commit -m "feat(admin): crea endpoint para registrar microchip de mascota"
git push -u origin feature/admin-crud-mascotas
```

- No se realizan commits directos a `main`.
- Las ramas `feature/*` se integran mediante Pull Request con aprobación escrita.
- Los commits siguen el formato Conventional Commits: `feat`, `fix`, `style`, `docs`.

## Reparto de roles

- **Angie (administradora):** CRUD de mascotas, bajas y reactivaciones, bandeja de solicitudes, auditoría y semáforo de seguimiento e historial médico.
- **Mario (visitante y adoptante):** landing, catálogo, autenticación JWT, formulario de postulación y portal del adoptante.

## Módulo administrador

Panel en `http://localhost:4200/admin`; la landing pública permanece en `http://localhost:4200/`.

- El acceso usa el superusuario creado en local. Si aún no existe, se crea con `cd backend && python manage.py createsuperuser`.
- El token JWT se guarda en `localStorage` (`adopta_sesion`) y se envía automáticamente en cada petición.
- Las pantallas son Resumen, Mascotas (alta y edición con microchip ISO, sin borrado), Bajas (botón **Reestablecer**), Solicitudes (aprobar o rechazar, con detalle de recogida cuando corresponde), Seguimiento (matriz de 15 reportes y semáforo) e Historial médico. Dar de baja, reestablecer, aprobar o rechazar solicitudes y aprobar o corregir reportes usan modales propios de Angular, sin avisos nativos del navegador.
- La página de inicio toma las mascotas `Disponible` desde la API y muestra hasta tres fichas destacadas; el catálogo muestra todas las mascotas disponibles.
- Las mascotas sin imagen cargada usan los vectores grises semitransparentes de `frontend/public/assets/mascotas/` según su especie. La imagen del hero se usa solo en “Un hogar cambia una vida”.
- El alta o edición de mascotas admite una foto real desde el equipo o una URL externa. El archivo se envía como `multipart/form-data` y se sirve desde `/media/`; la API devuelve la URL absoluta para mostrarlo en el panel y en la landing. En producción, Cloudinary reemplaza al almacenamiento local.
- Las URLs externas deben ser directas a la imagen (`.jpg`, `.png`, `.webp`, Cloudinary, Drive, etc.). El backend rechaza URLs de páginas web con un mensaje claro y la landing aplica el vector gris de la especie si una imagen externa falla.
- `http://localhost:4200/ingresar` muestra las opciones de adoptante y administrador, que redirige al login del panel.
- La barra lateral muestra los iconos y sus etiquetas; el login permite mostrar u ocultar la contraseña.
- La URL de la API se define en `frontend/src/app/core/services/api.service.ts` (`API_BASE_URL`) y se sustituye por la de Render al desplegar.

Estructura del frontend:

```text
frontend/src/app/
├── core/          # modelos, ApiService, AuthService, interceptor y guard
├── modules/
│   ├── admin/     # shell, rutas, estilos y páginas del panel
│   └── public/    # shell, páginas públicas y portal del adoptante
├── app.routes.ts  # rutas de la SPA
├── app.config.ts  # configuración de Angular
└── app-shell.ts   # componente raíz con <router-outlet>
```

## Referencias de diseño

- `interfaces ejemplo/`: CSS exportado de los wireframes (panel administrativo, seguimiento con semáforo, catálogo, etc.).
- `Adopta Huellitas.fig`: archivo original de Figma.

## Contacto

- **Ubicación:** Pasto, Nariño, Colombia.

La ubicación se muestra en el pie de la landing pública.
