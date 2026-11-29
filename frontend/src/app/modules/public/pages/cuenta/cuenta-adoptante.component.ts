import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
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

      @media (max-width: 620px) {
        .perfil-datos {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  styleUrl: './cuenta-auth.css',
})
export class CuentaAdoptanteComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  cerrarSesion(): void {
    this.auth.clearSession();
    this.router.navigateByUrl('/');
  }
}
