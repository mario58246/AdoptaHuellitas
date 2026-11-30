"""Almacenamiento de evidencias: admite fotos y videos en Cloudinary."""

import os

from cloudinary_storage.storage import MediaCloudinaryStorage
from django.conf import settings
from django.core.files.storage import FileSystemStorage

EXTENSIONES_IMAGEN = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
EXTENSIONES_VIDEO = {".mp4", ".webm", ".mov", ".m4v", ".ogv"}
EXTENSIONES_EVIDENCIA = EXTENSIONES_IMAGEN | EXTENSIONES_VIDEO
LIMITE_EVIDENCIA = 50 * 1024 * 1024


def extension_evidencia(nombre):
    return os.path.splitext(nombre or "")[1].lower()


class EvidenciasCloudinaryStorage(MediaCloudinaryStorage):
    """Cloudinary elige el resource_type según la extensión del archivo."""

    def _get_resource_type(self, name):
        return "video" if extension_evidencia(name) in EXTENSIONES_VIDEO else "image"


def almacenamiento_evidencias():
    """Devuelve el storage adecuado según el entorno configurado."""
    if settings.CLOUDINARY_URL:
        return EvidenciasCloudinaryStorage()
    return FileSystemStorage()
