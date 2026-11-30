"""Enlaces de contacto entre el refugio y los adoptantes."""

import re
from urllib.parse import quote

from .models import SolicitudAdopcion

REFUGIO_TELEFONO = "+57 313 641 0020"
REFUGIO_CORREO = "ag123angie1@gmail.com"


def solo_digitos(valor):
    return re.sub(r"\D", "", valor or "")


def numero_whatsapp(valor):
    """Normaliza a formato internacional (Colombia por defecto)."""
    digitos = solo_digitos(valor)
    if not digitos:
        return ""
    if digitos.startswith("0"):
        digitos = digitos[1:]
    if digitos.startswith("57") and len(digitos) >= 10:
        return digitos
    return f"57{digitos}"


def enlace_whatsapp(telefono, mensaje):
    numero = numero_whatsapp(telefono)
    if not numero:
        return ""
    return f"https://wa.me/{numero}?text={quote(mensaje)}"


def enlace_correo(email, mensaje, asunto="Contacto Adopta Huellitas"):
    if not email:
        return ""
    return f"mailto:{email}?subject={quote(asunto)}&body={quote(mensaje)}"


def telefono_adoptante(solicitud):
    perfil = None
    if solicitud.adoptante_id:
        perfil = getattr(solicitud.adoptante, "perfil_adoptante", None)
    return (perfil.telefono if perfil else "") or solicitud.telefono


def email_adoptante(solicitud):
    correo = solicitud.adoptante.email if solicitud.adoptante_id else ""
    return correo or solicitud.correo_contacto


def nombre_mascota(solicitud):
    return solicitud.mascota.nombre if solicitud.mascota_id else "tu mascota"


def mensaje_refugio_a_adoptante(solicitud):
    return (
        f"Hola {solicitud.nombre_adoptante}, somos el refugio Adopta Huellitas. "
        f"Queremos hablar contigo sobre la adopción de {nombre_mascota(solicitud)}."
    )


def mensaje_adoptante_a_refugio(solicitud):
    return (
        f"Hola, soy {solicitud.nombre_adoptante}. Quiero hablar con el refugio "
        f"sobre mi adopción de {nombre_mascota(solicitud)}."
    )


def datos_contacto_adoptante(solicitud):
    """Datos listos para que el refugio escriba al adoptante."""
    telefono = telefono_adoptante(solicitud)
    correo = email_adoptante(solicitud)
    mensaje = mensaje_refugio_a_adoptante(solicitud)
    return {
        "adoptante_telefono": telefono,
        "adoptante_email": correo,
        "contacto_whatsapp": enlace_whatsapp(telefono, mensaje),
        "contacto_email": enlace_correo(correo, mensaje),
        "mensaje_contacto": mensaje,
    }


def datos_contacto_refugio(solicitud):
    """Datos listos para que el adoptante escriba al refugio."""
    mensaje = mensaje_adoptante_a_refugio(solicitud)
    return {
        "contacto_refugio_whatsapp": enlace_whatsapp(REFUGIO_TELEFONO, mensaje),
        "contacto_refugio_email": enlace_correo(REFUGIO_CORREO, mensaje),
        "mensaje_contacto_refugio": mensaje,
    }


def contacto_aprobacion(solicitud):
    if solicitud.estado_solicitud != SolicitudAdopcion.EstadoSolicitud.APROBADA:
        return ""
    return (
        f"¡Adopción aprobada! Escribe a {solicitud.nombre_adoptante} "
        f"por WhatsApp o correo para coordinar la entrega de {nombre_mascota(solicitud)}."
    )
