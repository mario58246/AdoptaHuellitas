import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Seguimiento } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-cuenta-adoptante',
  imports: [RouterLink],
  template: `
    <main class="account-page">
      <section class="account-card">
        <p class="public-eyebrow">MI CUENTA</p>
        <h1>Hola, {{ auth.nombre }}</h1>
        <div class="account-profile">
          <p>Esta es la información de tu perfil en Adopta Huellitas.</p>
          <dl class="perfil-datos">
            <div>
              <dt>Nombre completo</dt>
              <dd>{{ auth.nombre }}</dd>
            </div>
            <div>
              <dt>Usuario</dt>
              <dd>{{ auth.username }}</dd>
            </div>
            <div>
              <dt>Correo electrónico</dt>
              <dd>{{ auth.email || 'No registrado' }}</dd>
            </div>
            <div>
              <dt>Rol</dt>
              <dd>{{ auth.isAdmin() ? 'Administrador' : 'Adoptante' }}</dd>
            </div>
          </dl>
        </div>
        @if (correcciones().length) {
          <section class="account-notifications" aria-labelledby="notificaciones-titulo">
            <p class="public-eyebrow">NOTIFICACIONES</p>
            <h2 id="notificaciones-titulo">El refugio solicitó correcciones</h2>
            <p>Tienes {{ correcciones().length }} reporte(s) pendiente(s) de corrección.</p>
            @for (reporte of correcciones(); track reporte.id) {
              <article class="notification-item">
                <strong>Reporte {{ reporte.numero_reporte }} · {{ reporte.mascota_nombre }}</strong>
                <p>{{ reporte.retroalimentacion }}</p>
                <a routerLink="/adoptante/post-adopcion">Ir a corregir</a>
              </article>
            }
          </section>
        }
        <div class="account-actions">
          <a class="public-button" routerLink="/adoptante/solicitudes">Mis solicitudes</a>
          <a class="public-button" routerLink="/adoptante/historias">Mis historias</a>
          <button class="public-button secondary" type="button" (click)="cerrarSesion()">Cerrar sesión</button>
        </div>
      </section>
    </main>
  `,
  styles: [
    `
      .perfil-datos {
        margin: 18px 0 0;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }

      .perfil-datos div {
        padding: 12px 14px;
        border: 1px solid var(--public-orange-line);
        border-radius: 10px;
        background: var(--public-orange-pale);
      }

      .perfil-datos dt {
        margin-bottom: 4px;
        color: var(--public-muted);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
      }

      .perfil-datos dd {
        margin: 0;
        color: var(--public-ink);
        font-size: 14px;
        font-weight: 700;
        overflow-wrap: anywhere;
      }

      .account-notifications {
        margin-top: 22px;
        padding: 16px;
        border: 1px solid #e6b66f;
        border-radius: 12px;
        background: #fff7ed;
      }

      .account-notifications h2 {
        margin: 0 0 6px;
        color: #8a4b08;
        font: 600 18px 'Franklin Gothic Medium', 'Trebuchet MS', sans-serif;
      }

      .account-notifications > p:not(.public-eyebrow) {
        margin: 0 0 12px;
        color: #8a4b08;
        font-size: 13px;
      }

      .notification-item {
        margin-top: 10px;
        padding: 11px 12px;
        border: 1px solid #e6b66f;
        border-radius: 9px;
        background: #fff;
      }

      .notification-item strong {
        display: block;
        margin-bottom: 5px;
        color: #8a4b08;
        font-size: 13px;
      }

      .notification-item p {
        margin: 0 0 8px;
        color: var(--public-muted);
        font-size: 12px;
        line-height: 1.5;
      }

      .notification-item a {
        color: var(--public-green);
        font-size: 12px;
        font-weight: 700;
        text-decoration: underline;
      }

      @media (max-width: 620px) {
        .perfil-datos {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  styleUrl: './cuenta-auth.css',
})
export class CuentaAdoptanteComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  readonly correcciones = signal<Seguimiento[]>([]);

  ngOnInit(): void {
    this.api.seguimientos().subscribe({
      next: (respuesta) =>
        this.correcciones.set(respuesta.results.filter((item) => item.requiere_correccion)),
      error: () => this.correcciones.set([]),
    });
  }

  cerrarSesion(): void {
    this.auth.clearSession();
    this.router.navigateByUrl('/');
  }
}
