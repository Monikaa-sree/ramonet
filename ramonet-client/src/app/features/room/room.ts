import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { errorMessage } from '../../core/http-error';
import { EventDto, EventType, RoomDto } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { SAMPLE_PAGE_BLOCKS, SAMPLE_PAGE_TITLE } from '../../core/sample-data';

@Component({
  selector: 'app-room',
  imports: [FormsModule, DatePipe],
  template: `
    <div class="container-fluid py-3">
      @if (error()) {
        <div class="alert alert-danger py-2 small">{{ error() }}</div>
      }

      <div class="d-flex align-items-center mb-3">
        <h1 class="h5 mb-0 me-3">{{ room()?.name }}</h1>
        <span class="badge" [class]="connected() ? 'text-bg-success' : 'text-bg-warning'">
          {{ connected() ? 'Live' : 'Connecting...' }}
        </span>
      </div>

      <div class="row g-3">
        <!-- Reader (still sample text until the page reader is built) -->
        <div class="col-lg-5">
          <div class="card h-100">
            <div class="card-header fw-semibold">{{ pageTitle }}</div>
            <div class="card-body">
              <p class="text-muted small">Click a paragraph to highlight it for everyone in the room.</p>
              @for (block of blocks; track block.index) {
                <p class="block p-2 rounded" [class.highlighted]="highlighted().has(block.index)" (click)="highlight(block.index, block.text)">
                  {{ block.text }}
                </p>
              }
            </div>
          </div>
        </div>

        <!-- Live activity -->
        <div class="col-lg-4">
          <div class="card h-100">
            <div class="card-header fw-semibold">Activity</div>
            <div class="card-body feed">
              @for (e of events(); track e.id) {
                <div class="mb-2">
                  <span class="badge" [class]="badgeClass(e.type)">{{ e.type }}</span>
                  <small class="text-muted ms-1">{{ e.userName }} · {{ e.createdAtUtc | date: 'shortTime' }}</small>
                  <div>{{ e.text }}</div>
                </div>
              }
              @if (events().length === 0) {
                <p class="text-muted">No activity yet.</p>
              }
            </div>
            <div class="card-footer">
              <div class="input-group">
                <select class="form-select flex-grow-0" style="width: 130px" [(ngModel)]="messageType" name="messageType">
                  <option value="Message">Message</option>
                  <option value="Observation">Observation</option>
                  <option value="Question">Question</option>
                  <option value="Decision">Decision</option>
                </select>
                <input class="form-control" placeholder="Type here..." [(ngModel)]="messageText" name="messageText" (keyup.enter)="send()" />
                <button class="btn btn-primary" type="button" (click)="send()">Send</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Room info -->
        <div class="col-lg-3">
          <div class="card mb-3">
            <div class="card-header fw-semibold">Room</div>
            <ul class="list-group list-group-flush small">
              <li class="list-group-item">Join code: <strong class="fs-5">{{ room()?.joinCode }}</strong></li>
              <li class="list-group-item">Members: {{ room()?.memberCount }}</li>
              <li class="list-group-item">Your role: {{ room()?.role }}</li>
            </ul>
          </div>
          <div class="alert alert-secondary small">
            Tasks and the Smart Join briefing come next.
          </div>
        </div>
      </div>
    </div>
  `,
  styles: `
    .block { cursor: pointer; }
    .block:hover { background: #f1f3f5; }
    .block.highlighted { background: #fff3bf; }
    .feed { max-height: 60vh; overflow-y: auto; }
  `,
})
export class Room {
  private api = inject(ApiService);
  private realtime = inject(RealtimeService);
  private router = inject(Router);
  private roomId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  pageTitle = SAMPLE_PAGE_TITLE;
  blocks = SAMPLE_PAGE_BLOCKS;

  room = signal<RoomDto | null>(null);
  events = signal<EventDto[]>([]);
  connected = signal(false);
  error = signal('');

  // Which paragraphs are highlighted = derived from Highlight events.
  highlighted = computed(
    () =>
      new Set(
        this.events()
          .filter((e) => e.type === 'Highlight' && e.blockIndex !== null)
          .map((e) => e.blockIndex as number),
      ),
  );

  messageType: EventType = 'Message';
  messageText = '';

  constructor() {
    inject(DestroyRef).onDestroy(() => this.realtime.close());
    this.start();
  }

  private async start() {
    // 1. Who am I in this room?
    this.api.room(this.roomId).subscribe({
      next: (r) => this.room.set(r),
      error: () => this.router.navigateByUrl('/lobby'), // not a member / no such room
    });

    try {
      // 2. Connect and join the live group FIRST, so nothing is missed...
      await this.realtime.open(this.roomId, {
        onEvent: (e) => this.merge([e]),
        onReconnected: () => this.loadMissed(),
        onStateChange: (c) => this.connected.set(c),
      });
    } catch {
      this.error.set('Live connection failed. Is the API running?');
    }

    // 3. ...then load history. Merging by id removes any duplicates.
    this.loadMissed();
  }

  private loadMissed() {
    const last = this.events().at(-1)?.id ?? 0;
    this.api.events(this.roomId, last).subscribe({
      next: (list) => this.merge(list),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  // Adds events, drops duplicates (same id), keeps them sorted by id.
  private merge(incoming: EventDto[]) {
    this.events.update((current) => {
      const byId = new Map(current.map((e) => [e.id, e]));
      for (const e of incoming) byId.set(e.id, e);
      return [...byId.values()].sort((a, b) => a.id - b.id);
    });
  }

  send() {
    const text = this.messageText.trim();
    if (!text) return;
    this.post({ type: this.messageType, text });
    this.messageText = '';
  }

  highlight(index: number, text: string) {
    if (this.highlighted().has(index)) return;
    this.post({ type: 'Highlight', text, blockIndex: index });
  }

  private post(body: { type: EventType; text: string; blockIndex?: number }) {
    this.api.addEvent(this.roomId, body).subscribe({
      next: (e) => this.merge([e]), // show it at once; the live copy is a harmless duplicate
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  badgeClass(type: EventType) {
    switch (type) {
      case 'Decision': return 'text-bg-success';
      case 'Highlight': return 'text-bg-warning';
      case 'Question': return 'text-bg-danger';
      case 'Observation': return 'text-bg-info';
      case 'TaskAdded':
      case 'TaskCompleted': return 'text-bg-primary';
      default: return 'text-bg-secondary';
    }
  }
}
