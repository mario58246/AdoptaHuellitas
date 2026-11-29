import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Solicitud } from '../../../core/models/api.models';
import { ContactoRefugioComponent } from './contacto-refugio.component';

/** Tarjeta reutilizable para resumen y Mis solicitudes una vez aprobada la adopción. */
@Component({
  selector: 'app-recogida-card',
  imports: [ContactoRefugioComponent],
  template: `
    <article class="recogida-card">
      <div class="recogida-foto">
        @if (foto) {
          <img [src]="foto" [alt]="'Foto de ' + solicitud.mascota_nombre" />
        } @else {
          <span aria-hidden="true">🐾</span>
        }
      </div>

      <div class="recogida-cuerpo">
        <p class="public-eyebrow">ADOPCIÓN APROBADA</p>
        <h3>Ya puedes conocer a {{ solicitud.mascota_nombre }}</h3>
        <p class="recogida-emocion">
          {{ solicitud.mascota_nombre }} está feliz por conocer a su nueva familia.
          Tu nueva mascota estará muy feliz contigo. 🐾
        </p>

        <dl class="recogida-detalles">
          <div>
            <dt>Especie</dt>
            <dd>{{ solicitud.mascota_detalle.especie }}</dd>
          </div>
          <div>
            <dt>Edad</dt>
            <dd>{{ formatearEdad(solicitud.mascota_detalle.edad_aproximada_meses) }}</dd>
          </div>
          <div>
            <dt>Tamaño</dt>
            <dd>{{ tamano() }}</dd>
          </div>
          <div>
            <dt>Sexo</dt>
            <dd>{{ solicitud.mascota_detalle.sexo || 'Por confirmar' }}</dd>
          </div>
          <div>
            <dt>Actividad</dt>
            <dd>{{ solicitud.mascota_detalle.nivel_actividad || 'Por confirmar' }}</dd>
          </div>
          <div>
            <dt>Microchip</dt>
            <dd>{{ solicitud.mascota_detalle.codigo_chip }}</dd>
          </div>
          <div>
            <dt>Ubicación</dt>
            <dd>{{ solicitud.mascota_detalle.ubicacion || 'Por confirmar' }}</dd>
          </div>
        </dl>

        @if (solicitud.mascota_detalle.historia) {
          <p class="recogida-historia">“{{ solicitud.mascota_detalle.historia }}”</p>
        }

        <div class="recogida-contacto">
          <app-contacto-refugio
            variant="portal"
            etiquetaBoton="Comunicarme con el refugio"
            titulo="Comunicarme con el refugio"
            [descripcion]="
              'Escríbenos por WhatsApp o correo para coordinar la recogida de ' +
              solicitud.mascota_nombre +
              '.'
            "
            [whatsapp]="solicitud.contacto_refugio_whatsapp"
            [correo]="solicitud.contacto_refugio_email"
          />
        </div>

        @if (solicitud.recogida_realizada) {
          <p class="recogida-gracias recogida-final" role="status">
            {{ solicitud.mascota_nombre }} ya fue recogida del refugio. ¡Comienza una nueva etapa juntos! 🐾
          </p>
        } @else {
          <p class="recogida-gracias" role="status">
            Comunícate con el refugio por WhatsApp o correo para coordinar la recogida
            de {{ solicitud.mascota_nombre }}.
          </p>
        }
      </div>
    </article>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .recogida-card {
        padding: 16px;
        display: grid;
        grid-template-columns: 168px minmax(0, 1fr);
        gap: 18px;
        border: 1px solid #e6b66f;
        border-radius: 14px;
        background: linear-gradient(140deg, #fffaf1, #fff);
      }

      .recogida-foto {
        min-height: 148px;
        display: grid;
        place-items: center;
        overflow: hidden;
        border-radius: 11px;
        background: #f4e7d6;
        color: #b9664b;
        font-size: 42px;
      }

      .recogida-foto img {
        width: 100%;
        height: 100%;
        max-height: 190px;
        object-fit: cover;
      }

      .recogida-cuerpo h3 {
        margin: 4px 0 8px;
        color: var(--public-ink);
        font: 700 19px 'Franklin Gothic Medium', 'Trebuchet MS', sans-serif;
      }

      .recogida-emocion {
        margin: 0 0 14px;
        color: #8a4b08;
        font-size: 13px;
        font-style: italic;
        line-height: 1.5;
      }

      .recogida-detalles {
        margin: 0 0 12px;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px 14px;
      }

      .recogida-detalles dt {
        color: var(--public-muted);
        font-size: 10px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }

      .recogida-detalles dd {
        margin: 2px 0 0;
        color: var(--public-ink);
        font-size: 12px;
        font-weight: 600;
      }

      .recogida-historia {
        margin: 0 0 14px;
        color: var(--public-muted);
        font-size: 12px;
        line-height: 1.55;
      }

      .recogida-contacto {
        margin: 0 0 14px;
      }

      .recogida-gracias {
        margin: 0 0 6px;
        padding: 10px 12px;
        border-left: 3px solid var(--public-green);
        border-radius: 8px;
        background: #e8f5ee;
        color: #1d6b4f;
        font-size: 13px;
        font-weight: 700;
        line-height: 1.5;
      }

      .recogida-final {
        border-left-color: #6d28d9;
        background: #f3efff;
        color: #5b21b6;
      }

      @media (max-width: 700px) {
        .recogida-card {
          grid-template-columns: 1fr;
        }

        .recogida-foto {
          min-height: 130px;
        }

        .recogida-detalles {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
    `,
  ],
})
export class RecogidaCardComponent {
  @Input({ required: true }) solicitud!: Solicitud;
  // Se conserva el evento para no romper las páginas que escuchan el componente.
  @Output() coordinada = new EventEmitter<Solicitud>();

  get foto(): string | null {
    return this.solicitud.mascota_detalle?.imagen_display ?? null;
  }

  // Angular no admite la ñ en las expresiones de las plantillas.
  tamano(): string {
    return this.solicitud.mascota_detalle?.tamaño ?? 'Por confirmar';
  }

  formatearEdad(meses: number): string {
    if (!meses) {
      return 'Por confirmar';
    }
    if (meses < 12) {
      return `${meses} ${meses === 1 ? 'mes' : 'meses'}`;
    }
    const anios = Math.floor(meses / 12);
    const restante = meses % 12;
    return `${anios} ${anios === 1 ? 'año' : 'años'}${restante ? ` y ${restante} meses` : ''}`;
  }
}
