"""Carga mascotas de muestra sin duplicar registros existentes."""

from django.core.management.base import BaseCommand

from adopciones.models import MascotaRescatada

MASCOTAS_DEMO = (
    {
        "nombre": "Lía",
        "especie": "Perro",
        "edad_aproximada_meses": 18,
        "tamaño": "Mediano",
        "sexo": "Hembra",
        "nivel_actividad": "Medio",
        "codigo_chip": "999999999999901",
        "ubicacion": "Refugio · Zona norte",
        "historia": "Es una compañera dulce y sociable. Disfruta los paseos tranquilos y aprender juegos nuevos.",
        "imagen_url": "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Simón",
        "especie": "Gato",
        "edad_aproximada_meses": 10,
        "tamaño": "Pequeño",
        "sexo": "Macho",
        "nivel_actividad": "Alto",
        "codigo_chip": "999999999999902",
        "ubicacion": "Refugio · Zona de gatos",
        "historia": "Curioso y juguetón, le gusta explorar cada rincón y después dormir cerca de su gente.",
        "imagen_url": "https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Canela",
        "especie": "Perro",
        "edad_aproximada_meses": 36,
        "tamaño": "Grande",
        "sexo": "Hembra",
        "nivel_actividad": "Medio",
        "codigo_chip": "999999999999903",
        "ubicacion": "Refugio · Zona sur",
        "historia": "Una perra tranquila y compañera que espera una familia para compartir caminatas y siestas al sol.",
        "imagen_url": "https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Nube",
        "especie": "Gato",
        "edad_aproximada_meses": 14,
        "tamaño": "Pequeño",
        "sexo": "Hembra",
        "nivel_actividad": "Bajo",
        "codigo_chip": "999999999999904",
        "ubicacion": "Refugio · Zona de gatos",
        "historia": "Afectuosa y serena; su plan favorito es encontrar un rincón tibio y recibir caricias.",
        "imagen_url": "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Bruno",
        "especie": "Perro",
        "edad_aproximada_meses": 24,
        "tamaño": "Mediano",
        "sexo": "Macho",
        "nivel_actividad": "Alto",
        "codigo_chip": "999999999999905",
        "ubicacion": "Refugio · Zona norte",
        "historia": "Alegre y activo, disfruta jugar al aire libre y compartir aventuras con su familia.",
        "imagen_url": "https://images.unsplash.com/photo-1605568427561-40dd23c2acea?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Duna",
        "especie": "Perro",
        "edad_aproximada_meses": 8,
        "tamaño": "Pequeño",
        "sexo": "Hembra",
        "nivel_actividad": "Medio",
        "codigo_chip": "999999999999925",
        "ubicacion": "Refugio · Zona norte",
        "historia": "Muy tierna y curiosa, se lleva bien con todos y ama las caminatas cortas.",
        "imagen_url": "https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Tito",
        "especie": "Perro",
        "edad_aproximada_meses": 42,
        "tamaño": "Grande",
        "sexo": "Macho",
        "nivel_actividad": "Medio",
        "codigo_chip": "999999999999926",
        "ubicacion": "Refugio · Zona sur",
        "historia": "Tranquilo y protector, pide paseos largos y un lugar donde descansar.",
        "imagen_url": "https://images.unsplash.com/photo-1558788353-f76d92427f16?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Milo",
        "especie": "Gato",
        "edad_aproximada_meses": 7,
        "tamaño": "Pequeño",
        "sexo": "Macho",
        "nivel_actividad": "Alto",
        "codigo_chip": "999999999999927",
        "ubicacion": "Refugio · Zona de gatos",
        "historia": "Un pequeño explorador que convierte cualquier caja en su castillo.",
        "imagen_url": "https://images.unsplash.com/photo-1592194996308-7b43878e84a6?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Nala",
        "especie": "Gato",
        "edad_aproximada_meses": 20,
        "tamaño": "Mediano",
        "sexo": "Hembra",
        "nivel_actividad": "Bajo",
        "codigo_chip": "999999999999928",
        "ubicacion": "Refugio · Zona de gatos",
        "historia": "Dulce y calmada, prefiere las caricias suaves y la compañía tranquila.",
        "imagen_url": "https://images.unsplash.com/photo-1533738363-b7f9aef128ce?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Cachito",
        "especie": "Perro",
        "edad_aproximada_meses": 12,
        "tamaño": "Mediano",
        "sexo": "Macho",
        "nivel_actividad": "Alto",
        "codigo_chip": "999999999999929",
        "ubicacion": "Refugio · Zona norte",
        "historia": "Lleno de energía, aprende trucos rápido y quiere jugar todo el día.",
        "imagen_url": "https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Luna",
        "especie": "Gato",
        "edad_aproximada_meses": 16,
        "tamaño": "Pequeño",
        "sexo": "Hembra",
        "nivel_actividad": "Medio",
        "codigo_chip": "999999999999930",
        "ubicacion": "Refugio · Zona de gatos",
        "historia": "Juguetona y cariñosa, sigue a su persona favorita a todas partes.",
        "imagen_url": "https://images.unsplash.com/photo-1495360010541-f48722b34f7d?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Pepe",
        "especie": "Perro",
        "edad_aproximada_meses": 30,
        "tamaño": "Mediano",
        "sexo": "Macho",
        "nivel_actividad": "Bajo",
        "codigo_chip": "999999999999931",
        "ubicacion": "Refugio · Zona sur",
        "historia": "Un compañero sereno al que le encanta descansar cerca de su familia.",
        "imagen_url": "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Sora",
        "especie": "Gato",
        "edad_aproximada_meses": 5,
        "tamaño": "Pequeño",
        "sexo": "Hembra",
        "nivel_actividad": "Alto",
        "codigo_chip": "999999999999932",
        "ubicacion": "Refugio · Zona de gatos",
        "historia": "Muy curiosa, disfruta perseguir juguetes y dormir después de tanto juego.",
        "imagen_url": "https://images.unsplash.com/photo-1511044568932-338cba0ad803?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Vera",
        "especie": "Perro",
        "edad_aproximada_meses": 48,
        "tamaño": "Grande",
        "sexo": "Hembra",
        "nivel_actividad": "Medio",
        "codigo_chip": "999999999999933",
        "ubicacion": "Refugio · Zona sur",
        "historia": "Segura y cariñosa, busca una familia con espacio para compartir paseos.",
        "imagen_url": "https://images.unsplash.com/photo-1560807707-8cc77767d783?auto=format&fit=crop&w=900&q=85",
    },
    {
        "nombre": "Teo",
        "especie": "Gato",
        "edad_aproximada_meses": 26,
        "tamaño": "Mediano",
        "sexo": "Macho",
        "nivel_actividad": "Bajo",
        "codigo_chip": "999999999999934",
        "ubicacion": "Refugio · Zona de gatos",
        "historia": "Tranquilo y sociable, acepta caricias y comparte espacio sin problema.",
        "imagen_url": "https://images.unsplash.com/photo-1561948955-570b270e7c36?auto=format&fit=crop&w=900&q=85",
    },
)


class Command(BaseCommand):
    help = "Agrega mascotas de muestra al catálogo sin duplicar registros existentes."

    def handle(self, *args, **options):
        creadas = 0
        existentes = 0

        for datos in MASCOTAS_DEMO:
            mascota, creada = MascotaRescatada.objects.get_or_create(
                codigo_chip=datos["codigo_chip"],
                defaults=datos,
            )
            if creada:
                creadas += 1
            else:
                existentes += 1
                # La ubicación es nueva; se actualiza sin tocar los demás datos demo.
                if mascota.ubicacion != datos["ubicacion"]:
                    mascota.ubicacion = datos["ubicacion"]
                    mascota.save(update_fields=["ubicacion", "actualizado_en"])

        self.stdout.write(
            self.style.SUCCESS(
                f"Mascotas de ejemplo creadas: {creadas}; ya existentes: {existentes}."
            )
        )
