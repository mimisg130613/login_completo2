import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Breed, BreedService } from '../services/breed.service';
import Swal, { SweetAlertIcon } from 'sweetalert2';

@Component({
  selector: 'app-breed',
  templateUrl: './breed.component.html',
  styleUrl: './breed.component.scss'
})
export class BreedComponent implements OnInit {
  private readonly breedService = inject(BreedService);
  breeds: Breed[] = [];
  visible = false;
  saving = false;
  loading = false;
  breedId = -1;
  errorMessage = '';
  localModeMessage = '';
  readonly breedForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    detalle: new FormControl('', { nonNullable: true })
  });

  ngOnInit(): void {
    this.getBreeds();
  }

  getBreeds(): void {
    this.loading = true;
    this.errorMessage = '';
    this.breedService.getBreeds().subscribe({
      next: (breeds) => {
        this.breeds = Array.isArray(breeds) ? breeds : [];
        this.loading = false;
        this.updateModeNotice();
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.showError(error, 'No se pudieron cargar las categorías.');
      }
    });
  }

  showDialog(): void {
    this.breedId = -1;
    this.breedForm.reset({ name: '', detalle: '' });
    this.errorMessage = '';
    this.visible = true;
  }

  editBreed(breed: Breed): void {
    this.breedId = breed.id;
    this.breedForm.setValue({
      name: breed.nombre ?? breed.name,
      detalle: breed.detalle ?? ''
    });
    this.errorMessage = '';
    this.visible = true;
  }

  deleteBreed(breed: Breed): void {
    Swal.fire({
      title: '¿Está seguro de eliminar la categoría?',
      text: 'Una vez eliminada no se podrá recuperar.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.breedService.deleteBreed(breed.id).subscribe({
          next: () => {
            this.breedId = -1;
            this.getBreeds();
            this.alert('ELIMINADO', 'Categoría eliminada.', 'success');
          },
          error: (error: HttpErrorResponse) => this.showError(error, 'Error al intentar eliminar la categoría.')
        });
      }
    });
  }

  saveBreed(): void {
    const name = this.breedForm.controls.name.value.trim();
    const detalle = this.breedForm.controls.detalle.value.trim();
    if (this.saving) {
      return;
    }
    if (this.breedForm.invalid || !name) {
      this.breedForm.controls.name.setErrors({ required: true });
      this.breedForm.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.errorMessage = '';
    const editing = this.breedId > 0;
    const request = editing
      ? this.breedService.updateBreed(this.breedId, name, detalle)
      : this.breedService.saveBreed(name, detalle);

    request.subscribe({
      next: () => {
        this.saving = false;
        this.visible = false;
        this.breedId = -1;
        this.breedForm.reset({ name: '', detalle: '' });
        this.getBreeds();
        const where = this.breedService.usingLocalFallback ? 'en este navegador (modo local)' : 'en la base de datos';
        this.alert(
          editing ? 'ACTUALIZADO' : 'REGISTRADO',
          `La categoría se ${editing ? 'modificó' : 'creó'} con éxito ${where}.`,
          'success'
        );
      },
      error: (error: HttpErrorResponse) => {
        this.saving = false;
        this.showError(error, 'Verifica los datos ingresados.');
      }
    });
  }

  private updateModeNotice(): void {
    this.localModeMessage = this.breedService.usingLocalFallback
      ? 'Modo local activo: las categorías se guardan en este navegador porque el servidor backend no respondió en http://127.0.0.1:3000.'
      : '';
  }

  private showError(error: HttpErrorResponse, fallback: string): void {
    const serverMsg = typeof error.error?.message === 'string' ? error.error.message : null;
    if (error.status === 401) {
      this.errorMessage = 'Tu sesión ha expirado o no has iniciado sesión. Inicia sesión en /auth/login para guardar en la base de datos.';
    } else if (error.status === 0) {
      this.errorMessage = 'No se pudo conectar con el servidor en http://127.0.0.1:3000.';
    } else {
      this.errorMessage = serverMsg ?? fallback;
    }
    this.alert('Error', this.errorMessage, 'error');
  }

  private alert(title: string, text: string, icon: SweetAlertIcon): void {
    void Swal.fire({ title, text, icon });
  }
}
