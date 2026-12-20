import { Component, OnInit, inject } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { AuthResponse, AuthService, LoginCredentials } from '../../services/auth.service';
import { Router } from '@angular/router';
import { LayoutService } from '../../../admin/layout/service/app.layout.service';
import { HttpErrorResponse } from '@angular/common/http';

const REMEMBERED_CREDENTIALS_KEY = 'kirena_remembered_credentials';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent implements OnInit {
  public layoutService = inject(LayoutService);
  private readonly authService = inject(AuthService);
  private router = inject(Router);

  errorMessage = '';
  submitting = false;
  rememberMe = false;

  forgotVisible = false;
  forgotStep: 'request' | 'verify' = 'request';
  forgotSubmitting = false;
  forgotErrorMessage = '';
  forgotSuccessMessage = '';
  forgotPreviewUrl = '';
  forgotSentEmail = '';
  forgotCompleted = false;

  readonly loginForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });

  readonly requestCodeForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    })
  });

  readonly forgotForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^\d{6}$/)]
    }),
    newPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6), Validators.maxLength(25)]
    }),
    confirmPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)]
    })
  });

  ngOnInit(): void {
    this.restoreRememberedCredentials();
  }

  login(): void {
    this.errorMessage = '';
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.errorMessage = 'Ingresa un correo electrónico y una contraseña válidos.';
      return;
    }

    if (this.submitting) {
      return;
    }

    const rawCredentials = this.loginForm.getRawValue();
    const credentials: LoginCredentials = {
      email: rawCredentials.email.trim(),
      password: rawCredentials.password
    };
    this.submitting = true;

    this.authService.login(credentials).subscribe({
      next: (res) => {
        this.submitting = false;
        const token = this.extractToken(res);
        if (token) {
          this.persistRememberedCredentials(credentials);
          this.authService.setToken(token);
          this.router.navigate(['/admin']);
        } else {
          const serverDetail = this.extractServerMessage(res);
          this.errorMessage = serverDetail
            ? `Respuesta del servidor: ${serverDetail}`
            : `El servidor respondió sin un token de acceso: ${JSON.stringify(res)}`;
        }
      },
      error: (error: HttpErrorResponse) => {
        this.submitting = false;
        if (error.status === 401) {
          this.errorMessage = this.extractHttpErrorMessage(error) ?? 'Correo o contraseña incorrectos.';
        } else if (error.status === 0) {
          this.errorMessage = 'No se pudo conectar con el servidor en http://127.0.0.1:3000. Verifica que el backend NestJS esté encendido.';
        } else {
          this.errorMessage = this.extractHttpErrorMessage(error) ?? 'No se pudo iniciar sesión. Inténtalo de nuevo.';
        }
      }
    });
  }

  onRememberChange(checked: boolean): void {
    this.rememberMe = checked;
    if (!checked) {
      this.clearRememberedCredentials();
    }
  }

  openForgotPassword(): void {
    const prefilledEmail = this.loginForm.controls.email.value.trim();
    this.forgotStep = 'request';
    this.forgotErrorMessage = '';
    this.forgotSuccessMessage = '';
    this.forgotPreviewUrl = '';
    this.forgotSentEmail = '';
    this.forgotCompleted = false;
    this.requestCodeForm.reset({
      email: prefilledEmail
    });
    this.forgotForm.reset({
      email: prefilledEmail,
      code: '',
      newPassword: '',
      confirmPassword: ''
    });
    this.forgotVisible = true;
  }

  requestResetCode(): void {
    this.forgotErrorMessage = '';
    this.forgotSuccessMessage = '';
    this.forgotPreviewUrl = '';
    this.forgotCompleted = false;

    if (this.requestCodeForm.invalid) {
      this.requestCodeForm.markAllAsTouched();
      this.forgotErrorMessage = 'Ingresa un correo electrónico válido para enviarte el código.';
      return;
    }

    if (this.forgotSubmitting) {
      return;
    }

    const email = this.requestCodeForm.controls.email.value.trim();
    this.forgotSubmitting = true;

    this.authService.requestPasswordResetCode(email).subscribe({
      next: (res) => {
        this.forgotSubmitting = false;
        this.forgotSentEmail = res.email ?? email;
        this.forgotPreviewUrl = res.previewUrl ?? '';
        this.forgotForm.patchValue({
          email: this.forgotSentEmail,
          code: '',
          newPassword: '',
          confirmPassword: ''
        });
        this.forgotStep = 'verify';
        this.forgotSuccessMessage =
          res.message ?? `Enviamos un código de un solo uso a ${this.forgotSentEmail}.`;
      },
      error: (error: HttpErrorResponse) => {
        this.forgotSubmitting = false;
        if (error.status === 0) {
          this.forgotErrorMessage =
            'No se pudo conectar con el servidor en http://127.0.0.1:3000. Verifica que el backend NestJS esté encendido.';
        } else {
          this.forgotErrorMessage =
            this.extractHttpErrorMessage(error) ?? 'No se pudo enviar el código de verificación.';
        }
      }
    });
  }

  goToVerifyStepManually(): void {
    const email = this.requestCodeForm.controls.email.value.trim();
    this.forgotErrorMessage = '';
    this.forgotSuccessMessage = '';
    this.forgotSentEmail = email;
    this.forgotForm.patchValue({ email });
    this.forgotStep = 'verify';
  }

  backToRequestStep(): void {
    this.forgotStep = 'request';
    this.forgotErrorMessage = '';
    this.forgotSuccessMessage = '';
    this.forgotPreviewUrl = '';
    this.forgotCompleted = false;
  }

  submitForgotPassword(): void {
    this.forgotErrorMessage = '';
    this.forgotSuccessMessage = '';
    this.forgotCompleted = false;

    if (this.forgotForm.invalid) {
      this.forgotForm.markAllAsTouched();
      this.forgotErrorMessage = 'Completa el código de 6 dígitos y una nueva contraseña (mínimo 6 caracteres).';
      return;
    }

    const raw = this.forgotForm.getRawValue();
    if (raw.newPassword !== raw.confirmPassword) {
      this.forgotErrorMessage = 'Las contraseñas no coinciden.';
      return;
    }

    if (this.forgotSubmitting) {
      return;
    }

    this.forgotSubmitting = true;
    this.authService
      .resetPasswordWithCode({
        email: raw.email.trim(),
        code: raw.code.trim(),
        newPassword: raw.newPassword
      })
      .subscribe({
        next: (res) => {
          this.forgotSubmitting = false;
          this.forgotCompleted = true;
          this.forgotPreviewUrl = '';
          const msg = this.extractServerMessage(res);
          this.forgotSuccessMessage = msg ?? 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.';
          this.loginForm.patchValue({
            email: raw.email.trim(),
            password: raw.newPassword
          });
        },
        error: (error: HttpErrorResponse) => {
          this.forgotSubmitting = false;
          if (error.status === 0) {
            this.forgotErrorMessage = 'No se pudo conectar con el servidor en http://127.0.0.1:3000.';
          } else {
            this.forgotErrorMessage =
              this.extractHttpErrorMessage(error) ?? 'No se pudo restablecer la contraseña.';
          }
        }
      });
  }

  goToRegister(): void {
    this.router.navigate(['/auth/register']);
  }

  private restoreRememberedCredentials(): void {
    try {
      if (typeof localStorage === 'undefined') {
        return;
      }
      const raw = localStorage.getItem(REMEMBERED_CREDENTIALS_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as Partial<LoginCredentials>;
      if (typeof parsed.email === 'string' && typeof parsed.password === 'string') {
        this.loginForm.patchValue({
          email: parsed.email,
          password: parsed.password
        });
        this.rememberMe = true;
      }
    } catch {
      this.clearRememberedCredentials();
    }
  }

  private persistRememberedCredentials(credentials: LoginCredentials): void {
    try {
      if (typeof localStorage === 'undefined') {
        return;
      }
      if (this.rememberMe) {
        localStorage.setItem(REMEMBERED_CREDENTIALS_KEY, JSON.stringify(credentials));
      } else {
        localStorage.removeItem(REMEMBERED_CREDENTIALS_KEY);
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  private clearRememberedCredentials(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(REMEMBERED_CREDENTIALS_KEY);
      }
    } catch {
      // Ignore storage failures
    }
  }

  private extractToken(res: AuthResponse | string | null | undefined): string | null {
    if (typeof res === 'string' && res.trim().length > 0) {
      return res;
    }
    if (!res || typeof res !== 'object') {
      return null;
    }
    const nested = res['data'] as Record<string, unknown> | undefined;
    const candidate =
      res.access_token ??
      res['token'] ??
      res['accessToken'] ??
      res['jwt'] ??
      res['auth_token'] ??
      res['id_token'] ??
      nested?.['access_token'] ??
      nested?.['token'] ??
      nested?.['accessToken'] ??
      nested?.['jwt'];
    return typeof candidate === 'string' && candidate.trim().length > 0 ? candidate : null;
  }

  private extractServerMessage(res: AuthResponse | string | null | undefined): string | null {
    if (!res || typeof res !== 'object') {
      return null;
    }
    const msg = res['message'] ?? res['error'] ?? res['msg'];
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg;
    }
    if (Array.isArray(msg) && msg.length > 0) {
      return msg.join(', ');
    }
    return null;
  }

  private extractHttpErrorMessage(error: HttpErrorResponse): string | null {
    if (typeof error.error === 'string' && error.error.trim().length > 0) {
      return error.error;
    }
    const msg = error.error?.message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg;
    }
    if (Array.isArray(msg) && msg.length > 0) {
      return msg.join(', ');
    }
    return null;
  }

  // Slide alias for funIngresar()
  funIngresar(): void {
    this.login();
  }
}
