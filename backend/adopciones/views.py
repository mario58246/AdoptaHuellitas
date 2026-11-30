from pathlib import Path

from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from .contacto import (
    enlace_correo,
    enlace_whatsapp,
    email_adoptante,
    mensaje_refugio_a_adoptante,
    telefono_adoptante,
)
from .models import (
    EstadoAdopcion,
    HistoriaAdopcion,
    HistorialMedico,
    MascotaRescatada,
    SeguimientoPostAdopcion,
    SolicitudAdopcion,
)
from .serializers import (
    HistoriaAdopcionSerializer,
    HistorialMedicoSerializer,
    MascotaRescatadaSerializer,
    RegistroAdoptanteSerializer,
    SeguimientoPostAdopcionSerializer,
    SolicitudAdopcionSerializer,
)
from .storage import EXTENSIONES_EVIDENCIA, LIMITE_EVIDENCIA
from .services import aprobar_solicitud, purgar_bajas_vencidas, rechazar_solicitud


class RegistroAdoptanteView(viewsets.GenericViewSet):
    serializer_class = RegistroAdoptanteSerializer
    permission_classes = [AllowAny]
    http_method_names = ["post", "options"]

    def create(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        usuario = serializer.save()
        return Response(
            {
                "id": usuario.pk,
                "username": usuario.get_username(),
                "email": usuario.email,
                "first_name": usuario.first_name,
                "last_name": usuario.last_name,
            },
            status=201,
        )


class MascotaViewSet(viewsets.ModelViewSet):
    """Catálogo público de lectura y CRUD privado del refugio."""

    serializer_class = MascotaRescatadaSerializer
    queryset = MascotaRescatada.objects.all()
    # No se permite borrado directo: las bajas se gestionan por estado.
    http_method_names = ["get", "post", "put", "patch", "head", "options"]
    filterset_fields = [
        "especie",
        "tamaño",
        "sexo",
        "nivel_actividad",
        "estado_adopcion",
        "archivada",
    ]
    search_fields = ["nombre", "codigo_chip", "historia"]
    ordering_fields = ["fecha_ingreso", "edad_aproximada_meses", "nombre"]

    def get_queryset(self):
        if self.action in {"list", "bajas"}:
            purgar_bajas_vencidas()
        queryset = MascotaRescatada.objects.all()
        if self.action == "bajas":
            return queryset.filter(estado_adopcion=EstadoAdopcion.FALLECIDO)
        if self.action in {"list", "retrieve"} and not self.request.user.is_staff:
            # El catálogo público conserva candidatos con solicitud pendiente o
            # en proceso, pero nunca ofrece mascotas adoptadas o fallecidas.
            queryset = queryset.exclude(
                estado_adopcion__in=[
                    EstadoAdopcion.ADOPTADO,
                    EstadoAdopcion.FALLECIDO,
                ]
            )
        return queryset

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return []
        return [IsAdminUser()]

    @action(detail=False, methods=["get"], permission_classes=[IsAdminUser])
    def bajas(self, request):
        """Listado exclusivo de mascotas dadas de baja (Fallecido)."""
        return Response(self.get_serializer(self.get_queryset(), many=True).data)


class HistorialMedicoViewSet(viewsets.ModelViewSet):
    """Ficha clínica: lectura pública, escritura exclusiva del refugio."""

    serializer_class = HistorialMedicoSerializer
    queryset = HistorialMedico.objects.exclude(
        mascota__estado_adopcion=EstadoAdopcion.FALLECIDO
    )
    filterset_fields = ["mascota", "tipo_procedimiento"]
    ordering_fields = ["fecha_procedimiento"]

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return []
        return [IsAdminUser()]


class HistoriaAdopcionViewSet(viewsets.ModelViewSet):
    serializer_class = HistoriaAdopcionSerializer
    queryset = HistoriaAdopcion.objects.all()
    http_method_names = ["get", "post", "put", "patch", "head", "options"]

    def get_queryset(self):
        queryset = HistoriaAdopcion.objects.select_related("autor").all()
        # El muro público es siempre el mismo, incluso si quien lo visita es el refugio.
        if self.action == "list":
            return queryset.filter(estado=HistoriaAdopcion.EstadoHistoria.PUBLICADA)
        if self.request.user.is_staff:
            return queryset
        # El autor puede recuperar y editar sus propias historias en cualquier estado editable.
        if self.action in {"retrieve", "update", "partial_update"} and self.request.user.is_authenticated:
            return queryset.filter(autor=self.request.user)
        return queryset.filter(estado=HistoriaAdopcion.EstadoHistoria.PUBLICADA)

    @action(detail=False, methods=["get"], url_path="bandeja")
    def bandeja(self, request):
        """Bandeja privada del refugio: todas las historias, sin importar su estado."""
        serializer = self.get_serializer(self.get_queryset(), many=True)
        return Response(serializer.data)

    def get_permissions(self):
        # El muro público solo lee historias aprobadas; enviar y editar exigen sesión.
        if self.action in {"list", "retrieve"}:
            return [AllowAny()]
        if self.action in {"create", "mis_historias", "update", "partial_update"}:
            return [IsAuthenticated()]
        # Publicar, rechazar, retirar, republicar y eliminar son solo del refugio.
        return [IsAdminUser()]

    def perform_create(self, serializer):
        serializer.save(
            autor=self.request.user,
            estado=HistoriaAdopcion.EstadoHistoria.PENDIENTE,
        )

    def perform_update(self, serializer):
        historia = serializer.instance
        if not self.request.user.is_staff and historia.autor_id != self.request.user.id:
            raise PermissionDenied("Solo puedes editar tus propias historias.")
        if not self.request.user.is_staff and not historia.puede_editar:
            raise ValidationError(
                "Esta historia ya no se puede editar. "
                "Las historias rechazadas o retiradas solo las gestiona el refugio."
            )
        cambios = {}
        if historia.estado == HistoriaAdopcion.EstadoHistoria.PUBLICADA:
            # Toda edición de una historia publicada la devuelve a revisión y la quita del muro.
            cambios["estado"] = HistoriaAdopcion.EstadoHistoria.PENDIENTE
            cambios["fecha_publicacion"] = None
        serializer.save(**cambios)

    @action(detail=False, methods=["get"], url_path="mis-historias")
    def mis_historias(self, request):
        queryset = HistoriaAdopcion.objects.filter(autor=request.user)
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def aprobar(self, request, pk=None):
        historia = self.get_object()
        historia.estado = HistoriaAdopcion.EstadoHistoria.PUBLICADA
        historia.fecha_publicacion = timezone.now()
        historia.save(update_fields=["estado", "fecha_publicacion"])
        return Response(self.get_serializer(historia).data)

    @action(detail=True, methods=["post"])
    def rechazar(self, request, pk=None):
        historia = self.get_object()
        historia.estado = HistoriaAdopcion.EstadoHistoria.RECHAZADA
        historia.fecha_publicacion = None
        historia.save(update_fields=["estado", "fecha_publicacion"])
        return Response(self.get_serializer(historia).data)

    @action(detail=True, methods=["post"])
    def retirar(self, request, pk=None):
        """Quita la historia del muro sin borrarla: pasa a la bandeja del refugio."""
        historia = self.get_object()
        historia.estado = HistoriaAdopcion.EstadoHistoria.RETIRADA
        historia.fecha_publicacion = None
        historia.save(update_fields=["estado", "fecha_publicacion"])
        return Response(self.get_serializer(historia).data)

    @action(detail=True, methods=["post"], url_path="republicar")
    def republicar(self, request, pk=None):
        """Recupera una historia retirada y la vuelve a mostrar en el muro."""
        historia = self.get_object()
        historia.estado = HistoriaAdopcion.EstadoHistoria.PUBLICADA
        historia.fecha_publicacion = timezone.now()
        historia.save(update_fields=["estado", "fecha_publicacion"])
        return Response(self.get_serializer(historia).data)

    @action(detail=True, methods=["post"])
    def eliminar(self, request, pk=None):
        """Borrado definitivo, ejecutado solo desde la bandeja del panel admin."""
        historia = self.get_object()
        titulo = historia.titulo
        historia.delete()
        return Response({"eliminada": True, "titulo": titulo})


class SolicitudAdopcionViewSet(viewsets.ModelViewSet):
    """Postulaciones: el adoptante ve las suyas; el refugio gestiona todas."""

    serializer_class = SolicitudAdopcionSerializer
    http_method_names = ["get", "post", "put", "patch", "delete", "head", "options"]

    def get_queryset(self):
        queryset = SolicitudAdopcion.objects.select_related("mascota", "adoptante")
        queryset = queryset.exclude(
            mascota__estado_adopcion=EstadoAdopcion.FALLECIDO
        )
        user = self.request.user
        if not user.is_authenticated:
            return queryset.none()
        if user.is_staff:
            return queryset
        return queryset.filter(adoptante=user)

    def get_permissions(self):
        if self.action in {"aprobar", "rechazar", "marcar_recogida"}:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        solicitud = serializer.save(adoptante=self.request.user)
        mascota = solicitud.mascota
        if mascota.estado_adopcion == EstadoAdopcion.DISPONIBLE:
            mascota.estado_adopcion = EstadoAdopcion.EN_PROCESO
            mascota.save(update_fields=["estado_adopcion", "actualizado_en"])

    def perform_update(self, serializer):
        solicitud = serializer.instance
        if not self.request.user.is_staff:
            if solicitud.adoptante_id != self.request.user.id:
                raise PermissionDenied("Esta solicitud pertenece a otro adoptante.")
            if not solicitud.puede_editar_solicitud:
                raise ValidationError(
                    "Solo se pueden modificar solicitudes pendientes o en revisión."
                )
        serializer.save()

    def perform_destroy(self, instance):
        if not self.request.user.is_staff:
            if instance.adoptante_id != self.request.user.id:
                raise PermissionDenied("Esta solicitud pertenece a otro adoptante.")
            if not instance.puede_eliminar_solicitud:
                raise ValidationError(
                    "Las solicitudes aprobadas o rechazadas no se pueden eliminar."
                )
        mascota = instance.mascota
        instance.delete()
        quedan_activas = mascota.solicitudes.filter(
            estado_solicitud__in=SolicitudAdopcion.ESTADOS_EDITABLES
        ).exists()
        if mascota.estado_adopcion == EstadoAdopcion.EN_PROCESO and not quedan_activas:
            mascota.estado_adopcion = EstadoAdopcion.DISPONIBLE
            mascota.save(update_fields=["estado_adopcion", "actualizado_en"])

    @action(detail=True, methods=["post"], permission_classes=[IsAdminUser])
    def aprobar(self, request, pk=None):
        solicitud = self.get_object()
        aprobar_solicitud(solicitud, request.data.get("observaciones", ""))
        return Response(self.get_serializer(solicitud).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAdminUser])
    def rechazar(self, request, pk=None):
        solicitud = self.get_object()
        rechazar_solicitud(solicitud, request.data.get("observaciones", ""))
        return Response(self.get_serializer(solicitud).data)

    @action(detail=True, methods=["post"], url_path="coordinar-recogida")
    def coordinar_recogida(self, request, pk=None):
        """El adoptante avisa al refugio de que quiere ir a recoger a su mascota."""
        solicitud = self.get_object()
        if not request.user.is_staff and solicitud.adoptante_id != request.user.id:
            raise PermissionDenied("Esta solicitud pertenece a otro adoptante.")
        if solicitud.estado_solicitud != SolicitudAdopcion.EstadoSolicitud.APROBADA:
            raise ValidationError("Solo puedes coordinar la recogida de una adopción aprobada.")
        if solicitud.recogida_coordinada:
            raise ValidationError("Ya coordinaste la recogida con el refugio.")
        solicitud.recogida_contactada_en = timezone.now()
        solicitud.recogida_mensaje = str(request.data.get("mensaje", "")).strip()[:1000]
        solicitud.save(
            update_fields=["recogida_contactada_en", "recogida_mensaje"]
        )
        return Response(self.get_serializer(solicitud).data)

    @action(
        detail=True,
        methods=["post"],
        permission_classes=[IsAdminUser],
        url_path="marcar-recogida",
    )
    def marcar_recogida(self, request, pk=None):
        """El refugio confirma que la mascota ya fue entregada al adoptante."""
        solicitud = self.get_object()
        # Un clic repetido desde una pestaña abierta antes de la confirmación
        # no debe mostrar un error: la operación ya se realizó.
        if solicitud.recogida_realizada:
            return Response(self.get_serializer(solicitud).data)
        if solicitud.estado_solicitud != solicitud.EstadoSolicitud.APROBADA:
            raise ValidationError(
                "Solo se puede marcar la recogida de una adopción aprobada."
            )
        solicitud.recogida_realizada_en = timezone.now()
        solicitud.save(update_fields=["recogida_realizada_en"])
        return Response(self.get_serializer(solicitud).data)


class SeguimientoPostAdopcionViewSet(viewsets.ModelViewSet):
    """Portal de seguimiento: evidencia del adoptante y auditoría del refugio."""

    serializer_class = SeguimientoPostAdopcionSerializer
    queryset = SeguimientoPostAdopcion.objects.exclude(
        mascota__estado_adopcion=EstadoAdopcion.FALLECIDO
    )
    filterset_fields = ["solicitud", "mascota", "estado", "numero_reporte"]
    ordering_fields = ["numero_reporte", "fecha_limite"]

    def get_queryset(self):
        queryset = SeguimientoPostAdopcion.objects.select_related(
            "solicitud", "mascota"
        )
        user = self.request.user
        if not user.is_authenticated:
            return queryset.none()
        if user.is_staff:
            # La bandeja del refugio solo muestra evidencias ya enviadas.
            return queryset.filter(fecha_envio__isnull=False)
        return queryset.filter(solicitud__adoptante=user)

    def get_permissions(self):
        if self.action in {"aprobar", "solicitar_correccion"}:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    @action(
        detail=False,
        methods=["get"],
        permission_classes=[IsAdminUser],
        url_path="alertas",
    )
    def alertas(self, request):
        """Reportes vencidos sin evidencia, con enlace directo al adoptante."""
        hoy = timezone.localdate()
        reportes = (
            SeguimientoPostAdopcion.objects.select_related(
                "solicitud", "solicitud__adoptante", "mascota"
            )
            .exclude(mascota__estado_adopcion=EstadoAdopcion.FALLECIDO)
            .filter(
                fecha_envio__isnull=True,
                solicitud__estado_solicitud=SolicitudAdopcion.EstadoSolicitud.APROBADA,
                fecha_limite__lte=hoy,
            )
            .order_by("fecha_limite")
        )
        datos = []
        for reporte in reportes:
            solicitud = reporte.solicitud
            telefono = telefono_adoptante(solicitud)
            correo = email_adoptante(solicitud)
            mensaje = (
                mensaje_refugio_a_adoptante(solicitud)
                + f" Aún no recibimos la evidencia del mes {reporte.mes_programado}."
            )
            datos.append(
                {
                    "id": reporte.id,
                    "solicitud": solicitud.id,
                    "mascota_nombre": reporte.mascota.nombre,
                    "numero_reporte": reporte.numero_reporte,
                    "mes_programado": reporte.mes_programado,
                    "fecha_limite": reporte.fecha_limite,
                    "dias_vencido": (hoy - reporte.fecha_limite).days,
                    "adoptante_nombre": solicitud.nombre_adoptante,
                    "adoptante_telefono": telefono,
                    "adoptante_email": correo,
                    "contacto_whatsapp": enlace_whatsapp(telefono, mensaje),
                    "contacto_email": enlace_correo(correo, mensaje),
                    "mensaje": mensaje,
                }
            )
        return Response(datos)

    @action(detail=True, methods=["patch"], url_path="enviar-evidencia")
    def enviar_evidencia(self, request, pk=None):
        reporte = self.get_object()
        if (
            not request.user.is_staff
            and reporte.solicitud.adoptante_id != request.user.id
        ):
            raise PermissionDenied("Este reporte pertenece a otro adoptante.")

        if not reporte.puede_ser_enviado:
            if not reporte.adopcion_aprobada:
                raise ValidationError("La adopción aún no ha sido aprobada por el refugio.")
            if not reporte.ventana_habilitada:
                raise ValidationError(reporte.mensaje_habilitacion)
            raise ValidationError(
                "Este reporte ya fue enviado o aprobado; no se puede editar. "
                "Si el refugio pidió una corrección, usa la opción Corregir."
            )

        archivo = request.FILES.get("archivo_evidencia")
        if archivo:
            extension = Path(archivo.name).suffix.lower()
            if extension not in EXTENSIONES_EVIDENCIA:
                raise ValidationError(
                    "Formato no admitido. Adjunta una foto (JPG, PNG, WEBP, GIF, AVIF) "
                    "o un video (MP4, WEBM, MOV, M4V, OGV)."
                )
            if archivo.size > LIMITE_EVIDENCIA:
                raise ValidationError("El archivo de evidencia no puede superar los 50 MB.")
            reporte.archivo_evidencia = archivo
        if "url_evidencia" in request.data:
            reporte.url_evidencia = request.data.get("url_evidencia", "")
        if "observaciones_adoptante" in request.data:
            reporte.observaciones_adoptante = request.data.get(
                "observaciones_adoptante", ""
            )
        if not reporte.archivo_evidencia and not reporte.url_evidencia:
            raise ValidationError("Adjunta un archivo o una URL de evidencia.")

        reporte.estado = SeguimientoPostAdopcion.EstadoReporte.EN_REVISION
        reporte.fecha_envio = timezone.now()
        reporte.fecha_revision = None
        reporte.retroalimentacion = ""
        reporte.save()
        return Response(self.get_serializer(reporte).data)

    @action(detail=True, methods=["post"])
    def aprobar(self, request, pk=None):
        reporte = self.get_object()
        if not reporte.fecha_envio:
            raise ValidationError("Solo se puede aprobar un reporte que ya fue enviado.")
        reporte.estado = SeguimientoPostAdopcion.EstadoReporte.APROBADO
        reporte.fecha_revision = timezone.now()
        reporte.retroalimentacion = request.data.get("retroalimentacion", "")
        reporte.save()
        return Response(self.get_serializer(reporte).data)

    @action(detail=True, methods=["post"], url_path="solicitar-correccion")
    def solicitar_correccion(self, request, pk=None):
        reporte = self.get_object()
        if not reporte.fecha_envio:
            raise ValidationError("Solo se puede corregir un reporte que ya fue enviado.")
        retroalimentacion = request.data.get("retroalimentacion", "").strip()
        if not retroalimentacion:
            raise ValidationError("Indica qué debe corregir el adoptante.")
        reporte.estado = SeguimientoPostAdopcion.EstadoReporte.CORRECCION
        reporte.fecha_revision = timezone.now()
        reporte.retroalimentacion = retroalimentacion
        reporte.save()
        return Response(self.get_serializer(reporte).data)
