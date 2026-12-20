import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EventType, SessionEvent, TaskItem } from '../../core/models';
import {
  SAMPLE_BRIEF,
  SAMPLE_EVENTS,
  SAMPLE_PAGE_BLOCKS,
  SAMPLE_PAGE_TITLE,
  SAMPLE_TASKS,
} from '../../core/sample-data';

@Component({
  selector: 'app-room',
  imports: [FormsModule],
  template: `
    <div class="container-fluid py-3">
      <div class="alert alert-warning small py-2">
        Sample data: nothing here is saved or shared yet. Real-time arrives in Milestone 6.
      </div>

      <div class="row g-3">
        <!-- Shared page (reader view) -->
        <div class="col-lg-5">
          <div class="card h-100">
            <div class="card-header fw-semibold">{{ pageTitle }}</div>
            <div class="card-body">
              <p class="text-muted small">Click a paragraph to highlight it for everyone.</p>
              @for (block of blocks; track block.index) {
                <p class="block p-2 rounded" [class.highlighted]="isHighlighted(block.index)" (click)="highlight(block.index, block.text)">
                  {{ block.text }}
                </p>
              }
            </div>
          </div>
        </div>

        <!-- Activity feed -->
        <div class="col-lg-4">
          <div class="card h-100">
            <div class="card-header fw-semibold">Activity</div>
            <div class="card-body feed">
              @for (e of events(); track e.id) {
                <div class="mb-2">
                  <span class="badge" [class]="badgeClass(e.type)">{{ e.type }}</span>
                  <small class="text-muted ms-1">{{ e.user }} · {{ e.time }}</small>
                  <div>{{ e.text }}</div>
                </div>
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

        <!-- Tasks and Smart Join -->
        <div class="col-lg-3">
          <div class="card mb-3">
            <div class="card-header fw-semibold">Tasks</div>
            <ul class="list-group list-group-flush">
              @for (t of tasks(); track t.id) {
                <li class="list-group-item">
                  <input class="form-check-input me-2" type="checkbox" [checked]="t.isDone" (change)="toggleTask(t)" />
                  <span [class.text-decoration-line-through]="t.isDone">{{ t.title }}</span>
                </li>
              }
            </ul>
            <div class="card-footer">
              <div class="input-group input-group-sm">
                <input class="form-control" placeholder="New task" [(ngModel)]="taskText" name="taskText" (keyup.enter)="addTask()" />
                <button class="btn btn-outline-primary" type="button" (click)="addTask()">Add</button>
              </div>
            </div>
          </div>

          <button class="btn btn-success w-100 mb-3" type="button" (click)="showBrief.set(!showBrief())">
            Smart Join briefing
          </button>

          @if (showBrief()) {
            <div class="card border-success">
              <div class="card-body small">
                <p class="fw-semibold mb-2">{{ brief.headline }}</p>
                <div class="fw-semibold">Pages</div>
                @for (p of brief.pages; track p.title) {
                  <div>{{ p.title }}</div>
                  <ul>
                    @for (h of p.highlights; track h) {
                      <li>{{ h }}</li>
                    }
                  </ul>
                }
                <div class="fw-semibold">Decisions</div>
                <ul>
                  @for (d of brief.decisions; track d) {
                    <li>{{ d }}</li>
                  }
                </ul>
                <div class="fw-semibold">Key discussion</div>
                <ul>
                  @for (d of brief.discussion; track d) {
                    <li>{{ d }}</li>
                  }
                </ul>
                <div class="fw-semibold">Pending tasks</div>
                <ul class="mb-0">
                  @for (t of brief.pendingTasks; track t) {
                    <li>{{ t }}</li>
                  }
                </ul>
                <p class="text-muted mt-2 mb-0">Sample text. The real briefing is rule-based, not AI.</p>
              </div>
            </div>
          }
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
  pageTitle = SAMPLE_PAGE_TITLE;
  blocks = SAMPLE_PAGE_BLOCKS;
  brief = SAMPLE_BRIEF;

  events = signal<SessionEvent[]>(SAMPLE_EVENTS);
  tasks = signal<TaskItem[]>(SAMPLE_TASKS);
  highlighted = signal<number[]>([3]);
  showBrief = signal(false);

  messageType: EventType = 'Message';
  messageText = '';
  taskText = '';

  private nextEventId = 100;
  private nextTaskId = 100;

  isHighlighted(index: number) {
    return this.highlighted().includes(index);
  }

  highlight(index: number, text: string) {
    if (this.isHighlighted(index)) return;
    this.highlighted.update((list) => [...list, index]);
    this.addEvent('Highlight', text);
  }

  send() {
    const text = this.messageText.trim();
    if (!text) return;
    this.addEvent(this.messageType, text);
    this.messageText = '';
  }

  addTask() {
    const title = this.taskText.trim();
    if (!title) return;
    this.tasks.update((list) => [...list, { id: this.nextTaskId++, title, isDone: false }]);
    this.addEvent('TaskAdded', title);
    this.taskText = '';
  }

  toggleTask(task: TaskItem) {
    this.tasks.update((list) =>
      list.map((t) => (t.id === task.id ? { ...t, isDone: !t.isDone } : t)),
    );
    if (!task.isDone) this.addEvent('TaskCompleted', task.title);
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

  private addEvent(type: EventType, text: string) {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.events.update((list) => [...list, { id: this.nextEventId++, type, user: 'You', text, time }]);
  }
}
