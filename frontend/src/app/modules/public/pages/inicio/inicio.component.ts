import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HistoriaAdopcion } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import {
  MascotaPublica,
  MascotasPublicasService,
} from '../../services/mascotas-publicas.service';
import { HISTORIAS_MUESTRA } from '../historias/historias.data';

interface HistoriaInicio {
  key: string;
  nombre: string;
  mascota: string;
  cita: string;
  relato: string;
  imagen: string;
  etiqueta: string;
  estilo: string;
  esMuestra: boolean;
}

@Component({
  selector: 'app-inicio',
  imports: [RouterLink],
  templateUrl: './inicio.component.html',
  styleUrl: './inicio.component.css',
})
export class InicioComponent implements OnInit {
  private readonly mascotasService = inject(MascotasPublicasService);
  private readonly api = inject(ApiService);

  readonly mascotas = signal<MascotaPublica[]>([]);
  readonly destacadas = computed(() => this.mascotas().slice(0, 3));
  readonly historiasAprobadas = signal<HistoriaAdopcion[]>([]);
  readonly historias = computed<HistoriaInicio[]>(() => {
    const aprobadas = this.historiasAprobadas().slice(0, 2).map((historia, indice) => ({
      key: `publicada-${historia.id}`,
      nombre: historia.nombre_mascota,
      mascota: 'Historia de adopción',
      cita: historia.titulo,
      relato: historia.relato,
      imagen: historia.imagen_display ?? '',
      etiqueta: 'NUEVO COMIENZO',
      estilo: indice % 2 === 0 ? 'story-green' : 'story-gold',
      esMuestra: false,
    }));
    const muestras = HISTORIAS_MUESTRA.slice(0, Math.max(0, 2 - aprobadas.length)).map(
      (historia, indice) => ({
        ...historia,
        key: `muestra-${indice}`,
        esMuestra: true,
      }),
    );
    return [...aprobadas, ...muestras];
  });
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly errorHistorias = signal('');

  ngOnInit(): void {
    this.api.historias().subscribe({
      next: (respuesta) => this.historiasAprobadas.set(respuesta.results),
      error: () =>
        this.errorHistorias.set(
          'No se pudieron cargar las historias aprobadas; se muestran ejemplos ilustrativos.',
        ),
    });

    this.mascotasService.disponibles().subscribe({
      next: (mascotas) => {
        this.mascotas.set(mascotas);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No pudimos cargar el catálogo. Intenta nuevamente en unos minutos.');
        this.cargando.set(false);
      },
    });
  }

  usarImagenAlternativa(mascota: MascotaPublica): void {
    mascota.imagen = mascota.imagenAlternativa;
  }
}
