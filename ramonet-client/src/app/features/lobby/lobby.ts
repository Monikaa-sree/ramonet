import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/http-error';
import { RoomDto } from '../../core/models';

@Component({
  selector: 'app-lobby',
  imports: [FormsModule],
  template: `
    <div class="container py-4 rn-page">
      @if (error()) {
        <div class="alert alert-danger py-2 small">{{ error() }}</div>
      }

      <div class="mb-4">
        <h1 class="rn-title mb-1">Welcome back, {{ firstName() }}</h1>
        <p class="rn-sub mb-0">Here's what's happening in your rooms today.</p>
      </div>

      <div class="row g-3 mb-4">
        <div class="col-md-4">
          <div class="card stat-card">
            <div class="stat-label">Your rooms</div>
            <div class="stat-value">{{ rooms().length }}</div>
            <div class="stat-bar"></div>
          </div>
        </div>
        <div class="col-md-4">
          <div class="card stat-card">
            <div class="stat-label">Rooms you own</div>
            <div class="stat-value">{{ ownedCount() }}</div>
            <div class="stat-bar"></div>
          </div>
        </div>
        <div class="col-md-4">
          <div class="card stat-card">
            <div class="stat-label">Members across your rooms</div>
            <div class="stat-value">{{ memberTotal() }}</div>
            <div class="stat-bar"></div>
          </div>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-8">
          <div class="card">
            <div class="card-header fw-semibold">Your rooms</div>

            @if (loading()) {
              <div class="rn-empty">Loading your rooms...</div>
            } @else if (rooms().length === 0) {
              <div class="rn-empty">
                <div class="mb-1">No rooms yet.</div>
                <small>Create one on the right, or join a friend's room with a code.</small>
              </div>
            } @else {
              <div class="list-group list-group-flush">
                @for (room of rooms(); track room.id) {
                  <button type="button" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-3" (click)="open(room.id)">
                    <span>
                      <strong class="d-block">{{ room.name }}</strong>
                      <small class="text-muted">Code {{ room.joinCode }} · {{ room.memberCount }} member{{ room.memberCount === 1 ? '' : 's' }}</small>
                    </span>
                    <span class="d-flex align-items-center gap-2">
                      <span class="badge" [class]="room.role === 'Owner' ? 'text-bg-danger' : 'text-bg-secondary'">{{ room.role }}</span>
                      <span class="text-muted">&rsaquo;</span>
                    </span>
                  </button>
                }
              </div>
            }
          </div>
        </div>

        <div class="col-lg-4">
          <div class="card mb-3">
            <div class="card-body">
              <h2 class="h6 mb-3">Create a room</h2>
              <div class="input-group">
                <input class="form-control" placeholder="Room name" [(ngModel)]="newRoomName" name="newRoomName" (keyup.enter)="create()" />
                <button class="btn btn-primary" type="button" (click)="create()">Create</button>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-body">
              <h2 class="h6 mb-3">Join with a code</h2>
              <div class="input-group">
                <input class="form-control text-uppercase" placeholder="6-character code" maxlength="6" [(ngModel)]="joinCode" name="joinCode" (keyup.enter)="join()" />
                <button class="btn btn-outline-primary" type="button" (click)="join()">Join</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class Lobby {
  private api = inject(ApiService);
  private router = inject(Router);
  private auth = inject(AuthService);

  rooms = signal<RoomDto[]>([]);
  loading = signal(true);
  error = signal('');

  // Real numbers from the rooms list (nothing made up).
  firstName = computed(() => (this.auth.user()?.displayName ?? '').split(' ')[0]);
  ownedCount = computed(() => this.rooms().filter((r) => r.role === 'Owner').length);
  memberTotal = computed(() => this.rooms().reduce((n, r) => n + r.memberCount, 0));

  newRoomName = '';
  joinCode = '';

  constructor() {
    this.api.rooms().subscribe({
      next: (list) => {
        this.rooms.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  open(id: number) {
    this.router.navigate(['/room', id]);
  }

  create() {
    const name = this.newRoomName.trim();
    if (!name) return;
    this.error.set('');
    this.api.createRoom(name).subscribe({
      next: (room) => this.open(room.id),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  join() {
    const code = this.joinCode.trim();
    if (code.length !== 6) {
      this.error.set('A room code has exactly 6 characters.');
      return;
    }
    this.error.set('');
    this.api.joinRoom(code).subscribe({
      next: (room) => this.open(room.id),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }
}
