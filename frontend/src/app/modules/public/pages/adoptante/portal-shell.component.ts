import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-portal-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="portal-shell">
      <header class="portal-header">
        <a class="portal-brand" routerLink="/adoptante/inicio">
          <img src="assets/logo-adopta-huellitas.png" alt="" aria-hidden="true" />
          <span>Adopta <strong>Huellitas</strong></span>
        </a>
        <nav class="portal-primary-nav" aria-label="Navegación principal">
          <a routerLink="/adoptante/inicio" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Inicio</a>
          <a routerLink="/adoptante/adopta" routerLinkActive="active">Adopta</a>
          <a routerLink="/adoptante/como-funciona" routerLinkActive="active">Cómo funciona</a>
          <a routerLink="/adoptante/historias" routerLinkActive="active">Historias</a>
        </nav>
        <div class="portal-header-actions">
          <a
            class="portal-help-link"
            aria-label="Contactar al refugio"
            href="mailto:ag123angie1@gmail.com?subject=Consulta%20para%20el%20refugio&body=Hola%2C%20quiero%20consultar%20sobre%20adopci%C3%B3n."
          >
            <span aria-hidden="true">?</span>
            <span>Contactar al refugio</span>
          </a>
          <button class="portal-logout" type="button" aria-label="Cerrar sesión" (click)="cerrarSesion()">
            <span class="portal-logout-full">Cerrar sesión</span>
            <span class="portal-logout-short" aria-hidden="true">Salir</span>
          </button>
        </div>
      </header>

      <section class="portal-context-bar" aria-label="Área personal">
        <div class="portal-context-title">
          <span>ÁREA PERSONAL</span>
          <strong>Portal del adoptante</strong>
        </div>
        <nav class="portal-section-nav" aria-label="Secciones personales">
          <a routerLink="/adoptante/inicio" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Resumen</a>
          <a routerLink="/adoptante/solicitudes" routerLinkActive="active">Mis solicitudes</a>
          <a routerLink="/adoptante/post-adopcion" routerLinkActive="active">Post adopción</a>
        </nav>
        <div class="portal-account">
          <span class="portal-greeting">Hola, {{ auth.nombre }}</span>
          <span class="portal-avatar" aria-hidden="true">
            {{ auth.nombre ? auth.nombre.charAt(0).toUpperCase() : 'A' }}
          </span>
        </div>
      </section>

      <main class="portal-main">
        <router-outlet />
      </main>
    </div>
  `,
  styleUrl: './portal-shell.component.css',
})
export class PortalShellComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  cerrarSesion(): void {
    this.auth.clearSession();
    this.router.navigateByUrl('/');
  }
}
