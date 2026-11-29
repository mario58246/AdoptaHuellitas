import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HistoriaAdopcion } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { adminStyles } from '../../admin.styles';

@Component({
  selector: 'app-historias-admin',
  template: `
    <div class="adm-page-head">
      <div>
        <h1 class="adm-title">Historias de adopción</h1>
        <p class="adm-subtitle">Revisa los relatos enviados antes de publicarlos.</p>
      </div>
    </div>

    @if (error) {
      <div class="adm-error" role="alert">{{ error }}</div>
    }
    @if (mensaje) {
      <div class="adm-aviso" role="status">{{ mensaje }}</div>
    }
    @if (cargando) {
      <div class="adm-card adm-vacio">Cargando historias…</div>
    } @else {
      @for (historia of historias; track historia.id) {
        <article class="adm-card">
          <div class="adm-card-head">
            <div>
              <h2 class="adm-title" style="font-size:17px">{{ historia.titulo }}</h2>
              <p class="adm-subtitle">Mascota: {{ historia.nombre_mascota }}</p>
            </div>
            <span
              class="adm-badge"
              [class.verde]="historia.estado === 'Publicada'"
              [class.rojo]="historia.estado === 'Rechazada'"
              [class.amarillo]="historia.estado === 'Pendiente'"
            >
              {{ historia.estado }}
            </span>
          </div>
          <div class="story-review-content">
            @if (historia.imagen_display) {
              <img class="story-review-image" [src]="historia.imagen_display" alt="Foto enviada con la historia" />
            }
            <p>{{ historia.relato }}</p>
          </div>
          @if (historia.estado !== 'Publicada') {
            <div class="adm-acciones">
              <button
                class="adm-btn primary small"
                type="button"
                [disabled]="enCurso === historia.id"
                (click)="cambiarEstado(historia, true)"
              >
                Publicar
              </button>
              @if (historia.estado !== 'Rechazada') {
                <button
                  class="adm-btn danger small"
                  type="button"
                  [disabled]="enCurso === historia.id"
                  (click)="cambiarEstado(historia, false)"
                >
                  Rechazar
                </button>
              }
            </div>
          }
        </article>
      } @empty {
        <div class="adm-card adm-vacio">Todavía no hay historias para revisar.</div>
      }
    }
  `,
  styles: [
    adminStyles,
    `
      .story-review-content {
        margin: 16px 0;
        display: flex;
        align-items: flex-start;
        gap: 16px;
      }

      .story-review-content p {
        margin: 0;
        color: #42605a;
        font-size: 13px;
        line-height: 1.65;
        white-space: pre-wrap;
      }

      .story-review-image {
        width: 120px;
        height: 100px;
        flex: 0 0 120px;
        border-radius: 10px;
        object-fit: cover;
      }

      @media (max-width: 600px) {
        .story-review-content {
          flex-direction: column;
        }
      }
    `,
  ],
})
export class HistoriasAdminComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);

  historias: HistoriaAdopcion[] = [];
  cargando = true;
  error = '';
  mensaje = '';
  enCurso: number | null = null;

  ngOnInit(): void {
    this.cargar();
  }

  cambiarEstado(historia: HistoriaAdopcion, publicar: boolean): void {
    this.enCurso = historia.id;
    this.error = '';
    const peticion = publicar
      ? this.api.aprobarHistoria(historia.id)
      : this.api.rechazarHistoria(historia.id);
    peticion.subscribe({
      next: () => {
        this.mensaje = publicar ? 'Historia publicada.' : 'Historia rechazada.';
        this.enCurso = null;
        this.cargar();
      },
      error: () => {
        this.error = 'No se pudo actualizar la historia.';
        this.enCurso = null;
        this.cdr.markForCheck();
      },
    });
  }

  private cargar(): void {
    this.cargando = true;
    this.api.historias().subscribe({
      next: (respuesta) => {
        this.historias = respuesta.results;
        this.cargando = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.error = 'No se pudieron cargar las historias.';
        this.cargando = false;
        this.cdr.markForCheck();
      },
    });
  }
}
