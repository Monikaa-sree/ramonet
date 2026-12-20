import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { errorMessage } from '../../core/http-error';
import { RoomDto } from '../../core/models';

@Component({
  selector: 'app-lobby',
  imports: [FormsModule],
  template: `
    <div class="container py-4" style="max-width: 860px">
      @if (error()) {
        <div class="alert alert-danger py-2 small">{{ error() }}</div>
      }

      <div class="row g-4">
        <div class="col-md-7">
          <h2 class="h5 mb-3">Your rooms</h2>

          @if (rooms().length === 0) {
            <p class="text-muted">You are not in any room yet. Create one or join with a code.</p>
          }

          <div class="list-group">
            @for (room of rooms(); track room.id) {
              <button type="button" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center" (click)="open(room.id)">
                <span>
                  <strong>{{ room.name }}</strong><br />
                  <small class="text-muted">Code {{ room.joinCode }} · {{ room.memberCount }} member{{ room.memberCount === 1 ? '' : 's' }}</small>
                </span>
                <span class="badge text-bg-secondary">{{ room.role }}</span>
              </button>
            }
          </div>
        </div>

        <div class="col-md-5">
          <div class="card mb-3">
            <div class="card-body">
              <h2 class="h6">Create a room</h2>
              <div class="input-group">
                <input class="form-control" placeholder="Room name" [(ngModel)]="newRoomName" name="newRoomName" (keyup.enter)="create()" />
                <button class="btn btn-primary" type="button" (click)="create()">Create</button>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-body">
              <h2 class="h6">Join with a code</h2>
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

  rooms = signal<RoomDto[]>([]);
  error = signal('');

  newRoomName = '';
  joinCode = '';

  constructor() {
    this.api.rooms().subscribe({
      next: (list) => this.rooms.set(list),
      error: (err) => this.error.set(errorMessage(err)),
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
