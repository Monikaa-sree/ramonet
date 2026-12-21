import { DatePipe } from '@angular/common';
import { Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { errorMessage } from '../../core/http-error';
import { EventDto, EventType, PageBlockDto, PageDto, RoomDto, SmartJoinDto, TaskDto } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { ScreenShareService } from '../../core/screen-share.service';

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
        @if (!screen.sharing()) {
          <button class="btn btn-sm btn-outline-secondary ms-auto" type="button"
                  [disabled]="screen.presenter() !== null" (click)="screen.start()">
            Share my screen
          </button>
        }
      </div>

      @if (screen.error()) {
        <div class="alert alert-warning py-2 small">{{ screen.error() }}</div>
      }

      <!-- Screen share: the video goes straight between browsers (WebRTC) -->
      @if (screen.presenter(); as pr) {
        <div class="card mb-3">
          <div class="card-header d-flex justify-content-between align-items-center">
            <span class="fw-semibold">Screen share: {{ pr.name }}{{ screen.sharing() ? ' (you)' : '' }}</span>
            @if (screen.sharing()) {
              <button class="btn btn-sm btn-danger" type="button" (click)="screen.stop()">Stop sharing</button>
            }
          </div>
          <div class="card-body p-2 text-center">
            @if (screen.sharing()) {
              <div class="text-muted py-3">You are sharing your screen. Everyone in the room can watch it live.</div>
            } @else {
              <video #remoteVideo class="w-100 rounded bg-dark screen-video" autoplay playsinline muted></video>
              @if (!screen.remoteStream()) {
                <div class="text-muted small mt-1">Connecting to the screen share...</div>
              }
            }
          </div>
        </div>
      }

      <div class="row g-3">
        <!-- Shared reader: everyone in the room sees the same page -->
        <div class="col-lg-5">
          <div class="card h-100">
            <div class="card-header">
              <div class="fw-semibold">{{ page()?.title ?? 'No page open yet' }}</div>
              @if (page(); as p) {
                <a class="small" [href]="p.url" target="_blank" rel="noopener noreferrer">Open original site</a>
              }
            </div>
            <div class="card-body reader">
              <div class="input-group input-group-sm mb-2">
                <input class="form-control" placeholder="Paste a page address (https://...)" [(ngModel)]="urlInput" name="urlInput" (keyup.enter)="loadPage()" />
                <button class="btn btn-primary" type="button" [disabled]="loadingPage()" (click)="loadPage()">
                  {{ loadingPage() ? 'Loading...' : 'Load page' }}
                </button>
                <button class="btn btn-outline-primary" type="button" [disabled]="loadingPage()" (click)="shareLink()">Share link</button>
              </div>
              <p class="text-muted small">
                Everyone in the room sees the page you load. Click a paragraph to highlight it for everyone.
                <strong>Load page</strong> reads Wikipedia and Microsoft Learn pages inside RAMONET.
                <strong>Share link</strong> works for any other public site (Flipkart, YouTube, ...).
              </p>

              @if (page(); as p) {
                @if (p.blocks.length === 0) {
                  <div class="alert alert-info small mb-0">
                    <div class="fw-semibold">{{ p.title }}</div>
                    <div class="text-break mb-2">{{ p.url }}</div>
                    This site is shared as a link. Open it in your own tab:
                    <a class="btn btn-sm btn-primary ms-1" [href]="p.url" target="_blank" rel="noopener noreferrer">Open link</a>
                  </div>
                }
                @for (b of p.blocks; track b.index) {
                  <div class="block p-2 rounded" [class.highlighted]="highlighted().has(b.index)" [attr.data-block-id]="b.index" (click)="highlight(b)">
                    @if (b.tag === 'pre') {
                      <pre class="mb-0 small">{{ b.text }}</pre>
                    } @else {
                      <div [class]="blockClass(b.tag)">{{ b.text }}</div>
                    }
                  </div>
                }
              } @else {
                <p class="text-muted">No page yet. Paste an address above and press Load page.</p>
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

          <!-- Tasks -->
          <div class="card mb-3">
            <div class="card-header fw-semibold">Tasks</div>
            <ul class="list-group list-group-flush">
              @for (t of tasks(); track t.id) {
                <li class="list-group-item d-flex align-items-start">
                  <input class="form-check-input mt-1 me-2" type="checkbox" [checked]="t.isDone" (change)="toggleTask(t)" />
                  <div class="small" [class.text-decoration-line-through]="t.isDone" [class.text-muted]="t.isDone">
                    {{ t.title }}
                    <div class="text-muted">added by {{ t.createdByName }}</div>
                  </div>
                </li>
              }
              @if (tasks().length === 0) {
                <li class="list-group-item text-muted small">No tasks yet.</li>
              }
            </ul>
            <div class="card-footer">
              <div class="input-group input-group-sm">
                <input class="form-control" placeholder="New task..." [(ngModel)]="taskTitle" name="taskTitle" (keyup.enter)="addTask()" />
                <button class="btn btn-outline-primary" type="button" (click)="addTask()">Add</button>
              </div>
            </div>
          </div>

          <!-- Smart Join briefing (rule-based, not AI) -->
          <div class="card border-primary">
            <div class="card-header fw-semibold d-flex justify-content-between align-items-center">
              Smart Join briefing
              <button class="btn btn-sm btn-outline-primary" type="button" (click)="loadBrief()">Refresh</button>
            </div>
            <div class="card-body small">
              @if (brief(); as b) {
                <p class="fw-semibold mb-2">{{ b.headline }}</p>

                @if (b.pages.length > 0) {
                  <div class="text-uppercase text-muted fw-semibold">Pages and highlights</div>
                  @for (p of b.pages; track $index) {
                    <div class="mb-1">{{ p.title }}</div>
                    <ul class="ps-3">
                      @for (h of p.highlights; track $index) { <li>{{ h }}</li> }
                    </ul>
                  }
                }
                @if (b.decisions.length > 0) {
                  <div class="text-uppercase text-muted fw-semibold">Decisions</div>
                  <ul class="ps-3">
                    @for (d of b.decisions; track $index) { <li>{{ d.text }} <span class="text-muted">- {{ d.userName }}</span></li> }
                  </ul>
                }
                @if (b.discussion.length > 0) {
                  <div class="text-uppercase text-muted fw-semibold">Key discussion</div>
                  <ul class="ps-3">
                    @for (d of b.discussion; track $index) { <li>{{ d.text }} <span class="text-muted">- {{ d.userName }}</span></li> }
                  </ul>
                }
                @if (b.openQuestions.length > 0) {
                  <div class="text-uppercase text-muted fw-semibold">Open questions</div>
                  <ul class="ps-3">
                    @for (q of b.openQuestions; track $index) { <li>{{ q.text }} <span class="text-muted">- {{ q.userName }}</span></li> }
                  </ul>
                }
                @if (b.pendingTasks.length > 0) {
                  <div class="text-uppercase text-muted fw-semibold">Pending tasks</div>
                  <ul class="ps-3 mb-0">
                    @for (t of b.pendingTasks; track $index) { <li>{{ t }}</li> }
                  </ul>
                }
                <div class="text-muted mt-2">Rule-based summary up to event #{{ b.cutoffEventId }}.</div>
              } @else {
                <span class="text-muted">Loading briefing...</span>
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: `
    .block { cursor: pointer; }
    .block { transition: background-color 0.15s; }
    .block:hover { background: rgba(212, 20, 58, 0.1); }
    .block.highlighted { background: rgba(255, 193, 7, 0.2); box-shadow: inset 3px 0 0 #ffc107; }
    .block pre { background: rgba(0, 0, 0, 0.35); padding: 0.5rem; border-radius: 8px; white-space: pre-wrap; }
    .feed { max-height: 60vh; overflow-y: auto; }
    .reader { max-height: 75vh; overflow-y: auto; }
    .screen-video { max-height: 60vh; object-fit: contain; }
    .list-item-dot::before { content: '\u2022 '; }
  `,
})
export class Room {
  private api = inject(ApiService);
  private realtime = inject(RealtimeService);
  screen = inject(ScreenShareService);
  private remoteVideo = viewChild<ElementRef<HTMLVideoElement>>('remoteVideo');
  private router = inject(Router);
  private roomId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  room = signal<RoomDto | null>(null);
  events = signal<EventDto[]>([]);
  connected = signal(false);
  error = signal('');

  // Which paragraphs are highlighted on the CURRENT page = derived from Highlight events.
  highlighted = computed(() => {
    const pageId = this.page()?.id;
    return new Set(
      this.events()
        .filter((e) => e.type === 'Highlight' && e.blockIndex !== null && e.pageId === pageId)
        .map((e) => e.blockIndex as number),
    );
  });

  page = signal<PageDto | null>(null);
  loadingPage = signal(false);
  urlInput = '';
  private fetchingPageId: number | null = null;

  tasks = signal<TaskDto[]>([]);
  brief = signal<SmartJoinDto | null>(null);

  messageType: EventType = 'Message';
  messageText = '';
  taskTitle = '';

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.screen.reset();
      this.realtime.close();
    });

    // Shows the presenter's video in the <video> element once both exist.
    effect(() => {
      const video = this.remoteVideo()?.nativeElement;
      const stream = this.screen.remoteStream();
      if (video) video.srcObject = stream;
    });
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
      }, this.screen.handlers(this.roomId));
    } catch {
      this.error.set('Live connection failed. Is the API running?');
    }

    // 3. ...then load history. Merging by id removes any duplicates.
    this.loadMissed();
    this.loadTasks();
    this.loadBrief();
  }

  loadTasks() {
    this.api.tasks(this.roomId).subscribe({
      next: (list) => this.tasks.set(list),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  loadBrief() {
    this.api.smartJoin(this.roomId).subscribe({
      next: (b) => this.brief.set(b),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  addTask() {
    const title = this.taskTitle.trim();
    if (!title) return;
    this.taskTitle = '';
    this.api.addTask(this.roomId, title).subscribe({
      next: () => this.loadTasks(),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  toggleTask(t: TaskDto) {
    this.api.setTaskDone(this.roomId, t.id, !t.isDone).subscribe({
      next: () => this.loadTasks(),
      error: (err) => this.error.set(errorMessage(err)),
    });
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
    // Another user added or completed a task -> refresh the task list.
    if (incoming.some((e) => e.type === 'TaskAdded' || e.type === 'TaskCompleted' || e.type === 'TaskReopened')) this.loadTasks();
    this.events.update((current) => {
      const byId = new Map(current.map((e) => [e.id, e]));
      for (const e of incoming) byId.set(e.id, e);
      return [...byId.values()].sort((a, b) => a.id - b.id);
    });
    this.syncPage();
  }

  // The newest Navigate event decides which page the whole room is reading.
  private latestNavigatePageId(): number | null {
    const nav = [...this.events()].reverse().find((e) => e.type === 'Navigate' && e.pageId !== null);
    return nav?.pageId ?? null;
  }

  // Keeps this browser on the room's current page (also for late joiners and reconnects).
  private syncPage() {
    const wanted = this.latestNavigatePageId();
    if (wanted === null || wanted === this.page()?.id || wanted === this.fetchingPageId) return;

    this.fetchingPageId = wanted;
    this.api.page(this.roomId, wanted).subscribe({
      next: (p) => {
        this.fetchingPageId = null;
        if (this.latestNavigatePageId() === p.id) this.page.set(p);
      },
      error: (err) => {
        this.fetchingPageId = null;
        this.error.set(errorMessage(err));
      },
    });
  }

  // "Load page" button: the API saves the page and creates a Navigate event for everyone.
  loadPage() {
    const url = this.urlInput.trim();
    if (!url) return;
    this.loadingPage.set(true);
    this.error.set('');
    this.api.loadPage(this.roomId, url).subscribe({
      next: (p) => {
        this.page.set(p);
        this.urlInput = '';
        this.loadingPage.set(false);
      },
      error: (err) => {
        this.loadingPage.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  // "Share link" button: any public site, shown to everyone as a link card (nothing is downloaded).
  shareLink() {
    const url = this.urlInput.trim();
    if (!url) return;
    this.loadingPage.set(true);
    this.error.set('');
    this.api.shareLink(this.roomId, url).subscribe({
      next: (p) => {
        this.page.set(p);
        this.urlInput = '';
        this.loadingPage.set(false);
      },
      error: (err) => {
        this.loadingPage.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  blockClass(tag: string) {
    switch (tag) {
      case 'h1': return 'fw-bold fs-4';
      case 'h2': return 'fw-bold fs-5';
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6': return 'fw-semibold';
      case 'li': return 'ms-3 list-item-dot';
      case 'blockquote': return 'fst-italic border-start border-3 ps-2';
      default: return '';
    }
  }

  send() {
    const text = this.messageText.trim();
    if (!text) return;
    this.post({ type: this.messageType, text });
    this.messageText = '';
  }

  highlight(b: PageBlockDto) {
    const p = this.page();
    if (!p || this.highlighted().has(b.index)) return;
    this.post({ type: 'Highlight', text: b.text, pageId: p.id, blockIndex: b.index });
  }

  private post(body: { type: EventType; text: string; pageId?: number; blockIndex?: number }) {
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
      case 'TaskCompleted':
      case 'TaskReopened': return 'text-bg-primary';
      case 'ScreenShareStarted':
      case 'ScreenShareStopped': return 'text-bg-dark';
      default: return 'text-bg-secondary';
    }
  }
}
