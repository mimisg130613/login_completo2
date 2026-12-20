import { Component, OnDestroy, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { Subscription } from 'rxjs';
import { Pet, PetPayload, PetService, PetStatus } from '../services/pet.service';
import { Breed, BreedService } from '../services/breed.service';

@Component({
  selector: 'app-pet',
  templateUrl: './pet.component.html',
  styleUrl: './pet.component.scss'
})
export class PetComponent implements OnDestroy {
  private readonly petService = inject(PetService);
  private readonly breedService = inject(BreedService);
  private breedRequest?: Subscription;
  pets: Pet[] = [];
  breeds: Breed[] = [];
  readonly statuses: PetStatus[] = ['Available', 'In Progress', 'Adopted'];
  readonly statusOptions: { label: string; value: PetStatus }[] = [
    { label: 'Disponible', value: 'Available' },
    { label: 'En proceso', value: 'In Progress' },
    { label: 'Adoptado', value: 'Adopted' }
  ];
  visible = false;
  saving = false;
  loading = false;
  breedsLoading = false;
  deletingId: number | null = null;
  petId: number | null = null;
  first = 0;
  rows = 10;
  errorMessage = '';
  breedErrorMessage = '';

  readonly petForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)] }),
    breed: new FormControl<number | null>(null, [Validators.required]),
    age: new FormControl<number | null>(null, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]),
    gender: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)] }),
    image: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
    status: new FormControl<PetStatus>('Available', { nonNullable: true, validators: [Validators.required] })
  });

  cols = [
    { field: 'id', header: 'ID' },
    { field: 'name', header: 'Nombre' },
    { field: 'breed.name', header: 'Categoría' },
    { field: 'age', header: 'Edad' },
    { field: 'gender', header: 'Género' },
    { field: 'status', header: 'Estado' }
  ];

  constructor() {
    this.loadPets();
  }

  ngOnDestroy(): void {
    this.breedRequest?.unsubscribe();
  }

  formatStatus(status: string): string {
    const map: Record<string, string> = {
      'Available': 'Disponible',
      'In Progress': 'En proceso',
      'Adopted': 'Adoptado'
    };
    return map[status] ?? status;
  }

  loadPets(): void {
    this.loading = true;
    this.errorMessage = '';
    this.petService.getPets().subscribe({
      next: (pets) => {
        this.pets = pets;
        if (this.first >= pets.length) {
          this.first = Math.max(0, Math.ceil(pets.length / this.rows) - 1) * this.rows;
        }
        this.loading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.showError(error, 'No se pudieron cargar los registros.');
      }
    });
  }

  loadBreeds(): void {
    this.breedRequest?.unsubscribe();
    this.breedsLoading = true;
    this.breedErrorMessage = '';
    this.breedRequest = this.breedService.getBreeds().subscribe({
      next: (breeds) => {
        this.breeds = breeds;
        this.breedsLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.breedsLoading = false;
        this.breedErrorMessage = error.status === 401
          ? 'Tu sesión ha expirado. Inicia sesión nuevamente.'
          : 'No se pudieron cargar las categorías. Cierra el formulario e inténtalo de nuevo.';
      }
    });
  }

  openNew(): void {
    this.petId = null;
    this.petForm.reset();
    this.errorMessage = '';
    this.visible = true;
    this.loadBreeds();
  }

  editPet(pet: Pet): void {
    this.petId = pet.id;
    this.petForm.reset({
      name: pet.name,
      breed: pet.breed?.id ?? null,
      age: pet.age,
      gender: pet.gender,
      image: pet.image ?? '',
      status: pet.status
    });
    this.errorMessage = '';
    this.visible = true;
    this.loadBreeds();
  }

  savePet(): void {
    if (this.saving || this.breedsLoading || this.breedErrorMessage) {
      return;
    }
    const value = this.petForm.getRawValue();
    if (this.petForm.invalid || value.breed === null || value.age === null) {
      this.petForm.markAllAsTouched();
      return;
    }
    const payload: PetPayload = {
      name: value.name.trim(),
      breed: value.breed,
      age: value.age,
      gender: value.gender.trim(),
      image: value.image.trim(),
      status: value.status
    };
    this.saving = true;
    this.errorMessage = '';
    const request = this.petId === null
      ? this.petService.savePet(payload)
      : this.petService.updatePet(this.petId, payload);
    request.subscribe({
      next: () => {
        this.saving = false;
        this.visible = false;
        this.petId = null;
        this.petForm.reset();
        this.loadPets();
      },
      error: (error: HttpErrorResponse) => {
        this.saving = false;
        this.showError(error, 'No se pudo guardar el registro.');
      }
    });
  }

  async deletePet(pet: Pet): Promise<void> {
    if (this.deletingId !== null || this.saving) {
      return;
    }
    this.deletingId = pet.id;
    const result = await Swal.fire({
      title: '¿Eliminar este registro?',
      text: pet.name,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });
    if (!result.isConfirmed) {
      this.deletingId = null;
      return;
    }
    this.errorMessage = '';
    this.petService.deletePet(pet.id).subscribe({
      next: () => {
        this.deletingId = null;
        this.loadPets();
      },
      error: (error: HttpErrorResponse) => {
        this.deletingId = null;
        this.showError(error, 'No se pudo eliminar el registro.');
      }
    });
  }

  private showError(error: HttpErrorResponse, fallback: string): void {
    this.errorMessage = error.status === 401
      ? 'Tu sesión ha expirado. Inicia sesión nuevamente.'
      : fallback;
  }
}
