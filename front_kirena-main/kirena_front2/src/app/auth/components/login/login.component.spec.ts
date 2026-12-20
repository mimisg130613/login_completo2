import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { PrimengModule } from '../../../primeng/primeng.module';

import { LoginComponent } from './login.component';
import { AuthService } from '../../services/auth.service';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    authServiceSpy = jasmine.createSpyObj('AuthService', [
      'login',
      'setToken',
      'forgotPassword',
      'requestPasswordResetCode',
      'resetPasswordWithCode'
    ]);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      declarations: [LoginComponent],
      imports: [FormsModule, ReactiveFormsModule, PrimengModule, NoopAnimationsModule],
      providers: [
        { provide: AuthService, useValue: authServiceSpy },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start with an invalid form', () => {
    expect(component.loginForm.valid).toBeFalse();
  });

  it('should validate email and password inputs', () => {
    component.loginForm.controls.email.setValue('invalid-email');
    component.loginForm.controls.password.setValue('secret123');
    expect(component.loginForm.valid).toBeFalse();

    component.loginForm.controls.email.setValue('admin@mail.com');
    expect(component.loginForm.valid).toBeTrue();
  });

  it('should call authService.login when form is valid', () => {
    authServiceSpy.login.and.returnValue(of({ access_token: 'mock-token' }));

    component.loginForm.controls.email.setValue('admin@mail.com');
    component.loginForm.controls.password.setValue('secret123');

    component.login();

    expect(authServiceSpy.login).toHaveBeenCalledWith({
      email: 'admin@mail.com',
      password: 'secret123'
    });
  });
  it('stores the returned access token and opens the admin area', () => {
    authServiceSpy.login.and.returnValue(of({ access_token: 'mock-token' }));
    component.loginForm.setValue({ email: 'admin@mail.com', password: 'secret123' });
    component.login();
    expect(authServiceSpy.setToken).toHaveBeenCalledWith('mock-token');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/admin']);
  });

  it('shows an error when credentials are rejected', () => {
    authServiceSpy.login.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    component.loginForm.setValue({ email: 'admin@mail.com', password: 'secret123' });
    component.login();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent)
      .toContain('Correo o contraseña incorrectos.');
    expect(authServiceSpy.setToken).not.toHaveBeenCalled();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

});
