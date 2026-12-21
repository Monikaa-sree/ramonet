import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EventDto, EventType, PageDto, RoomDto, SmartJoinDto, TaskDto } from './models';

// One place for every call to the ASP.NET API.
// URLs start with /api; the dev proxy forwards them to http://localhost:5099.
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  rooms() {
    return this.http.get<RoomDto[]>('/api/rooms');
  }

  room(roomId: number) {
    return this.http.get<RoomDto>(`/api/rooms/${roomId}`);
  }

  createRoom(name: string) {
    return this.http.post<RoomDto>('/api/rooms', { name });
  }

  joinRoom(joinCode: string) {
    return this.http.post<RoomDto>('/api/rooms/join', { joinCode });
  }

  events(roomId: number, afterId = 0) {
    return this.http.get<EventDto[]>(`/api/rooms/${roomId}/events`, { params: { afterId } });
  }

  addEvent(
    roomId: number,
    body: { type: EventType; text: string; pageId?: number | null; blockIndex?: number | null },
  ) {
    return this.http.post<EventDto>(`/api/rooms/${roomId}/events`, body);
  }

  // Open a web page in the room. The server fetches it safely (allowlist + SSRF protection).
  loadPage(roomId: number, url: string) {
    return this.http.post<PageDto>(`/api/rooms/${roomId}/pages`, { url });
  }

  // Share a link to ANY public site. The server does not download it.
  shareLink(roomId: number, url: string, title?: string) {
    return this.http.post<PageDto>(`/api/rooms/${roomId}/pages/link`, { url, title: title || null });
  }

  page(roomId: number, pageId: number) {
    return this.http.get<PageDto>(`/api/rooms/${roomId}/pages/${pageId}`);
  }

  tasks(roomId: number) {
    return this.http.get<TaskDto[]>(`/api/rooms/${roomId}/tasks`);
  }

  addTask(roomId: number, title: string) {
    return this.http.post<TaskDto>(`/api/rooms/${roomId}/tasks`, { title });
  }

  setTaskDone(roomId: number, taskId: number, isDone: boolean) {
    return this.http.patch<TaskDto>(`/api/rooms/${roomId}/tasks/${taskId}`, { isDone });
  }

  smartJoin(roomId: number) {
    return this.http.get<SmartJoinDto>(`/api/rooms/${roomId}/smart-join`);
  }
}
