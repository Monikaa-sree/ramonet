import { Injectable, inject, signal } from '@angular/core';
import { ExtraHandlers, RealtimeService } from './realtime.service';

export interface Presenter {
  roomId: number;
  userId: number;
  name: string;
  connectionId: string;
}

interface ShareState {
  roomId: number;
  presenter: Presenter | null;
}

interface SignalMessage {
  fromConnectionId: string;
  kind: string; // offer | answer | ice
  payload: string; // JSON text
}

// STUN lets two browsers find each other across home networks. It is free and carries no video.
const RTC_CONFIG: RTCConfiguration = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

// Screen sharing with WebRTC.
//  - The presenter picks a screen/window/tab (the browser asks, nothing is shared without a click).
//  - The VIDEO travels straight from the presenter's browser to each viewer.
//  - The SignalR hub only passes the small setup messages (offer, answer, ice).
@Injectable({ providedIn: 'root' })
export class ScreenShareService {
  private rt = inject(RealtimeService);
  private roomId = 0;

  private localStream: MediaStream | null = null;
  private presenterPeers = new Map<string, RTCPeerConnection>(); // presenter side: one per viewer
  private viewerPeer: RTCPeerConnection | null = null;           // viewer side: one to the presenter
  private queue: Promise<void> = Promise.resolve();              // setup messages are handled in order

  presenter = signal<Presenter | null>(null); // who is sharing now (anyone, including me)
  sharing = signal(false);                    // am I the one sharing?
  remoteStream = signal<MediaStream | null>(null);
  error = signal('');

  // Passed to RealtimeService.open(), so these server messages are heard from the start.
  handlers(roomId: number): ExtraHandlers {
    this.roomId = roomId;
    return {
      ScreenShareChanged: (state: ShareState) => this.onChanged(state),
      ViewerRequested: (viewerId: string) => this.enqueue(() => this.onViewerRequested(viewerId)),
      Signal: (m: SignalMessage) => this.enqueue(() => this.onSignal(m)),
    };
  }

  // ---- presenter ----

  async start() {
    this.error.set('');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    } catch {
      this.error.set('Screen sharing was cancelled, or this browser does not allow it.');
      return;
    }

    try {
      await this.rt.invoke('StartScreenShare', this.roomId);
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      this.error.set(this.hubMessage(e, 'Could not start screen sharing.'));
      return;
    }

    this.localStream = stream;
    this.sharing.set(true);
    // The browser's own "Stop sharing" bar ends the track: stop everything too.
    stream.getVideoTracks()[0]?.addEventListener('ended', () => this.stop());
  }

  async stop() {
    if (!this.sharing()) return;
    this.stopLocal();
    try {
      await this.rt.invoke('StopScreenShare', this.roomId);
    } catch {}
  }

  // Leaving the room page: stop everything on this side.
  reset() {
    this.stopLocal();
    this.closeViewer();
    this.presenter.set(null);
    this.error.set('');
  }

  private stopLocal() {
    this.sharing.set(false);
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;
    this.presenterPeers.forEach((pc) => pc.close());
    this.presenterPeers.clear();
  }

  // A viewer asked for the screen: build a connection to them and send an offer.
  private async onViewerRequested(viewerId: string) {
    const stream = this.localStream;
    if (!stream) return;

    this.presenterPeers.get(viewerId)?.close();
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.presenterPeers.set(viewerId, pc);

    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.onicecandidate = (e) => {
      if (e.candidate) this.send(viewerId, 'ice', JSON.stringify(e.candidate));
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        pc.close();
        if (this.presenterPeers.get(viewerId) === pc) this.presenterPeers.delete(viewerId);
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.send(viewerId, 'offer', JSON.stringify(pc.localDescription));
  }

  // ---- viewer ----

  // The server tells everyone who (if anyone) is sharing.
  private onChanged(state: ShareState) {
    if (state.roomId !== this.roomId) return;

    const p = state.presenter;
    this.presenter.set(p);
    this.closeViewer();

    if (!p) {
      if (this.sharing()) this.stopLocal(); // the server ended my share
      return;
    }
    if (p.connectionId === this.rt.connectionId) return; // I am the presenter

    this.error.set('');
    this.rt.invoke('RequestScreen', this.roomId).catch(() => this.error.set('Could not request the screen.'));
  }

  private closeViewer() {
    this.viewerPeer?.close();
    this.viewerPeer = null;
    this.remoteStream.set(null);
  }

  // ---- setup messages (both sides) ----

  private async onSignal(m: SignalMessage) {
    const data = JSON.parse(m.payload);

    if (m.kind === 'offer') {
      // I am a viewer: answer the presenter's offer.
      this.closeViewer();
      const pc = new RTCPeerConnection(RTC_CONFIG);
      this.viewerPeer = pc;

      pc.ontrack = (e) => this.remoteStream.set(e.streams[0] ?? new MediaStream([e.track]));
      pc.onicecandidate = (e) => {
        if (e.candidate) this.send(m.fromConnectionId, 'ice', JSON.stringify(e.candidate));
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed')
          this.error.set('Could not connect to the screen share. Your network may block direct connections.');
      };

      await pc.setRemoteDescription(data);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.send(m.fromConnectionId, 'answer', JSON.stringify(pc.localDescription));
    } else if (m.kind === 'answer') {
      // I am the presenter: the viewer answered.
      await this.presenterPeers.get(m.fromConnectionId)?.setRemoteDescription(data);
    } else if (m.kind === 'ice') {
      const pc = this.presenterPeers.get(m.fromConnectionId) ?? this.viewerPeer;
      await pc?.addIceCandidate(data);
    }
  }

  // Handles one setup message at a time, in the order they arrived.
  private enqueue(work: () => Promise<void>) {
    this.queue = this.queue.then(work).catch((err) => console.error('Screen share setup failed', err));
  }

  private send(targetConnectionId: string, kind: string, payload: string) {
    this.rt.invoke('SendSignal', this.roomId, targetConnectionId, kind, payload).catch(() => {});
  }

  // SignalR wraps server errors; pull out our own message.
  private hubMessage(e: unknown, fallback: string) {
    const text = e instanceof Error ? e.message : '';
    const marker = 'HubException: ';
    const i = text.indexOf(marker);
    return i >= 0 ? text.slice(i + marker.length) : fallback;
  }
}
