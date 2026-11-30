import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AlertaSeguimiento, Seguimiento } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { adminConfirmStyles, adminStyles } from '../../admin.styles';

interface Grupo {
  solicitud: number;
  mascota: string;
  adoptante: string;
  reportes: Seguimiento[];
}

@Component({
  selector: 'app-seguimiento-admin',
  imports: [FormsModule, DatePipe],
  template: `
    <div class="adm-page-head">
      <div>
        <h1 class="adm-title">Seguimiento post-adopción</h1>
        <p class="adm-subtitle">Matriz de 15 reportes por adopción (meses 1-12, 16, 20 y 24).</p>
      </div>
      <select class="adm-select" style="max-width:220px" [(ngModel)]="filtro" (ngModelChange)="filtrar()">
        <option value="">Todos los estados</option>
        <option value="verde">Verde · aprobado</option>
        <option value="azul">Azul · en revisión</option>
        <option value="amarillo">Amarillo · pendiente</option>
        <option value="rojo">Rojo · vencido</option>
        <option value="correccion">Corrección solicitada</option>
      </select>
    </div>

    @if (error) { <div class="adm-error">{{ error }}</div> }
    @if (mensaje) { <div class="adm-aviso">{{ mensaje }}</div> }

    @if (alertas.length) {
      <article class="adm-card adm-alertas">
        <div class="adm-card-head">
          <h2 class="adm-title" style="font-size:16px">Alertas de seguimiento</h2>
          <span class="adm-badge rojo">{{ alertas.length }} reportes vencidos sin evidencia</span>
        </div>
        <div class="adm-alertas-lista">
          @for (alerta of alertas; track alerta.id) {
            <div class="adm-alerta-item">
              <div>
                <strong>{{ alerta.mascota_nombre }}</strong> · Mes {{ alerta.mes_programado }}
                <small>
                  Vencido hace {{ alerta.dias_vencido }} día(s) · {{ alerta.adoptante_nombre }}
                </small>
              </div>
              <div class="adm-acciones">
                @if (alerta.contacto_whatsapp) {
                  <a class="adm-btn primary small" [href]="alerta.contacto_whatsapp" target="_blank" rel="noopener">WhatsApp ↗</a>
                }
                @if (alerta.contacto_email) {
                  <a class="adm-btn ghost small" [href]="alerta.contacto_email">Correo ↗</a>
                }
              </div>
            </div>
          }
        </div>
      </article>
    }

    <div class="adm-card" style="display:flex; gap:18px; flex-wrap:wrap">
      @for (item of resumen; track item.color) {
        <span style="display:flex; align-items:center; gap:7px; font-size:12px">
          <span class="adm-dot" [class]="item.color"></span>{{ item.etiqueta }} <strong>{{ item.total }}</strong>
        </span>
      }
    </div>

    @for (grupo of grupos; track grupo.solicitud) {
      <article class="adm-card">
        <div class="adm-card-head">
          <h2 class="adm-title" style="font-size:16px">
            Solicitud #{{ grupo.solicitud }} · {{ grupo.mascota }}
            <small class="adm-adoptante">Adoptante: {{ grupo.adoptante }}</small>
          </h2>
          <span class="adm-badge gris">{{ grupo.reportes.length }} reportes enviados</span>
        </div>
        <div class="adm-table-wrap" style="margin-top:14px">
          <table class="adm-table">
            <thead>
              <tr><th>#</th><th>Mes</th><th>Límite</th><th>Estado</th><th>Semáforo</th><th>Evidencia</th><th>Acciones</th></tr>
            </thead>
            <tbody>
              @for (r of grupo.reportes; track r.id) {
                <tr>
                  <td><strong>{{ r.numero_reporte }}</strong></td>
                  <td>{{ r.mes_programado }}</td>
                  <td>{{ r.fecha_limite | date:'dd/MM/yy' }}</td>
                  <td>
                    {{ etiquetaEstado(r.estado) }}
                    @if (r.requiere_correccion) {
                      <span class="adm-badge correccion">Corrección pendiente</span>
                    }
                  </td>
                  <td><span class="adm-badge" [class]="r.semaforo"><span class="adm-dot" [class]="r.semaforo"></span>{{ r.semaforo }}</span></td>
                  <td>
                    @if (r.evidencia_display) {
                      <div class="adm-evidencia">
                        @if (r.es_video) {
                          <video controls preload="metadata" [src]="r.evidencia_display"></video>
                        } @else {
                          <img [src]="r.evidencia_display" [alt]="'Evidencia del mes ' + r.mes_programado" />
                        }
                        <a class="adm-link" [href]="r.evidencia_display" target="_blank" rel="noopener">Abrir evidencia ↗</a>
                      </div>
                    } @else {
                      <span style="color:#667975">Sin cargar</span>
                    }
                  </td>
                  <td>
                    <div class="adm-acciones">
                      <button class="adm-btn primary small" type="button" [disabled]="r.estado === 'Aprobado'"
                        (click)="revisar(r, true)">Aprobar</button>
                      <button class="adm-btn ghost small" type="button"
                        (click)="revisar(r, false)">Corregir</button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </article>
    } @empty {
      <div class="adm-card adm-vacio">No hay reportes enviados todavía. La bandeja muestra solo las evidencias que el adoptante ya cargó.</div>
    }

    @if (pendiente) {
      <div class="adm-overlay" (click)="cerrarModal()">
        <div class="adm-modal adm-confirm" role="dialog" aria-modal="true"
          (click)="$event.stopPropagation()">
          <div class="adm-confirm-icon" [class]="pendiente.aprobar ? 'verde' : 'azul'" aria-hidden="true">
            {{ pendiente.aprobar ? '✓' : '✎' }}
          </div>
          <h3>{{ pendiente.aprobar ? 'Aprobar reporte' : 'Corregir reporte' }}</h3>
          <p>
            @if (pendiente.aprobar) {
              Retroalimentación para el adoptante sobre el reporte del mes {{ pendiente.reporte.mes_programado }}.
            } @else {
              Indicá qué debe corregir el adoptante en el reporte del mes {{ pendiente.reporte.mes_programado }}.
            }
          </p>
          <div class="adm-field">
            <label for="retroalimentacion">{{ pendiente.aprobar ? 'Mensaje (opcional)' : 'Motivo de la corrección' }}</label>
            <textarea id="retroalimentacion" class="adm-input" [(ngModel)]="retroalimentacion"
              [placeholder]="pendiente.aprobar ? '¡Excelente seguimiento!' : 'Adjuntá la evidencia del mes correspondiente.'"></textarea>
          </div>
          <div class="adm-modal-foot">
            <button class="adm-btn ghost" type="button" (click)="cerrarModal()">Cancelar</button>
            <button class="adm-btn" [class.primary]="pendiente.aprobar" [class.info]="!pendiente.aprobar"
              type="button" (click)="confirmarRevision()">
              {{ pendiente.aprobar ? 'Aprobar' : 'Solicitar corrección' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    adminStyles,
    adminConfirmStyles,
    `
      .adm-adoptante {
        display: block;
        margin-top: 4px;
        color: #667975;
        font-size: 12px;
        font-weight: 500;
      }
      .adm-badge.correccion {
        margin-left: 6px;
        background: #fff1d6;
        color: #9a5b00;
      }
      .adm-dot.correccion {
        background: #d97706;
      }
      .adm-alertas {
        border-left: 3px solid #dc2626;
      }
      .adm-alertas-lista {
        margin-top: 12px;
        display: grid;
        gap: 8px;
      }
      .adm-alerta-item {
        padding: 10px 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        border: 1px solid #fecaca;
        border-radius: 9px;
        background: #fff7f7;
        font-size: 12px;
      }
      .adm-alerta-item small {
        margin-left: 6px;
        color: #667975;
      }
      .adm-evidencia {
        display: grid;
        gap: 6px;
        max-width: 170px;
      }
      .adm-evidencia img,
      .adm-evidencia video {
        width: 150px;
        max-height: 96px;
        border: 1px solid var(--public-line);
        border-radius: 8px;
        object-fit: cover;
      }
    `,
  ],
})
export class SeguimientoAdminComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);

  reportes: Seguimiento[] = [];
  alertas: AlertaSeguimiento[] = [];
  grupos: Grupo[] = [];
  filtro = '';
  error = '';
  mensaje = '';
  pendiente: { reporte: Seguimiento; aprobar: boolean } | null = null;
  retroalimentacion = '';

  ngOnInit(): void {
    this.cargar();
  }

  get resumen(): { color: string; etiqueta: string; total: number }[] {
    const datos = [
      { color: 'verde', etiqueta: 'Aprobados' },
      { color: 'azul', etiqueta: 'En revisión' },
      { color: 'amarillo', etiqueta: 'Pendientes' },
      { color: 'rojo', etiqueta: 'Vencidos' },
      { color: 'correccion', etiqueta: 'Correcciones' },
    ];
    return datos.map((d) => ({
      ...d,
      total:
        d.color === 'correccion'
          ? this.reportes.filter((r) => r.requiere_correccion).length
          : this.reportes.filter((r) => r.semaforo === d.color).length,
    }));
  }

  cargar(): void {
    this.api.seguimientos().subscribe({
      next: (respuesta) => {
        this.reportes = respuesta.results;
        this.filtrar();
        this.cdr.markForCheck();
      },
      error: () => {
        this.error = 'No se pudieron cargar los reportes. Verifica el backend.';
        this.cdr.markForCheck();
      },
    });

    this.api.alertasSeguimiento().subscribe({
      next: (respuesta) => {
        this.alertas = respuesta;
        this.cdr.markForCheck();
      },
      error: () => {
        this.error = 'No se pudieron cargar las alertas de seguimiento.';
        this.cdr.markForCheck();
      },
    });
  }

  filtrar(): void {
    const filtrados = !this.filtro
      ? this.reportes
      : this.filtro === 'correccion'
        ? this.reportes.filter((r) => r.requiere_correccion)
        : this.reportes.filter((r) => r.semaforo === this.filtro);

    const mapa = new Map<number, Grupo>();
    filtrados.forEach((reporte) => {
      if (!mapa.has(reporte.solicitud)) {
        mapa.set(reporte.solicitud, {
          solicitud: reporte.solicitud,
          mascota: reporte.mascota_nombre,
          adoptante: reporte.adoptante_nombre,
          reportes: [],
        });
      }
      mapa.get(reporte.solicitud)!.reportes.push(reporte);
    });
    this.grupos = [...mapa.values()];
  }

  revisar(reporte: Seguimiento, aprobar: boolean): void {
    this.pendiente = { reporte, aprobar };
    this.retroalimentacion = aprobar ? '¡Excelente seguimiento!' : '';
    this.error = '';
    this.cdr.markForCheck();
  }

  etiquetaEstado(estado: string): string {
    return estado === 'Correccion' ? 'Corrección' : estado;
  }

  cerrarModal(): void {
    this.pendiente = null;
    this.cdr.markForCheck();
  }

  confirmarRevision(): void {
    const pendiente = this.pendiente;
    this.pendiente = null;
    if (!pendiente) {
      return;
    }

    const peticion = pendiente.aprobar
      ? this.api.aprobarReporte(pendiente.reporte.id, this.retroalimentacion)
      : this.api.solicitarCorreccion(pendiente.reporte.id, this.retroalimentacion);

    peticion.subscribe({
      next: () => {
        this.mensaje = pendiente.aprobar
          ? 'Reporte aprobado.'
          : 'Corrección solicitada al adoptante.';
        this.cargar();
        this.cdr.markForCheck();
      },
      error: () => {
        this.error = 'No se pudo actualizar el reporte.';
        this.cdr.markForCheck();
      },
    });
  }
}
