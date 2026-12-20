import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthResponse, AuthService } from '../../services/auth.service';
import { LayoutService } from '../../../admin/layout/service/app.layout.service';

@Component({
  selector: 'app-register',
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss'
})
export class RegisterComponent {
  public layoutService = inject(LayoutService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  errorMessage = '';
  successMessage = '';
  submitting = false;

  readonly registerForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/)]
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)]
    })
  });

  register(): void {
    this.errorMessage = '';
    this.successMessage = '';
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.errorMessage = 'Completa todos los campos (contraseña mínima de 6 caracteres).';
      return;
    }

    if (this.submitting) {
      return;
    }

    const raw = this.registerForm.getRawValue();
    const payload = {
      name: raw.name.trim(),
      email: raw.email.trim(),
      password: raw.password
    };

    this.submitting = true;
    this.authService.register(payload).subscribe({
      next: (res: AuthResponse) => {
        this.submitting = false;
        const token = typeof res?.access_token === 'string' ? res.access_token : null;
        if (token) {
          this.authService.setToken(token);
          this.successMessage = '¡Cuenta creada en Kirena! Ingresando al panel...';
          setTimeout(() => this.router.navigate(['/admin']), 1000);
        } else {
          this.successMessage = '¡Cuenta guardada en la base de datos! Redirigiendo al inicio de sesión...';
          setTimeout(() => this.router.navigate(['/auth/login']), 1200);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.submitting = false;
        const msg = error.error?.message;
        if (typeof msg === 'string' && msg.trim().length > 0) {
          this.errorMessage = msg;
        } else if (Array.isArray(msg) && msg.length > 0) {
          this.errorMessage = msg.join(', ');
        } else if (error.status === 0) {
          this.errorMessage = 'No se pudo conectar con el servidor en http://127.0.0.1:3000.';
        } else {
          this.errorMessage = 'No se pudo crear la cuenta. Inténtalo nuevamente.';
        }
      }
    });
  }

  goToLogin(): void {
    this.router.navigate(['/auth/login']);
  }
}
