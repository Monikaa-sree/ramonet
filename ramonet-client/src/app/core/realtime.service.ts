import { Injectable, inject } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { AuthService } from './auth.service';
import { EventDto } from './models';

export interface RealtimeHandlers {
  onEvent: (e: EventDto) => void;      // a new event arrived live
  onReconnected: () => void;           // connection came back: fetch what we missed
  onStateChange: (connected: boolean) => void;
}

// Extra server messages to listen for (used by screen sharing). Registered BEFORE the
// connection starts, so nothing the server sends while we join the room is missed.
export type ExtraHandlers = Record<string, (...args: any[]) => void>;

// Owns the SignalR connection to /hubs/room.
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private auth = inject(AuthService);
  private connection?: signalR.HubConnection;

  // The id SignalR gave this browser tab. The server uses it to address one person.
  get connectionId(): string | null {
    return this.connection?.connectionId ?? null;
  }

  async open(roomId: number, handlers: RealtimeHandlers, extra: ExtraHandlers = {}) {
    await this.close();

    const conn = new signalR.HubConnectionBuilder()
      // WebSockets cannot send headers, so the token goes in the query string.
      // The API accepts that only on /hubs.
      .withUrl('/hubs/room', { accessTokenFactory: () => this.auth.token ?? '' })
      .withAutomaticReconnect()
      .build();
    this.connection = conn;

    conn.on('EventAdded', (e: EventDto) => handlers.onEvent(e));
    for (const [name, fn] of Object.entries(extra)) conn.on(name, fn);

    conn.onreconnecting(() => handlers.onStateChange(false));
    conn.onreconnected(async () => {
      await conn.invoke('JoinRoom', roomId); // groups are lost on reconnect: join again
      handlers.onStateChange(true);
      handlers.onReconnected();
    });
    conn.onclose(() => handlers.onStateChange(false));

    await conn.start();
    await conn.invoke('JoinRoom', roomId);
    handlers.onStateChange(true);
  }

  // Calls a method on the server hub (for example StartScreenShare).
  invoke(method: string, ...args: unknown[]): Promise<unknown> {
    if (!this.connection) return Promise.reject(new Error('Not connected.'));
    return this.connection.invoke(method, ...args);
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
