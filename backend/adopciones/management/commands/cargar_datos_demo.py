"""Carga datos ficticios para probar los módulos en una base SQLite local."""

import secrets
from datetime import timedelta
from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import BaseCommand, CommandError, call_command
from django.db import connection, transaction
from django.utils import timezone

from adopciones.models import (
    EstadoAdopcion,
    HistoriaAdopcion,
    HistorialMedico,
    MascotaRescatada,
    SeguimientoPostAdopcion,
    SolicitudAdopcion,
)
from adopciones.services import (
    aprobar_solicitud,
    generar_cronograma_seguimiento,
    rechazar_solicitud,
)

CHIPS_DEMO = {
    "lia": "999999999999901",
    "simon": "999999999999902",
    "canela": "999999999999903",
    "nube": "999999999999904",
    "bruno": "999999999999905",
}

HISTORIAS_DEMO = (
    {
        "titulo": "[DEMO] El primer paseo de Lía",
        "nombre_mascota": "Lía",
        "relato": (
            "Lía encontró una familia y ahora disfruta cada paseo "
            "con compañía y cariño."
        ),
        "estado": HistoriaAdopcion.EstadoHistoria.PUBLICADA,
    },
    {
        "titulo": "[DEMO] Simón ya tiene su rincón",
        "nombre_mascota": "Simón",
        "relato": (
            "Después de unos días de adaptación, Simón eligió su lugar "
            "favorito junto a la ventana."
        ),
        "estado": HistoriaAdopcion.EstadoHistoria.PENDIENTE,
    },
    {
        "titulo": "[DEMO] Bruno y su nueva rutina",
        "nombre_mascota": "Bruno",
        "relato": (
            "Bruno se acostumbró a su nuevo hogar y comparte juegos "
            "con toda la familia."
        ),
        "estado": HistoriaAdopcion.EstadoHistoria.RECHAZADA,
    },
)

SOLICITUDES_DEMO = (
    {
        "mascota": "lia",
        "clave": "pendiente",
        "estado": SolicitudAdopcion.EstadoSolicitud.PENDIENTE,
    },
    {
        "mascota": "canela",
        "clave": "aprobada",
        "estado": SolicitudAdopcion.EstadoSolicitud.APROBADA,
    },
    {
        "mascota": "bruno",
        "clave": "rechazada",
        "estado": SolicitudAdopcion.EstadoSolicitud.RECHAZADA,
    },
)


class Command(BaseCommand):
    help = "Agrega datos ficticios para probar los módulos usando SQLite local."

    def handle(self, *args, **options):
        if connection.vendor != "sqlite":
            raise CommandError(
                "Este comando solo funciona con SQLite local. "
                "No se escribieron datos; revisa DATABASE_URL y SUPABASE_DB_HOST."
            )

        with transaction.atomic():
            antes = MascotaRescatada.objects.count()
            call_command("cargar_mascotas_demo", stdout=StringIO())
            mascotas_creadas = MascotaRescatada.objects.count() - antes
            mascotas = {
                clave: MascotaRescatada.objects.get(codigo_chip=chip)
                for clave, chip in CHIPS_DEMO.items()
            }
            mascota_baja, creada = MascotaRescatada.objects.get_or_create(
                codigo_chip="999999999999906",
                defaults={
                    "nombre": "Muestra de baja",
                    "especie": "Gato",
                    "edad_aproximada_meses": 36,
                    "tamaño": "Mediano",
                    "estado_adopcion": EstadoAdopcion.FALLECIDO,
                    "historia": "Registro ficticio para probar la sección de bajas.",
                },
            )
            mascotas_creadas += int(creada)

            usuario, usuario_creado, contrasena = self._obtener_adoptante_demo()
            historias_creadas = self._crear_historias(usuario)
            historiales_creados = self._crear_historiales(
                {**mascotas, "baja": mascota_baja}
            )
            solicitudes_creadas, solicitud_aprobada = self._crear_solicitudes(
                usuario, mascotas
            )
            if solicitud_aprobada:
                generar_cronograma_seguimiento(solicitud_aprobada)
                self._crear_ejemplos_seguimiento(solicitud_aprobada)

        self.stdout.write(
            self.style.SUCCESS(
                "Datos demo listos en SQLite: "
                f"{mascotas_creadas} mascotas, {historias_creadas} historias, "
                f"{solicitudes_creadas} solicitudes, {historiales_creados} "
                "registros médicos y el cronograma de 15 seguimientos."
            )
        )
        if usuario_creado:
            self.stdout.write(f"Usuario adoptante: {usuario.username}")
            self.stdout.write(f"Contraseña temporal: {contrasena}")
            self.stdout.write("Guárdala: no volverá a mostrarse.")
        else:
            self.stdout.write(
                f"El usuario {usuario.username} ya existía; no se cambió su contraseña."
            )

    def _obtener_adoptante_demo(self):
        User = get_user_model()
        username = "demo_adoptante"
        usuario = User.objects.filter(username=username).first()
        if usuario:
            if usuario.is_staff or not usuario.is_active:
                raise CommandError(
                    f"El usuario {username} ya existe con permisos "
                    "o estado incompatible."
                )
            return usuario, False, None

        contrasena = secrets.token_urlsafe(12)
        usuario = User.objects.create_user(
            username=username,
            email="demo.adoptante@example.test",
            password=contrasena,
            first_name="Adoptante",
            last_name="Demo",
        )
        return usuario, True, contrasena

    def _crear_historias(self, usuario):
        creadas = 0
        fecha_publicacion = timezone.now()
        for datos in HISTORIAS_DEMO:
            estado = datos["estado"]
            _, creada = HistoriaAdopcion.objects.get_or_create(
                autor=usuario,
                titulo=datos["titulo"],
                defaults={
                    **datos,
                    "fecha_publicacion": (
                        fecha_publicacion
                        if estado == HistoriaAdopcion.EstadoHistoria.PUBLICADA
                        else None
                    ),
                },
            )
            creadas += int(creada)
        return creadas

    def _crear_historiales(self, mascotas):
        muestras = (
            ("lia", "Vacuna", "Vacuna antirrábica de muestra.", 30),
            ("simon", "Desparasitación", "Desparasitación de muestra.", 20),
            ("baja", "Consulta", "Consulta veterinaria de muestra.", 10),
        )
        creados = 0
        hoy = timezone.localdate()
        for clave, tipo, descripcion, dias_atras in muestras:
            _, creado = HistorialMedico.objects.get_or_create(
                mascota=mascotas[clave],
                descripcion=f"[DEMO] {descripcion}",
                defaults={
                    "tipo_procedimiento": tipo,
                    "fecha_procedimiento": hoy - timedelta(days=dias_atras),
                    "veterinario_responsable": "Veterinaria de muestra",
                },
            )
            creados += int(creado)
        return creados

    def _crear_solicitudes(self, usuario, mascotas):
        creadas = 0
        aprobada = None
        for datos in SOLICITUDES_DEMO:
            clave = datos["clave"]
            mascota = mascotas[datos["mascota"]]
            motivo = f"[DEMO] Solicitud {clave} para probar el flujo."
            solicitud, creada = SolicitudAdopcion.objects.get_or_create(
                mascota=mascota,
                adoptante=usuario,
                motivo_adopcion=motivo,
                defaults={
                    "nombre_adoptante": "Adoptante Demo",
                    "correo_contacto": "demo.adoptante@example.test",
                    "telefono": "3000000000",
                    "direccion_residencia": "Dirección ficticia de prueba",
                    "caracteristicas_hogar": "Vivienda de muestra para pruebas.",
                    "convivencia_otras_mascotas": "Sin datos reales.",
                },
            )
            creadas += int(creada)
            if not creada:
                if (
                    solicitud.estado_solicitud
                    == SolicitudAdopcion.EstadoSolicitud.APROBADA
                ):
                    aprobada = solicitud
                continue

            if datos["estado"] == SolicitudAdopcion.EstadoSolicitud.APROBADA:
                aprobar_solicitud(solicitud, "Aprobación ficticia para pruebas.")
                aprobada = solicitud
            elif datos["estado"] == SolicitudAdopcion.EstadoSolicitud.RECHAZADA:
                rechazar_solicitud(solicitud, "Rechazo ficticio para pruebas.")
            elif mascota.estado_adopcion == EstadoAdopcion.DISPONIBLE:
                mascota.estado_adopcion = EstadoAdopcion.EN_PROCESO
                mascota.save(update_fields=["estado_adopcion", "actualizado_en"])

        return creadas, aprobada

    def _crear_ejemplos_seguimiento(self, solicitud):
        reportes = {
            reporte.numero_reporte: reporte
            for reporte in SeguimientoPostAdopcion.objects.filter(
                solicitud=solicitud,
                numero_reporte__in=(1, 2),
            )
        }
        ahora = timezone.now()
        imagen_demo = (
            "https://images.unsplash.com/photo-1552053831-71594a27632d"
            "?auto=format&fit=crop&w=900&q=85"
        )
        aprobado = reportes.get(1)
        if (
            aprobado
            and aprobado.estado == SeguimientoPostAdopcion.EstadoReporte.PENDIENTE
        ):
            aprobado.estado = SeguimientoPostAdopcion.EstadoReporte.APROBADO
            aprobado.fecha_envio = ahora
            aprobado.fecha_revision = ahora
            aprobado.url_evidencia = imagen_demo
            aprobado.observaciones_adoptante = "Reporte ficticio de adaptación."
            aprobado.retroalimentacion = "Evidencia de muestra aprobada."
            aprobado.save(
                update_fields=[
                    "estado",
                    "fecha_envio",
                    "fecha_revision",
                    "url_evidencia",
                    "observaciones_adoptante",
                    "retroalimentacion",
                ]
            )

        en_revision = reportes.get(2)
        if (
            en_revision
            and en_revision.estado == SeguimientoPostAdopcion.EstadoReporte.PENDIENTE
        ):
            en_revision.estado = SeguimientoPostAdopcion.EstadoReporte.EN_REVISION
            en_revision.fecha_envio = ahora
            en_revision.url_evidencia = imagen_demo
            en_revision.observaciones_adoptante = (
                "Reporte ficticio pendiente de revisión."
            )
            en_revision.save(
                update_fields=[
                    "estado",
                    "fecha_envio",
                    "url_evidencia",
                    "observaciones_adoptante",
                ]
            )
