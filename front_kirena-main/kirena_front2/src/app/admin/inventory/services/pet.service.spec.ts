import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from '../../../auth/services/auth.service';
import { environment } from '../../../../environments/environment';
import { PetService } from './pet.service';

describe('PetService', () => {
  let service: PetService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: AuthService, useValue: { getToken: () => 'test-token' } }]
    });
    service = TestBed.inject(PetService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests the protected paginated list', () => {
    let total = -1;
    service.getPaginatedPets().subscribe(response => total = response.total);
    const request = http.expectOne(`${environment.apiUrl}/pet/back`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
    request.flush({ data: [], total: 0, page: 1, last_page: 0 });
    expect(total).toBe(0);
  });

  it('keeps the original list method available', () => {
    service.getPets().subscribe(pets => expect(pets).toEqual([]));
    http.expectOne(`${environment.apiUrl}/pet`).flush([]);
  });
  it('sends authenticated create, update and delete requests', () => {
    const payload = { name: 'Luna', breed: 2, age: 3, gender: 'Female', image: '', status: 'Available' as const };
    service.savePet(payload).subscribe();
    const create = http.expectOne(`${environment.apiUrl}/pet`);
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(payload);
    expect(create.request.headers.get('Authorization')).toBe('Bearer test-token');
    create.flush({ id: 1, ...payload });
    service.updatePet(1, payload).subscribe();
    const update = http.expectOne(`${environment.apiUrl}/pet/1`);
    expect(update.request.method).toBe('PUT');
    expect(update.request.body.breed).toBe(2);
    expect(update.request.headers.get('Authorization')).toBe('Bearer test-token');
    update.flush({ id: 1, ...payload });
    service.deletePet(1).subscribe();
    const remove = http.expectOne(`${environment.apiUrl}/pet/1`);
    expect(remove.request.method).toBe('DELETE');
    expect(remove.request.headers.get('Authorization')).toBe('Bearer test-token');
    remove.flush({ success: true, message: 'Deleted' });
  });

});
