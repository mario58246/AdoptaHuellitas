import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  AlertaSeguimiento,
  BajaInput,
  HistoriaAdopcion,
  HistorialMedicoItem,
  Mascota,
  MascotaInput,
  ResumenApi,
  Seguimiento,
  Solicitud,
  SolicitudInput,
} from '../models/api.models';

/** La URL se puede reemplazar en `public/env.js` al desplegar, sin recompilar. */
export const API_BASE_URL =
  (window as Window & { __API_BASE_URL__?: string }).__API_BASE_URL__ ||
  'http://127.0.0.1:8000/api';

export type FiltrosMascota = {
  especie?: string;
  estado_adopcion?: string;
  search?: string;
};

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  /** DRF devuelve una lista sin paginar; si luego se activa paginación, también funciona. */
  private normalizar<T>(respuesta: T[] | ResumenApi<T>): ResumenApi<T> {
    return Array.isArray(respuesta)
      ? { count: respuesta.length, results: respuesta }
      : respuesta;
  }

  mascotas(filtros: FiltrosMascota = {}): Observable<ResumenApi<Mascota>> {
    let params = new HttpParams();
    Object.entries(filtros).forEach(([clave, valor]) => {
      if (valor) {
        params = params.set(clave, valor);
      }
    });
    return this.http
      .get<Mascota[] | ResumenApi<Mascota>>(`${API_BASE_URL}/mascotas/`, { params })
      .pipe(map((respuesta) => this.normalizar(respuesta)));
  }

  mascota(id: number): Observable<Mascota> {
    return this.http.get<Mascota>(`${API_BASE_URL}/mascotas/${id}/`);
  }

  historias(): Observable<ResumenApi<HistoriaAdopcion>> {
    return this.http
      .get<HistoriaAdopcion[] | ResumenApi<HistoriaAdopcion>>(`${API_BASE_URL}/historias/`)
      .pipe(map((respuesta) => this.normalizar(respuesta)));
  }

  /** Bandeja privada del refugio: incluye pendientes, retiradas y rechazadas. */
  bandejaHistorias(): Observable<ResumenApi<HistoriaAdopcion>> {
    return this.http
      .get<HistoriaAdopcion[] | ResumenApi<HistoriaAdopcion>>(
        `${API_BASE_URL}/historias/bandeja/`,
      )
      .pipe(map((respuesta) => this.normalizar(respuesta)));
  }

  misHistorias(): Observable<ResumenApi<HistoriaAdopcion>> {
    return this.http
      .get<HistoriaAdopcion[] | ResumenApi<HistoriaAdopcion>>(
        `${API_BASE_URL}/historias/mis-historias/`,
      )
      .pipe(map((respuesta) => this.normalizar(respuesta)));
  }

  crearHistoria(datos: {
    titulo: string;
    nombre_mascota: string;
    relato: string;
    imagen?: File | null;
  }): Observable<HistoriaAdopcion> {
    const cuerpo = new FormData();
    cuerpo.append('titulo', datos.titulo);
    cuerpo.append('nombre_mascota', datos.nombre_mascota);
    cuerpo.append('relato', datos.relato);
    if (datos.imagen) {
      cuerpo.append('imagen', datos.imagen, datos.imagen.name);
    }
    return this.http.post<HistoriaAdopcion>(`${API_BASE_URL}/historias/`, cuerpo);
  }

  editarHistoria(
    id: number,
    datos: {
      titulo: string;
      nombre_mascota: string;
      relato: string;
      imagen?: File | null;
    },
  ): Observable<HistoriaAdopcion> {
    const cuerpo = new FormData();
    cuerpo.append('titulo', datos.titulo);
    cuerpo.append('nombre_mascota', datos.nombre_mascota);
    cuerpo.append('relato', datos.relato);
    if (datos.imagen) {
      cuerpo.append('imagen', datos.imagen, datos.imagen.name);
    }
    return this.http.patch<HistoriaAdopcion>(`${API_BASE_URL}/historias/${id}/`, cuerpo);
  }

  aprobarHistoria(id: number): Observable<HistoriaAdopcion> {
    return this.http.post<HistoriaAdopcion>(`${API_BASE_URL}/historias/${id}/aprobar/`, {});
  }

  rechazarHistoria(id: number): Observable<HistoriaAdopcion> {
    return this.http.post<HistoriaAdopcion>(`${API_BASE_URL}/historias/${id}/rechazar/`, {});
  }

  retirarHistoria(id: number): Observable<HistoriaAdopcion> {
    return this.http.post<HistoriaAdopcion>(`${API_BASE_URL}/historias/${id}/retirar/`, {});
  }

  republicarHistoria(id: number): Observable<HistoriaAdopcion> {
    return this.http.post<HistoriaAdopcion>(`${API_BASE_URL}/historias/${id}/republicar/`, {});
  }

  eliminarHistoria(id: number): Observable<{ eliminada: boolean; titulo: string }> {
    return this.http.post<{ eliminada: boolean; titulo: string }>(
      `${API_BASE_URL}/historias/${id}/eliminar/`,
      {},
    );
  }

  crearMascota(datos: MascotaInput, imagen?: File | null): Observable<Mascota> {
    return this.http.post<Mascota>(
      `${API_BASE_URL}/mascotas/`,
      this.formDataMascota(datos, imagen),
    );
  }

  editarMascota(id: number, datos: MascotaInput, imagen?: File | null): Observable<Mascota> {
    return this.http.patch<Mascota>(
      `${API_BASE_URL}/mascotas/${id}/`,
      this.formDataMascota(datos, imagen),
    );
  }

  /** DRF acepta el archivo `imagen` cuando la petición va como multipart/form-data. */
  private formDataMascota(datos: MascotaInput, imagen?: File | null): FormData {
    const cuerpo = new FormData();
    Object.entries(datos).forEach(([clave, valor]) => {
      if (valor !== undefined && valor !== null) {
        cuerpo.append(clave, String(valor));
      }
    });
    if (imagen) {
      cuerpo.append('imagen', imagen, imagen.name);
    }
    return cuerpo;
  }

  /** Mascotas dadas de baja; solo disponible para el refugio. */
  bajas(): Observable<ResumenApi<Mascota>> {
    return this.http
      .get<Mascota[] | ResumenApi<Mascota>>(`${API_BASE_URL}/mascotas/bajas/`)
      .pipe(map((respuesta) => this.normalizar(respuesta)));
  }

  /** Cambia únicamente el estado; se usa para dar de baja o reactivar. */
  cambiarEstadoMascota(id: number, estado: BajaInput): Observable<Mascota> {
    return this.http.patch<Mascota>(`${API_BASE_URL}/mascotas/${id}/`, estado);
  }

  solicitudes(): Observable<ResumenApi<Solicitud>> {
    return this.http
      .get<Solicitud[] | ResumenApi<Solicitud>>(`${API_BASE_URL}/solicitudes/`)
      .pipe(map((respuesta) => this.normalizar(respuesta)));
  }

  crearSolicitud(datos: SolicitudInput): Observable<Solicitud> {
    return this.http.post<Solicitud>(`${API_BASE_URL}/solicitudes/`, datos);
  }

  editarSolicitud(id: number, datos: SolicitudInput): Observable<Solicitud> {
    return this.http.patch<Solicitud>(`${API_BASE_URL}/solicitudes/${id}/`, datos);
  }

  eliminarSolicitud(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE_URL}/solicitudes/${id}/`);
  }

  aprobarSolicitud(id: number, observaciones = ''): Observable<Solicitud> {
    return this.http.post<Solicitud>(`${API_BASE_URL}/solicitudes/${id}/aprobar/`, {
      observaciones,
    });
  }

  rechazarSolicitud(id: number, observaciones = ''): Observable<Solicitud> {
    return this.http.post<Solicitud>(`${API_BASE_URL}/solicitudes/${id}/rechazar/`, {
      observaciones,
    });
  }

  coordinarRecogida(id: number, mensaje = ''): Observable<Solicitud> {
    return this.http.post<Solicitud>(
      `${API_BASE_URL}/solicitudes/${id}/coordinar-recogida/`,
      { mensaje },
    );
  }

  /** El refugio confirma que la mascota ya fue entregada. */
  marcarRecogida(id: number): Observable<Solicitud> {
    return this.http.post<Solicitud>(
      `${API_BASE_URL}/solicitudes/${id}/marcar-recogida/`,
      {},
    );
  }

  seguimientos(solicitud?: number): Observable<ResumenApi<Seguimiento>> {
    let params = new HttpParams();
    if (solicitud) {
      params = params.set('solicitud', solicitud);
    }
    return this.http
      .get<Seguimiento[] | ResumenApi<Seguimiento>>(`${API_BASE_URL}/seguimientos/`, {
        params,
      })
      .pipe(map((respuesta) => this.normalizar(respuesta)));
  }

  alertasSeguimiento(): Observable<AlertaSeguimiento[]> {
    return this.http.get<AlertaSeguimiento[]>(`${API_BASE_URL}/seguimientos/alertas/`);
  }

  enviarEvidencia(
    id: number,
    datos: { archivo?: File; url?: string; observaciones?: string },
  ): Observable<Seguimiento> {
    const cuerpo = new FormData();
    if (datos.archivo) {
      cuerpo.append('archivo_evidencia', datos.archivo, datos.archivo.name);
    }
    if (datos.url) {
      cuerpo.append('url_evidencia', datos.url);
    }
    if (datos.observaciones) {
      cuerpo.append('observaciones_adoptante', datos.observaciones);
    }
    return this.http.patch<Seguimiento>(
      `${API_BASE_URL}/seguimientos/${id}/enviar-evidencia/`,
      cuerpo,
    );
  }

  aprobarReporte(id: number, retroalimentacion = ''): Observable<Seguimiento> {
    return this.http.post<Seguimiento>(`${API_BASE_URL}/seguimientos/${id}/aprobar/`, {
      retroalimentacion,
    });
  }

  solicitarCorreccion(id: number, retroalimentacion: string): Observable<Seguimiento> {
    return this.http.post<Seguimiento>(
      `${API_BASE_URL}/seguimientos/${id}/solicitar-correccion/`,
      { retroalimentacion },
    );
  }

  historialMedico(mascota?: number): Observable<ResumenApi<HistorialMedicoItem>> {
    let params = new HttpParams();
    if (mascota) {
      params = params.set('mascota', mascota);
    }
    return this.http
      .get<HistorialMedicoItem[] | ResumenApi<HistorialMedicoItem>>(
        `${API_BASE_URL}/historial-medico/`,
        { params },
      )
      .pipe(map((respuesta) => this.normalizar(respuesta)));
  }

  registrarHistorial(
    datos: Omit<HistorialMedicoItem, 'id'>,
  ): Observable<HistorialMedicoItem> {
    return this.http.post<HistorialMedicoItem>(
      `${API_BASE_URL}/historial-medico/`,
      datos,
    );
  }
}
