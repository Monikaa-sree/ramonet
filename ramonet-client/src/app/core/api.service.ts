import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { RoomDto } from './models';

// One place for every call to the ASP.NET API.
// URLs start with /api; the dev proxy forwards them to http://localhost:5099.
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  rooms() {
    return this.http.get<RoomDto[]>('/api/rooms');
  }

  createRoom(name: string) {
    return this.http.post<RoomDto>('/api/rooms', { name });
  }

  joinRoom(joinCode: string) {
    return this.http.post<RoomDto>('/api/rooms/join', { joinCode });
  }
}
