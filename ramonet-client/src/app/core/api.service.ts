import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EventDto, EventType, RoomDto } from './models';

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
}
