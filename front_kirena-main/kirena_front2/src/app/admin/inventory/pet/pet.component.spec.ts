import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { InventoryModule } from '../inventory.module';
import { AuthService } from '../../../auth/services/auth.service';
import { environment } from '../../../../environments/environment';
import { By } from '@angular/platform-browser';
import { FormGroupDirective } from '@angular/forms';
import Swal from 'sweetalert2';
import { Pet } from '../services/pet.service';
import { PetComponent } from './pet.component';

describe('PetComponent', () => {
  let http: HttpTestingController;
  let activeFixture: ComponentFixture<PetComponent> | undefined;

  beforeEach(async () => {
    activeFixture = undefined;
    await TestBed.configureTestingModule({
      imports: [InventoryModule, HttpClientTestingModule, NoopAnimationsModule],
      providers: [{ provide: AuthService, useValue: { getToken: () => 'test-token' } }]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(async () => {
    Swal.close();
    if (activeFixture) {
      activeFixture.componentInstance.visible = false;
      activeFixture.detectChanges();
      await activeFixture.whenStable();
    }
    http.verify();
  });

  const pet: Pet = { id: 8, name: 'Milo', breed: { id: 2, name: 'Siamese' }, age: 4, gender: 'Male', image: null, status: 'Available' };

  function createFixture(pets: Pet[] = [pet]): ComponentFixture<PetComponent> {
    const fixture = TestBed.createComponent(PetComponent);
    activeFixture = fixture;
    http.expectOne(`${environment.apiUrl}/pet`).flush(pets);
    fixture.detectChanges();
    return fixture;
  }

  function loadBreeds(): void {
    http.expectOne(`${environment.apiUrl}/breed`).flush([{ id: 2, name: 'Siamese' }]);
  }

  function fillForm(fixture: ComponentFixture<PetComponent>): void {
    const form = fixture.debugElement.query(By.directive(FormGroupDirective)).injector.get(FormGroupDirective).form;
    form.setValue({ name: ' Luna ', breed: 2, age: 3, gender: ' Female ', image: '', status: 'Available' });
    fixture.detectChanges();
  }

  function submit(fixture: ComponentFixture<PetComponent>): void {
    const form = (fixture.nativeElement as HTMLElement).querySelector('form')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  it('renders the complete pet list and the related breed name', () => {
    const fixture = TestBed.createComponent(PetComponent);
    activeFixture = fixture;
    http.expectOne(`${environment.apiUrl}/pet`).flush([{ id: 8, name: 'Milo', breed: { id: 2, name: 'Siamese' }, age: 4, gender: 'Male', image: null, status: 'Available' }]);
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent;
    expect(content).toContain('Milo');
    expect(content).toContain('Siamese');
    expect(fixture.componentInstance.pets.length).toBe(1);
  });

  it('exports the related breed name in CSV', async () => {
    const fixture = TestBed.createComponent(PetComponent);
    activeFixture = fixture;
    http.expectOne(`${environment.apiUrl}/pet`).flush([{ id: 8, name: 'Milo', breed: { id: 2, name: 'Siamese' }, age: 4, gender: 'Male', image: null, status: 'Available' }]);
    fixture.detectChanges();
    const createUrl = spyOn(URL, 'createObjectURL').and.returnValue('blob:csv-test');
    spyOn(HTMLAnchorElement.prototype, 'click');
    const exportButton = (fixture.nativeElement as HTMLElement).querySelector('button[label="Exportar"]') as HTMLButtonElement;
    exportButton.click();
    const csv = await (createUrl.calls.mostRecent().args[0] as Blob).text();
    expect(csv).toContain('"Siamese"');
    expect(csv).not.toContain('[object Object]');
  });

  it('shows a session error when the request is unauthorized', () => {
    const fixture = TestBed.createComponent(PetComponent);
    activeFixture = fixture;
    http.expectOne(`${environment.apiUrl}/pet`).flush({}, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Inicia sesión nuevamente.');
    expect(fixture.componentInstance.pets).toEqual([]);
  });
  it('creates a pet from the form and reloads the list', () => {
    const fixture = createFixture([]);
    ((fixture.nativeElement as HTMLElement).querySelector('button[label="Nuevo"]') as HTMLButtonElement).click();
    loadBreeds();
    fixture.detectChanges();
    fillForm(fixture);
    submit(fixture);
    submit(fixture);
    const request = http.expectOne(`${environment.apiUrl}/pet`);
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
    expect(request.request.body).toEqual({ name: 'Luna', breed: 2, age: 3, gender: 'Female', image: '', status: 'Available' });
    request.flush({ ...pet, name: 'Luna' });
    http.expectOne(`${environment.apiUrl}/pet`).flush([{ ...pet, name: 'Luna' }]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Luna');
    expect(fixture.componentInstance.visible).toBeFalse();
  });

  it('preloads the numeric breed and updates the selected pet', () => {
    const fixture = createFixture();
    ((fixture.nativeElement as HTMLElement).querySelector('[aria-label="Editar registro"]') as HTMLButtonElement).click();
    loadBreeds();
    fixture.detectChanges();
    const form = fixture.debugElement.query(By.directive(FormGroupDirective)).injector.get(FormGroupDirective).form;
    expect(form.value.breed).toBe(2);
    expect(form.value.name).toBe('Milo');
    form.patchValue({ name: 'Milo updated', status: 'Adopted' });
    submit(fixture);
    const request = http.expectOne(`${environment.apiUrl}/pet/8`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.status).toBe('Adopted');
    request.flush({ ...pet, name: 'Milo updated', status: 'Adopted' });
    http.expectOne(`${environment.apiUrl}/pet`).flush([{ ...pet, name: 'Milo updated', status: 'Adopted' }]);
  });

  it('blocks invalid and fractional ages before sending a request', () => {
    const fixture = createFixture([]);
    fixture.componentInstance.openNew();
    loadBreeds();
    fixture.detectChanges();
    submit(fixture);
    http.expectNone(request => request.method === 'POST');
    fillForm(fixture);
    const form = fixture.debugElement.query(By.directive(FormGroupDirective)).injector.get(FormGroupDirective).form;
    form.patchValue({ age: 1.5 });
    submit(fixture);
    expect(form.invalid).toBeTrue();
    http.expectNone(request => request.method === 'POST');
  });

  it('keeps the form values after an unsuccessful save', () => {
    const fixture = createFixture([]);
    fixture.componentInstance.openNew();
    loadBreeds();
    fixture.detectChanges();
    fillForm(fixture);
    submit(fixture);
    http.expectOne(`${environment.apiUrl}/pet`).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    const form = fixture.debugElement.query(By.directive(FormGroupDirective)).injector.get(FormGroupDirective).form;
    expect(form.value.name.trim()).toBe('Luna');
    expect(fixture.componentInstance.visible).toBeTrue();
    expect(fixture.componentInstance.saving).toBeFalse();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No se pudo guardar el registro.');
  });

  it('does not delete when confirmation is cancelled', async () => {
    const fixture = createFixture();
    const confirmation = fixture.componentInstance.deletePet(pet);
    Swal.clickCancel();
    await confirmation;
    http.expectNone(request => request.method === 'DELETE');
    expect(fixture.componentInstance.pets).toEqual([pet]);
    expect(fixture.componentInstance.deletingId).toBeNull();
  });

  it('deletes the confirmed pet and reloads the list', async () => {
    const fixture = createFixture();
    const confirmation = fixture.componentInstance.deletePet(pet);
    Swal.clickConfirm();
    await confirmation;
    const request = http.expectOne(`${environment.apiUrl}/pet/8`);
    expect(request.request.method).toBe('DELETE');
    request.flush({ success: true, message: 'Deleted' });
    http.expectOne(`${environment.apiUrl}/pet`).flush([]);
    fixture.detectChanges();
    expect(fixture.componentInstance.pets).toEqual([]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No se encontraron registros.');
  });

  it('moves back to an existing page after deleting the last row of a page', async () => {
    const fixture = createFixture(Array.from({ length: 11 }, (_, index) => ({ ...pet, id: index + 1 })));
    fixture.componentInstance.first = 10;
    const confirmation = fixture.componentInstance.deletePet({ ...pet, id: 11 });
    Swal.clickConfirm();
    await confirmation;
    http.expectOne(`${environment.apiUrl}/pet/11`).flush({ success: true });
    http.expectOne(`${environment.apiUrl}/pet`).flush(Array.from({ length: 10 }, (_, index) => ({ ...pet, id: index + 1 })));
    expect(fixture.componentInstance.first).toBe(0);
  });

  it('retains the row and enables actions after a failed deletion', async () => {
    const fixture = createFixture();
    const confirmation = fixture.componentInstance.deletePet(pet);
    Swal.clickConfirm();
    await confirmation;
    http.expectOne(`${environment.apiUrl}/pet/8`).flush({}, { status: 500, statusText: 'Error' });
    expect(fixture.componentInstance.pets).toEqual([pet]);
    expect(fixture.componentInstance.deletingId).toBeNull();
    expect(fixture.componentInstance.errorMessage).toContain('No se pudo eliminar el registro.');
  });

  it('blocks saving when breed loading fails', () => {
    const fixture = createFixture([]);
    fixture.componentInstance.openNew();
    http.expectOne(`${environment.apiUrl}/breed`).flush({}, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    fillForm(fixture);
    submit(fixture);
    http.expectNone(request => request.method === 'POST');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Inicia sesión nuevamente.');
  });

  it('cancels the previous breed request when the form is reopened', () => {
    const fixture = createFixture();
    fixture.componentInstance.openNew();
    const previous = http.expectOne(`${environment.apiUrl}/breed`);
    fixture.componentInstance.visible = false;
    fixture.componentInstance.openNew();
    http.expectOne(`${environment.apiUrl}/breed`).flush([{ id: 2, name: 'Siamese' }]);
    expect(previous.cancelled).toBeTrue();
    if (!previous.cancelled) {
      previous.flush({}, { status: 500, statusText: 'Error' });
    }
    expect(fixture.componentInstance.breedErrorMessage).toBe('');
    expect(fixture.componentInstance.breeds).toEqual([{ id: 2, name: 'Siamese' }]);
  });

});
