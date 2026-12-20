import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../auth/services/auth.service';
import { Breed } from './breed.service';

export type PetStatus = 'Available' | 'In Progress' | 'Adopted';

export interface PetPayload {
  name: string;
  breed: number;
  age: number;
  gender: string;
  image: string;
  status: PetStatus;
}

export interface Pet {
  id: number;
  name: string;
  breed: Breed | null;
  age: number;
  gender: string;
  image: string | null;
  status: PetStatus;
}

export interface PetPage {
  data: Pet[];
  total: number;
  page: number;
  last_page: number;
}

@Injectable({ providedIn: 'root' })
export class PetService {
  private readonly url = `${environment.apiUrl}/pet`;
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  private get headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.authService.getToken() ?? ''}` });
  }

  getPets(): Observable<Pet[]> {
    return this.http.get<Pet[]>(this.url, { headers: this.headers });
  }

  getPaginatedPets(): Observable<PetPage> {
    return this.http.get<PetPage>(`${this.url}/back`, { headers: this.headers });
  }

  savePet(pet: PetPayload): Observable<Pet> {
    return this.http.post<Pet>(this.url, pet, { headers: this.headers });
  }

  updatePet(id: number, pet: PetPayload): Observable<Pet> {
    return this.http.put<Pet>(`${this.url}/${id}`, pet, { headers: this.headers });
  }

  deletePet(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.url}/${id}`, { headers: this.headers });
  }
}
