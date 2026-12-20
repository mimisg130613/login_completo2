import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, tap, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../auth/services/auth.service';

export interface Breed {
  id: number;
  name: string;
  nombre?: string;
  detalle?: string;
}

const LOCAL_CATEGORIES_KEY = 'kirena_local_categories';

const DEFAULT_CATEGORIES: Breed[] = [
  { id: 1, name: 'Limpiadores Faciales', detalle: 'Geles, aceites y espumas limpiadoras coreanas' },
  { id: 2, name: 'Tónicos y Esencias', detalle: 'Hidratación ligera y equilibrio del pH' },
  { id: 3, name: 'Sérums y Ampollas', detalle: 'Tratamientos concentrados con activos K-Beauty' },
  { id: 4, name: 'Cremas Hidratantes', detalle: 'Barrera cutánea, ceramidas y centella asiática' },
  { id: 5, name: 'Protectores Solares', detalle: 'Filtros solares ligeros sin residuo blanco' },
  { id: 6, name: 'Mascarillas', detalle: 'Sheet masks y mascarillas nocturnas' }
];

@Injectable({ providedIn: 'root' })
export class BreedService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly breedUrl = `${environment.apiUrl}/breed`;
  private readonly categoriaUrl = `${environment.apiUrl}/categoria`;
  private readonly categoryUrl = `${environment.apiUrl}/category`;

  usingLocalFallback = false;

  private get headers(): HttpHeaders {
    const token = this.authService.getToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  getBreeds(): Observable<Breed[]> {
    return this.http.get<Breed[]>(this.categoriaUrl, { headers: this.headers }).pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.get<Breed[]>(this.breedUrl, { headers: this.headers })
          : throwError(() => error)
      ),
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.get<Breed[]>(this.categoryUrl, { headers: this.headers })
          : throwError(() => error)
      ),
      map((items) => (Array.isArray(items) ? items.map((item) => this.normalizeCategory(item)) : [])),
      tap((items) => {
        this.usingLocalFallback = false;
        this.saveLocalCategories(items);
      }),
      catchError((error: HttpErrorResponse) => {
        if (this.shouldUseLocalFallback(error)) {
          this.usingLocalFallback = true;
          return of(this.readLocalCategories());
        }
        return throwError(() => error);
      })
    );
  }

  saveBreed(name: string, detalle = ''): Observable<Breed> {
    const categoriaPayload = { nombre: name, detalle };
    return this.http.post<Breed>(this.categoriaUrl, categoriaPayload, { headers: this.headers }).pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.post<Breed>(this.breedUrl, { name }, { headers: this.headers })
          : throwError(() => error)
      ),
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.post<Breed>(this.categoryUrl, { name, detalle }, { headers: this.headers })
          : throwError(() => error)
      ),
      map((item) => this.normalizeCategory(item, name, detalle)),
      tap(() => {
        this.usingLocalFallback = false;
      }),
      catchError((error: HttpErrorResponse) => {
        if (this.shouldUseLocalFallback(error)) {
          this.usingLocalFallback = true;
          return of(this.createLocalCategory(name, detalle));
        }
        return throwError(() => error);
      })
    );
  }

  updateBreed(id: number, name: string, detalle = ''): Observable<Breed> {
    const categoriaPayload = { nombre: name, detalle };
    return this.http.patch<Breed>(`${this.categoriaUrl}/${id}`, categoriaPayload, { headers: this.headers }).pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.put<Breed>(`${this.breedUrl}/${id}`, { name }, { headers: this.headers })
          : throwError(() => error)
      ),
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.put<Breed>(`${this.categoryUrl}/${id}`, { name, detalle }, { headers: this.headers })
          : throwError(() => error)
      ),
      map((item) => this.normalizeCategory(item, name, detalle, id)),
      tap(() => {
        this.usingLocalFallback = false;
      }),
      catchError((error: HttpErrorResponse) => {
        if (this.shouldUseLocalFallback(error)) {
          this.usingLocalFallback = true;
          return of(this.updateLocalCategory(id, name, detalle));
        }
        return throwError(() => error);
      })
    );
  }

  deleteBreed(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.categoriaUrl}/${id}`, { headers: this.headers }).pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.delete<{ success: boolean; message: string }>(`${this.breedUrl}/${id}`, { headers: this.headers })
          : throwError(() => error)
      ),
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.delete<{ success: boolean; message: string }>(`${this.categoryUrl}/${id}`, { headers: this.headers })
          : throwError(() => error)
      ),
      tap(() => {
        this.usingLocalFallback = false;
      }),
      catchError((error: HttpErrorResponse) => {
        if (this.shouldUseLocalFallback(error)) {
          this.usingLocalFallback = true;
          this.deleteLocalCategory(id);
          return of({ success: true, message: 'Categoría eliminada localmente.' });
        }
        return throwError(() => error);
      })
    );
  }

  private normalizeCategory(raw: Partial<Breed> | null | undefined, fallbackName = '', fallbackDetalle = '', fallbackId = 0): Breed {
    const resolvedName = raw?.nombre ?? raw?.name ?? fallbackName;
    const resolvedDetalle = raw?.detalle ?? fallbackDetalle;
    return {
      id: raw?.id ?? fallbackId,
      name: resolvedName,
      nombre: resolvedName,
      detalle: resolvedDetalle
    };
  }

  private shouldUseLocalFallback(error: HttpErrorResponse): boolean {
    return error.status === 0 || error.status === 404;
  }

  private readLocalCategories(): Breed[] {
    try {
      if (typeof localStorage === 'undefined') {
        return [...DEFAULT_CATEGORIES];
      }
      const raw = localStorage.getItem(LOCAL_CATEGORIES_KEY);
      if (!raw) {
        this.saveLocalCategories(DEFAULT_CATEGORIES);
        return [...DEFAULT_CATEGORIES];
      }
      const parsed = JSON.parse(raw) as Breed[];
      return Array.isArray(parsed) ? parsed.map((c) => this.normalizeCategory(c)) : [...DEFAULT_CATEGORIES];
    } catch {
      return [...DEFAULT_CATEGORIES];
    }
  }

  private saveLocalCategories(items: Breed[]): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LOCAL_CATEGORIES_KEY, JSON.stringify(items));
      }
    } catch {
      // Ignore storage errors
    }
  }

  private createLocalCategory(name: string, detalle: string): Breed {
    const items = this.readLocalCategories();
    const nextId = items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const created: Breed = { id: nextId, name, nombre: name, detalle };
    this.saveLocalCategories([...items, created]);
    return created;
  }

  private updateLocalCategory(id: number, name: string, detalle: string): Breed {
    const items = this.readLocalCategories();
    const updated: Breed = { id, name, nombre: name, detalle };
    this.saveLocalCategories(items.map((item) => (item.id === id ? updated : item)));
    return updated;
  }

  private deleteLocalCategory(id: number): void {
    const items = this.readLocalCategories().filter((item) => item.id !== id);
    this.saveLocalCategories(items);
  }
}
