import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HistoriaAdopcion } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';

@Component({
  selector: 'app-historias',
  imports: [RouterLink],
  templateUrl: './historias.component.html',
  styleUrl: './historias.component.css',
})
export class HistoriasComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly historiasPublicadas = signal<HistoriaAdopcion[]>([]);
  readonly errorCarga = signal('');

  ngOnInit(): void {
    this.api.historias().subscribe({
      next: (respuesta) => {
        this.historiasPublicadas.set(respuesta.results);
        this.errorCarga.set('');
      },
      error: (error: HttpErrorResponse) => {
        this.errorCarga.set(
          this.mensajeApi(error, 'No se pudieron cargar las historias compartidas.'),
        );
      },
    });
  }

  private mensajeApi(error: HttpErrorResponse, fallback: string): string {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor. Inténtalo nuevamente.';
    }
    const body = error.error as Record<string, unknown> | null;
    const detail = body && typeof body['detail'] === 'string' ? body['detail'] : '';
    return detail || fallback;
  }
}
