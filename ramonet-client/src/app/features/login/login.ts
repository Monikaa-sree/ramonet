import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <div class="container py-5" style="max-width: 440px">
      <div class="alert alert-warning small">
        Sample screen: not connected to the API yet. Any values will let you in.
      </div>

      <div class="card shadow-sm">
        <div class="card-body p-4">
          <h1 class="h4 mb-1">RAMONET</h1>
          <p class="text-muted small mb-4">Turn Individual Browsing into Shared Intelligence</p>

          <ul class="nav nav-pills mb-3">
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="!isRegister()" (click)="isRegister.set(false)">Login</button>
            </li>
            <li class="nav-item">
              <button type="button" class="nav-link" [class.active]="isRegister()" (click)="isRegister.set(true)">Register</button>
            </li>
          </ul>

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
            <button type="submit" class="btn btn-primary w-100">
              {{ isRegister() ? 'Create account' : 'Log in' }}
            </button>
          </form>
        </div>
      </div>
    </div>
  `,
})
export class Login {
  isRegister = signal(false);
  displayName = '';
  email = '';
  password = '';

  constructor(private router: Router) {}

  submit() {
    // Milestone 5 will call the real API here.
    this.router.navigateByUrl('/lobby');
  }
}
