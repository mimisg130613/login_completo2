import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../auth/services/auth.service';
import { BreedService } from './breed.service';
import { Pet, PetPayload } from './pet.service';

export interface CosmeticProduct {
  id?: number;
  nombre: string;
  marca: string;
  categoria: string;
  categoria_id?: number | null;
  tipoPiel?: string;
  contenido?: string;
  precio: number;
  stock: number;
  imagen?: string;
  estado: string;
  descripcion?: string;
}

const LOCAL_PRODUCTS_KEY = 'kirena_local_products';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly breedService = inject(BreedService);

  private readonly productoUrl = `${environment.apiUrl}/producto`;
  private readonly productUrl = `${environment.apiUrl}/product`;
  private readonly productsUrl = `${environment.apiUrl}/products`;
  private readonly petUrl = `${environment.apiUrl}/pet`;

  usingLocalFallback = false;
  usingPetEndpoint = false;

  private get headers(): HttpHeaders {
    const token = this.authService.getToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  getProducts(): Observable<CosmeticProduct[]> {
    return this.http.get<Record<string, unknown>[]>(this.productoUrl, { headers: this.headers }).pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.get<Record<string, unknown>[]>(this.productUrl, { headers: this.headers })
          : throwError(() => error)
      ),
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.get<Record<string, unknown>[]>(this.productsUrl, { headers: this.headers })
          : throwError(() => error)
      ),
      map((items) => (Array.isArray(items) ? items.map((item) => this.normalizeProduct(item)) : [])),
      tap((items) => {
        this.usingLocalFallback = false;
        this.usingPetEndpoint = false;
        this.saveLocalProducts(items);
      }),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 404) {
          return this.http.get<Pet[]>(this.petUrl, { headers: this.headers }).pipe(
            map((pets) => (Array.isArray(pets) ? pets.map((p) => this.mapPetToProduct(p)) : [])),
            tap((mapped) => {
              this.usingPetEndpoint = true;
              this.usingLocalFallback = false;
              this.saveLocalProducts(mapped);
            })
          );
        }
        return throwError(() => error);
      }),
      catchError((error: HttpErrorResponse) => {
        if (this.shouldUseLocalFallback(error)) {
          this.usingLocalFallback = true;
          return of(this.readLocalProducts());
        }
        return throwError(() => error);
      })
    );
  }

  createProduct(product: CosmeticProduct): Observable<CosmeticProduct> {
    const backendPayload = this.toBackendProductPayload(product);
    return this.http.post<Record<string, unknown>>(this.productoUrl, backendPayload, { headers: this.headers }).pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.post<Record<string, unknown>>(this.productUrl, backendPayload, { headers: this.headers })
          : throwError(() => error)
      ),
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.post<Record<string, unknown>>(this.productsUrl, backendPayload, { headers: this.headers })
          : throwError(() => error)
      ),
      map((saved) => this.mergeWithLocalMeta(product, this.normalizeProduct(saved))),
      tap(() => {
        this.usingLocalFallback = false;
        this.usingPetEndpoint = false;
      }),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 404) {
          return this.resolvePetPayload(product).pipe(
            switchMap((petPayload) => this.http.post<Pet>(this.petUrl, petPayload, { headers: this.headers })),
            map((savedPet) => this.mergeProductWithSavedPet(product, savedPet)),
            tap(() => {
              this.usingPetEndpoint = true;
              this.usingLocalFallback = false;
            })
          );
        }
        return throwError(() => error);
      }),
      catchError((error: HttpErrorResponse) => {
        if (this.shouldUseLocalFallback(error)) {
          this.usingLocalFallback = true;
          return of(this.createLocalProduct(product));
        }
        return throwError(() => error);
      })
    );
  }

  updateProduct(id: number, product: CosmeticProduct): Observable<CosmeticProduct> {
    const backendPayload = this.toBackendProductPayload(product);
    return this.http.patch<Record<string, unknown>>(`${this.productoUrl}/${id}`, backendPayload, { headers: this.headers }).pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.put<Record<string, unknown>>(`${this.productUrl}/${id}`, backendPayload, { headers: this.headers })
          : throwError(() => error)
      ),
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.put<Record<string, unknown>>(`${this.productsUrl}/${id}`, backendPayload, { headers: this.headers })
          : throwError(() => error)
      ),
      map((saved) => this.mergeWithLocalMeta({ ...product, id }, this.normalizeProduct(saved, id))),
      tap(() => {
        this.usingLocalFallback = false;
        this.usingPetEndpoint = false;
      }),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 404) {
          return this.resolvePetPayload(product).pipe(
            switchMap((petPayload) => this.http.put<Pet>(`${this.petUrl}/${id}`, petPayload, { headers: this.headers })),
            map((savedPet) => this.mergeProductWithSavedPet(product, savedPet)),
            tap(() => {
              this.usingPetEndpoint = true;
              this.usingLocalFallback = false;
            })
          );
        }
        return throwError(() => error);
      }),
      catchError((error: HttpErrorResponse) => {
        if (this.shouldUseLocalFallback(error)) {
          this.usingLocalFallback = true;
          return of(this.updateLocalProduct(id, product));
        }
        return throwError(() => error);
      })
    );
  }

  deleteProduct(id: number): Observable<{ success?: boolean; message?: string }> {
    return this.http.delete<{ success?: boolean; message?: string }>(`${this.productoUrl}/${id}`, { headers: this.headers }).pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.delete<{ success?: boolean; message?: string }>(`${this.productUrl}/${id}`, { headers: this.headers })
          : throwError(() => error)
      ),
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.delete<{ success?: boolean; message?: string }>(`${this.productsUrl}/${id}`, { headers: this.headers })
          : throwError(() => error)
      ),
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? this.http.delete<{ success?: boolean; message?: string }>(`${this.petUrl}/${id}`, { headers: this.headers })
          : throwError(() => error)
      ),
      tap(() => {
        this.usingLocalFallback = false;
      }),
      catchError((error: HttpErrorResponse) => {
        if (this.shouldUseLocalFallback(error)) {
          this.usingLocalFallback = true;
          this.deleteLocalProduct(id);
          return of({ success: true, message: 'Producto eliminado localmente.' });
        }
        return throwError(() => error);
      })
    );
  }

  private toBackendProductPayload(product: CosmeticProduct): Record<string, unknown> {
    const safeImage = product.imagen && product.imagen.length <= 255 ? product.imagen.trim() : '';
    return {
      nombre: product.nombre.trim(),
      precio: Number(product.precio || 0),
      categoria_id: product.categoria_id ?? 1,
      categoria: product.categoria,
      stock: Math.max(0, Math.round(Number(product.stock || 0))),
      imagen: safeImage,
      estado: product.estado || (product.stock > 0 ? 'DISPONIBLE' : 'AGOTADO'),
      descripcion: product.descripcion?.trim() ?? ''
    };
  }

  private normalizeProduct(raw: Record<string, unknown> | null | undefined, fallbackId?: number): CosmeticProduct {
    const id = typeof raw?.['id'] === 'number' ? raw['id'] : fallbackId;
    const localMatch = id ? this.readLocalProducts().find((p) => p.id === id) : undefined;
    const nombre = String(raw?.['nombre'] ?? raw?.['name'] ?? localMatch?.nombre ?? '');
    const categoriaObj = raw?.['categoria'] as Record<string, unknown> | string | undefined;
    const categoria =
      typeof categoriaObj === 'string'
        ? categoriaObj
        : String(categoriaObj?.['nombre'] ?? categoriaObj?.['name'] ?? localMatch?.categoria ?? 'Skincare');
    const categoriaId =
      typeof raw?.['categoria_id'] === 'number'
        ? raw['categoria_id']
        : typeof categoriaObj === 'object' && typeof categoriaObj?.['id'] === 'number'
        ? (categoriaObj['id'] as number)
        : (localMatch?.categoria_id ?? null);
    const stock = Number(raw?.['stock'] ?? localMatch?.stock ?? 0);
    return {
      id,
      nombre,
      marca: String(raw?.['marca'] ?? localMatch?.marca ?? ''),
      categoria,
      categoria_id: categoriaId,
      tipoPiel: String(raw?.['tipoPiel'] ?? localMatch?.tipoPiel ?? 'Todo tipo de piel'),
      contenido: String(raw?.['contenido'] ?? localMatch?.contenido ?? ''),
      precio: Number(raw?.['precio'] ?? raw?.['price'] ?? localMatch?.precio ?? 0),
      stock,
      imagen: String(raw?.['imagen'] ?? raw?.['image'] ?? localMatch?.imagen ?? ''),
      estado: String(raw?.['estado'] ?? localMatch?.estado ?? (stock > 0 ? 'DISPONIBLE' : 'AGOTADO')),
      descripcion: String(raw?.['descripcion'] ?? localMatch?.descripcion ?? '')
    };
  }

  private mergeWithLocalMeta(input: CosmeticProduct, saved: CosmeticProduct): CosmeticProduct {
    const merged: CosmeticProduct = {
      ...input,
      ...saved,
      id: saved.id ?? input.id,
      marca: input.marca || saved.marca,
      tipoPiel: input.tipoPiel || saved.tipoPiel,
      contenido: input.contenido || saved.contenido,
      imagen: input.imagen || saved.imagen,
      descripcion: input.descripcion || saved.descripcion
    };
    const items = this.readLocalProducts().filter((p) => p.id !== merged.id);
    this.saveLocalProducts([...items, merged]);
    return merged;
  }

  private resolvePetPayload(product: CosmeticProduct): Observable<PetPayload> {
    if (product.categoria_id && product.categoria_id > 0) {
      return of(this.toPetPayload(product, product.categoria_id));
    }
    return this.breedService.getBreeds().pipe(
      switchMap((breeds) => {
        const found = breeds.find((b) => (b.nombre ?? b.name).toLowerCase() === product.categoria.toLowerCase());
        if (found) {
          return of(this.toPetPayload(product, found.id));
        }
        if (breeds.length > 0 && !this.breedService.usingLocalFallback) {
          return this.breedService.saveBreed(product.categoria, 'Categoría Kirena').pipe(
            map((created) => this.toPetPayload(product, created.id)),
            catchError(() => of(this.toPetPayload(product, breeds[0].id)))
          );
        }
        return this.breedService.saveBreed(product.categoria, 'Categoría Kirena').pipe(
          map((created) => this.toPetPayload(product, created.id))
        );
      })
    );
  }

  private toPetPayload(product: CosmeticProduct, breedId: number): PetPayload {
    const safeImage = product.imagen && product.imagen.length <= 255 ? product.imagen.trim() : '';
    const meta = [product.marca, product.tipoPiel || 'Todo tipo de piel', `$${Number(product.precio || 0).toFixed(2)}`]
      .filter(Boolean)
      .join(' | ')
      .slice(0, 100);
    return {
      name: product.nombre.trim().slice(0, 100),
      breed: breedId,
      age: Math.max(0, Math.round(Number(product.stock || 0))),
      gender: meta || 'K-Beauty',
      image: safeImage,
      status: Number(product.stock || 0) > 0 ? 'Available' : 'Adopted'
    };
  }

  private mapPetToProduct(pet: Pet): CosmeticProduct {
    const parts = (pet.gender || '').split('|').map((s) => s.trim());
    const parsedPrice = parts[2] ? Number(parts[2].replace(/[^0-9.]/g, '')) : 0;
    const localMatch = this.readLocalProducts().find((item) => item.id === pet.id);
    const stock = Number.isFinite(pet.age) ? pet.age : (localMatch?.stock ?? 0);
    return {
      id: pet.id,
      nombre: pet.name,
      marca: parts[0] || localMatch?.marca || 'Kirena',
      categoria: pet.breed?.name || localMatch?.categoria || 'Skincare',
      categoria_id: pet.breed?.id ?? localMatch?.categoria_id ?? null,
      tipoPiel: parts[1] || localMatch?.tipoPiel || 'Todo tipo de piel',
      contenido: localMatch?.contenido || '',
      precio: Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : (localMatch?.precio ?? 0),
      stock,
      imagen: pet.image || localMatch?.imagen || '',
      estado: localMatch?.estado || (stock > 0 ? 'DISPONIBLE' : 'AGOTADO'),
      descripcion: localMatch?.descripcion || ''
    };
  }

  private mergeProductWithSavedPet(product: CosmeticProduct, savedPet: Pet): CosmeticProduct {
    const merged: CosmeticProduct = {
      ...product,
      id: savedPet.id,
      categoria_id: savedPet.breed?.id ?? product.categoria_id ?? null
    };
    const items = this.readLocalProducts().filter((p) => p.id !== merged.id);
    this.saveLocalProducts([...items, merged]);
    return merged;
  }

  private shouldUseLocalFallback(error: HttpErrorResponse): boolean {
    return error.status === 0 || error.status === 404;
  }

  private readLocalProducts(): CosmeticProduct[] {
    try {
      if (typeof localStorage === 'undefined') {
        return [];
      }
      const raw = localStorage.getItem(LOCAL_PRODUCTS_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw) as CosmeticProduct[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private saveLocalProducts(items: CosmeticProduct[]): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(items));
      }
    } catch {
      // Ignore storage errors
    }
  }

  private createLocalProduct(product: CosmeticProduct): CosmeticProduct {
    const items = this.readLocalProducts();
    const nextId = items.reduce((max, item) => Math.max(max, item.id ?? 0), 0) + 1;
    const created: CosmeticProduct = { ...product, id: nextId };
    this.saveLocalProducts([...items, created]);
    return created;
  }

  private updateLocalProduct(id: number, product: CosmeticProduct): CosmeticProduct {
    const items = this.readLocalProducts();
    const updated: CosmeticProduct = { ...product, id };
    this.saveLocalProducts(items.map((item) => (item.id === id ? updated : item)));
    return updated;
  }

  private deleteLocalProduct(id: number): void {
    const items = this.readLocalProducts().filter((item) => item.id !== id);
    this.saveLocalProducts(items);
  }
}
