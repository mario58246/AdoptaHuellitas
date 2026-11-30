from datetime import date, timedelta
from io import StringIO
from tempfile import TemporaryDirectory
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.files.storage import FileSystemStorage
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import CommandError, call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .imagenes import validar_url_imagen
from .management.commands.cargar_mascotas_demo import MASCOTAS_DEMO
from .models import (
    EstadoAdopcion,
    HistoriaAdopcion,
    HistorialMedico,
    MascotaRescatada,
    PerfilAdoptante,
    SeguimientoPostAdopcion,
    SolicitudAdopcion,
    validar_codigo_chip,
)
from .services import (
    ANIOS_CONSERVACION_BAJA,
    aprobar_solicitud,
    purgar_bajas_vencidas,
    restar_anios,
    sumar_meses,
)


class ReglasNegocioTests(TestCase):
    def setUp(self):
        self.usuario = get_user_model().objects.create_user(
            username="angie", password="clave-segura-123"
        )
        self.mascota = MascotaRescatada.objects.create(
            nombre="Nala",
            especie="Perro",
            edad_aproximada_meses=24,
            tamaño="Mediano",
            codigo_chip="981000123456789",
        )
        self.solicitud = SolicitudAdopcion.objects.create(
            mascota=self.mascota,
            adoptante=self.usuario,
            nombre_adoptante="Angie Galindez",
            correo_contacto="angie@example.com",
            telefono="3001234567",
            direccion_residencia="Calle 1 # 2-3",
        )

    def test_microchip_formato_valido(self):
        validar_codigo_chip("981000123456789")

    def test_microchip_formato_invalido(self):
        for chip in ("CHIP-9810-12345", "98100012345678A", "98100012345678"):
            with self.subTest(chip=chip), self.assertRaises(ValidationError):
                validar_codigo_chip(chip)

    def test_sumar_meses_respeta_fin_de_mes(self):
        self.assertEqual(sumar_meses(date(2026, 1, 31), 1), date(2026, 2, 28))

    def test_aprobar_genera_quince_reportes_y_actualiza_mascota(self):
        aprobar_solicitud(self.solicitud)

        self.mascota.refresh_from_db()
        self.assertEqual(self.mascota.estado_adopcion, EstadoAdopcion.ADOPTADO)

        reportes = SeguimientoPostAdopcion.objects.filter(solicitud=self.solicitud)
        self.assertEqual(reportes.count(), 15)
        self.assertEqual(
            list(reportes.values_list("mes_programado", flat=True)),
            list(range(1, 13)) + [16, 20, 24],
        )
        self.assertEqual(
            reportes.get(numero_reporte=15).semaforo, "amarillo"
        )

    def _crear_reporte_aprobado(self, dias_para_corte=30):
        self.solicitud.estado_solicitud = SolicitudAdopcion.EstadoSolicitud.APROBADA
        self.solicitud.save(update_fields=["estado_solicitud"])
        return SeguimientoPostAdopcion.objects.create(
            solicitud=self.solicitud,
            mascota=self.mascota,
            numero_reporte=1,
            mes_programado=1,
            fecha_limite=timezone.localdate() + timedelta(days=dias_para_corte),
        )

    def test_reporte_bloqueado_hasta_diez_dias_antes_del_corte(self):
        reporte = self._crear_reporte_aprobado(dias_para_corte=30)

        self.assertTrue(reporte.esta_bloqueado)
        self.assertFalse(reporte.ventana_habilitada)
        self.assertFalse(reporte.puede_ser_enviado)

        reporte.fecha_limite = timezone.localdate() + timedelta(days=10)
        self.assertTrue(reporte.ventana_habilitada)
        self.assertTrue(reporte.puede_ser_enviado)
        self.assertFalse(reporte.esta_bloqueado)

    def test_reporte_enviado_no_editable_y_correccion_si(self):
        reporte = self._crear_reporte_aprobado(dias_para_corte=1)
        reporte.estado = SeguimientoPostAdopcion.EstadoReporte.EN_REVISION
        self.assertFalse(reporte.puede_ser_enviado)

        reporte.estado = SeguimientoPostAdopcion.EstadoReporte.APROBADO
        self.assertFalse(reporte.puede_ser_enviado)

        reporte.estado = SeguimientoPostAdopcion.EstadoReporte.CORRECCION
        reporte.fecha_limite = timezone.localdate() + timedelta(days=60)
        self.assertTrue(reporte.requiere_correccion)
        self.assertTrue(reporte.puede_ser_enviado)

    def test_adoptante_nombre_y_mensaje_de_habilitacion(self):
        reporte = self._crear_reporte_aprobado()
        self.assertEqual(reporte.adoptante_nombre, "Angie Galindez")
        self.assertIn("10 días antes", reporte.mensaje_habilitacion)


class MascotasDemoCommandTests(TestCase):
    def test_command_adds_demo_pets_once_without_duplicates(self):
        salida = StringIO()

        call_command("cargar_mascotas_demo", stdout=salida)
        call_command("cargar_mascotas_demo", stdout=salida)

        self.assertEqual(MascotaRescatada.objects.count(), len(MASCOTAS_DEMO))
        self.assertEqual(len(MASCOTAS_DEMO), 15)
        self.assertEqual(
            MascotaRescatada.objects.filter(estado_adopcion="Disponible").count(),
            len(MASCOTAS_DEMO),
        )

    @patch(
        "adopciones.management.commands.cargar_datos_demo.secrets.token_urlsafe",
        return_value="clave-demo-temporal",
    )
    def test_full_demo_command_is_idempotent_and_creates_related_workflows(
        self, generar_contrasena
    ):
        salida = StringIO()
        call_command("cargar_datos_demo", stdout=salida)
        call_command("cargar_datos_demo", stdout=StringIO())

        usuario = get_user_model().objects.get(username="demo_adoptante")
        self.assertTrue(usuario.check_password("clave-demo-temporal"))
        self.assertFalse(usuario.is_staff)
        self.assertIn("Contraseña temporal: clave-demo-temporal", salida.getvalue())
        self.assertEqual(MascotaRescatada.objects.count(), len(MASCOTAS_DEMO) + 1)
        self.assertEqual(HistoriaAdopcion.objects.filter(autor=usuario).count(), 3)
        self.assertEqual(HistorialMedico.objects.count(), 3)

        solicitudes = SolicitudAdopcion.objects.filter(adoptante=usuario)
        self.assertEqual(solicitudes.count(), 3)
        aprobada = solicitudes.get(
            estado_solicitud=SolicitudAdopcion.EstadoSolicitud.APROBADA
        )
        reportes = SeguimientoPostAdopcion.objects.filter(solicitud=aprobada)
        self.assertEqual(reportes.count(), 15)
        self.assertEqual(
            reportes.get(numero_reporte=1).estado,
            SeguimientoPostAdopcion.EstadoReporte.APROBADO,
        )
        self.assertEqual(
            reportes.get(numero_reporte=2).estado,
            SeguimientoPostAdopcion.EstadoReporte.EN_REVISION,
        )
        self.assertEqual(
            set(solicitudes.values_list("estado_solicitud", flat=True)),
            {
                SolicitudAdopcion.EstadoSolicitud.PENDIENTE,
                SolicitudAdopcion.EstadoSolicitud.APROBADA,
                SolicitudAdopcion.EstadoSolicitud.RECHAZADA,
            },
        )

        self.assertEqual(
            MascotaRescatada.objects.get(codigo_chip="999999999999901").estado_adopcion,
            EstadoAdopcion.EN_PROCESO,
        )
        self.assertEqual(
            MascotaRescatada.objects.get(codigo_chip="999999999999903").estado_adopcion,
            EstadoAdopcion.ADOPTADO,
        )
        self.assertEqual(
            MascotaRescatada.objects.get(codigo_chip="999999999999906").estado_adopcion,
            EstadoAdopcion.FALLECIDO,
        )
        self.assertIsNotNone(
            MascotaRescatada.objects.get(codigo_chip="999999999999906").fecha_baja
        )
        generar_contrasena.assert_called_once()

    def test_full_demo_command_refuses_non_sqlite_database(self):
        with patch(
            "adopciones.management.commands.cargar_datos_demo.connection"
        ) as connection_mock:
            connection_mock.vendor = "postgresql"
            with self.assertRaises(CommandError):
                call_command("cargar_datos_demo")

        self.assertEqual(MascotaRescatada.objects.count(), 0)


class ApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.usuario = get_user_model().objects.create_user(
            username="adoptante", password="clave-segura-123"
        )
        self.admin = get_user_model().objects.create_superuser(
            username="admin", password="clave-segura-123"
        )
        self.mascota = MascotaRescatada.objects.create(
            nombre="Mora",
            especie="Gato",
            edad_aproximada_meses=12,
            tamaño="Pequeño",
            codigo_chip="981000222222222",
        )
        self.solicitud = SolicitudAdopcion.objects.create(
            mascota=self.mascota,
            adoptante=self.usuario,
            nombre_adoptante="Angie Galindez",
            correo_contacto="angie@example.com",
            telefono="3001234567",
            direccion_residencia="Calle 1 # 2-3",
        )

    def test_registro_adoptante_crea_usuario_sin_permisos_admin(self):
        respuesta = self.client.post(
            "/api/usuarios/registro/",
            {
                "username": "nueva-persona",
                "email": "persona@example.com",
                "first_name": "Nueva",
                "last_name": "Persona",
                "telefono": "3001234567",
                "password": "Dificil!2026-segura",
                "password_confirmacion": "Dificil!2026-segura",
            },
            format="json",
        )

        self.assertEqual(respuesta.status_code, 201, respuesta.data)
        usuario = get_user_model().objects.get(username="nueva-persona")
        self.assertTrue(usuario.check_password("Dificil!2026-segura"))
        self.assertFalse(usuario.is_staff)
        self.assertFalse(usuario.is_superuser)

    def test_registro_rechaza_contrasenas_distintas_y_correo_existente(self):
        datos = {
            "username": "nueva-persona",
            "email": "persona@example.com",
            "first_name": "Nueva",
            "last_name": "Persona",
            "telefono": "3001234567",
            "password": "Dificil!2026-segura",
            "password_confirmacion": "Otra!2026-segura",
        }
        respuesta = self.client.post(
            "/api/usuarios/registro/", datos, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("password_confirmacion", respuesta.data)

        datos["password_confirmacion"] = datos["password"]
        datos["email"] = self.usuario.email
        respuesta = self.client.post(
            "/api/usuarios/registro/", datos, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("email", respuesta.data)

    def test_login_jwt_informa_separadamente_roles(self):
        respuesta_adoptante = self.client.post(
            "/api/token/",
            {"username": self.usuario.username, "password": "clave-segura-123"},
            format="json",
        )
        respuesta_admin = self.client.post(
            "/api/token/",
            {"username": self.admin.username, "password": "clave-segura-123"},
            format="json",
        )

        self.assertEqual(respuesta_adoptante.status_code, 200)
        self.assertFalse(respuesta_adoptante.data["is_staff"])
        self.assertEqual(respuesta_adoptante.data["username"], self.usuario.username)
        self.assertEqual(respuesta_admin.status_code, 200)
        self.assertTrue(respuesta_admin.data["is_staff"])

    def test_adoptante_autenticado_no_puede_crear_mascotas(self):
        respuesta_token = self.client.post(
            "/api/token/",
            {"username": self.usuario.username, "password": "clave-segura-123"},
            format="json",
        )
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {respuesta_token.data['access']}"
        )

        respuesta = self.client.post(
            "/api/mascotas/",
            {
                "nombre": "Mascota no autorizada",
                "especie": "Perro",
                "edad_aproximada_meses": 12,
                "tamaño": "Mediano",
                "codigo_chip": "981000444444444",
            },
            format="json",
        )

        self.assertEqual(respuesta.status_code, 403)

    def test_adoptante_puede_solicitar_candidatos_en_proceso_y_no_adoptados(self):
        self.client.force_authenticate(self.usuario)
        datos = {
            "mascota": self.mascota.id,
            "nombre_adoptante": "Angie Galindez",
            "correo_contacto": "angie@example.com",
            "telefono": "3001234567",
            "direccion_residencia": "Calle 1 # 2-3",
        }

        # Mientras la solicitud está pendiente o en proceso, la mascota sigue
        # siendo candidata para otras familias.
        for estado in (EstadoAdopcion.DISPONIBLE, EstadoAdopcion.EN_PROCESO):
            with self.subTest(estado=estado):
                SolicitudAdopcion.objects.all().delete()
                self.mascota.estado_adopcion = estado
                self.mascota.archivada = False
                self.mascota.save(update_fields=["estado_adopcion", "archivada"])

                respuesta = self.client.post(
                    "/api/solicitudes/", datos, format="json"
                )

                self.assertEqual(respuesta.status_code, 201, respuesta.data)

        for estado, archivada in (
            (EstadoAdopcion.ADOPTADO, False),
            (EstadoAdopcion.FALLECIDO, False),
            (EstadoAdopcion.DISPONIBLE, True),
        ):
            with self.subTest(estado=estado, archivada=archivada):
                SolicitudAdopcion.objects.all().delete()
                self.mascota.estado_adopcion = estado
                self.mascota.archivada = archivada
                self.mascota.save(update_fields=["estado_adopcion", "archivada"])

                respuesta = self.client.post(
                    "/api/solicitudes/", datos, format="json"
                )

                self.assertEqual(respuesta.status_code, 400)
                self.assertIn("mascota", respuesta.data)

    def test_catalogo_publico_listo(self):
        respuesta = self.client.get("/api/mascotas/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.data), 1)

    def test_catalogo_publico_incluye_en_proceso_y_excluye_adoptadas(self):
        MascotaRescatada.objects.create(
            nombre="En proceso",
            especie="Gato",
            edad_aproximada_meses=6,
            tamaño="Pequeño",
            codigo_chip="981000555555551",
            estado_adopcion=EstadoAdopcion.EN_PROCESO,
        )
        adoptada = MascotaRescatada.objects.create(
            nombre="Adoptada",
            especie="Perro",
            edad_aproximada_meses=12,
            tamaño="Mediano",
            codigo_chip="981000555555552",
            estado_adopcion=EstadoAdopcion.ADOPTADO,
        )

        respuesta = self.client.get("/api/mascotas/")

        self.assertEqual(respuesta.status_code, 200)
        nombres = {mascota["nombre"] for mascota in respuesta.data}
        self.assertIn("En proceso", nombres)
        self.assertNotIn("Adoptada", nombres)
        self.assertEqual(
            self.client.get(f"/api/mascotas/{adoptada.id}/").status_code, 404
        )

    def test_historia_requiere_login_y_revision_admin_antes_de_publicarse(self):
        datos = {
            "titulo": "Nuestra nueva vida",
            "nombre_mascota": "Mora",
            "relato": "Desde que llegó a casa, cada día compartimos paseos y momentos felices.",
            "estado": HistoriaAdopcion.EstadoHistoria.PUBLICADA,
        }

        respuesta = self.client.post("/api/historias/", datos, format="json")
        self.assertIn(respuesta.status_code, (401, 403))

        self.client.force_authenticate(self.usuario)
        respuesta = self.client.post("/api/historias/", datos, format="json")
        self.assertEqual(respuesta.status_code, 201, respuesta.data)
        self.assertEqual(respuesta.data["estado"], HistoriaAdopcion.EstadoHistoria.PENDIENTE)

        historia_id = respuesta.data["id"]
        self.assertEqual(len(self.client.get("/api/historias/").data), 0)
        propias = self.client.get("/api/historias/mis-historias/")
        self.assertEqual(propias.status_code, 200)
        self.assertEqual(propias.data[0]["id"], historia_id)

        respuesta = self.client.post(
            f"/api/historias/{historia_id}/aprobar/", {}, format="json"
        )
        self.assertEqual(respuesta.status_code, 403)

        self.client.force_authenticate(self.admin)
        respuesta = self.client.post(
            f"/api/historias/{historia_id}/aprobar/", {}, format="json"
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data["estado"], HistoriaAdopcion.EstadoHistoria.PUBLICADA)

        self.client.force_authenticate(None)
        publicadas = self.client.get("/api/historias/")
        self.assertEqual(len(publicadas.data), 1)
        self.assertEqual(publicadas.data[0]["id"], historia_id)

    def test_anonimo_no_puede_crear_mascota(self):
        respuesta = self.client.post(
            "/api/mascotas/",
            {
                "nombre": "Bruno",
                "especie": "Perro",
                "edad_aproximada_meses": 8,
                "tamaño": "Grande",
                "codigo_chip": "981000333333333",
            },
            format="json",
        )
        self.assertIn(respuesta.status_code, (401, 403))

    def test_admin_aprueba_por_api_y_genera_cronograma(self):
        self.client.force_authenticate(self.admin)
        respuesta = self.client.post(
            f"/api/solicitudes/{self.solicitud.id}/aprobar/", {}, format="json"
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            SeguimientoPostAdopcion.objects.filter(solicitud=self.solicitud).count(),
            15,
        )

    def test_admin_crea_mascota_con_chip_iso(self):
        self.client.force_authenticate(self.admin)
        respuesta = self.client.post(
            "/api/mascotas/",
            {
                "nombre": "Bruno",
                "especie": "Perro",
                "edad_aproximada_meses": 8,
                "tamaño": "Grande",
                "codigo_chip": "981000444444444",
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 201, respuesta.data)

    def test_admin_no_crea_mascota_con_chip_con_letras(self):
        self.client.force_authenticate(self.admin)
        respuesta = self.client.post(
            "/api/mascotas/",
            {
                "nombre": "Bruno",
                "especie": "Perro",
                "edad_aproximada_meses": 8,
                "tamaño": "Grande",
                "codigo_chip": "CHIP-4444-44444",
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("codigo_chip", respuesta.data)


class BajasTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = get_user_model().objects.create_superuser(
            username="admin", password="clave-segura-123"
        )
        self.mascota = MascotaRescatada.objects.create(
            nombre="Nala",
            especie="Perro",
            edad_aproximada_meses=24,
            tamaño="Mediano",
            codigo_chip="981000555555555",
        )
        HistorialMedico.objects.create(
            mascota=self.mascota,
            tipo_procedimiento="Vacuna",
            descripcion="Vacuna anual",
            fecha_procedimiento=timezone.localdate(),
            veterinario_responsable="Dra. Pérez",
        )

    def test_dar_de_baja_registra_fecha_y_sale_del_catalogo(self):
        self.client.force_authenticate(self.admin)
        respuesta = self.client.patch(
            f"/api/mascotas/{self.mascota.id}/",
            {"estado_adopcion": EstadoAdopcion.FALLECIDO},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.data)
        self.mascota.refresh_from_db()
        self.assertEqual(self.mascota.fecha_baja, timezone.localdate())

        # El catálogo público ya no ofrece la mascota dada de baja.
        self.client.force_authenticate(user=None)
        self.assertEqual(len(self.client.get("/api/mascotas/").data), 0)

        self.client.force_authenticate(self.admin)
        self.assertEqual(len(self.client.get("/api/mascotas/bajas/").data), 1)
        self.assertEqual(len(self.client.get("/api/historial-medico/").data), 0)

    def test_baja_solo_permite_cambiar_estado(self):
        self.mascota.estado_adopcion = EstadoAdopcion.FALLECIDO
        self.mascota.save()
        self.client.force_authenticate(self.admin)

        respuesta = self.client.patch(
            f"/api/mascotas/{self.mascota.id}/",
            {"nombre": "Otro nombre"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("non_field_errors", respuesta.data)

        respuesta = self.client.patch(
            f"/api/mascotas/{self.mascota.id}/",
            {"estado_adopcion": EstadoAdopcion.DISPONIBLE},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.data)
        self.mascota.refresh_from_db()
        self.assertIsNone(self.mascota.fecha_baja)

    def test_no_se_permite_borrado_directo(self):
        self.client.force_authenticate(self.admin)
        respuesta = self.client.delete(f"/api/mascotas/{self.mascota.id}/")
        self.assertEqual(respuesta.status_code, 405)

    def test_purga_bajas_vencidas_con_todo_su_historial(self):
        self.mascota.estado_adopcion = EstadoAdopcion.FALLECIDO
        self.mascota.save()
        fecha_vencida = restar_anios(
            timezone.localdate(), ANIOS_CONSERVACION_BAJA
        ) - timedelta(days=1)
        MascotaRescatada.objects.filter(pk=self.mascota.pk).update(
            fecha_baja=fecha_vencida
        )

        self.assertEqual(purgar_bajas_vencidas(), 1)
        self.assertFalse(MascotaRescatada.objects.filter(pk=self.mascota.pk).exists())
        self.assertFalse(HistorialMedico.objects.exists())


class UrlImagenTests(TestCase):
    def test_acepta_url_directa_de_imagen(self):
        url = "https://img.magnific.com/vector-gratis/vaca_96037-417.jpg"
        self.assertEqual(validar_url_imagen(url), url)

    def test_rechaza_url_de_pagina_web(self):
        respuesta = MagicMock()
        respuesta.__enter__.return_value.headers.get_content_type.return_value = "text/html"
        with patch("adopciones.imagenes.urlopen", return_value=respuesta):
            with self.assertRaises(ValidationError) as error:
                validar_url_imagen(
                    "https://www.magnific.com/es/fotos-vectores-gratis/vaca-animada"
                )
        self.assertIn("página web", str(error.exception))


class RecogidaEdicionHistoriaTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.usuario = get_user_model().objects.create_user(
            username="adoptante-recogida", password="clave-segura-123"
        )
        self.otro = get_user_model().objects.create_user(
            username="otro-adoptante", password="clave-segura-123"
        )
        self.mascota = MascotaRescatada.objects.create(
            nombre="Lía",
            especie="Perro",
            edad_aproximada_meses=18,
            tamaño="Mediano",
            sexo="Hembra",
            codigo_chip="981000777777777",
            historia="Le encanta caminar por la tarde.",
        )
        self.solicitud = SolicitudAdopcion.objects.create(
            mascota=self.mascota,
            adoptante=self.usuario,
            nombre_adoptante="Angie Galindez",
            correo_contacto="angie@example.com",
            telefono="3001234567",
            direccion_residencia="Calle 1 # 2-3",
            estado_solicitud=SolicitudAdopcion.EstadoSolicitud.APROBADA,
        )

    def test_api_expone_foto_y_detalles_y_registra_la_recogida(self):
        self.client.force_authenticate(self.usuario)
        respuesta = self.client.get("/api/solicitudes/")
        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.data[0]
        self.assertEqual(datos["mascota_detalle"]["nombre"], "Lía")
        self.assertEqual(datos["mascota_detalle"]["sexo"], "Hembra")
        self.assertTrue(datos["puede_coordinar_recogida"])
        self.assertTrue(datos["puede_marcar_recogida"])
        self.assertFalse(datos["recogida_coordinada"])
        self.assertFalse(datos["recogida_realizada"])

        respuesta = self.client.post(
            f"/api/solicitudes/{self.solicitud.id}/coordinar-recogida/",
            {"mensaje": "Puedo ir el sábado por la mañana."},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.data)
        self.assertTrue(respuesta.data["recogida_coordinada"])
        self.assertIsNotNone(respuesta.data["recogida_contactada_en"])
        self.assertEqual(respuesta.data["recogida_mensaje"], "Puedo ir el sábado por la mañana.")

        respuesta = self.client.post(
            f"/api/solicitudes/{self.solicitud.id}/coordinar-recogida/",
            {},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)

    def test_solo_el_adoptante_y_solo_aprobadas_pueden_coordinar(self):
        self.solicitud.estado_solicitud = SolicitudAdopcion.EstadoSolicitud.PENDIENTE
        self.solicitud.save(update_fields=["estado_solicitud"])
        self.client.force_authenticate(self.usuario)
        respuesta = self.client.post(
            f"/api/solicitudes/{self.solicitud.id}/coordinar-recogida/",
            {},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)

        self.solicitud.estado_solicitud = SolicitudAdopcion.EstadoSolicitud.APROBADA
        self.solicitud.save(update_fields=["estado_solicitud"])
        self.client.force_authenticate(self.otro)
        respuesta = self.client.post(
            f"/api/solicitudes/{self.solicitud.id}/coordinar-recogida/",
            {},
            format="json",
        )
        self.assertIn(respuesta.status_code, (403, 404))

    def test_admin_marca_recogida_y_el_adoptante_deja_de_ver_la_coordinacion(self):
        administrador = get_user_model().objects.create_superuser(
            username="refugio-recogida",
            email="refugio-recogida@example.com",
            password="clave-segura-123",
        )
        self.client.force_authenticate(administrador)
        respuesta = self.client.post(
            f"/api/solicitudes/{self.solicitud.id}/marcar-recogida/",
            {},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.data)
        self.assertTrue(respuesta.data["recogida_realizada"])
        self.assertIsNotNone(respuesta.data["recogida_realizada_en"])
        self.assertFalse(respuesta.data["puede_marcar_recogida"])
        self.assertFalse(respuesta.data["puede_coordinar_recogida"])

        self.client.force_authenticate(self.usuario)
        datos = self.client.get("/api/solicitudes/").data[0]
        self.assertTrue(datos["recogida_realizada"])
        self.assertFalse(datos["puede_coordinar_recogida"])

    def test_solo_admin_puede_marcar_recogida_y_repite_es_idempotente(self):
        self.client.force_authenticate(self.usuario)
        respuesta = self.client.post(
            f"/api/solicitudes/{self.solicitud.id}/marcar-recogida/",
            {},
            format="json",
        )
        self.assertIn(respuesta.status_code, (403, 404))

        administrador = get_user_model().objects.create_superuser(
            username="refugio-unico",
            email="refugio-unico@example.com",
            password="clave-segura-123",
        )
        self.client.force_authenticate(administrador)
        url = f"/api/solicitudes/{self.solicitud.id}/marcar-recogida/"
        primera = self.client.post(url, {}, format="json")
        self.assertEqual(primera.status_code, 200)
        self.solicitud.refresh_from_db()
        primera_fecha = self.solicitud.recogida_realizada_en

        segunda = self.client.post(url, {}, format="json")
        self.assertEqual(segunda.status_code, 200)
        self.solicitud.refresh_from_db()
        self.assertEqual(self.solicitud.recogida_realizada_en, primera_fecha)

    def test_admin_no_puede_marcar_recogida_sin_aprobacion(self):
        self.solicitud.estado_solicitud = SolicitudAdopcion.EstadoSolicitud.PENDIENTE
        self.solicitud.save(update_fields=["estado_solicitud"])
        administrador = get_user_model().objects.create_superuser(
            username="refugio-pendiente",
            email="refugio-pendiente@example.com",
            password="clave-segura-123",
        )
        self.client.force_authenticate(administrador)

        respuesta = self.client.post(
            f"/api/solicitudes/{self.solicitud.id}/marcar-recogida/",
            {},
            format="json",
        )

        self.assertEqual(respuesta.status_code, 400)
        self.solicitud.refresh_from_db()
        self.assertIsNone(self.solicitud.recogida_realizada_en)

    def test_autor_edita_historia_publicada_y_vuelve_a_revision(self):
        historia = HistoriaAdopcion.objects.create(
            autor=self.usuario,
            titulo="Título anterior",
            nombre_mascota="Lía",
            relato="Un relato largo y bonito sobre nuestra nueva vida juntos.",
            estado=HistoriaAdopcion.EstadoHistoria.PUBLICADA,
            fecha_publicacion=timezone.now(),
        )
        self.client.force_authenticate(self.usuario)
        respuesta = self.client.patch(
            f"/api/historias/{historia.id}/",
            {
                "titulo": "Título corregido",
                "relato": "Un relato aún más bonito sobre nuestra nueva vida juntos.",
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.data)
        self.assertEqual(respuesta.data["estado"], HistoriaAdopcion.EstadoHistoria.PENDIENTE)
        self.assertIsNone(respuesta.data["fecha_publicacion"])

        historia.refresh_from_db()
        self.assertEqual(historia.titulo, "Título corregido")
        self.assertEqual(historia.fecha_publicacion, None)

        self.client.force_authenticate(None)
        self.assertEqual(len(self.client.get("/api/historias/").data), 0)

    def test_autor_no_edita_historia_ajena_ni_estados_cerrados(self):
        propia = HistoriaAdopcion.objects.create(
            autor=self.usuario,
            titulo="Cerrada",
            nombre_mascota="Lía",
            relato="Un relato largo y bonito sobre nuestra nueva vida juntos.",
            estado=HistoriaAdopcion.EstadoHistoria.RECHAZADA,
        )
        ajena = HistoriaAdopcion.objects.create(
            autor=self.otro,
            titulo="Ajena",
            nombre_mascota="Mora",
            relato="Otro relato largo y bonito sobre una adopción muy feliz.",
            estado=HistoriaAdopcion.EstadoHistoria.PENDIENTE,
        )
        self.client.force_authenticate(self.usuario)
        respuesta = self.client.patch(
            f"/api/historias/{propia.id}/", {"titulo": "Intento"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)

        respuesta = self.client.patch(
            f"/api/historias/{ajena.id}/", {"titulo": "Intento"}, format="json"
        )
        self.assertIn(respuesta.status_code, (403, 404))

        self.client.force_authenticate(None)
        self.assertFalse(self.client.get("/api/historias/").data)


class GestionSolicitudesAdoptanteTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.adoptante = get_user_model().objects.create_user(
            username="adoptante-gestion", password="clave-segura-123"
        )
        self.otro = get_user_model().objects.create_user(
            username="otro-gestion", password="clave-segura-123"
        )
        self.mascota = MascotaRescatada.objects.create(
            nombre="Bruno",
            especie="Perro",
            edad_aproximada_meses=24,
            tamaño="Mediano",
            sexo="Macho",
            codigo_chip="981000111111111",
            historia="Le gusta caminar y jugar con la pelota.",
        )
        self.datos = {
            "mascota": self.mascota.id,
            "nombre_adoptante": "Angie Galindez",
            "correo_contacto": "angie@example.com",
            "telefono": "3001234567",
            "direccion_residencia": "Calle 2 # 3-4",
            "caracteristicas_hogar": "Casa con patio amplio",
            "convivencia_otras_mascotas": "Vive un gato en casa",
            "motivo_adopcion": "Queremos darle un hogar definitivo.",
        }

    def crear_solicitud(self, estado):
        return SolicitudAdopcion.objects.create(
            mascota=self.mascota,
            adoptante=self.adoptante,
            estado_solicitud=estado,
            **{clave: valor for clave, valor in self.datos.items() if clave != "mascota"},
        )

    def test_api_expone_detalles_y_banderas_de_gestion(self):
        solicitud = self.crear_solicitud(SolicitudAdopcion.EstadoSolicitud.PENDIENTE)
        self.client.force_authenticate(self.adoptante)
        respuesta = self.client.get("/api/solicitudes/")

        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.data[0]
        self.assertEqual(datos["id"], solicitud.id)
        self.assertEqual(datos["nombre_adoptante"], "Angie Galindez")
        self.assertEqual(datos["correo_contacto"], "angie@example.com")
        self.assertEqual(datos["telefono"], "3001234567")
        self.assertEqual(datos["direccion_residencia"], "Calle 2 # 3-4")
        self.assertEqual(datos["caracteristicas_hogar"], "Casa con patio amplio")
        self.assertEqual(datos["convivencia_otras_mascotas"], "Vive un gato en casa")
        self.assertEqual(datos["motivo_adopcion"], "Queremos darle un hogar definitivo.")
        self.assertTrue(datos["puede_editar_solicitud"])
        self.assertTrue(datos["puede_eliminar_solicitud"])

    def test_adoptante_modifica_solicitud_pendiente_y_en_revision(self):
        self.client.force_authenticate(self.adoptante)
        respuesta = self.client.post("/api/solicitudes/", self.datos, format="json")
        self.assertEqual(respuesta.status_code, 201, respuesta.data)
        solicitud = SolicitudAdopcion.objects.get(id=respuesta.data["id"])

        self.mascota.refresh_from_db()
        self.assertEqual(self.mascota.estado_adopcion, EstadoAdopcion.EN_PROCESO)

        respuesta = self.client.patch(
            f"/api/solicitudes/{solicitud.id}/",
            {
                "correo_contacto": "nuevo@example.com",
                "telefono": "3119998877",
                "caracteristicas_hogar": "Apartamento con terraza",
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.data)
        self.assertEqual(respuesta.data["estado_solicitud"], "Pendiente")
        solicitud.refresh_from_db()
        self.assertEqual(solicitud.correo_contacto, "nuevo@example.com")
        self.assertEqual(solicitud.caracteristicas_hogar, "Apartamento con terraza")

        datos_completos = {
            **self.datos,
            "correo_contacto": "nuevo@example.com",
            "telefono": "3119998877",
            "caracteristicas_hogar": "Apartamento con terraza",
            "motivo_adopcion": "Queremos darle un hogar definitivo.",
        }
        respuesta = self.client.patch(
            f"/api/solicitudes/{solicitud.id}/", datos_completos, format="json"
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.data)

        solicitud.estado_solicitud = SolicitudAdopcion.EstadoSolicitud.EN_REVISION
        solicitud.save(update_fields=["estado_solicitud"])
        respuesta = self.client.patch(
            f"/api/solicitudes/{solicitud.id}/",
            {"motivo_adopcion": "Queremos adoptarlo desde hace meses."},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.data)
        self.assertEqual(respuesta.data["estado_solicitud"], "En Revisión")

    def test_no_se_modifican_aprobadas_rechazadas_ni_la_mascota(self):
        aprobada = self.crear_solicitud(SolicitudAdopcion.EstadoSolicitud.APROBADA)
        rechazada = self.crear_solicitud(SolicitudAdopcion.EstadoSolicitud.RECHAZADA)
        self.client.force_authenticate(self.adoptante)

        for solicitud in (aprobada, rechazada):
            respuesta = self.client.patch(
                f"/api/solicitudes/{solicitud.id}/",
                {"telefono": "3000000000"},
                format="json",
            )
            self.assertEqual(respuesta.status_code, 400)

        pendiente = self.crear_solicitud(SolicitudAdopcion.EstadoSolicitud.PENDIENTE)
        otra_mascota = MascotaRescatada.objects.create(
            nombre="Otro",
            especie="Gato",
            edad_aproximada_meses=6,
            tamaño="Pequeño",
            sexo="Hembra",
            codigo_chip="981000222222222",
        )
        respuesta = self.client.patch(
            f"/api/solicitudes/{pendiente.id}/",
            {"mascota": otra_mascota.id},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)

        self.client.force_authenticate(self.otro)
        respuesta = self.client.patch(
            f"/api/solicitudes/{pendiente.id}/",
            {"telefono": "3000000000"},
            format="json",
        )
        self.assertIn(respuesta.status_code, (403, 404))

    def test_eliminar_solicitud_pendiente_devuelve_mascota_a_disponible(self):
        self.client.force_authenticate(self.adoptante)
        respuesta = self.client.post("/api/solicitudes/", self.datos, format="json")
        self.assertEqual(respuesta.status_code, 201, respuesta.data)
        solicitud_id = respuesta.data["id"]

        respuesta = self.client.delete(f"/api/solicitudes/{solicitud_id}/")
        self.assertEqual(respuesta.status_code, 204)
        self.assertFalse(SolicitudAdopcion.objects.filter(id=solicitud_id).exists())
        self.mascota.refresh_from_db()
        self.assertEqual(self.mascota.estado_adopcion, EstadoAdopcion.DISPONIBLE)

        aprobada = self.crear_solicitud(SolicitudAdopcion.EstadoSolicitud.APROBADA)
        rechazada = self.crear_solicitud(SolicitudAdopcion.EstadoSolicitud.RECHAZADA)
        for solicitud in (aprobada, rechazada):
            respuesta = self.client.delete(f"/api/solicitudes/{solicitud.id}/")
            self.assertEqual(respuesta.status_code, 400)
            self.assertTrue(SolicitudAdopcion.objects.filter(id=solicitud.id).exists())


class ContactoYEvidenciaTests(TestCase):
    def setUp(self):
        self.adoptante = get_user_model().objects.create_user(
            username="adoptante-contacto",
            email="contacto@example.com",
            password="clave-segura-123",
            first_name="Angie",
            last_name="Galindez",
        )
        PerfilAdoptante.objects.create(usuario=self.adoptante, telefono="3001234567")
        self.admin = get_user_model().objects.create_superuser(
            username="refugio", email="refugio@example.com", password="clave-segura-123"
        )
        self.mascota = MascotaRescatada.objects.create(
            nombre="Lía",
            especie="Perro",
            edad_aproximada_meses=24,
            tamaño="Mediano",
            codigo_chip="981000333333333",
        )
        self.solicitud = SolicitudAdopcion.objects.create(
            mascota=self.mascota,
            adoptante=self.adoptante,
            nombre_adoptante="Angie Galindez",
            correo_contacto="contacto@example.com",
            telefono="3001234567",
            direccion_residencia="Calle 1 # 2-3",
            estado_solicitud=SolicitudAdopcion.EstadoSolicitud.APROBADA,
            fecha_resolucion=timezone.now(),
        )
        self.cliente = APIClient()

    def crear_reporte(self, dias_para_corte=0):
        return SeguimientoPostAdopcion.objects.create(
            solicitud=self.solicitud,
            mascota=self.mascota,
            numero_reporte=1,
            mes_programado=1,
            fecha_limite=timezone.localdate() + timedelta(days=dias_para_corte),
        )

    def test_registro_exige_celular_y_correo(self):
        datos = {
            "username": "sin-celular",
            "email": "sin.celular@example.com",
            "first_name": "Sol",
            "last_name": "Celular",
            "password": "Dificil!2026-segura",
            "password_confirmacion": "Dificil!2026-segura",
        }
        respuesta = self.cliente.post("/api/usuarios/registro/", datos, format="json")
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("telefono", respuesta.data)

        datos.pop("email")
        datos["telefono"] = "3119998877"
        respuesta = self.cliente.post("/api/usuarios/registro/", datos, format="json")
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("email", respuesta.data)

    def test_solicitud_expone_contacto_para_admin_y_adoptante(self):
        self.cliente.force_authenticate(self.admin)
        respuesta = self.cliente.get("/api/solicitudes/")
        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.data[0]
        self.assertIn("wa.me/573001234567", datos["contacto_whatsapp"])
        self.assertTrue(datos["contacto_email"].startswith("mailto:contacto@example.com"))
        self.assertIn("Lía", datos["mensaje_aprobacion"])
        self.assertIn("wa.me/573136410020", datos["contacto_refugio_whatsapp"])

    def test_alerta_admin_incluye_whatsapp_del_adoptante(self):
        self.crear_reporte(dias_para_corte=-1)
        self.cliente.force_authenticate(self.admin)
        respuesta = self.cliente.get("/api/seguimientos/alertas/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.data), 1)
        self.assertIn("wa.me/573001234567", respuesta.data[0]["contacto_whatsapp"])

    def test_acepta_video_como_evidencia_y_lo_marca_como_video(self):
        reporte = self.crear_reporte()
        self.cliente.force_authenticate(self.adoptante)
        archivo = SimpleUploadedFile(
            "adaptacion.mp4", b"contenido-de-prueba", content_type="video/mp4"
        )
        campo = SeguimientoPostAdopcion._meta.get_field("archivo_evidencia")
        with TemporaryDirectory() as temporal, patch.object(
            campo, "storage", FileSystemStorage(location=temporal)
        ):
            respuesta = self.cliente.patch(
                f"/api/seguimientos/{reporte.id}/enviar-evidencia/",
                {
                    "archivo_evidencia": archivo,
                    "observaciones_adoptante": "Primer paseo.",
                },
                format="multipart",
            )
        self.assertEqual(respuesta.status_code, 200, respuesta.data)
        self.assertEqual(respuesta.data["estado"], SeguimientoPostAdopcion.EstadoReporte.EN_REVISION)
        self.assertTrue(respuesta.data["es_video"])
        reporte.refresh_from_db()
        self.assertTrue(reporte.archivo_evidencia.name.endswith(".mp4"))

    def test_rechaza_formatos_de_evidencia_no_admitidos(self):
        reporte = self.crear_reporte()
        self.cliente.force_authenticate(self.adoptante)
        archivo = SimpleUploadedFile("notas.txt", b"texto", content_type="text/plain")
        respuesta = self.cliente.patch(
            f"/api/seguimientos/{reporte.id}/enviar-evidencia/",
            {"archivo_evidencia": archivo},
            format="multipart",
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("Formato no admitido", str(respuesta.data))
