import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SAMPLE_ROOMS } from '../../core/sample-data';

@Component({
  selector: 'app-lobby',
  imports: [FormsModule],
  template: `
    <div class="container py-4" style="max-width: 860px">
      <div class="alert alert-warning small">Sample data: not connected to the API yet.</div>

      <div class="row g-4">
        <div class="col-md-7">
          <h2 class="h5 mb-3">Your rooms</h2>
          <div class="list-group">
            @for (room of rooms; track room.id) {
              <button type="button" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center" (click)="open(room.id)">
                <span>
                  <strong>{{ room.name }}</strong><br />
                  <small class="text-muted">Code {{ room.joinCode }} · {{ room.members }} members</small>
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
                <input class="form-control" placeholder="Room name" [(ngModel)]="newRoomName" name="newRoomName" />
                <button class="btn btn-primary" type="button" (click)="create()">Create</button>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-body">
              <h2 class="h6">Join with a code</h2>
              <div class="input-group">
                <input class="form-control text-uppercase" placeholder="6-letter code" maxlength="6" [(ngModel)]="joinCode" name="joinCode" />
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
  rooms = SAMPLE_ROOMS;
  newRoomName = '';
  joinCode = '';

  constructor(private router: Router) {}

  open(id: number) {
    this.router.navigate(['/room', id]);
  }

  create() {
    // Milestone 5 will create the room through the API.
    this.router.navigate(['/room', 1]);
  }

  join() {
    // Milestone 5 will send the code to the API.
    this.router.navigate(['/room', 1]);
  }
}
