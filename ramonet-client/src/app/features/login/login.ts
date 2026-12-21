import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/http-error';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <div class="container py-5" style="max-width: 440px">
      <div class="card">
        <div class="card-body p-4">
          <div class="rn-brand fs-4 mb-1">RAMONET</div>
          <p class="text-muted small mb-1">Turn Individual Browsing into Shared Intelligence</p>
          <p class="text-muted mb-4" style="font-size: 0.7rem">
            Real-Time Adaptive Multi-User Orchestration for NETworked Collaboration
          </p>

          <ul class="nav nav-pills mb-3">
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="!isRegister()" (click)="setMode(false)">Login</button>
            </li>
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="isRegister()" (click)="setMode(true)">Register</button>
            </li>
          </ul>

          @if (error()) {
            <div class="alert alert-danger py-2 small">{{ error() }}</div>
          }

          <form (ngSubmit)="submit()">
            @if (isRegister()) {
              <div class="mb-3">
                <label class="form-label" for="name">Display name</label>
                <input id="name" name="displayName" class="form-control" [(ngModel)]="displayName" />
              </div>
            }
            <div class="mb-3">
              <label class="form-label" for="email">Email</label>
              <input id="email" name="email" type="email" class="form-control" [(ngModel)]="email" />
            </div>
            <div class="mb-3">
              <label class="form-label" for="pw">Password</label>
              <input id="pw" name="password" type="password" class="form-control" [(ngModel)]="password" />
            </div>
            <button type="submit" class="btn btn-primary w-100" [disabled]="busy()">
              {{ isRegister() ? 'Create account' : 'Log in' }}
            </button>
          </form>
        </div>
      </div>
    </div>
  `,
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);

  isRegister = signal(false);
  busy = signal(false);
  error = signal('');

  displayName = '';
  email = '';
  password = '';

  setMode(register: boolean) {
    this.isRegister.set(register);
    this.error.set('');
  }

  submit() {
    this.error.set('');
    this.busy.set(true);

    const call = this.isRegister()
      ? this.auth.register(this.displayName, this.email, this.password)
      : this.auth.login(this.email, this.password);

    call.subscribe({
      next: () => this.router.navigateByUrl('/lobby'),
      error: (err) => {
        this.error.set(errorMessage(err));
        this.busy.set(false);
      },
    });
  }
}
