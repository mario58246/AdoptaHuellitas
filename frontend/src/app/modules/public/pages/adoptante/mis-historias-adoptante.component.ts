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
      }

      .historia-form {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
      }

      .historia-form label {
        display: grid;
        gap: 6px;
        color: var(--public-ink);
        font-size: 12px;
        font-weight: 700;
      }

      .historia-form input,
      .historia-form textarea {
        width: 100%;
        padding: 10px 12px;
        border: 1px solid var(--public-orange-line);
        border-radius: 9px;
        background: #fff;
        color: var(--public-ink);
        font: inherit;
        font-size: 13px;
      }

      .historia-form textarea {
        min-height: 120px;
        resize: vertical;
      }

      .historia-field-wide {
        grid-column: 1 / -1;
      }

      .historia-actions {
        grid-column: 1 / -1;
        display: flex;
        justify-content: flex-end;
      }

      .historia-mensaje {
        grid-column: 1 / -1;
        margin: 0;
        padding: 10px 12px;
        border-radius: 9px;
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
        padding: 10px 12px;
        border-left: 3px solid #d97706;
        border-radius: 8px;
        background: #fff7ed;
        color: #8a4b08;
        font-size: 12px;
        line-height: 1.55;
      }

      .historia-cancelar,
      .historia-editar {
        border: 0;
        background: transparent;
        color: var(--public-green);
        font-size: 12px;
        font-weight: 700;
        text-decoration: underline;
        cursor: pointer;
      }

      .historia-listado {
        margin-top: 18px;
      }

      .historia-item {
        padding: 11px 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        border-top: 1px solid var(--public-orange-line);
      }

      .historia-miniatura {
        width: 54px;
        height: 54px;
        flex: 0 0 54px;
        border-radius: 9px;
        object-fit: cover;
      }

      .historia-item > div {
        display: grid;
        gap: 3px;
      }

      .historia-item-copy {
        flex: 1 1 auto;
      }

      .historia-item-copy small {
        color: #8a4b08;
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
        color: #8b5b13;
        background: #fff1d6;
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
