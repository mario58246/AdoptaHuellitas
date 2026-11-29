# Adopta Huellitas

Plataforma Full Stack para gestionar rescates, adopciones responsables, historial médico y seguimiento post-adopción durante 24 meses (15 reportes).

## Arquitectura

- **Backend:** Python 3.13, Django 5.1 y Django REST Framework + SimpleJWT.
- **Frontend:** Angular 19+ (actualmente 21) con componentes standalone + Tailwind CSS + CSS3 (Glassmorphism).
- **Base de datos:** SQLite en desarrollo; PostgreSQL en Supabase mediante `DATABASE_URL` en producción.
- **Archivos:** locales en `/media/` durante desarrollo; Cloudinary en producción + URLs externas (Drive/YouTube).
- **Despliegue:** Render (API) y Vercel (SPA).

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
- Python 3.13 (los comandos de esta guía usan `py -3.13`).
- Node.js 20.19+, 22.12+ o 24+, requerido por Angular 21. El proyecto declara npm 11.7.0;
  Node.js incluye npm.

### 1. Clonar y crear entorno

```powershell
git clone https://github.com/mario58246/AdoptaHuellitas.git
cd AdoptaHuellitas
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r backend\requirements.txt
```

Si PowerShell bloquea la activación:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

### 2. Variables de entorno

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Para trabajar con SQLite local, deja `DATABASE_URL=` y `SUPABASE_DB_HOST=` vacíos, y
`CLOUDINARY_URL=` vacío para usar archivos locales.

Para conectar el backend a Supabase:

1. En el dashboard del proyecto, abre **Connect** y consulta los datos de conexión de PostgreSQL
   (host, puerto y usuario). Copia esos valores en `SUPABASE_DB_HOST`, `SUPABASE_DB_PORT` y
   `SUPABASE_DB_USER` dentro del `.env` de la raíz. La base suele llamarse `postgres`.
   Si la conexión directa no es accesible desde tu red, selecciona **Session pooler** en Connect
   y usa los datos que aparecen allí.
2. Ingresa la contraseña de la base de datos en `SUPABASE_DB_PASSWORD=` en ese mismo `.env`.
   Es la contraseña de PostgreSQL del proyecto, no la anon key ni la service role key. Si no la
   recuerdas, restablécela desde la configuración de base de datos de Supabase.
3. Conserva `SUPABASE_DB_SSLMODE=require` y deja `DATABASE_URL=` vacío para usar estas variables.

El `.env` está excluido de Git; no compartas ni subas la contraseña. En despliegues que ya usan
`DATABASE_URL`, esa variable mantiene prioridad sobre `SUPABASE_DB_*`. Después de conectar Supabase,
ejecuta las migraciones desde `backend` con `python manage.py migrate`.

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

La sección pública está organizada en páginas independientes: Inicio (`/`), catálogo (`/catalogo`), proceso de adopción (`/como-funciona`) e historias (`/historias`). El catálogo consulta las mascotas disponibles en la API. Los adoptantes autenticados pueden enviar una historia con una foto opcional; el refugio debe aprobarla para que aparezca públicamente.

El acceso de adoptantes permite crear una cuenta en `/adoptante/registro` e iniciar sesión en `/adoptante/ingresar`. El registro crea usuarios sin permisos administrativos; el inicio de sesión usa JWT en `/api/token/`.

Después de las migraciones, abre otra terminal y, desde la raíz del repositorio, carga los datos
de prueba completos:

```powershell
cd backend
python manage.py cargar_datos_demo
```

El comando funciona **solo con SQLite local** y se niega a escribir si la base configurada es PostgreSQL/Supabase. Agrega cinco mascotas de muestra y una para probar Bajas, tres historias (publicada, pendiente y rechazada), tres solicitudes (pendiente, aprobada y rechazada), tres registros médicos y los 15 seguimientos de la adopción aprobada. También crea `demo_adoptante` con una contraseña aleatoria que se muestra una sola vez. Es idempotente: se puede repetir sin duplicar esos ejemplos ni cambiar la contraseña. Si la pierdes, puedes restablecerla con `python manage.py changepassword demo_adoptante`.

Si solo quieres agregar las cinco mascotas de ejemplo, ejecuta `python manage.py cargar_mascotas_demo`.

## Endpoints principales

| Método | Ruta | Descripción | Acceso |
|---|---|---|---|
| POST | `/api/token/` | Obtener access + refresh token | Público |
| POST | `/api/token/refresh/` | Renovar access token | Público |
| GET/POST | `/api/mascotas/` | Catálogo / alta de mascotas | Público / Admin |
| GET | `/api/mascotas/?especie=Perro&tamaño=Mediano` | Filtros combinatorios | Público |
| GET | `/api/mascotas/bajas/` | Listado de mascotas fallecidas | Admin |
| PATCH | `/api/mascotas/{id}/` | Editar ficha o cambiar estado (en Bajas solo estado) | Admin |
| GET/POST | `/api/historial-medico/` | Ficha clínica | Público / Admin |
| GET/POST | `/api/historias/` | Leer historias publicadas / enviar historia pendiente | Público / Adoptante |
| GET | `/api/historias/mis-historias/` | Consultar estado de mis historias | Adoptante |
| POST | `/api/historias/{id}/aprobar/` | Publicar una historia revisada | Admin |
| POST | `/api/historias/{id}/rechazar/` | Rechazar una historia | Admin |
| POST | `/api/solicitudes/` | Enviar postulación | Adoptante |
| POST | `/api/solicitudes/{id}/aprobar/` | Aprobar y generar 15 reportes | Admin |
| POST | `/api/solicitudes/{id}/rechazar/` | Rechazar solicitud | Admin |
| PATCH | `/api/seguimientos/{id}/enviar-evidencia/` | Cargar archivo o URL | Adoptante |
| POST | `/api/seguimientos/{id}/aprobar/` | Validar evidencia | Admin |
| POST | `/api/seguimientos/{id}/solicitar-correccion/` | Pedir corrección | Admin |

## Reglas de negocio ya implementadas

- Microchip con norma **ISO 11784/11785**: exactamente 15 dígitos numéricos, sin letras ni guiones (ejemplo `981000123456789`). HTTP 400 si falla. Los chips antiguos `CHIP-XXXX-XXXXX` se convierten automáticamente en la migración `0002`.
- Al aprobar una solicitud, en una transacción atómica: mascota → `Adoptado` y se crean los 15 reportes (meses 1-12 y 16, 20, 24).
- Semáforo calculado: verde (Aprobado), azul (En Revisión), amarillo (Pendiente en plazo), rojo (Vencido).
- Carga híbrida de evidencias: archivo local/Cloudinary o URL externa.
- **Bajas:** no hay borrado directo (`DELETE` devuelve 405). Al pasar a `Fallecido` se registra `fecha_baja`; la mascota desaparece del catálogo, solicitudes, historial y seguimiento, pero su información se conserva en `/admin/bajas`. En esa sección solo se puede cambiar el estado.
- **Retención:** a los 5 años de la baja se elimina la mascota junto con solicitudes, 15 reportes e historial médico. La purga se ejecuta al consultar mascotas y también con `python manage.py purgar_bajas` (programable con cron).

## Flujo de trabajo (GitHub Flow)

```powershell
git checkout main
git pull origin main
git checkout -b feature/admin-crud-mascotas
git add .
git commit -m "feat(admin): crea endpoint para registrar microchip de mascota"
git push -u origin feature/admin-crud-mascotas
```

- Prohibido hacer commit directo a `main`.
- Todo `feature/*` se integra mediante Pull Request con 1 aprobación del compañero.
- Commits en formato Conventional Commits: `feat`, `fix`, `style`, `docs`.

## Reparto de roles

- **Angie (Administrador):** CRUD de mascotas, bajas y reactivaciones, bandeja de solicitudes, auditoría/semáforo de seguimiento e historial médico.
- **Mario (Visitante + Adoptante):** landing, catálogo, autenticación JWT, formulario de postulación y portal del adoptante.

## Módulo administrador (Angie)

Panel en **`http://localhost:4200/admin`**. La landing pública sigue en `http://localhost:4200/`.

- Ingresá con el superusuario creado en local (`admin`) y su contraseña.
- Si no tenés superusuario: `cd backend && python manage.py createsuperuser`.
- El token JWT se guarda en `localStorage` (`adopta_sesion`) y se envía automáticamente en cada petición.
- Pantallas: Resumen, Mascotas (alta/edición + microchip ISO, sin borrado), **Bajas** (botón **Reestablecer**), Solicitudes (aprobar/rechazar), Seguimiento (matriz de 15 reportes y semáforo) e Historial médico. Dar de baja, reestablecer, aprobar/rechazar solicitudes y aprobar/corregir reportes usan modales propios de Angular, sin avisos nativos del navegador.
- La página de inicio toma las mascotas `Disponible` desde la API y muestra hasta **3 fichas destacadas**; el catálogo muestra todas las mascotas disponibles.
- Si una mascota no tiene imagen cargada, se usan los vectores grises semitransparentes de `frontend/public/assets/mascotas/` según su especie. La imagen del hero solo se usa en “Un hogar cambia una vida”.
- En el alta/edición de mascotas se puede subir una foto real desde el equipo o usar una URL externa. El archivo se envía como `multipart/form-data` y se sirve desde `/media/`; la API devuelve la URL absoluta para que la imagen aparezca en el panel y en la landing. En producción, Cloudinary reemplaza al almacenamiento local.
- La URL externa debe ser **directa a la imagen** (`.jpg`, `.png`, `.webp`, Cloudinary, Drive, etc.). El backend rechaza URLs de páginas web con un mensaje claro; en la landing, si una imagen externa falla, se usa el vector gris de la especie.
- `http://localhost:4200/ingresar` muestra las opciones de adoptante (pendiente del módulo de Mario) y administrador (redirige al login del panel).
- La barra lateral muestra los iconos y sus etiquetas; el login permite mostrar u ocultar la contraseña.
- La URL de la API está en `frontend/src/app/core/services/api.service.ts` (`API_BASE_URL`); cámbiala por la de Render al desplegar.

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

- **Contáctenos:** +57 3136410020
- **Correo:** ag123angie1@gmail.com
- **Ubicación:** Pasto, Nariño, Colombia

Estos datos son los oficiales del refugio y se muestran en el pie de la landing pública.
