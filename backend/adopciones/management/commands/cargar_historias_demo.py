"""Historias de prueba para verificar revisión, publicación y bandeja del refugio."""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from adopciones.models import HistoriaAdopcion

PASSWORD_DEMO = "HistoriasDemo2026!"

USUARIOS = [
    ("adoptante_uno", "Adoptante", "Uno", "adoptante.uno@example.com"),
    ("adoptante_dos", "Adoptante", "Dos", "adoptante.dos@example.com"),
    ("adoptante_tres", "Adoptante", "Tres", "adoptante.tres@example.com"),
]

HISTORIAS = [
    {
        "titulo": "Luna encontró su sillón",
        "autor": "adoptante_uno",
        "nombre_mascota": "Luna",
        "relato": "Luna llegó tímida y en una semana ya reclamaba el sillón junto a la ventana. Verla dormir tranquila nos recordó por qué adoptamos.",
        "estado": HistoriaAdopcion.EstadoHistoria.PENDIENTE,
    },
    {
        "titulo": "Simón durmió en mi regazo",
        "autor": "adoptante_dos",
        "nombre_mascota": "Simón",
        "relato": "El primer día Simón se escondió debajo de la mesa. Hoy se sube a mi regazo cada tarde y ronronea mientras leo. Ganamos los dos.",
        "estado": HistoriaAdopcion.EstadoHistoria.PUBLICADA,
    },
    {
        "titulo": "Canela y las mañanas",
        "autor": "adoptante_tres",
        "nombre_mascota": "Canela",
        "relato": "Canela despierta a toda la familia con un ladrido suave y luego espera su paseo. Sus mañanas se volvieron nuestras mañanas favoritas.",
        "estado": HistoriaAdopcion.EstadoHistoria.RECHAZADA,
    },
    {
        "titulo": "El primer paseo de Mía",
        "autor": "adoptante_uno",
        "nombre_mascota": "Mía",
        "relato": "Mía dudó de la correa al principio, pero hoy sale corriendo hacia el parque y vuelve con la cola levantada. Cada paseo es una fiesta.",
        "estado": HistoriaAdopcion.EstadoHistoria.PUBLICADA,
    },
    {
        "titulo": "Mía aprendió a esperar",
        "autor": "adoptante_uno",
        "nombre_mascota": "Mía",
        "relato": "Aprendimos a esperar junto a la puerta antes de salir. Mía nos enseñó que la paciencia también se vuelve un juego cuando hay cariño.",
        "estado": HistoriaAdopcion.EstadoHistoria.RETIRADA,
    },
    {
        "titulo": "Bruno ya es de la casa",
        "autor": "adoptante_dos",
        "nombre_mascota": "Bruno",
        "relato": "Bruno venía de un patio y ahora duerme al lado de la cocina. Le gusta acompañarnos mientras preparamos la cena y ya no se separa de nosotros.",
        "estado": HistoriaAdopcion.EstadoHistoria.PENDIENTE,
    },
    {
        "titulo": "Bruno y la lluvia",
        "autor": "adoptante_dos",
        "nombre_mascota": "Bruno",
        "relato": "Cuando llueve, Bruno se sienta en la entrada mirando el jardín. Le pusimos una manta nueva y ahora espera la lluvia solo para usarla.",
        "estado": HistoriaAdopcion.EstadoHistoria.PUBLICADA,
    },
]


class Command(BaseCommand):
    help = "Carga siete historias de prueba: 3 usuarios distintos y 2 + 2 de dos usuarios."

    def handle(self, *args, **options):
        User = get_user_model()

        for username, first_name, last_name, email in USUARIOS:
            usuario, creado = User.objects.get_or_create(
                username=username,
                defaults={
                    "first_name": first_name,
                    "last_name": last_name,
                    "email": email,
                },
            )
            if creado:
                usuario.set_password(PASSWORD_DEMO)
                usuario.save()

        creadas = 0
        for datos in HISTORIAS:
            autor = User.objects.get(username=datos["autor"])
            _, creada = HistoriaAdopcion.objects.get_or_create(
                titulo=datos["titulo"],
                defaults={
                    "autor": autor,
                    "nombre_mascota": datos["nombre_mascota"],
                    "relato": datos["relato"],
                    "estado": datos["estado"],
                },
            )
            creadas += int(creada)

        self.stdout.write(
            self.style.SUCCESS(
                f"Historias creadas: {creadas}; ya existentes: {len(HISTORIAS) - creadas}."
            )
        )
        self.stdout.write(
            f"Usuarios de prueba: {', '.join(usuario[0] for usuario in USUARIOS)} "
            f"(contraseña {PASSWORD_DEMO})."
        )
