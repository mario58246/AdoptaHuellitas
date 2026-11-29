import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HistoriaAdopcion } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { HISTORIAS_MUESTRA } from './historias.data';

@Component({
  selector: 'app-historias',
  imports: [FormsModule, RouterLink],
  templateUrl: './historias.component.html',
  styleUrl: './historias.component.css',
})
export class HistoriasComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  @ViewChild('inputImagen') private inputImagen?: ElementRef<HTMLInputElement>;

  readonly historias = HISTORIAS_MUESTRA;
  readonly historiasPublicadas = signal<HistoriaAdopcion[]>([]);
  readonly misHistorias = signal<HistoriaAdopcion[]>([]);
  titulo = '';
  nombreMascota = '';
  relato = '';
  imagen: File | null = null;
  readonly enviando = signal(false);
  readonly errorEnvio = signal('');
  readonly errorCarga = signal('');
  readonly mensajeEnvio = signal('');

  ngOnInit(): void {
    this.api.historias().subscribe({
      next: (respuesta) => {
        this.historiasPublicadas.set(respuesta.results);
      },
      error: (error: HttpErrorResponse) => {
        this.errorCarga.set(
          this.mensajeApi(error, 'No se pudieron cargar las historias compartidas.'),
        );
      },
    });

    if (this.auth.isLoggedIn() && !this.auth.isAdmin()) {
      this.cargarMisHistorias();
    }
  }

  seleccionarImagen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0] ?? null;
    this.errorEnvio.set('');

    if (archivo && !archivo.type.startsWith('image/')) {
      this.errorEnvio.set('Selecciona un archivo de imagen.');
      input.value = '';
      this.imagen = null;
      return;
    }
    if (archivo && archivo.size > 5 * 1024 * 1024) {
      this.errorEnvio.set('La imagen no puede superar los 5 MB.');
      input.value = '';
      this.imagen = null;
      return;
    }
    this.imagen = archivo;
  }

  enviarHistoria(): void {
    const titulo = this.titulo.trim();
    const nombreMascota = this.nombreMascota.trim();
    const relato = this.relato.trim();
    if (!titulo || !nombreMascota || relato.length < 30) {
      this.errorEnvio.set(
        'Completa los campos y escribe un relato de al menos 30 caracteres.',
      );
      return;
    }

    this.enviando.set(true);
    this.errorEnvio.set('');
    this.mensajeEnvio.set('');
    this.api
      .crearHistoria({
        titulo,
        nombre_mascota: nombreMascota,
        relato,
        imagen: this.imagen,
      })
      .subscribe({
        next: (historia) => {
          this.titulo = '';
          this.nombreMascota = '';
          this.relato = '';
          this.imagen = null;
          if (this.inputImagen) {
            this.inputImagen.nativeElement.value = '';
          }
          this.enviando.set(false);
          this.errorCarga.set('');
          this.mensajeEnvio.set(
            'Historia guardada. Quedó pendiente de revisión y será pública cuando el refugio la apruebe.',
          );
          this.misHistorias.update((anteriores) => [
            historia,
            ...anteriores.filter((anterior) => anterior.id !== historia.id),
          ]);
        },
        error: (error: HttpErrorResponse) => {
          this.enviando.set(false);
          this.errorEnvio.set(
            this.mensajeApi(error, 'No se pudo enviar la historia. Inténtalo nuevamente.'),
          );
        },
      });
  }

  private cargarMisHistorias(): void {
    this.api.misHistorias().subscribe({
      next: (respuesta) => {
        this.misHistorias.set(respuesta.results);
      },
      error: (error: HttpErrorResponse) => {
        this.errorCarga.set(
          this.mensajeApi(error, 'No se pudo cargar el estado de tus historias.'),
        );
      },
    });
  }

  private mensajeApi(error: HttpErrorResponse, fallback: string): string {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor. Inténtalo nuevamente.';
    }
    if (error.status === 401) {
      return 'Tu sesión expiró. Inicia sesión nuevamente para continuar.';
    }

    const body = error.error as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return fallback;
    }

    const detail = body['detail'];
    if (typeof detail === 'string') {
      return detail;
    }

    const mensajes = Object.values(body).flatMap((valor) =>
      Array.isArray(valor) ? valor.map(String) : typeof valor === 'string' ? [valor] : [],
    );
    return mensajes[0] ?? fallback;
  }
}
