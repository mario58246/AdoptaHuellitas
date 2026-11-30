import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Solicitud } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { adminConfirmStyles, adminStyles } from '../../admin.styles';

@Component({
  selector: 'app-solicitudes-admin',
  imports: [FormsModule, DatePipe],
  template: `
    <div class="adm-page-head">
      <div>
        <h1 class="adm-title">Solicitudes de adopción</h1>
        <p class="adm-subtitle">Revisa cada postulación. Al aprobar se genera el plan de 15 reportes.</p>
      </div>
      <select class="adm-select" style="max-width:200px" [(ngModel)]="filtro" (ngModelChange)="filtrar()">
        <option value="">Todas</option>
        <option value="Pendiente">Pendientes</option>
        <option value="En Revisión">En revisión</option>
        <option value="Aprobada">Aprobadas</option>
        <option value="Rechazada">Rechazadas</option>
      </select>
    </div>

    @if (error) { <div class="adm-error">{{ error }}</div> }
    @if (mensaje) { <div class="adm-aviso">{{ mensaje }}</div> }

    <div class="adm-table-wrap">
      <table class="adm-table">
        <thead>
          <tr><th>Adoptante</th><th>Mascota</th><th>Contacto</th><th>Estado</th><th>Fecha</th><th>Acciones</th></tr>
        </thead>
        <tbody>
          @for (s of visibles; track s.id) {
            <tr>
              <td><strong>{{ s.nombre_adoptante }}</strong></td>
              <td>{{ s.mascota_nombre }}</td>
              <td>{{ s.correo_contacto }}<br /><span style="color:#667975">{{ s.telefono }}</span></td>
              <td><span class="adm-badge" [class]="color(s.estado_solicitud)">{{ s.estado_solicitud }}</span></td>
              <td>{{ s.fecha_solicitud | date:'dd/MM/yy HH:mm' }}</td>
              <td>
                <div class="adm-acciones">
                  <button class="adm-btn ghost small" type="button" (click)="seleccionada = seleccionada === s.id ? null : s.id">
                    Detalle
                  </button>
                  @if (s.estado_solicitud === 'Pendiente' || s.estado_solicitud === 'En Revisión') {
                    <button class="adm-btn primary small" type="button" (click)="resolver(s, true)">Aprobar</button>
                    <button class="adm-btn danger small" type="button" (click)="resolver(s, false)">Rechazar</button>
                  }
                  @if (s.estado_solicitud === 'Aprobada' && s.puede_marcar_recogida) {
                    <button class="adm-btn recogido small" type="button"
                      [disabled]="marcandoId === s.id" (click)="prepararRecogida(s)">
                      {{ s.mascota_nombre }} ya fue recogida del refugio
                    </button>
                  }
                </div>
              </td>
            </tr>
            @if (seleccionada === s.id) {
              <tr>
                <td colspan="6" style="background:#FAFCFB">
                  <div class="adm-form" style="grid-template-columns:repeat(3,minmax(0,1fr))">
                    <div><strong style="font-size:11px; color:#667975">DIRECCIÓN</strong><p style="font-size:12px; margin:4px 0">{{ s.direccion_residencia }}</p></div>
                    <div><strong style="font-size:11px; color:#667975">HOGAR</strong><p style="font-size:12px; margin:4px 0">{{ s.caracteristicas_hogar || '—' }}</p></div>
                    <div><strong style="font-size:11px; color:#667975">OTRAS MASCOTAS</strong><p style="font-size:12px; margin:4px 0">{{ s.convivencia_otras_mascotas || '—' }}</p></div>
                    <div class="completo"><strong style="font-size:11px; color:#667975">MOTIVO</strong><p style="font-size:12px; margin:4px 0">{{ s.motivo_adopcion || '—' }}</p></div>
                    @if (s.observaciones_admin) {
                      <div class="completo"><strong style="font-size:11px; color:#667975">OBSERVACIONES DEL REFUGIO</strong><p style="font-size:12px; margin:4px 0">{{ s.observaciones_admin }}</p></div>
                    }
                    @if (s.estado_solicitud === 'Aprobada') {
                      <div class="completo adm-contacto">
                        <strong style="font-size:11px; color:#667975">CONTACTO DEL ADOPTANTE</strong>
                        <p style="font-size:12px; margin:4px 0">
                          {{ s.adoptante_telefono }} · {{ s.adoptante_email }}
                        </p>
                        <div class="adm-acciones">
                          @if (s.contacto_whatsapp) {
                            <a class="adm-btn primary small" [href]="s.contacto_whatsapp" target="_blank" rel="noopener">Abrir WhatsApp ↗</a>
                          }
                          @if (s.contacto_email) {
                            <a class="adm-btn ghost small" [href]="s.contacto_email">Enviar correo ↗</a>
                          }
                        </div>
                      </div>
                    }
                    @if (s.recogida_coordinada) {
                      <div class="completo adm-recogida">
                        <strong style="font-size:11px; color:#667975">RECOGIDA COORDINADA POR EL ADOPTANTE</strong>
                        <p style="font-size:12px; margin:4px 0">
                          Aviso recibido el {{ s.recogida_contactada_en! | date:'dd/MM/yy HH:mm' }}.
                          @if (s.recogida_mensaje) { {{ s.recogida_mensaje }} }
                        </p>
                      </div>
                    }
                    @if (s.recogida_realizada) {
                      <div class="completo adm-recogida-final">
                        <strong style="font-size:11px; color:#667975">ENTREGA CONFIRMADA POR EL REFUGIO</strong>
                        <p style="font-size:12px; margin:4px 0">
                          {{ s.mascota_nombre }} fue recogida el {{ s.recogida_realizada_en! | date:'dd/MM/yy HH:mm' }}.
                          El adoptante ya no ve el aviso para coordinar la recogida.
                        </p>
                      </div>
                    }
                  </div>
                </td>
              </tr>
            }
          } @empty {
            <tr><td colspan="6" class="adm-vacio">No hay solicitudes para este filtro.</td></tr>
          }
        </tbody>
      </table>
    </div>

    @if (pendiente) {
      <div class="adm-overlay" (click)="cerrarModal()">
        <div class="adm-modal adm-confirm" role="dialog" aria-modal="true"
          (click)="$event.stopPropagation()">
          <div class="adm-confirm-icon" [class]="pendiente.aprobar ? 'verde' : 'rojo'" aria-hidden="true">
            {{ pendiente.aprobar ? '✓' : '!' }}
          </div>
          <h3>{{ pendiente.aprobar ? 'Aprobar adopción' : 'Rechazar solicitud' }}</h3>
          <p>
            @if (pendiente.aprobar) {
              Se crearán los 15 reportes de seguimiento para {{ pendiente.solicitud.mascota_nombre }}.
            } @else {
              La solicitud de {{ pendiente.solicitud.nombre_adoptante }} quedará marcada como rechazada.
            }
          </p>
          @if (pendiente.aprobar) {
            <div class="adm-contacto-modal">
              <strong>WHATSAPP DEL ADOPTANTE</strong>
              <span>{{ pendiente.solicitud.adoptante_telefono || 'Sin celular registrado' }}</span>
              <span>{{ pendiente.solicitud.adoptante_email }}</span>
              @if (pendiente.solicitud.contacto_whatsapp) {
                <a class="adm-btn primary small" [href]="pendiente.solicitud.contacto_whatsapp" target="_blank" rel="noopener">
                  Abrir WhatsApp ↗
                </a>
              }
            </div>
          }
          <div class="adm-modal-foot">
            <button class="adm-btn ghost" type="button" (click)="cerrarModal()">Cancelar</button>
            <button class="adm-btn" [class.primary]="pendiente.aprobar" [class.danger]="!pendiente.aprobar"
              type="button" (click)="confirmarResolucion()">
              {{ pendiente.aprobar ? 'Aprobar' : 'Rechazar' }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (recogidaPendiente) {
      <div class="adm-overlay" (click)="cancelarRecogida()">
        <div class="adm-modal adm-confirm" role="dialog" aria-modal="true"
          (click)="$event.stopPropagation()">
          <div class="adm-confirm-icon verde" aria-hidden="true">✓</div>
          <h3>Confirmar entrega</h3>
          <p>
            ¿Confirmas que {{ recogidaPendiente.mascota_nombre }} ya fue recogida del refugio?
            Esta acción actualizará la solicitud y el adoptante dejará de ver las instrucciones
            para coordinar la recogida.
          </p>
          <div class="adm-modal-foot">
            <button class="adm-btn ghost" type="button" (click)="cancelarRecogida()">Cancelar</button>
            <button class="adm-btn primary" type="button" (click)="confirmarRecogida()">
              Sí, ya fue recogida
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
      .adm-recogida {
        padding: 10px 12px;
        border-left: 3px solid #d97706;
        border-radius: 8px;
        background: #fff7ed;
      }

      .adm-btn.recogido {
        border-color: #c4b5fd;
        color: #fff;
        background: #6d28d9;
      }

      .adm-btn.recogido:hover:not(:disabled) {
        background: #5b21b6;
      }

      .adm-recogida-final {
        padding: 10px 12px;
        border-left: 3px solid #6d28d9;
        border-radius: 8px;
        background: #f3efff;
      }

      .adm-contacto {
        padding: 10px 12px;
        border-left: 3px solid var(--public-green, #2f6b55);
        border-radius: 8px;
        background: #eef7f2;
      }

      .adm-contacto-modal {
        margin: 12px 0;
        padding: 12px;
        display: grid;
        gap: 6px;
        border: 1px solid #c5e0d5;
        border-radius: 10px;
        background: #f3faf6;
        font-size: 12px;
      }

      .adm-contacto-modal strong {
        color: #667975;
        font-size: 10px;
        letter-spacing: 0.06em;
      }
    `,
  ],
})
export class SolicitudesAdminComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);

  solicitudes: Solicitud[] = [];
  visibles: Solicitud[] = [];
  filtro = '';
  seleccionada: number | null = null;
  pendiente: { solicitud: Solicitud; aprobar: boolean } | null = null;
  recogidaPendiente: Solicitud | null = null;
  marcandoId: number | null = null;
  error = '';
  mensaje = '';

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.api.solicitudes().subscribe({
      next: (respuesta) => {
        this.solicitudes = respuesta.results;
        this.filtrar();
        this.cdr.markForCheck();
      },
      error: () => {
        this.error = 'No se pudieron cargar las solicitudes. Verifica el backend.';
        this.cdr.markForCheck();
      },
    });
  }

  filtrar(): void {
    this.visibles = this.filtro
      ? this.solicitudes.filter((s) => s.estado_solicitud === this.filtro)
      : this.solicitudes;
  }

  resolver(s: Solicitud, aprobar: boolean): void {
    this.pendiente = { solicitud: s, aprobar };
    this.error = '';
    this.cdr.markForCheck();
  }

  cerrarModal(): void {
    this.pendiente = null;
    this.cdr.markForCheck();
  }

  confirmarResolucion(): void {
    const pendiente = this.pendiente;
    this.pendiente = null;
    if (!pendiente) {
      return;
    }

    const peticion = pendiente.aprobar
      ? this.api.aprobarSolicitud(pendiente.solicitud.id)
      : this.api.rechazarSolicitud(pendiente.solicitud.id);

    peticion.subscribe({
      next: () => {
        this.mensaje = pendiente.aprobar
          ? `Adopción aprobada. WhatsApp del adoptante: ${
              pendiente.solicitud.adoptante_telefono || 'sin celular registrado'
            }. El plan de 15 reportes ya está activo.`
          : 'Solicitud rechazada.';
        this.cargar();
        this.cdr.markForCheck();
      },
      error: () => {
        this.error = 'No se pudo actualizar la solicitud.';
        this.cdr.markForCheck();
      },
    });
  }

  prepararRecogida(s: Solicitud): void {
    this.recogidaPendiente = s;
    this.error = '';
    this.cdr.markForCheck();
  }

  cancelarRecogida(): void {
    this.recogidaPendiente = null;
    this.cdr.markForCheck();
  }

  confirmarRecogida(): void {
    const solicitud = this.recogidaPendiente;
    this.recogidaPendiente = null;
    if (solicitud) {
      this.marcarRecogida(solicitud);
    }
    this.cdr.markForCheck();
  }

  marcarRecogida(s: Solicitud): void {
    this.marcandoId = s.id;
    this.error = '';
    this.api.marcarRecogida(s.id).subscribe({
      next: () => {
        this.marcandoId = null;
        this.mensaje = `${s.mascota_nombre} ya fue recogida del refugio.`;
        this.cargar();
        this.cdr.markForCheck();
      },
      error: (fallo: unknown) => {
        this.marcandoId = null;
        const detalle = detalleErrorBackend(fallo);
        this.error = detalle
          ? `No se pudo confirmar la recogida: ${detalle}`
          : 'No se pudo confirmar la recogida. Inténtalo nuevamente.';
        this.cdr.markForCheck();
      },
    });
  }

  color(estado: string): string {
    const mapa: Record<string, string> = {
      Aprobada: 'verde',
      'En Revisión': 'azul',
      Pendiente: 'amarillo',
      Rechazada: 'rojo',
    };
    return mapa[estado] ?? 'gris';
  }
}

function detalleErrorBackend(fallo: unknown): string | null {
  const respuesta = (fallo as { error?: unknown } | null)?.error;
  if (!respuesta || typeof respuesta !== 'object') {
    return null;
  }

  const datos = respuesta as Record<string, unknown>;
  const detalle = datos['detail'];
  if (typeof detalle === 'string' && detalle.trim()) {
    return detalle.trim();
  }

  for (const valor of Object.values(datos)) {
    if (Array.isArray(valor) && typeof valor[0] === 'string' && valor[0].trim()) {
      return valor[0].trim();
    }
    if (typeof valor === 'string' && valor.trim()) {
      return valor.trim();
    }
  }

  return null;
}
