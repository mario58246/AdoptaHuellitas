import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { EstadoHistoria, HistoriaAdopcion } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { adminStyles } from '../../admin.styles';

type TabHistoria = EstadoHistoria;
type ConfirmacionHistoria = {
  tipo: 'retirar' | 'eliminar';
  historia: HistoriaAdopcion;
};

@Component({
  selector: 'app-historias-admin',
  template: `
    <div class="adm-page-head">
      <div>
        <h1 class="adm-title">Historias de adopción</h1>
        <p class="adm-subtitle">Revisa, publica, retira del muro y gestiona la bandeja del refugio.</p>
      </div>
    </div>

    @if (error) {
      <div class="adm-error" role="alert">{{ error }}</div>
    }
    @if (mensaje) {
      <div class="adm-aviso" role="status">{{ mensaje }}</div>
    }

    <div class="historias-tabs" role="tablist" aria-label="Estado de las historias">
      @for (tab of tabs; track tab.estado) {
        <button
          type="button"
          role="tab"
          class="historias-tab"
          [class.activa]="tabActiva === tab.estado"
          [attr.aria-selected]="tabActiva === tab.estado"
          (click)="cambiarTab(tab.estado)"
        >
          {{ tab.etiqueta }} <span>({{ contar(tab.estado) }})</span>
        </button>
      }
    </div>

    @if (cargando) {
      <div class="adm-card adm-vacio">Cargando historias…</div>
    } @else {
      @for (historia of historiasVisibles; track historia.id) {
        <article class="adm-card">
          <div class="adm-card-head">
            <div>
              <h2 class="adm-title" style="font-size:17px">{{ historia.titulo }}</h2>
              <p class="adm-subtitle">
                Por {{ historia.autor_username }} · Mascota: {{ historia.nombre_mascota }}
              </p>
            </div>
            <span
              class="adm-badge"
              [class.verde]="historia.estado === 'Publicada'"
              [class.rojo]="historia.estado === 'Rechazada'"
              [class.amarillo]="historia.estado === 'Pendiente'"
              [class.gris]="historia.estado === 'Retirada'"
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

          <div class="adm-acciones">
            @if (tabActiva === 'Pendiente' || tabActiva === 'Rechazada') {
              <button
                class="adm-btn primary small"
                type="button"
                [disabled]="enCurso === historia.id"
                (click)="publicar(historia)"
              >
                Publicar
              </button>
              <button
                class="adm-btn danger small"
                type="button"
                [disabled]="enCurso === historia.id"
                (click)="noPublicar(historia)"
              >
                No publicar
              </button>
            } @else if (tabActiva === 'Publicada') {
              <button
                class="adm-btn info small"
                type="button"
                [disabled]="enCurso === historia.id"
                (click)="pedirRetiro(historia)"
              >
                Retirar del muro
              </button>
            } @else if (tabActiva === 'Retirada') {
              <button
                class="adm-btn primary small"
                type="button"
                [disabled]="enCurso === historia.id"
                (click)="republicar(historia)"
              >
                Volver a publicar
              </button>
              <button
                class="adm-btn danger small"
                type="button"
                [disabled]="enCurso === historia.id"
                (click)="pedirEliminacion(historia)"
              >
                Eliminar definitivamente
              </button>
            }
          </div>
        </article>
      } @empty {
        <div class="adm-card adm-vacio">No hay historias en {{ etiquetaActiva }}.</div>
      }
    }

    @if (confirmacion) {
      <div class="adm-overlay" (click)="cerrarConfirmacion()">
        <div class="adm-confirm" (click)="$event.stopPropagation()">
          <div class="adm-confirm-icon" [class.rojo]="confirmacion.tipo === 'eliminar'">!</div>
          <h3>
            {{ confirmacion.tipo === 'retirar' ? '¿Retirar del muro?' : '¿Eliminar definitivamente?' }}
          </h3>
          <p>
            {{
              confirmacion.tipo === 'retirar'
                ? 'La historia dejará de mostrarse públicamente, pero se conservará en la bandeja del refugio.'
                : 'La historia se borrará por completo. Esta acción no se puede deshacer.'
            }}
          </p>
          <div class="adm-modal-foot">
            <button class="adm-btn ghost" type="button" (click)="cerrarConfirmacion()">Cancelar</button>
            <button class="adm-btn danger" type="button" (click)="ejecutarConfirmacion()">
              {{ confirmacion.tipo === 'retirar' ? 'Retirar del muro' : 'Eliminar' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    adminStyles,
    `
      .historias-tabs {
        margin: 18px 0;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .historias-tab {
        padding: 8px 13px;
        border: 1px solid #dce8e5;
        border-radius: 999px;
        background: #fff;
        color: #42605a;
        font: inherit;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }

      .historias-tab.activa {
        border-color: #167c6c;
        background: #167c6c;
        color: #fff;
      }

      .historias-tab span {
        opacity: 0.75;
      }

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

  readonly tabs: { estado: TabHistoria; etiqueta: string }[] = [
    { estado: 'Pendiente', etiqueta: 'Pendientes' },
    { estado: 'Publicada', etiqueta: 'Publicadas' },
    { estado: 'Retirada', etiqueta: 'Retiradas' },
    { estado: 'Rechazada', etiqueta: 'Rechazadas' },
  ];
  tabActiva: TabHistoria = 'Pendiente';

  historias: HistoriaAdopcion[] = [];
  cargando = true;
  error = '';
  mensaje = '';
  enCurso: number | null = null;
  confirmacion: ConfirmacionHistoria | null = null;

  ngOnInit(): void {
    this.cargar();
  }

  get historiasVisibles(): HistoriaAdopcion[] {
    return this.historias.filter((historia) => historia.estado === this.tabActiva);
  }

  get etiquetaActiva(): string {
    return this.tabs.find((tab) => tab.estado === this.tabActiva)?.etiqueta ?? '';
  }

  contar(estado: TabHistoria): number {
    return this.historias.filter((historia) => historia.estado === estado).length;
  }

  cambiarTab(tab: TabHistoria): void {
    this.tabActiva = tab;
    this.error = '';
    this.mensaje = '';
    this.cdr.markForCheck();
  }

  publicar(historia: HistoriaAdopcion): void {
    this.ejecutar(historia, this.api.aprobarHistoria(historia.id), 'Historia publicada.');
  }

  noPublicar(historia: HistoriaAdopcion): void {
    this.ejecutar(historia, this.api.rechazarHistoria(historia.id), 'Historia no publicada.');
  }

  pedirRetiro(historia: HistoriaAdopcion): void {
    this.confirmacion = { tipo: 'retirar', historia };
    this.cdr.markForCheck();
  }

  pedirEliminacion(historia: HistoriaAdopcion): void {
    this.confirmacion = { tipo: 'eliminar', historia };
    this.cdr.markForCheck();
  }

  cerrarConfirmacion(): void {
    this.confirmacion = null;
    this.cdr.markForCheck();
  }

  ejecutarConfirmacion(): void {
    const confirmacion = this.confirmacion;
    if (!confirmacion) {
      return;
    }
    this.confirmacion = null;

    if (confirmacion.tipo === 'retirar') {
      this.ejecutar(
        confirmacion.historia,
        this.api.retirarHistoria(confirmacion.historia.id),
        'Historia retirada del muro y guardada en la bandeja.',
      );
      return;
    }

    this.enCurso = confirmacion.historia.id;
    this.error = '';
    this.api.eliminarHistoria(confirmacion.historia.id).subscribe({
      next: (respuesta) => {
        this.mensaje = `Historia "${respuesta.titulo}" eliminada definitivamente.`;
        this.enCurso = null;
        this.cargar();
      },
      error: () => {
        this.error = 'No se pudo eliminar la historia.';
        this.enCurso = null;
        this.cdr.markForCheck();
      },
    });
  }

  republicar(historia: HistoriaAdopcion): void {
    this.ejecutar(
      historia,
      this.api.republicarHistoria(historia.id),
      'Historia publicada nuevamente en el muro.',
    );
  }

  private ejecutar(
    historia: HistoriaAdopcion,
    peticion: ReturnType<ApiService['aprobarHistoria']>,
    mensaje: string,
  ): void {
    this.enCurso = historia.id;
    this.error = '';
    peticion.subscribe({
      next: () => {
        this.mensaje = mensaje;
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
    this.api.bandejaHistorias().subscribe({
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
