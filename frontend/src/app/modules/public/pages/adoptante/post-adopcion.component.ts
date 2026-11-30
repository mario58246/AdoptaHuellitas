import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Seguimiento } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';

interface GrupoSeguimientosMascota {
  mascotaId: number;
  nombre: string;
  reportes: Seguimiento[];
}

const EXTENSIONES_VIDEO = ['mp4', 'webm', 'mov', 'm4v', 'ogv'];
const EXTENSIONES_EVIDENCIA = [
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
  ...EXTENSIONES_VIDEO,
];
const LIMITE_EVIDENCIA = 50 * 1024 * 1024;

@Component({
  selector: 'app-post-adopcion',
  imports: [FormsModule, RouterLink],
  template: `
    <section class="portal-page">
      <div class="portal-page-heading">
        <div>
          <p class="public-eyebrow">SEGUIMOS CERCA</p>
          <h1>Post adopción</h1>
          <p>Comparte cómo va la adaptación y envía las evidencias de seguimiento de tu compañero.</p>
        </div>
      </div>

      <div class="portal-notice">
        El seguimiento acompaña los primeros 24 meses. El reporte correspondiente se habilitará 10 días antes de la fecha de corte.
      </div>

      @if (errorCarga()) {
        <p class="portal-message portal-error" role="alert">{{ errorCarga() }}</p>
      } @else if (cargando()) {
        <p class="portal-message" role="status">Cargando tus reportes…</p>
      } @else if (reportes().length === 0) {
        <div class="portal-message">
          Aún no tienes reportes de seguimiento. Cuando una de tus solicitudes sea aprobada, los encontrarás aquí.
          <div class="portal-actions" style="justify-content:center">
            <a class="portal-action-link" routerLink="/adoptante/solicitudes">Ver mis solicitudes</a>
          </div>
        </div>
      } @else {
        <div class="portal-pet-groups">
          @for (grupo of reportesPorMascota(); track grupo.mascotaId) {
            <section class="portal-pet-group" [attr.aria-labelledby]="'mascota-' + grupo.mascotaId">
              <header class="portal-adoption-summary">
                <span class="portal-adoption-mark" aria-hidden="true">🐾</span>
                <div class="portal-adoption-identity">
                  <p class="public-eyebrow">RESUMEN DE ADOPCIÓN</p>
                  <h2 [id]="'mascota-' + grupo.mascotaId">{{ grupo.nombre }}</h2>
                  <span>Plan de seguimiento · {{ grupo.reportes.length }} reportes registrados</span>
                </div>
                <div class="portal-plan-progress">
                  <div class="portal-progress-heading">
                    <strong>Progreso del plan</strong>
                    <span>{{ reportesAprobados(grupo) }} de {{ grupo.reportes.length }} aprobados</span>
                  </div>
                  <div
                    class="portal-progress-track"
                    role="progressbar"
                    [attr.aria-valuenow]="porcentajeAprobado(grupo)"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    [attr.aria-valuetext]="reportesAprobados(grupo) + ' de ' + grupo.reportes.length + ' reportes aprobados'"
                  >
                    <span [style.width.%]="porcentajeAprobado(grupo)"></span>
                  </div>
                  <small>El refugio revisa cada reporte para acompañar su adaptación.</small>
                </div>
                @if (reportePrioritario(grupo); as prioritario) {
                  <aside class="portal-priority-report">
                    <span>PRÓXIMO REPORTE</span>
                    <strong>Mes {{ prioritario.mes_programado }}</strong>
                    <small>Fecha límite {{ formatearFecha(prioritario.fecha_limite) }}</small>
                    <button class="portal-action-link" type="button" (click)="alternarFormulario(prioritario.id)">
                      {{ prioritario.requiere_correccion ? 'Corregir reporte' : 'Preparar envío' }}
                    </button>
                  </aside>
                }
              </header>

              <div class="portal-followup-columns">
                <section class="portal-calendar-panel" [attr.aria-labelledby]="'calendario-' + grupo.mascotaId">
                  <header class="portal-calendar-heading">
                    <div>
                      <h3 [id]="'calendario-' + grupo.mascotaId">Calendario de reportes</h3>
                      <p>Consulta las fechas y el estado de cada seguimiento.</p>
                    </div>
                    <span aria-hidden="true">▦</span>
                  </header>

                  <div class="portal-status-legend" aria-label="Estados de los reportes">
                    <span><i class="approved"></i>Aprobado</span>
                    <span><i class="review"></i>En revisión</span>
                    <span><i class="pending"></i>Pendiente</span>
                    <span><i class="correction"></i>Corrección solicitada</span>
                    <span><i class="overdue"></i>Vencido</span>
                    <span><i class="blocked"></i>Bloqueado</span>
                  </div>

                  <div class="portal-report-grid">
                    @for (reporte of grupo.reportes; track reporte.id) {
                      <article
                        class="portal-report-card"
                        [class.is-active]="formularioAbierto() === reporte.id"
                        [class.esta-bloqueado]="reporte.esta_bloqueado"
                        [class.requiere-correccion]="reporte.requiere_correccion"
                      >
                        <div class="portal-report-card-heading">
                          <span class="portal-report-number">{{ reporte.numero_reporte }}</span>
                          <span class="portal-report-indicator" [attr.data-state]="claseEstado(reporte)" aria-hidden="true"></span>
                        </div>
                        <div class="portal-report-period">
                          <h4>Mes {{ reporte.mes_programado }}</h4>
                          <span>{{ formatearFecha(reporte.fecha_limite) }}</span>
                        </div>
                        <span class="portal-badge" [class]="claseEstado(reporte)">{{ etiquetaEstado(reporte) }}</span>
                        @if (reporte.requiere_correccion) {
                          <p class="portal-report-alert">
                            <strong>Corrección solicitada:</strong> {{ reporte.retroalimentacion }}
                          </p>
                        } @else if (reporte.retroalimentacion) {
                          <p class="portal-report-detail"><strong>Mensaje:</strong> {{ reporte.retroalimentacion }}</p>
                        }
                        @if (reporte.observaciones_adoptante) {
                          <p class="portal-report-detail"><strong>Tu nota:</strong> {{ reporte.observaciones_adoptante }}</p>
                        }
                        @if (reporte.evidencia_display) {
                          <div class="portal-report-evidence">
                            @if (reporte.es_video) {
                              <video controls preload="metadata" [src]="reporte.evidencia_display"></video>
                            } @else {
                              <img [src]="reporte.evidencia_display" [alt]="'Evidencia del mes ' + reporte.mes_programado" />
                            }
                            <a [href]="reporte.evidencia_display" target="_blank" rel="noopener">Ver evidencia ↗</a>
                          </div>
                        }
                        @if (reporte.puede_ser_enviado) {
                          <button
                            class="portal-report-toggle"
                            type="button"
                            [attr.aria-expanded]="formularioAbierto() === reporte.id"
                            (click)="alternarFormulario(reporte.id)"
                          >
                            {{ formularioAbierto() === reporte.id ? 'Cerrar' : (reporte.requiere_correccion ? 'Corregir y reenviar' : 'Enviar evidencia') }}
                          </button>
                        } @else if (reporte.esta_bloqueado) {
                          <span class="portal-report-locked">Se habilita 10 días antes del corte</span>
                        } @else if (reporte.estado === 'En Revisión') {
                          <span class="portal-report-locked">Enviado · esperando revisión</span>
                        } @else if (reporte.estado === 'Aprobado') {
                          <span class="portal-report-locked">Aprobado</span>
                        }
                      </article>
                    }
                  </div>
                </section>

                <aside class="portal-evidence-panel">
                  @if (reporteFormulario(grupo); as reporte) {
                    <form class="portal-form portal-evidence-form" (ngSubmit)="enviarEvidencia(reporte)">
                      <header>
                        <div>
                          <p class="public-eyebrow">PREPARAR REPORTE</p>
                          <h3>Mes {{ reporte.mes_programado }}</h3>
                        </div>
                        <button type="button" aria-label="Cerrar formulario" (click)="alternarFormulario(reporte.id)">×</button>
                      </header>
                      <p class="portal-evidence-intro">
                        @if (reporte.requiere_correccion) {
                          El refugio solicitó una corrección. Ajusta la evidencia y vuelve a enviarla.
                        } @else {
                          Adjunta una foto o video, comparte un enlace y cuéntanos cómo va la adaptación.
                        }
                      </p>
                      <div class="portal-form-grid">
                        <div class="portal-field full">
                          <label [for]="'archivo-' + reporte.id">Foto o video (máx. 50 MB)</label>
                          <input
                            class="portal-file"
                            [id]="'archivo-' + reporte.id"
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg"
                            (change)="seleccionarArchivo($event)"
                          />
                          <small class="portal-file-hint">
                            Formatos admitidos: JPG, PNG, WEBP, GIF, AVIF, MP4, WEBM, MOV, M4V y OGV.
                          </small>
                          @if (archivo) {
                            <div class="portal-file-preview">
                              @if (esVideoArchivo(archivo)) {
                                <video controls preload="metadata" [src]="vistaPrevia"></video>
                              } @else {
                                <img [src]="vistaPrevia" [alt]="'Vista previa de ' + archivo.name" />
                              }
                              <span>{{ archivo.name }} · {{ formatearTamano(archivo.size) }}</span>
                            </div>
                          }
                        </div>
                        <div class="portal-field full">
                          <label [for]="'url-' + reporte.id">Enlace a la evidencia</label>
                          <input
                            [id]="'url-' + reporte.id"
                            name="url-{{ reporte.id }}"
                            [(ngModel)]="url"
                            type="url"
                            placeholder="https://..."
                          />
                        </div>
                        <div class="portal-field full">
                          <label [for]="'nota-' + reporte.id">Novedades de adaptación</label>
                          <textarea
                            [id]="'nota-' + reporte.id"
                            name="nota-{{ reporte.id }}"
                            [(ngModel)]="observaciones"
                            placeholder="Comparte una novedad sobre su bienestar"
                          ></textarea>
                        </div>
                      </div>
                      @if (errorEnvio()) {
                        <p class="portal-message portal-error" role="alert">{{ errorEnvio() }}</p>
                      }
                      <button class="public-button portal-submit" type="submit" [disabled]="enviando()">
                        {{ enviando() ? 'Enviando…' : (reporte.requiere_correccion ? 'Corregir y reenviar' : 'Enviar reporte') }}
                      </button>
                    </form>
                  } @else {
                    <div class="portal-evidence-empty">
                      <span class="portal-evidence-icon" aria-hidden="true">↑</span>
                      <p class="public-eyebrow">PLAN Y EVIDENCIAS</p>
                      <h3>Comparte cómo va su adaptación</h3>
                      <p>Selecciona un reporte habilitado para preparar el envío de evidencias.</p>
                      <ul>
                        <li>Adjunta una foto o video de hasta 50 MB.</li>
                        <li>También puedes compartir un enlace.</li>
                        <li>Añade una nota sobre su bienestar.</li>
                      </ul>
                    </div>
                  }
                </aside>
              </div>
            </section>
          }
        </div>
      }
    </section>
  `,
  styleUrl: './portal-page.css',
  styles: [
    `
      .portal-feedback {
        margin-top: 9px !important;
        color: #42685a !important;
      }

      .portal-pet-groups {
        display: grid;
        gap: 28px;
      }

      .portal-pet-group {
        display: grid;
        gap: 18px;
      }

      .portal-adoption-summary {
        padding: 18px;
        display: flex;
        align-items: center;
        gap: 18px;
        border: 1px solid var(--public-orange-line);
        border-radius: 14px;
        background: var(--public-orange-pale);
      }

      .portal-adoption-mark {
        width: 48px;
        height: 48px;
        flex: 0 0 48px;
        display: grid;
        place-items: center;
        border-radius: 12px;
        color: var(--public-green);
        background: #fff;
        font-size: 23px;
      }

      .portal-adoption-identity {
        min-width: 180px;
        display: grid;
        gap: 5px;
      }

      .portal-adoption-identity .public-eyebrow {
        margin: 0;
        font-size: 10px;
      }

      .portal-adoption-identity h2 {
        margin: 0;
        font: 700 22px 'Franklin Gothic Medium', 'Trebuchet MS', sans-serif;
      }

      .portal-adoption-identity > span,
      .portal-plan-progress small,
      .portal-priority-report small {
        color: var(--public-muted);
        font-size: 11px;
        line-height: 1.5;
      }

      .portal-plan-progress {
        min-width: 150px;
        flex: 1;
        display: grid;
        gap: 8px;
      }

      .portal-progress-heading {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        font-size: 11px;
      }

      .portal-progress-heading span {
        color: var(--public-green);
        font-weight: 700;
        text-align: right;
      }

      .portal-progress-track {
        height: 8px;
        overflow: hidden;
        border-radius: 999px;
        background: #fff;
      }

      .portal-progress-track span {
        height: 100%;
        display: block;
        border-radius: inherit;
        background: var(--public-green);
        transition: width 0.2s ease;
      }

      .portal-priority-report {
        min-width: 155px;
        padding: 12px;
        display: grid;
        gap: 5px;
        border: 1px solid var(--public-orange-line);
        border-radius: 10px;
        background: #fff;
      }

      .portal-priority-report > span {
        color: var(--public-green);
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.5px;
      }

      .portal-priority-report strong {
        font-size: 13px;
      }

      .portal-priority-report .portal-action-link {
        min-height: 32px;
        justify-content: center;
        margin-top: 4px;
        padding-inline: 8px;
        cursor: pointer;
      }

      .portal-followup-columns {
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(280px, 0.9fr);
        align-items: start;
        gap: 18px;
      }

      .portal-calendar-panel,
      .portal-evidence-panel {
        min-width: 0;
        padding: 18px;
        border: 1px solid var(--public-orange-line);
        border-radius: 14px;
        background: var(--public-orange-pale);
      }

      .portal-calendar-heading {
        margin-bottom: 14px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .portal-calendar-heading h3,
      .portal-evidence-panel h3 {
        margin: 0;
        font: 700 18px 'Franklin Gothic Medium', 'Trebuchet MS', sans-serif;
      }

      .portal-calendar-heading p,
      .portal-evidence-intro,
      .portal-evidence-empty > p:not(.public-eyebrow) {
        margin: 5px 0 0;
        color: var(--public-muted);
        font-size: 11px;
        line-height: 1.55;
      }

      .portal-calendar-heading > span {
        color: var(--public-green);
        font-size: 22px;
      }

      .portal-status-legend {
        margin-bottom: 14px;
        display: flex;
        flex-wrap: wrap;
        gap: 8px 14px;
      }

      .portal-status-legend span {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        color: var(--public-muted);
        font-size: 10px;
      }

      .portal-status-legend i,
      .portal-report-indicator {
        width: 8px;
        height: 8px;
        display: inline-block;
        border-radius: 50%;
        background: var(--public-orange);
      }

      .portal-status-legend i.approved,
      .portal-report-indicator[data-state='approved'] {
        background: #27865d;
      }

      .portal-status-legend i.review,
      .portal-report-indicator[data-state='review'] {
        background: #3778c2;
      }

      .portal-status-legend i.pending,
      .portal-report-indicator[data-state='pending'] {
        background: #b7791f;
      }

      .portal-status-legend i.overdue,
      .portal-report-indicator[data-state='overdue'] {
        background: #c64b52;
      }

      .portal-status-legend i.correction,
      .portal-report-indicator[data-state='correction'] {
        background: #d97706;
      }

      .portal-status-legend i.blocked,
      .portal-report-indicator[data-state='blocked'] {
        background: #b8bfbd;
      }

      .portal-report-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
        align-items: start;
        gap: 10px;
      }

      .portal-report-card {
        min-width: 0;
        min-height: 142px;
        padding: 10px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        border: 1px solid var(--public-orange-line);
        border-radius: 11px;
        background: #fff;
      }

      .portal-report-card.is-active {
        border-color: var(--public-green);
        box-shadow: 0 0 0 2px rgb(22 124 108 / 10%);
      }

      .portal-report-card.esta-bloqueado {
        border-style: dashed;
        background: #f3f5f4;
        opacity: 0.72;
      }

      .portal-report-card.requiere-correccion {
        border-color: #d97706;
        box-shadow: 0 0 0 2px rgb(217 119 6 / 12%);
      }

      .portal-report-alert {
        margin: 0;
        padding: 7px 8px;
        border-left: 3px solid #d97706;
        border-radius: 6px;
        background: #fff7ed;
        color: #8a4b08;
        font-size: 10px;
        line-height: 1.45;
      }

      .portal-report-locked {
        margin-top: auto;
        color: var(--public-muted);
        font-size: 10px;
        font-style: italic;
      }

      .portal-report-card-heading {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .portal-report-number {
        width: 26px;
        height: 26px;
        display: grid;
        place-items: center;
        border-radius: 7px;
        color: var(--public-green);
        background: var(--public-orange-pale);
        font-size: 12px;
        font-weight: 700;
      }

      .portal-report-period h4 {
        margin: 0 0 3px;
        font: 600 13px 'Franklin Gothic Medium', 'Trebuchet MS', sans-serif;
      }

      .portal-report-period span {
        color: var(--public-muted);
        font-size: 10px;
      }

      .portal-report-card .portal-badge {
        padding: 0;
        color: var(--public-muted);
        background: transparent;
        font-size: 10px;
      }

      .portal-report-card .portal-badge.approved {
        color: #216346;
      }

      .portal-report-card .portal-badge.review {
        color: #326982;
      }

      .portal-report-card .portal-badge.pending {
        color: #785b08;
      }

      .portal-report-card .portal-badge.overdue {
        color: #923d37;
      }

      .portal-report-card .portal-badge.correction {
        color: #9a5b00;
      }

      .portal-report-detail {
        margin: 0;
        color: var(--public-muted);
        font-size: 10px;
        line-height: 1.45;
      }

      .portal-report-evidence,
      .portal-file-preview {
        margin-top: 8px;
        display: grid;
        gap: 6px;
      }

      .portal-report-evidence img,
      .portal-report-evidence video,
      .portal-file-preview img,
      .portal-file-preview video {
        width: 100%;
        max-width: 190px;
        max-height: 110px;
        border: 1px solid var(--public-line);
        border-radius: 8px;
        object-fit: cover;
      }

      .portal-report-evidence a,
      .portal-file-preview span,
      .portal-file-hint {
        color: var(--public-muted);
        font-size: 10px;
        line-height: 1.4;
      }

      .portal-report-toggle {
        width: 100%;
        min-height: 30px;
        margin-top: auto;
        padding: 5px 7px;
        border: 1px solid var(--public-orange-line);
        border-radius: 7px;
        color: var(--public-green);
        background: var(--public-orange-pale);
        font-size: 10px;
        font-weight: 700;
        cursor: pointer;
      }

      .portal-report-toggle:hover {
        border-color: var(--public-green);
      }

      .portal-evidence-panel {
        position: sticky;
        top: 20px;
      }

      .portal-evidence-form {
        gap: 14px;
      }

      .portal-evidence-form > header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
      }

      .portal-evidence-form > header .public-eyebrow {
        margin: 0 0 5px;
        font-size: 9px;
      }

      .portal-evidence-form > header button {
        width: 30px;
        height: 30px;
        border: 1px solid var(--public-orange-line);
        border-radius: 8px;
        color: var(--public-muted);
        background: #fff;
        font-size: 20px;
        cursor: pointer;
      }

      .portal-evidence-form .portal-form-grid {
        grid-template-columns: 1fr;
        gap: 12px;
      }

      .portal-evidence-form .portal-field.full {
        grid-column: auto;
      }

      .portal-evidence-form .portal-field input,
      .portal-evidence-form .portal-field textarea {
        background: #fff;
      }

      .portal-evidence-form .portal-field textarea {
        min-height: 78px;
      }

      .portal-evidence-form .public-button {
        justify-self: stretch;
      }

      .portal-evidence-empty {
        display: grid;
        justify-items: start;
        gap: 10px;
      }

      .portal-evidence-icon {
        width: 40px;
        height: 40px;
        display: grid;
        place-items: center;
        border-radius: 11px;
        color: var(--public-green);
        background: #fff;
        font-size: 23px;
        font-weight: 700;
      }

      .portal-evidence-empty .public-eyebrow {
        margin: 0;
        font-size: 9px;
      }

      .portal-evidence-empty h3 {
        font-size: 17px;
      }

      .portal-evidence-empty ul {
        margin: 2px 0 0;
        padding-left: 18px;
        color: var(--public-muted);
        font-size: 11px;
        line-height: 1.7;
      }

      @media (max-width: 1050px) {
        .portal-adoption-summary {
          flex-wrap: wrap;
        }

        .portal-plan-progress {
          min-width: 240px;
        }

        .portal-priority-report {
          min-width: 180px;
        }

        .portal-followup-columns {
          grid-template-columns: minmax(0, 1fr);
        }

        .portal-evidence-panel {
          position: static;
        }
      }

      @media (max-width: 650px) {
        .portal-adoption-summary {
          align-items: flex-start;
          gap: 12px;
          padding: 16px;
        }

        .portal-adoption-identity {
          min-width: 0;
          flex: 1;
        }

        .portal-plan-progress,
        .portal-priority-report {
          min-width: 100%;
        }

        .portal-calendar-panel,
        .portal-evidence-panel {
          padding: 15px;
        }

        .portal-report-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .portal-progress-heading {
          align-items: flex-start;
          flex-direction: column;
          gap: 4px;
        }
      }

      @media (max-width: 380px) {
        .portal-report-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class PostAdopcionComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);

  readonly reportes = signal<Seguimiento[]>([]);
  readonly reportesPorMascota = computed(() => {
    const grupos = new Map<number, GrupoSeguimientosMascota>();

    for (const reporte of this.reportes()) {
      let grupo = grupos.get(reporte.mascota);
      if (!grupo) {
        grupo = {
          mascotaId: reporte.mascota,
          nombre: reporte.mascota_nombre,
          reportes: [],
        };
        grupos.set(reporte.mascota, grupo);
      }
      grupo.reportes.push(reporte);
    }

    return Array.from(grupos.values()).map((grupo) => ({
      ...grupo,
      reportes: [...grupo.reportes].sort((a, b) => a.numero_reporte - b.numero_reporte),
    }));
  });
  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly formularioAbierto = signal<number | null>(null);
  readonly errorCarga = signal('');
  readonly errorEnvio = signal('');

  url = '';
  observaciones = '';
  archivo: File | undefined;
  vistaPrevia = '';
  private urlVistaPrevia: string | null = null;

  ngOnInit(): void {
    this.api.seguimientos().subscribe({
      next: (respuesta) => {
        this.reportes.set(respuesta.results);
        this.cargando.set(false);
      },
      error: () => {
        this.errorCarga.set('No pudimos cargar los reportes. Inténtalo nuevamente.');
        this.cargando.set(false);
      },
    });
  }

  alternarFormulario(id: number): void {
    const reporte = this.reportes().find((item) => item.id === id);
    if (reporte && !reporte.puede_ser_enviado) {
      this.errorEnvio.set(reporte.mensaje_habilitacion);
      return;
    }
    this.formularioAbierto.set(this.formularioAbierto() === id ? null : id);
    this.url = '';
    this.observaciones = '';
    this.limpiarArchivo();
    this.errorEnvio.set('');
  }

  reportesAprobados(grupo: GrupoSeguimientosMascota): number {
    return grupo.reportes.filter((reporte) => reporte.estado === 'Aprobado').length;
  }

  porcentajeAprobado(grupo: GrupoSeguimientosMascota): number {
    if (grupo.reportes.length === 0) return 0;
    return Math.round((this.reportesAprobados(grupo) / grupo.reportes.length) * 100);
  }

  reportePrioritario(grupo: GrupoSeguimientosMascota): Seguimiento | undefined {
    return grupo.reportes.find((reporte) => reporte.puede_ser_enviado);
  }

  reporteFormulario(grupo: GrupoSeguimientosMascota): Seguimiento | undefined {
    return grupo.reportes.find((reporte) => reporte.id === this.formularioAbierto());
  }

  seleccionarArchivo(event: Event): void {
    const entrada = event.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    this.limpiarArchivo();
    this.errorEnvio.set('');

    if (!archivo) {
      return;
    }

    const extension = this.extensionArchivo(archivo.name);
    if (!EXTENSIONES_EVIDENCIA.includes(extension)) {
      entrada.value = '';
      this.errorEnvio.set(
        'Formato no admitido. Usa una foto (JPG, PNG, WEBP, GIF, AVIF) o un video (MP4, WEBM, MOV, M4V, OGV).',
      );
      return;
    }
    if (archivo.size > LIMITE_EVIDENCIA) {
      entrada.value = '';
      this.errorEnvio.set('El archivo de evidencia no puede superar los 50 MB.');
      return;
    }

    this.archivo = archivo;
    this.urlVistaPrevia = URL.createObjectURL(archivo);
    this.vistaPrevia = this.urlVistaPrevia;
  }

  esVideoArchivo(archivo: File): boolean {
    return (
      archivo.type.startsWith('video/') ||
      EXTENSIONES_VIDEO.includes(this.extensionArchivo(archivo.name))
    );
  }

  formatearTamano(bytes: number): string {
    return bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  ngOnDestroy(): void {
    this.limpiarArchivo();
  }

  private extensionArchivo(nombre: string): string {
    return nombre.includes('.') ? nombre.split('.').pop()!.toLowerCase() : '';
  }

  private limpiarArchivo(): void {
    if (this.urlVistaPrevia) {
      URL.revokeObjectURL(this.urlVistaPrevia);
      this.urlVistaPrevia = null;
    }
    this.vistaPrevia = '';
    this.archivo = undefined;
  }

  enviarEvidencia(reporte: Seguimiento): void {
    if (!reporte.puede_ser_enviado) {
      this.errorEnvio.set(
        reporte.estado === 'En Revisión' || reporte.estado === 'Aprobado'
          ? 'Este reporte ya fue enviado y no se puede editar.'
          : reporte.mensaje_habilitacion,
      );
      return;
    }
    if (!this.archivo && !this.url.trim()) {
      this.errorEnvio.set('Adjunta un archivo o pega un enlace para enviar el reporte.');
      return;
    }

    this.enviando.set(true);
    this.errorEnvio.set('');
    this.api
      .enviarEvidencia(reporte.id, {
        archivo: this.archivo,
        url: this.url.trim(),
        observaciones: this.observaciones.trim(),
      })
      .subscribe({
        next: (actualizado) => {
          this.reportes.update((items) =>
            items.map((item) => (item.id === actualizado.id ? actualizado : item)),
          );
          this.formularioAbierto.set(null);
          this.url = '';
          this.observaciones = '';
          this.limpiarArchivo();
          this.enviando.set(false);
        },
        error: (error: HttpErrorResponse) => {
          const datos = error.error as Record<string, unknown> | null;
          const mensaje = datos
            ? Object.values(datos)
                .flatMap((valor) =>
                  Array.isArray(valor) ? valor.map(String) : typeof valor === 'string' ? [valor] : [],
                )[0]
            : undefined;
          this.errorEnvio.set(
            error.status === 0
              ? 'No se pudo conectar con el servidor. Inténtalo nuevamente.'
              : mensaje ?? 'No pudimos enviar la evidencia. Revisa el archivo o enlace e inténtalo nuevamente.',
          );
          this.enviando.set(false);
        },
      });
  }

  formatearFecha(fecha: string): string {
    return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(fecha));
  }

  etiquetaEstado(reporte: Seguimiento): string {
    return reporte.estado === 'Correccion' ? 'Corrección' : reporte.estado;
  }

  claseEstado(reporte: Seguimiento): string {
    if (reporte.esta_bloqueado) return 'blocked';
    if (reporte.requiere_correccion) return 'correction';
    if (reporte.estado === 'Aprobado') return 'approved';
    if (reporte.estado === 'En Revisión') return 'review';
    if (reporte.estado === 'Vencido' || reporte.semaforo === 'rojo') return 'overdue';
    return 'pending';
  }
}
