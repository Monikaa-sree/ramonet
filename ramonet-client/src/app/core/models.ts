// Shapes of the data RAMONET screens use.
// Later these will match the DTOs returned by the ASP.NET API.

export type EventType =
  | 'MemberJoined'
  | 'Navigate'
  | 'Highlight'
  | 'Message'
  | 'Observation'
  | 'Question'
  | 'Decision'
  | 'TaskAdded'
  | 'TaskCompleted';

export interface SessionEvent {
  id: number;
  type: EventType;
  user: string;
  text: string;
  time: string;
}

export interface TaskItem {
  id: number;
  title: string;
  isDone: boolean;
}

export interface RoomSummary {
  id: number;
  name: string;
  joinCode: string;
  members: number;
  role: 'Owner' | 'Member';
}

export interface PageBlock {
  index: number;
  text: string;
}

export interface SmartJoinBrief {
  headline: string;
  pages: { title: string; highlights: string[] }[];
  decisions: string[];
  discussion: string[];
  openQuestions: string[];
  pendingTasks: string[];
}

// ---- Shapes returned by the real API ----
export interface AuthResponse {
  token: string;
  userId: number;
  displayName: string;
}

export interface RoomDto {
  id: number;
  name: string;
  joinCode: string;
  memberCount: number;
  role: 'Owner' | 'Member';
}

// An event as the API sends it (REST list AND live SignalR "EventAdded").
export interface EventDto {
  id: number;
  roomId: number;
  userId: number;
  userName: string;
  type: EventType;
  text: string;
  pageId: number | null;
  blockIndex: number | null;
  createdAtUtc: string;
}
