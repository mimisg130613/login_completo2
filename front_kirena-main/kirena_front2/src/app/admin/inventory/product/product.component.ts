import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import Swal from 'sweetalert2';
import { Breed, BreedService } from '../services/breed.service';
import { CosmeticProduct, ProductService } from '../services/product.service';

@Component({
  selector: 'app-product',
  templateUrl: './product.component.html',
  styleUrl: './product.component.scss'
})
export class ProductComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly breedService = inject(BreedService);

  products: CosmeticProduct[] = [];
  dbCategories: Breed[] = [];
  productDialog = false;
  submitted = false;
  loading = false;
  saving = false;
  errorMessage = '';
  modeMessage = '';

  product: CosmeticProduct = this.emptyProduct();

  readonly defaultCategories = [
    { label: 'Limpiadores Faciales', value: 'Limpiadores Faciales' },
    { label: 'Tónicos y Esencias', value: 'Tónicos y Esencias' },
    { label: 'Sérums y Ampollas', value: 'Sérums y Ampollas' },
    { label: 'Cremas Hidratantes', value: 'Cremas Hidratantes' },
    { label: 'Protectores Solares', value: 'Protectores Solares' },
    { label: 'Mascarillas', value: 'Mascarillas' },
    { label: 'Contorno de Ojos', value: 'Contorno de Ojos' },
    { label: 'Maquillaje K-Beauty', value: 'Maquillaje K-Beauty' }
  ];

  categories = [...this.defaultCategories];

  readonly skinTypes = [
    { label: 'Todo tipo de piel', value: 'Todo tipo de piel' },
    { label: 'Piel seca', value: 'Piel seca' },
    { label: 'Piel grasa', value: 'Piel grasa' },
    { label: 'Piel mixta', value: 'Piel mixta' },
    { label: 'Piel sensible', value: 'Piel sensible' },
    { label: 'Tendencia acneica', value: 'Tendencia acneica' }
  ];

  readonly statusOptions = [
    { label: 'DISPONIBLE', value: 'DISPONIBLE' },
    { label: 'POCAS UNIDADES', value: 'POCAS UNIDADES' },
    { label: 'AGOTADO', value: 'AGOTADO' }
  ];

  cols = [
    { field: 'id', header: 'Id' },
    { field: 'nombre', header: 'Nombre' },
    { field: 'marca', header: 'Marca' },
    { field: 'precio', header: 'Precio' },
    { field: 'categoria', header: 'Categoría' },
    { field: 'stock', header: 'Stock' },
    { field: 'estado', header: 'Estado' }
  ];

  ngOnInit(): void {
    this.loadProducts();
    this.loadCategories();
  }

  loadCategories(): void {
    this.breedService.getBreeds().subscribe({
      next: (items) => {
        this.dbCategories = Array.isArray(items) ? items : [];
        if (this.dbCategories.length === 0) {
          this.categories = [...this.defaultCategories];
          return;
        }
        const fromDb = this.dbCategories.map((c) => ({
          label: c.nombre ?? c.name,
          value: c.nombre ?? c.name
        }));
        const seen = new Set(fromDb.map((c) => c.value.toLowerCase()));
        const extras = this.defaultCategories.filter((d) => !seen.has(d.value.toLowerCase()));
        this.categories = [...fromDb, ...extras];
      },
      error: () => {
        this.categories = [...this.defaultCategories];
      }
    });
  }

  loadProducts(): void {
    this.loading = true;
    this.errorMessage = '';
    this.productService.getProducts().subscribe({
      next: (data) => {
        this.products = Array.isArray(data) ? data : [];
        this.loading = false;
        this.updateModeNotice();
      },
      error: (err: HttpErrorResponse) => {
        this.loading = false;
        this.errorMessage = this.formatHttpError(err, 'No se pudieron cargar los productos.');
      }
    });
  }

  openNew(): void {
    this.loadCategories();
    this.product = this.emptyProduct();
    this.onCategoryChange(this.product.categoria);
    this.submitted = false;
    this.errorMessage = '';
    this.productDialog = true;
  }

  editProduct(item: CosmeticProduct): void {
    this.loadCategories();
    this.product = { ...item };
    this.onCategoryChange(this.product.categoria);
    this.submitted = false;
    this.errorMessage = '';
    this.productDialog = true;
  }

  onCategoryChange(categoryName: string): void {
    const match = this.dbCategories.find((c) => (c.nombre ?? c.name).toLowerCase() === (categoryName || '').toLowerCase());
    this.product.categoria_id = match ? match.id : null;
  }

  async deleteProduct(item: CosmeticProduct): Promise<void> {
    if (!item.id) {
      return;
    }
    const result = await Swal.fire({
      title: '¿Está seguro de eliminar el producto?',
      text: item.nombre,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });
    if (!result.isConfirmed) {
      return;
    }

    this.productService.deleteProduct(item.id).subscribe({
      next: () => {
        this.loadProducts();
        void Swal.fire('ELIMINADO', 'El producto fue eliminado correctamente.', 'success');
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage = this.formatHttpError(err, 'No se pudo eliminar el producto.');
      }
    });
  }

  saveProduct(): void {
    this.submitted = true;
    this.errorMessage = '';
    const precio = Number(this.product.precio ?? 0);
    const stock = Number(this.product.stock ?? 0);

    if (!this.product.nombre?.trim() || !this.product.marca?.trim() || Number.isNaN(precio) || precio < 0 || Number.isNaN(stock) || stock < 0) {
      return;
    }

    const payload: CosmeticProduct = {
      ...this.product,
      nombre: this.product.nombre.trim(),
      marca: this.product.marca.trim(),
      precio,
      stock: Math.round(stock),
      estado: this.product.estado || (stock > 0 ? 'DISPONIBLE' : 'AGOTADO'),
      contenido: this.product.contenido?.trim() ?? '',
      descripcion: this.product.descripcion?.trim() ?? ''
    };

    this.saving = true;
    const request = payload.id
      ? this.productService.updateProduct(payload.id, payload)
      : this.productService.createProduct(payload);

    request.subscribe({
      next: () => {
        this.saving = false;
        this.productDialog = false;
        this.loadProducts();
        const where = this.productService.usingLocalFallback
          ? 'en este navegador (modo local)'
          : 'en la base de datos';
        void Swal.fire(
          payload.id ? 'ACTUALIZADO' : 'REGISTRADO',
          `El producto se ${payload.id ? 'actualizó' : 'creó'} con éxito ${where}.`,
          'success'
        );
      },
      error: (err: HttpErrorResponse) => {
        this.saving = false;
        this.errorMessage = this.formatHttpError(err, 'No se pudo guardar el producto.');
      }
    });
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) {
      return;
    }
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      this.product.imagen = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  private updateModeNotice(): void {
    if (this.productService.usingLocalFallback) {
      this.modeMessage = 'Modo local activo: los productos se guardan en este navegador porque el servidor backend no respondió en http://127.0.0.1:3000.';
    } else if (this.productService.usingPetEndpoint) {
      this.modeMessage = 'Conectado con el backend (/pet y /breed): los productos de Kirena se guardan en tu base de datos.';
    } else {
      this.modeMessage = '';
    }
  }

  private formatHttpError(err: HttpErrorResponse, fallback: string): string {
    const serverMsg = typeof err.error?.message === 'string' ? err.error.message : null;
    if (err.status === 401) {
      return 'Tu sesión ha expirado o no has iniciado sesión. Inicia sesión en /auth/login para guardar en la base de datos.';
    }
    if (err.status === 0) {
      return 'No se pudo conectar con el servidor en http://127.0.0.1:3000.';
    }
    return serverMsg ?? fallback;
  }

  private emptyProduct(): CosmeticProduct {
    return {
      nombre: '',
      marca: '',
      categoria: this.categories[0]?.value ?? 'Limpiadores Faciales',
      categoria_id: this.dbCategories[0]?.id ?? null,
      tipoPiel: 'Todo tipo de piel',
      contenido: '',
      precio: 0,
      stock: 0,
      imagen: '',
      estado: 'DISPONIBLE',
      descripcion: ''
    };
  }
}
