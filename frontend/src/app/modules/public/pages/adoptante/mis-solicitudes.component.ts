import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Solicitud, SolicitudInput } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { RecogidaCardComponent } from '../../components/recogida-card.component';

@Component({
  selector: 'app-mis-solicitudes',
  imports: [RouterLink, FormsModule, RecogidaCardComponent],
  template: `
    <section class="portal-page">
      <div class="portal-page-heading">
        <div>
          <p class="public-eyebrow">TUS POSTULACIONES</p>
          <h1>Mis solicitudes</h1>
          <p>Consulta el estado de cada solicitud y las respuestas del equipo del refugio.</p>
        </div>
        <a class="portal-action-link" routerLink="/adoptante/adopta">Buscar otra mascota →</a>
      </div>

      @if (solicitudEnviada) {
        <p class="portal-notice" role="status">Tu solicitud fue enviada. El refugio revisará la información y te contactará.</p>
      }

      @if (mensaje()) {
        <p class="portal-notice" role="status">{{ mensaje() }}</p>
      }

      @if (error()) {
        <p class="portal-message portal-error" role="alert">{{ error() }}</p>
      } @else if (cargando()) {
        <p class="portal-message" role="status">Cargando tus solicitudes…</p>
      } @else if (solicitudes().length === 0) {
        <div class="portal-message">
          Todavía no has enviado solicitudes. Cuando encuentres a tu compañero ideal, puedes comenzar aquí.
          <div class="portal-actions" style="justify-content:center">
            <a class="public-button" routerLink="/adoptante/adopta">Ver mascotas</a>
          </div>
        </div>
      } @else {
        <div class="portal-records">
          @for (solicitud of solicitudes(); track solicitud.id) {
            <article class="portal-record solicitud-record">
              <div class="solicitud-principal">
                <h2>{{ solicitud.mascota_nombre }}</h2>
                <p>Enviada el {{ formatearFecha(solicitud.fecha_solicitud) }}</p>
                @if (solicitud.estado_solicitud === 'Rechazada') {
                  <p class="portal-admin-note">
                    Esta solicitud fue rechazada. Puedes enviar una nueva postulación para la misma mascota.
                  </p>
                } @else if (solicitud.observaciones_admin) {
                  <p class="portal-admin-note"><strong>Mensaje del refugio:</strong> {{ solicitud.observaciones_admin }}</p>
                }
              </div>

              <div class="solicitud-lateral">
                <span class="portal-badge" [class]="claseEstado(solicitud.estado_solicitud)">
                  {{ solicitud.estado_solicitud }}
                </span>
                <div class="solicitud-acciones">
                  <button class="solicitud-link" type="button" (click)="toggleDetalle(solicitud.id)">
                    {{ detalleAbierto() === solicitud.id ? 'Ocultar detalles' : 'Ver detalles' }}
                  </button>
                  @if (solicitud.puede_editar_solicitud) {
                    <button class="solicitud-link" type="button" (click)="comenzarEdicion(solicitud)">
                      Modificar
                    </button>
                  }
                  @if (solicitud.puede_eliminar_solicitud) {
                    <button class="solicitud-link peligro" type="button" (click)="eliminando.set(solicitud)">
                      Eliminar solicitud
                    </button>
                  }
                  @if (solicitud.estado_solicitud === 'Rechazada') {
                    <a
                      class="solicitud-link"
                      [routerLink]="['/adoptante/adopta']"
                      [queryParams]="{ mascota: solicitud.mascota }"
                      >Volver a solicitar →</a
                    >
                  }
                </div>
              </div>

              @if (detalleAbierto() === solicitud.id) {
                <div class="solicitud-detalle">
                  <h3>Datos que enviaste</h3>
                  <dl>
                    <div><dt>Nombre del adoptante</dt><dd>{{ solicitud.nombre_adoptante }}</dd></div>
                    <div><dt>Correo de contacto</dt><dd>{{ solicitud.correo_contacto }}</dd></div>
                    <div><dt>Teléfono</dt><dd>{{ solicitud.telefono }}</dd></div>
                    <div><dt>Dirección de residencia</dt><dd>{{ solicitud.direccion_residencia }}</dd></div>
                    <div class="campo-completo"><dt>Características del hogar</dt><dd>{{ valor(solicitud.caracteristicas_hogar) }}</dd></div>
                    <div class="campo-completo"><dt>Convivencia con otras mascotas</dt><dd>{{ valor(solicitud.convivencia_otras_mascotas) }}</dd></div>
                    <div class="campo-completo"><dt>Motivo de la adopción</dt><dd>{{ valor(solicitud.motivo_adopcion) }}</dd></div>
                  </dl>
                </div>
              }

              @if (editandoId === solicitud.id && borrador) {
                <div class="solicitud-edicion">
                  <h3>Modificar solicitud</h3>
                  <p>Los cambios vuelven a revisión del refugio. La mascota no se puede cambiar desde aquí.</p>
                  <form (ngSubmit)="guardarEdicion(solicitud)">
                    <label>
                      Nombre del adoptante
                      <input [name]="'nombre-' + solicitud.id" [(ngModel)]="borrador!.nombre_adoptante" maxlength="120" required />
                    </label>
                    <label>
                      Correo de contacto
                      <input [name]="'correo-' + solicitud.id" type="email" [(ngModel)]="borrador!.correo_contacto" required />
                    </label>
                    <label>
                      Teléfono
                      <input [name]="'telefono-' + solicitud.id" [(ngModel)]="borrador!.telefono" maxlength="30" required />
                    </label>
                    <label>
                      Dirección de residencia
                      <input [name]="'direccion-' + solicitud.id" [(ngModel)]="borrador!.direccion_residencia" maxlength="200" required />
                    </label>
                    <label class="campo-completo">
                      Características del hogar
                      <textarea [name]="'hogar-' + solicitud.id" [(ngModel)]="borrador!.caracteristicas_hogar" rows="2"></textarea>
                    </label>
                    <label class="campo-completo">
                      Convivencia con otras mascotas
                      <textarea [name]="'convivencia-' + solicitud.id" [(ngModel)]="borrador!.convivencia_otras_mascotas" rows="2"></textarea>
                    </label>
                    <label class="campo-completo">
                      Motivo de la adopción
                      <textarea [name]="'motivo-' + solicitud.id" [(ngModel)]="borrador!.motivo_adopcion" rows="3"></textarea>
                    </label>
                    @if (error()) {
                      <p class="solicitud-error campo-completo" role="alert">{{ error() }}</p>
                    }
                    <div class="solicitud-acciones campo-completo">
                      <button class="public-button" type="submit" [disabled]="guardando()">
                        {{ guardando() ? 'Guardando…' : 'Guardar cambios' }}
                      </button>
                      <button class="solicitud-link" type="button" (click)="cancelarEdicion()">Cancelar</button>
                    </div>
                  </form>
                </div>
              }

              @if (solicitud.estado_solicitud === 'Aprobada') {
                <app-recogida-card
                  [solicitud]="solicitud"
                  (coordinada)="actualizarSolicitud($event)"
                />
              }
            </article>
          }
        </div>
      }
    </section>

    @if (eliminando()) {
      <div class="portal-modal-fondo" role="presentation" (click)="eliminando.set(null)">
        <div class="portal-modal" role="dialog" aria-modal="true" aria-labelledby="eliminar-solicitud-titulo" (click)="$event.stopPropagation()">
          <h2 id="eliminar-solicitud-titulo">Eliminar solicitud</h2>
          <p>
            ¿Eliminar la solicitud para {{ eliminandoNombre() }}? Esta acción no se puede deshacer
            y la mascota volverá a estar disponible si no hay otras solicitudes en revisión.
          </p>
          <div class="portal-modal-acciones">
            <button class="solicitud-link" type="button" (click)="eliminando.set(null)">Cancelar</button>
            <button class="public-button peligro" type="button" [disabled]="guardando()" (click)="confirmarEliminacion()">
              {{ guardando() ? 'Eliminando…' : 'Eliminar solicitud' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styleUrl: './portal-page.css',
  styles: [
    `
      .portal-admin-note { margin-top: 9px !important; color: #42685a !important; }
      .portal-notice { margin-bottom: 20px; }
      .portal-record app-recogida-card { grid-column: 1 / -1; margin-top: 4px; }

      .solicitud-record { grid-template-columns: minmax(0, 1fr) auto; align-items: start; }
      .solicitud-lateral { display: grid; justify-items: end; gap: 10px; }
      .solicitud-acciones { display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-end; }

      .solicitud-link {
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--public-green);
        font: inherit;
        font-size: 12px;
        font-weight: 700;
        text-decoration: underline;
        cursor: pointer;
      }

      .solicitud-link.peligro, .public-button.peligro { color: #a02a35; }
      .public-button.peligro { border-color: #a02a35; background: #fff5f5; }

      .solicitud-detalle,
      .solicitud-edicion {
        grid-column: 1 / -1;
        padding: 14px 16px;
        border: 1px solid var(--public-orange-line);
        border-radius: 10px;
        background: #fff;
      }

      .solicitud-detalle h3,
      .solicitud-edicion h3 {
        margin: 0 0 10px;
        color: var(--public-ink);
        font: 700 15px 'Franklin Gothic Medium', 'Trebuchet MS', sans-serif;
      }

      .solicitud-edicion p { margin: 0 0 12px; color: var(--public-muted); font-size: 12px; }

      .solicitud-detalle dl {
        margin: 0;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px 18px;
      }

      .solicitud-detalle dt { color: var(--public-muted); font-size: 10px; letter-spacing: .05em; text-transform: uppercase; }
      .solicitud-detalle dd { margin: 2px 0 0; color: var(--public-ink); font-size: 12px; line-height: 1.5; }
      .campo-completo { grid-column: 1 / -1; }

      .solicitud-edicion form {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px 14px;
      }

      .solicitud-edicion label { display: grid; gap: 5px; color: var(--public-ink); font-size: 12px; font-weight: 700; }
      .solicitud-edicion input,
      .solicitud-edicion textarea {
        width: 100%;
        padding: 9px 10px;
        border: 1px solid var(--public-orange-line);
        border-radius: 8px;
        background: #fff;
        color: var(--public-ink);
        font: inherit;
        font-size: 13px;
        resize: vertical;
      }

      .solicitud-error { margin: 0; color: #a02a35; font-size: 12px; }

      .portal-modal-fondo {
        position: fixed;
        inset: 0;
        z-index: 50;
        display: grid;
        place-items: center;
        padding: 20px;
        background: rgba(16, 38, 31, .55);
      }

      .portal-modal {
        width: min(420px, 100%);
        padding: 24px;
        border-radius: 14px;
        background: #fff;
        box-shadow: 0 22px 60px rgba(16, 38, 31, .25);
      }

      .portal-modal h2 { margin: 0 0 10px; color: var(--public-ink); font-size: 20px; }
      .portal-modal p { margin: 0 0 18px; color: var(--public-muted); font-size: 13px; line-height: 1.6; }
      .portal-modal-acciones { display: flex; align-items: center; justify-content: flex-end; gap: 16px; }

      @media (max-width: 700px) {
        .solicitud-record { grid-template-columns: 1fr; }
        .solicitud-lateral { justify-items: start; }
        .solicitud-acciones { justify-content: flex-start; }
        .solicitud-detalle dl, .solicitud-edicion form { grid-template-columns: 1fr; }
      }
    `,
  ],
})
export class MisSolicitudesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly solicitudes = signal<Solicitud[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly detalleAbierto = signal<number | null>(null);
  readonly eliminando = signal<Solicitud | null>(null);
  readonly guardando = signal(false);
  readonly solicitudEnviada = this.route.snapshot.queryParamMap.get('enviada') === '1';

  editandoId: number | null = null;
  borrador: SolicitudInput | null = null;

  ngOnInit(): void {
    this.api.solicitudes().subscribe({
      next: (respuesta) => {
        this.solicitudes.set(respuesta.results);
        this.cargando.set(false);
        this.cdr.markForCheck();
      },
      error: () => {
        this.error.set('No pudimos cargar tus solicitudes. Inténtalo nuevamente.');
        this.cargando.set(false);
        this.cdr.markForCheck();
      },
    });
  }

  formatearFecha(fecha: string): string {
    return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(fecha));
  }

  valor(texto: string | null | undefined): string {
    return texto?.trim() ? texto : '—';
  }

  toggleDetalle(id: number): void {
    this.detalleAbierto.update((actual) => (actual === id ? null : id));
    this.cdr.markForCheck();
  }

  comenzarEdicion(solicitud: Solicitud): void {
    if (!solicitud.puede_editar_solicitud) {
      return;
    }
    this.editandoId = solicitud.id;
    this.borrador = {
      mascota: solicitud.mascota,
      nombre_adoptante: solicitud.nombre_adoptante,
      correo_contacto: solicitud.correo_contacto,
      telefono: solicitud.telefono,
      direccion_residencia: solicitud.direccion_residencia,
      caracteristicas_hogar: solicitud.caracteristicas_hogar,
      convivencia_otras_mascotas: solicitud.convivencia_otras_mascotas,
      motivo_adopcion: solicitud.motivo_adopcion,
    };
    this.detalleAbierto.set(null);
    this.error.set('');
    this.mensaje.set('');
    this.cdr.markForCheck();
  }

  cancelarEdicion(): void {
    this.editandoId = null;
    this.borrador = null;
    this.error.set('');
    this.cdr.markForCheck();
  }

  guardarEdicion(solicitud: Solicitud): void {
    const datos = this.borrador;
    if (!datos) {
      return;
    }
    if (
      !datos.nombre_adoptante.trim() ||
      !datos.correo_contacto.trim() ||
      !datos.telefono.trim() ||
      !datos.direccion_residencia.trim()
    ) {
      this.error.set('Completa el nombre, el correo, el teléfono y la dirección.');
      return;
    }

    this.guardando.set(true);
    this.error.set('');
    this.api.editarSolicitud(solicitud.id, datos).subscribe({
      next: (actualizada) => {
        this.guardando.set(false);
        this.actualizarSolicitud(actualizada);
        this.editandoId = null;
        this.borrador = null;
        this.mensaje.set('Cambios guardados. El refugio volverá a revisar la solicitud.');
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.guardando.set(false);
        this.error.set(this.mensajeApi(error));
        this.cdr.markForCheck();
      },
    });
  }

  eliminandoNombre(): string {
    return this.eliminando()?.mascota_nombre ?? 'esta mascota';
  }

  confirmarEliminacion(): void {
    const solicitud = this.eliminando();
    if (!solicitud) {
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    this.api.eliminarSolicitud(solicitud.id).subscribe({
      next: () => {
        this.guardando.set(false);
        this.eliminando.set(null);
        this.solicitudes.update((anteriores) => anteriores.filter((item) => item.id !== solicitud.id));
        this.mensaje.set('Solicitud eliminada. Puedes enviar una nueva cuando quieras.');
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.guardando.set(false);
        this.eliminando.set(null);
        this.error.set(this.mensajeApi(error));
        this.cdr.markForCheck();
      },
    });
  }

  actualizarSolicitud(actualizada: Solicitud): void {
    this.solicitudes.update((anteriores) =>
      anteriores.map((item) => (item.id === actualizada.id ? actualizada : item)),
    );
  }

  claseEstado(estado: Solicitud['estado_solicitud']): string {
    if (estado === 'Aprobada') return 'approved';
    if (estado === 'Rechazada') return 'rejected';
    if (estado === 'En Revisión') return 'review';
    return 'pending';
  }

  private mensajeApi(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor. Inténtalo nuevamente.';
    }
    const cuerpo = error.error as Record<string, unknown> | null;
    if (!cuerpo) {
      return 'No se pudo completar la acción. Inténtalo nuevamente.';
    }
    if (typeof cuerpo['detail'] === 'string') {
      return cuerpo['detail'];
    }
    const mensajes = Object.values(cuerpo)
      .flatMap((valor) => (Array.isArray(valor) ? valor : [valor]))
      .filter((valor): valor is string => typeof valor === 'string');
    return mensajes.join(' ') || 'No se pudo completar la acción. Inténtalo nuevamente.';
  }
}
