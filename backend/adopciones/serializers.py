from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework.request import Request
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .contacto import (
    contacto_aprobacion,
    datos_contacto_adoptante,
    datos_contacto_refugio,
)
from .imagenes import validar_url_imagen
from .models import (
    EstadoAdopcion,
    HistoriaAdopcion,
    HistorialMedico,
    MascotaRescatada,
    PerfilAdoptante,
    SeguimientoPostAdopcion,
    SolicitudAdopcion,
)

User = get_user_model()


class RegistroAdoptanteSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    password_confirmacion = serializers.CharField(
        write_only=True, trim_whitespace=False
    )
    telefono = serializers.CharField(
        source="perfil_adoptante.telefono",
        write_only=True,
        required=True,
        max_length=30,
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "telefono",
            "password",
            "password_confirmacion",
        ]
        read_only_fields = ["id"]
        extra_kwargs = {
            "email": {"required": True},
            "first_name": {"required": True},
            "last_name": {"required": True},
        }

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError(
                "Ya existe una cuenta registrada con este correo."
            )
        return email

    def validate_telefono(self, value):
        from .contacto import solo_digitos

        if len(solo_digitos(value)) < 7:
            raise serializers.ValidationError(
                "Ingresa un número de celular válido para poder contactarte."
            )
        return value.strip()

    def validate(self, attrs):
        password = attrs.get("password")
        if password != attrs.get("password_confirmacion"):
            raise serializers.ValidationError(
                {"password_confirmacion": "Las contraseñas no coinciden."}
            )

        user = User(
            username=attrs.get("username"),
            email=attrs.get("email"),
            first_name=attrs.get("first_name"),
            last_name=attrs.get("last_name"),
        )
        try:
            validate_password(password, user=user)
        except DjangoValidationError as error:
            raise serializers.ValidationError(
                {"password": list(error.messages)}
            ) from error
        return attrs

    def create(self, validated_data):
        validated_data.pop("password_confirmacion")
        password = validated_data.pop("password")
        perfil = validated_data.pop("perfil_adoptante")
        usuario = User.objects.create_user(password=password, **validated_data)
        PerfilAdoptante.objects.create(usuario=usuario, **perfil)
        return usuario


class AdoptaTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        data.update(
            {
                "is_staff": self.user.is_staff,
                "username": self.user.get_username(),
                "first_name": self.user.first_name,
                "last_name": self.user.last_name,
                "email": self.user.email,
            }
        )
        return data


class MascotaRescatadaSerializer(serializers.ModelSerializer):
    imagen_display = serializers.SerializerMethodField()
    historial_count = serializers.IntegerField(
        source="historial_medico.count", read_only=True
    )
    seguimientos_count = serializers.IntegerField(
        source="seguimientos.count", read_only=True
    )

    class Meta:
        model = MascotaRescatada
        fields = [
            "id",
            "nombre",
            "especie",
            "edad_aproximada_meses",
            "tamaño",
            "sexo",
            "nivel_actividad",
            "estado_adopcion",
            "codigo_chip",
            "fecha_ingreso",
            "historia",
            "imagen",
            "imagen_url",
            "imagen_display",
            "archivada",
            "fecha_baja",
            "historial_count",
            "seguimientos_count",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = ["creado_en", "actualizado_en"]

    def get_imagen_display(self, obj):
        """Devuelve una URL absoluta para que el frontend pueda mostrar la foto."""
        imagen = obj.imagen_display
        if not imagen:
            return None
        if imagen.startswith("/"):
            request = self.context.get("request")
            if isinstance(request, Request):
                return request.build_absolute_uri(imagen)
            return f"http://127.0.0.1:8000{imagen}"
        return imagen

    def validate_imagen_url(self, valor):
        """Evita guardar páginas web como si fueran fotos."""
        return validar_url_imagen(valor)

    def validate(self, attrs):
        """En Bajas solo se permite cambiar el estado; el resto queda intacto."""
        if (
            self.instance
            and self.instance.estado_adopcion == EstadoAdopcion.FALLECIDO
            and set(attrs) - {"estado_adopcion"}
        ):
            raise serializers.ValidationError(
                "Una mascota en Bajas solo puede cambiar de estado; "
                "no se pueden modificar sus datos."
            )
        return attrs


class HistorialMedicoSerializer(serializers.ModelSerializer):
    class Meta:
        model = HistorialMedico
        fields = [
            "id",
            "mascota",
            "tipo_procedimiento",
            "descripcion",
            "fecha_procedimiento",
            "veterinario_responsable",
        ]


class HistoriaAdopcionSerializer(serializers.ModelSerializer):
    imagen_display = serializers.SerializerMethodField()
    autor_username = serializers.CharField(source="autor.username", read_only=True)
    puede_editar = serializers.SerializerMethodField()

    class Meta:
        model = HistoriaAdopcion
        fields = [
            "id",
            "autor_username",
            "titulo",
            "nombre_mascota",
            "relato",
            "imagen",
            "imagen_display",
            "estado",
            "puede_editar",
            "creado_en",
            "fecha_publicacion",
        ]
        read_only_fields = [
            "id",
            "autor_username",
            "imagen_display",
            "estado",
            "puede_editar",
            "creado_en",
            "fecha_publicacion",
        ]
        extra_kwargs = {
            "titulo": {"max_length": 100},
            "nombre_mascota": {"max_length": 80},
            "relato": {"min_length": 30, "max_length": 2000},
        }

    def validate_imagen(self, imagen):
        if imagen and imagen.size > 5 * 1024 * 1024:
            raise serializers.ValidationError(
                "La imagen no puede superar los 5 MB."
            )
        return imagen

    def get_imagen_display(self, obj):
        return obj.imagen.url if obj.imagen else None

    def get_puede_editar(self, obj):
        request = self.context.get("request")
        usuario = getattr(request, "user", None)
        if not getattr(usuario, "is_authenticated", False):
            return False
        return obj.puede_editar and (usuario.is_staff or obj.autor_id == usuario.id)


class SolicitudAdopcionSerializer(serializers.ModelSerializer):
    adoptante = serializers.PrimaryKeyRelatedField(read_only=True)
    mascota_nombre = serializers.CharField(source="mascota.nombre", read_only=True)
    mascota_detalle = MascotaRescatadaSerializer(source="mascota", read_only=True)
    recogida_coordinada = serializers.BooleanField(read_only=True)
    recogida_realizada = serializers.BooleanField(read_only=True)
    puede_marcar_recogida = serializers.BooleanField(read_only=True)
    puede_coordinar_recogida = serializers.BooleanField(read_only=True)
    puede_editar_solicitud = serializers.BooleanField(read_only=True)
    puede_eliminar_solicitud = serializers.BooleanField(read_only=True)
    adoptante_telefono = serializers.SerializerMethodField()
    adoptante_email = serializers.SerializerMethodField()
    contacto_whatsapp = serializers.SerializerMethodField()
    contacto_email = serializers.SerializerMethodField()
    mensaje_contacto = serializers.SerializerMethodField()
    contacto_refugio_whatsapp = serializers.SerializerMethodField()
    contacto_refugio_email = serializers.SerializerMethodField()
    mensaje_contacto_refugio = serializers.SerializerMethodField()
    mensaje_aprobacion = serializers.SerializerMethodField()

    @staticmethod
    def get_adoptante_telefono(obj):
        return datos_contacto_adoptante(obj)["adoptante_telefono"]

    @staticmethod
    def get_adoptante_email(obj):
        return datos_contacto_adoptante(obj)["adoptante_email"]

    @staticmethod
    def get_contacto_whatsapp(obj):
        return datos_contacto_adoptante(obj)["contacto_whatsapp"]

    @staticmethod
    def get_contacto_email(obj):
        return datos_contacto_adoptante(obj)["contacto_email"]

    @staticmethod
    def get_mensaje_contacto(obj):
        return datos_contacto_adoptante(obj)["mensaje_contacto"]

    @staticmethod
    def get_contacto_refugio_whatsapp(obj):
        return datos_contacto_refugio(obj)["contacto_refugio_whatsapp"]

    @staticmethod
    def get_contacto_refugio_email(obj):
        return datos_contacto_refugio(obj)["contacto_refugio_email"]

    @staticmethod
    def get_mensaje_contacto_refugio(obj):
        return datos_contacto_refugio(obj)["mensaje_contacto_refugio"]

    @staticmethod
    def get_mensaje_aprobacion(obj):
        return contacto_aprobacion(obj)

    def validate_mascota(self, mascota):
        if self.instance:
            if mascota != self.instance.mascota:
                raise serializers.ValidationError(
                    "La mascota de una solicitud existente no se puede cambiar. "
                    "Elimina la solicitud y envía una nueva."
                )
            return mascota
        estados_candidatos = {
            EstadoAdopcion.DISPONIBLE,
            EstadoAdopcion.EN_PROCESO,
        }
        if mascota.estado_adopcion not in estados_candidatos or mascota.archivada:
            raise serializers.ValidationError(
                "Esta mascota ya no está disponible para nuevas solicitudes."
            )
        return mascota

    class Meta:
        model = SolicitudAdopcion
        fields = [
            "id",
            "mascota",
            "mascota_nombre",
            "mascota_detalle",
            "adoptante",
            "nombre_adoptante",
            "correo_contacto",
            "telefono",
            "direccion_residencia",
            "caracteristicas_hogar",
            "convivencia_otras_mascotas",
            "motivo_adopcion",
            "estado_solicitud",
            "fecha_solicitud",
            "fecha_resolucion",
            "observaciones_admin",
            "recogida_contactada_en",
            "recogida_mensaje",
            "recogida_realizada_en",
            "recogida_coordinada",
            "recogida_realizada",
            "puede_marcar_recogida",
            "puede_coordinar_recogida",
            "puede_editar_solicitud",
            "puede_eliminar_solicitud",
            "adoptante_telefono",
            "adoptante_email",
            "contacto_whatsapp",
            "contacto_email",
            "mensaje_contacto",
            "contacto_refugio_whatsapp",
            "contacto_refugio_email",
            "mensaje_contacto_refugio",
            "mensaje_aprobacion",
        ]
        read_only_fields = [
            "adoptante",
            "mascota_detalle",
            "estado_solicitud",
            "fecha_solicitud",
            "fecha_resolucion",
            "observaciones_admin",
            "recogida_contactada_en",
            "recogida_mensaje",
            "recogida_realizada_en",
            "recogida_coordinada",
            "recogida_realizada",
            "puede_marcar_recogida",
            "puede_coordinar_recogida",
            "puede_editar_solicitud",
            "puede_eliminar_solicitud",
            "adoptante_telefono",
            "adoptante_email",
            "contacto_whatsapp",
            "contacto_email",
            "mensaje_contacto",
            "contacto_refugio_whatsapp",
            "contacto_refugio_email",
            "mensaje_contacto_refugio",
            "mensaje_aprobacion",
        ]


class SeguimientoPostAdopcionSerializer(serializers.ModelSerializer):
    semaforo = serializers.CharField(read_only=True)
    evidencia_display = serializers.CharField(read_only=True)
    mascota_nombre = serializers.CharField(source="mascota.nombre", read_only=True)
    adoptante_nombre = serializers.CharField(read_only=True)
    ventana_habilitada = serializers.BooleanField(read_only=True)
    puede_ser_enviado = serializers.BooleanField(read_only=True)
    esta_bloqueado = serializers.BooleanField(read_only=True)
    requiere_correccion = serializers.BooleanField(read_only=True)
    mensaje_habilitacion = serializers.CharField(read_only=True)
    es_video = serializers.SerializerMethodField()

    @staticmethod
    def get_es_video(obj):
        from .storage import EXTENSIONES_VIDEO, extension_evidencia

        nombre = obj.archivo_evidencia.name if obj.archivo_evidencia else ""
        valor = (obj.evidencia_display or "").split("?")[0].lower()
        return (
            extension_evidencia(nombre) in EXTENSIONES_VIDEO
            or extension_evidencia(valor) in EXTENSIONES_VIDEO
            or "/video/upload/" in valor
        )

    class Meta:
        model = SeguimientoPostAdopcion
        fields = [
            "id",
            "solicitud",
            "mascota",
            "mascota_nombre",
            "adoptante_nombre",
            "numero_reporte",
            "mes_programado",
            "fecha_limite",
            "archivo_evidencia",
            "url_evidencia",
            "evidencia_display",
            "es_video",
            "observaciones_adoptante",
            "estado",
            "semaforo",
            "ventana_habilitada",
            "puede_ser_enviado",
            "esta_bloqueado",
            "requiere_correccion",
            "mensaje_habilitacion",
            "fecha_envio",
            "fecha_revision",
            "retroalimentacion",
        ]
        read_only_fields = [
            "solicitud",
            "mascota",
            "mascota_nombre",
            "adoptante_nombre",
            "numero_reporte",
            "mes_programado",
            "fecha_limite",
            "estado",
            "semaforo",
            "ventana_habilitada",
            "puede_ser_enviado",
            "esta_bloqueado",
            "requiere_correccion",
            "mensaje_habilitacion",
            "es_video",
            "fecha_envio",
            "fecha_revision",
            "retroalimentacion",
        ]
