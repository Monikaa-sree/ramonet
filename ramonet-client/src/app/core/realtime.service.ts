import { Injectable, inject } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { AuthService } from './auth.service';
import { EventDto } from './models';

export interface RealtimeHandlers {
  onEvent: (e: EventDto) => void;      // a new event arrived live
  onReconnected: () => void;           // connection came back: fetch what we missed
  onStateChange: (connected: boolean) => void;
}

// Owns the SignalR connection to /hubs/room.
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private auth = inject(AuthService);
  private connection?: signalR.HubConnection;

  async open(roomId: number, handlers: RealtimeHandlers) {
    await this.close();

    const conn = new signalR.HubConnectionBuilder()
      // WebSockets cannot send headers, so the token goes in the query string.
      // The API accepts that only on /hubs.
      .withUrl('/hubs/room', { accessTokenFactory: () => this.auth.token ?? '' })
      .withAutomaticReconnect()
      .build();

    conn.on('EventAdded', (e: EventDto) => handlers.onEvent(e));

    conn.onreconnecting(() => handlers.onStateChange(false));
    conn.onreconnected(async () => {
      await conn.invoke('JoinRoom', roomId); // groups are lost on reconnect: join again
      handlers.onStateChange(true);
      handlers.onReconnected();
    });
    conn.onclose(() => handlers.onStateChange(false));

    await conn.start();
    await conn.invoke('JoinRoom', roomId);
    this.connection = conn;
    handlers.onStateChange(true);
  }

  async close() {
    const conn = this.connection;
    this.connection = undefined;
    if (conn) {
      try {
        await conn.stop();
      } catch {}
    }
  }
}
