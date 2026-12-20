import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface ForgotPasswordPayload {
  email: string;
  code?: string;
  newPassword?: string;
}

export interface RequestResetCodeResponse {
  ok?: boolean;
  email?: string;
  deliveryMode?: 'smtp' | 'ethereal' | 'console' | string;
  previewUrl?: string;
  expiresInMinutes?: number;
  message?: string;
}

export interface ResetPasswordWithCodePayload {
  email: string;
  code: string;
  newPassword: string;
}

export interface AuthResponse {
  access_token?: string;
  token?: string;
  message?: string;
  [key: string]: unknown;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly baseUrl = environment.apiUrl;
  private readonly http = inject(HttpClient);

  setToken(token: string): void {
    sessionStorage.setItem('access_token', token);
  }

  getToken(): string | null {
    return sessionStorage.getItem('access_token');
  }

  clearToken(): void {
    sessionStorage.removeItem('access_token');
  }

  login(credentials: LoginCredentials): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/auth/login`, credentials);
  }

  // English alias for slide method 'loginConNest'
  loginWithNest(credentials: LoginCredentials): Observable<AuthResponse> {
    return this.login(credentials);
  }

  register(userData: RegisterPayload | unknown): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/auth/register`, userData);
  }

  // English alias for slide method 'registroConNest'
  registerWithNest(userData: unknown): Observable<AuthResponse> {
    return this.register(userData);
  }

  requestPasswordResetCode(email: string): Observable<RequestResetCodeResponse> {
    return this.http.post<RequestResetCodeResponse>(`${this.baseUrl}/auth/forgot-password/request-code`, {
      email: email.trim()
    });
  }

  resetPasswordWithCode(payload: ResetPasswordWithCodePayload): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/auth/forgot-password/reset`, {
      email: payload.email.trim(),
      code: payload.code.trim(),
      newPassword: payload.newPassword
    });
  }

  forgotPassword(payload: ForgotPasswordPayload): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/auth/forgot-password`, payload).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 404) {
          return this.http.patch<AuthResponse>(`${this.baseUrl}/auth/reset-password`, payload);
        }
        return throwError(() => error);
      })
    );
  }
}
