import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { AuthResponse } from './models';

const STORAGE_KEY = 'ramonet.auth';

// Keeps "who is logged in" and the JWT.
// sessionStorage (not localStorage) so two browser tabs can be two different users.
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private state = signal<AuthResponse | null>(this.load());

  readonly user = this.state.asReadonly();
  readonly isLoggedIn = computed(() => this.state() !== null);

  get token(): string | null {
    return this.state()?.token ?? null;
  }

  login(email: string, password: string) {
    return this.http
      .post<AuthResponse>('/api/auth/login', { email, password })
      .pipe(tap((r) => this.save(r)));
  }

  register(displayName: string, email: string, password: string) {
    return this.http
      .post<AuthResponse>('/api/auth/register', { displayName, email, password })
      .pipe(tap((r) => this.save(r)));
  }

  logout() {
    this.state.set(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
    this.router.navigateByUrl('/login');
  }

  private save(r: AuthResponse) {
    this.state.set(r);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(r));
    } catch {}
  }

  private load(): AuthResponse | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AuthResponse) : null;
    } catch {
      return null;
    }
  }
}
