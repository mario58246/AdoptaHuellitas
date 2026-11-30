import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HistoriaAdopcion } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';

@Component({
  selector: 'app-mis-historias-adoptante',
  imports: [FormsModule, RouterLink],
  template: `
    <section class="portal-page">
      <div class="portal-page-heading">
        <div>
          <p class="public-eyebrow">TU EXPERIENCIA</p>
          <h1>Comparte tu historia</h1>
          <p>
            Cuéntanos cómo fue la llegada de tu mascota. El refugio revisará el relato antes de publicarlo en el muro.
          </p>
        </div>
        <a class="portal-action-link" routerLink="/adoptante/inicio">← Volver al resumen</a>
      </div>

      <div class="portal-panel historia-form-panel" id="historia-form">
        <div class="historia-form-head">
          <span class="historia-form-icon" aria-hidden="true">♡</span>
          <div>
            <h2>Cuéntanos tu historia</h2>
            <p>Cada detalle ayuda a que el refugio conozca el vínculo que están construyendo.</p>
          </div>
        </div>

        @if (editandoId()) {
          <p class="historia-editando" role="status">
            Estás editando una historia. Si estaba publicada, volverá a revisión y dejará de
            mostrarse en el muro hasta que el refugio la apruebe de nuevo.
          </p>
        }
        <form class="historia-form" (ngSubmit)="enviarHistoria()">
          <label>
            Título
            <input name="titulo" [(ngModel)]="titulo" maxlength="100" required placeholder="Un nuevo comienzo" />
          </label>
          <label>
            Nombre de tu mascota
            <input name="nombreMascota" [(ngModel)]="nombreMascota" maxlength="80" required placeholder="Luna" />
          </label>
          <label class="historia-field-wide">
            Su historia
            <textarea
              name="relato"
              [(ngModel)]="relato"
              minlength="30"
              maxlength="2000"
              required
              placeholder="Cuéntanos cómo fue su llegada y cómo va su vida en familia..."
            ></textarea>
          </label>
          <label class="historia-field-wide">
            Una foto (opcional, máximo 5 MB)
            <input type="file" accept="image/*" (change)="seleccionarImagen($event)" />
          </label>

          @if (error()) {
            <p class="historia-mensaje error" role="alert">{{ error() }}</p>
          }
          @if (mensaje()) {
            <p class="historia-mensaje success" role="status">{{ mensaje() }}</p>
          }

          <div class="historia-actions">
            @if (editandoId()) {
              <button class="historia-cancelar" type="button" (click)="cancelarEdicion()">
                Cancelar edición
              </button>
            }
            <button class="public-button" type="submit" [disabled]="enviando()">
              {{
                enviando()
                  ? 'Guardando…'
                  : (editandoId()
                      ? 'Guardar cambios'
                      : 'Enviar historia para revisión')
              }}
            </button>
          </div>
        </form>
      </div>

      @if (misHistorias().length) {
        <div class="portal-panel historia-listado">
          <h2 class="portal-section-title">Mis historias enviadas</h2>
          @for (historia of misHistorias(); track historia.id) {
            <article class="historia-item">
              @if (historia.imagen_display) {
                <img class="historia-miniatura" [src]="historia.imagen_display" [alt]="'Foto de ' + historia.nombre_mascota" />
              }
              <div class="historia-item-copy">
                <strong>{{ historia.titulo }}</strong>
                <span>{{ historia.nombre_mascota }}</span>
                @if (historia.estado === 'Publicada') {
                  <small>Si la editas, volverá a revisión y dejará de verse en el muro.</small>
                }
              </div>
              <span
                class="historia-estado"
                [class.pendiente]="historia.estado === 'Pendiente'"
                [class.publicada]="historia.estado === 'Publicada'"
                [class.rechazada]="historia.estado === 'Rechazada'"
                [class.retirada]="historia.estado === 'Retirada'"
              >
                {{ historia.estado }}
              </span>
              @if (historia.puede_editar) {
                <button class="historia-editar" type="button" (click)="editar(historia)">
                  Editar
                </button>
              }
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: [
    `
      .historia-form-panel {
        margin-top: 8px;
        padding: clamp(20px, 3vw, 28px);
        border: 1px solid #e4d4ef;
        border-radius: 18px;
        background: linear-gradient(145deg, #fbf7fe 0%, #fff 65%);
        box-shadow: 0 18px 45px rgb(113 59 141 / 10%);
      }

      .historia-form-head {
        margin-bottom: 18px;
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .historia-form-icon {
        width: 46px;
        height: 46px;
        flex: 0 0 46px;
        display: grid;
        place-items: center;
        border-radius: 14px;
        background: var(--public-purple);
        box-shadow: 0 8px 18px rgb(113 59 141 / 22%);
        color: #fff;
        font-size: 22px;
      }

      .historia-form-head h2 {
        margin: 0 0 4px;
        color: var(--public-purple);
        font: 700 19px 'Franklin Gothic Medium', 'Trebuchet MS', sans-serif;
      }

      .historia-form-head p {
        margin: 0;
        color: var(--public-muted);
        font-size: 12px;
      }

      .historia-form {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
      }

      .historia-form label {
        display: grid;
        gap: 8px;
        padding: 14px;
        border: 1px solid #efe4f6;
        border-radius: 14px;
        background: #fff;
        box-shadow: 0 4px 14px rgb(113 59 141 / 4%);
        color: var(--public-purple);
        font-size: 12px;
        font-weight: 800;
      }

      .historia-form input,
      .historia-form textarea {
        width: 100%;
        padding: 11px 12px;
        border: 1px solid #e3d3ee;
        border-radius: 10px;
        background: #fdfbff;
        color: var(--public-ink);
        font: inherit;
        font-size: 13px;
        transition: border-color 0.18s, box-shadow 0.18s, background 0.18s;
      }

      .historia-form input:focus,
      .historia-form textarea:focus {
        outline: none;
        border-color: var(--public-purple);
        background: #fff;
        box-shadow: 0 0 0 3px rgb(113 59 141 / 14%);
      }

      .historia-form input[type='file'] {
        padding: 9px;
        border-style: dashed;
        background: #fbf7fe;
        color: var(--public-muted);
        font-size: 12px;
      }

      .historia-form input[type='file']::file-selector-button {
        margin-right: 10px;
        padding: 8px 12px;
        border: 0;
        border-radius: 8px;
        background: var(--public-purple);
        color: #fff;
        font: inherit;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }

      .historia-form textarea {
        min-height: 140px;
        resize: vertical;
        line-height: 1.55;
      }

      .historia-field-wide {
        grid-column: 1 / -1;
      }

      .historia-actions {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 10px;
      }

      .historia-actions .public-button {
        border-color: var(--public-purple);
        background: var(--public-purple);
        box-shadow: 0 10px 22px rgb(113 59 141 / 20%);
      }

      .historia-actions .public-button:hover {
        background: var(--public-purple-hover);
      }

      .historia-mensaje {
        grid-column: 1 / -1;
        margin: 0;
        padding: 11px 13px;
        border-radius: 10px;
        font-size: 12px;
      }

      .historia-mensaje.error {
        color: #a02a35;
        background: #fdecee;
      }

      .historia-mensaje.success {
        color: #226a4e;
        background: #e5f5ec;
      }

      .historia-editando {
        margin: 0 0 14px;
        padding: 11px 13px;
        border-left: 3px solid var(--public-purple);
        border-radius: 10px;
        background: #f7f0fb;
        color: #5c2f75;
        font-size: 12px;
        line-height: 1.55;
      }

      .historia-cancelar,
      .historia-editar {
        border: 0;
        background: transparent;
        color: var(--public-purple);
        font-size: 12px;
        font-weight: 700;
        text-decoration: underline;
        cursor: pointer;
      }

      .historia-cancelar:hover,
      .historia-editar:hover {
        color: var(--public-purple-hover);
      }

      .historia-listado {
        margin-top: 18px;
        padding: 22px;
        border: 1px solid #e4d4ef;
        border-radius: 18px;
        background: linear-gradient(145deg, #fbf7fe 0%, #fff 65%);
      }

      .historia-listado .portal-section-title {
        color: var(--public-purple);
      }

      .historia-item {
        padding: 12px 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        border-top: 1px solid #efe4f6;
      }

      .historia-miniatura {
        width: 58px;
        height: 58px;
        flex: 0 0 58px;
        border-radius: 12px;
        object-fit: cover;
        box-shadow: 0 6px 16px rgb(113 59 141 / 14%);
      }

      .historia-item > div {
        display: grid;
        gap: 3px;
      }

      .historia-item-copy {
        flex: 1 1 auto;
      }

      .historia-item-copy small {
        color: #6f5a7d;
        font-size: 11px;
      }

      .historia-item strong {
        color: var(--public-ink);
        font-size: 13px;
      }

      .historia-item span {
        color: var(--public-muted);
        font-size: 12px;
      }

      .historia-estado {
        padding: 5px 9px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
      }

      .historia-estado.pendiente {
        color: var(--public-purple);
        background: #f0e4f7;
      }

      .historia-estado.publicada {
        color: #237a52;
        background: #e1f4e9;
      }

      .historia-estado.rechazada {
        color: #b4333f;
        background: #fce8ea;
      }

      .historia-estado.retirada {
        color: #5f6b68;
        background: #e9eeec;
      }

      @media (max-width: 680px) {
        .historia-form {
          grid-template-columns: 1fr;
        }

        .historia-form-head {
          align-items: flex-start;
        }
      }
    `,
  ],
})
export class MisHistoriasAdoptanteComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly misHistorias = signal<HistoriaAdopcion[]>([]);
  readonly enviando = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly editandoId = signal<number | null>(null);

  titulo = '';
  nombreMascota = '';
  relato = '';
  imagen: File | null = null;

  ngOnInit(): void {
    this.cargarMisHistorias();
  }

  seleccionarImagen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0] ?? null;
    this.error.set('');

    if (archivo && !archivo.type.startsWith('image/')) {
      this.error.set('Selecciona un archivo de imagen.');
      input.value = '';
      this.imagen = null;
      return;
    }
    if (archivo && archivo.size > 5 * 1024 * 1024) {
      this.error.set('La imagen no puede superar los 5 MB.');
      input.value = '';
      this.imagen = null;
      return;
    }
    this.imagen = archivo;
  }

  editar(historia: HistoriaAdopcion): void {
    if (!historia.puede_editar) {
      return;
    }
    this.editandoId.set(historia.id);
    this.titulo = historia.titulo;
    this.nombreMascota = historia.nombre_mascota;
    this.relato = historia.relato;
    this.imagen = null;
    this.error.set('');
    this.mensaje.set('');
    document.getElementById('historia-form')?.scrollIntoView({ behavior: 'smooth' });
    this.cdr.markForCheck();
  }

  cancelarEdicion(): void {
    this.editandoId.set(null);
    this.titulo = '';
    this.nombreMascota = '';
    this.relato = '';
    this.imagen = null;
    this.error.set('');
    this.mensaje.set('');
    this.cdr.markForCheck();
  }

  enviarHistoria(): void {
    const titulo = this.titulo.trim();
    const nombreMascota = this.nombreMascota.trim();
    const relato = this.relato.trim();

    if (!titulo || !nombreMascota || relato.length < 30) {
      this.error.set('Completa los campos y escribe un relato de al menos 30 caracteres.');
      return;
    }

    this.enviando.set(true);
    this.error.set('');
    this.mensaje.set('');

    const id = this.editandoId();
    const estadoAnterior = id
      ? this.misHistorias().find((item) => item.id === id)?.estado
      : undefined;
    const datos = {
      titulo,
      nombre_mascota: nombreMascota,
      relato,
      imagen: this.imagen,
    };
    const peticion = id ? this.api.editarHistoria(id, datos) : this.api.crearHistoria(datos);

    peticion.subscribe({
      next: (historia) => {
        this.enviando.set(false);
        this.titulo = '';
        this.nombreMascota = '';
        this.relato = '';
        this.imagen = null;
        if (id) {
          this.editandoId.set(null);
          this.mensaje.set(
            estadoAnterior === 'Publicada'
              ? 'Tu historia volvió a revisión: dejará de mostrarse en el muro hasta que el refugio la apruebe de nuevo.'
              : 'Cambios guardados. El refugio los revisará.',
          );
        } else {
          this.mensaje.set('Historia enviada. Queda pendiente de revisión del refugio.');
        }
        this.misHistorias.update((anteriores) => [
          historia,
          ...anteriores.filter((item) => item.id !== historia.id),
        ]);
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.enviando.set(false);
        this.error.set(this.mensajeApi(error));
        this.cdr.markForCheck();
      },
    });
  }

  private cargarMisHistorias(): void {
    this.api.misHistorias().subscribe({
      next: (respuesta) => {
        this.misHistorias.set(respuesta.results);
        this.cdr.markForCheck();
      },
      error: () => {
        this.error.set('No se pudieron cargar tus historias.');
        this.cdr.markForCheck();
      },
    });
  }

  private mensajeApi(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor. Inténtalo nuevamente.';
    }
    if (error.status === 401) {
      return 'Tu sesión expiró. Inicia sesión nuevamente.';
    }
    const body = error.error as Record<string, unknown> | null;
    const detail = body && typeof body['detail'] === 'string' ? body['detail'] : '';
    return detail || 'No se pudo enviar la historia. Inténtalo nuevamente.';
  }
}
