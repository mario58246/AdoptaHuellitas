import { Component, Input } from '@angular/core';

let siguienteIdContacto = 0;

@Component({
  selector: 'app-contacto-refugio',
  template: `
    <button
      type="button"
      [class.portal-help-link]="variant === 'portal'"
      [class.public-button]="variant === 'cta'"
      [class.secondary]="variant === 'cta'"
      [class.contact-cta]="variant === 'cta'"
      [attr.aria-label]="'Abrir contacto: ' + etiquetaBoton"
      (click)="contactDialog.showModal()"
    >
      @if (variant === 'portal') {
        <span aria-hidden="true">?</span>
      }
      <span>{{ etiquetaBoton }}</span>
      @if (variant === 'cta') {
        <span aria-hidden="true">↗</span>
      }
    </button>

    <dialog #contactDialog class="portal-contact-dialog" [attr.aria-labelledby]="titleId">
      <div class="portal-contact-content">
        <button
          class="portal-contact-close"
          type="button"
          aria-label="Cerrar datos de contacto"
          (click)="contactDialog.close()"
        >
          ×
        </button>
        <p class="public-eyebrow">ESTAMOS PARA AYUDARTE</p>
        <h2 [id]="titleId">{{ titulo }}</h2>
        <p>{{ descripcion }}</p>
        @if (whatsapp) {
          <a [href]="whatsapp" target="_blank" rel="noopener">
            <span class="portal-contact-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"
                stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.3 11.7a8.1 8.1 0 0 1-11.9 7.1L4 20l1.3-4.2a8.1 8.1 0 1 1 15-4.1Z" />
                <path d="M9 8.4c.2-.4.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.3.1.5-.1.8l-.4.5c-.2.2-.2.5 0 .7.5.8 1.1 1.5 1.9 2 .2.2.5.1.7-.1l.5-.6c.2-.2.4-.2.7-.1l1.4.8c.3.2.4.4.4.7 0 .9-.7 1.7-1.6 1.8-1.3.1-2.9-.5-4.3-1.9-1.4-1.5-2.1-3.2-2-4.5.1-.9.8-1.6 1.7-1.8Z" />
              </svg>
            </span>
            <span><small>WhatsApp</small>{{ telefonoVisible }}</span>
          </a>
        }
        @if (telefonoDirecto) {
          <a [href]="telefonoDirecto">
            <span class="portal-contact-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
                stroke-linecap="round" stroke-linejoin="round">
                <path d="M6.6 3.5h2.2l1.2 3.4-1.6 1.2a12 12 0 0 0 5.5 5.5l1.2-1.6 3.4 1.2v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" />
              </svg>
            </span>
            <span><small>Teléfono</small>{{ telefonoVisible }}</span>
          </a>
        }
        @if (correo) {
          <a [href]="correoHref">
            <span class="portal-contact-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
                stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
                <path d="m4 7 8 6 8-6" />
              </svg>
            </span>
            <span><small>Correo electrónico</small>{{ correoVisible }}</span>
          </a>
        }
        @if (ubicacion) {
          <span class="portal-contact-location">{{ ubicacion }}</span>
        }
      </div>
    </dialog>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      .portal-help-link {
        min-height: 40px;
        padding: 0 13px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        border: 0;
        border-radius: 9px;
        color: #fff;
        background: var(--public-green);
        font-family: inherit;
        font-size: 12px;
        font-weight: 700;
        white-space: nowrap;
        cursor: pointer;
      }

      .portal-help-link > span:first-child {
        width: 22px;
        height: 22px;
        display: inline-grid;
        place-items: center;
        border-radius: 7px;
        background: rgb(255 255 255 / 17%);
        font-size: 14px;
      }

      .portal-help-link:hover {
        background: rgb(255 255 255 / 14%);
      }

      .contact-cta {
        border-color: #c5e0d5;
        color: var(--public-green);
        background: #e8f4ee;
      }

      .public-button.secondary.contact-cta:hover {
        background: #dcefe6;
      }

      .portal-contact-dialog {
        width: min(440px, calc(100% - 32px));
        max-width: none;
        padding: 0;
        border: 0;
        border-radius: 18px;
        color: var(--public-ink);
        background: #fff;
        box-shadow: 0 24px 70px rgb(16 40 37 / 25%);
      }

      .portal-contact-dialog::backdrop {
        background: rgb(11 31 28 / 58%);
        backdrop-filter: blur(3px);
      }

      .portal-contact-content {
        position: relative;
        padding: 30px;
      }

      .portal-contact-content h2 {
        margin: 0 0 8px;
        font: 700 24px/1.2 'Franklin Gothic Medium', 'Trebuchet MS', sans-serif;
      }

      .portal-contact-content > p:not(.public-eyebrow) {
        margin: 0 0 20px;
        color: var(--public-muted);
        font-size: 13px;
        line-height: 1.5;
      }

      .portal-contact-content > a {
        margin-top: 10px;
        padding: 12px;
        display: flex;
        align-items: center;
        gap: 12px;
        border: 1px solid var(--public-line);
        border-radius: 11px;
        color: var(--public-ink);
        font-size: 13px;
        font-weight: 700;
      }

      .portal-contact-content > a > span:first-child {
        width: 38px;
        height: 38px;
        flex: 0 0 38px;
        display: grid;
        place-items: center;
        border: 1px solid rgb(18 140 91 / 18%);
        border-radius: 11px;
        color: #128c5b;
        background: rgb(18 140 91 / 10%);
      }

      .portal-contact-icon svg {
        width: 23px;
        height: 23px;
        display: block;
      }

      .portal-contact-content > a small {
        margin-bottom: 3px;
        display: block;
        color: var(--public-muted);
        font-size: 10px;
        font-weight: 600;
      }

      .portal-contact-location {
        margin-top: 16px;
        display: block;
        color: var(--public-muted);
        font-size: 12px;
      }

      .portal-contact-close {
        width: 34px;
        height: 34px;
        position: absolute;
        top: 16px;
        right: 16px;
        border: 0;
        border-radius: 50%;
        color: var(--public-muted);
        background: #f1f5f4;
        font-size: 22px;
        cursor: pointer;
      }

      @media (max-width: 520px) {
        .portal-help-link {
          min-height: 36px;
          padding-inline: 9px;
          font-size: 11px;
        }

        .portal-help-link > span:first-child {
          width: 20px;
          height: 20px;
        }

        .portal-help-link > span:last-child {
          display: none;
        }
      }
    `,
  ],
})
export class ContactoRefugioComponent {
  @Input() variant: 'portal' | 'cta' = 'portal';
  @Input() etiquetaBoton = 'Contactar al refugio';
  @Input() titulo = 'Contactar al refugio';
  @Input() descripcion = 'Escríbenos o llámanos si tienes dudas sobre una adopción.';
  @Input() whatsapp =
    'https://wa.me/573136410020?text=Hola%2C%20quiero%20informaci%C3%B3n%20sobre%20Adopta%20Huellitas.';
  @Input() telefonoDirecto = 'tel:+573136410020';
  @Input() telefonoVisible = '+57 313 641 0020';
  @Input() correo = 'ag123angie1@gmail.com';
  @Input() ubicacion = 'Pasto, Nariño, Colombia';

  readonly titleId = `contact-title-${++siguienteIdContacto}`;

  get correoHref(): string {
    if (!this.correo) return '';
    return this.correo.startsWith('mailto:')
      ? this.correo
      : `mailto:${this.correo}`;
  }

  get correoVisible(): string {
    return this.correo.replace(/^mailto:/, '').split('?')[0];
  }
}
