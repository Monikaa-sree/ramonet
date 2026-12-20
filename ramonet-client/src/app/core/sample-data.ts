// TEMPORARY SAMPLE DATA - used only until the real API is connected (Milestone 5).
// Nothing here comes from a server.

import { PageBlock, RoomSummary, SessionEvent, SmartJoinBrief, TaskItem } from './models';

export const SAMPLE_ROOMS: RoomSummary[] = [
  { id: 1, name: 'Sample: Real-time tech research', joinCode: 'K7Q2ZP', members: 3, role: 'Owner' },
  { id: 2, name: 'Sample: Study group', joinCode: 'M4X9TD', members: 2, role: 'Member' },
];

export const SAMPLE_PAGE_TITLE = 'Sample page: How real-time updates work';

export const SAMPLE_PAGE_BLOCKS: PageBlock[] = [
  { index: 0, text: 'Real-time web apps push changes to every connected browser without a page refresh.' },
  { index: 1, text: 'SignalR is a library that keeps a live connection open between the browser and the server.' },
  { index: 2, text: 'It prefers WebSockets and falls back to older techniques when WebSockets are not available.' },
  { index: 3, text: 'Clients can be placed in groups, so a message can be sent to only the people in one room.' },
  { index: 4, text: 'If the connection drops, the client reconnects and asks the server for anything it missed.' },
];

export const SAMPLE_EVENTS: SessionEvent[] = [
  { id: 1, type: 'MemberJoined', user: 'Asha', text: 'Asha joined the room', time: '10:00' },
  { id: 2, type: 'Navigate', user: 'Asha', text: 'Opened: How real-time updates work', time: '10:01' },
  { id: 3, type: 'Highlight', user: 'Asha', text: 'Clients can be placed in groups, so a message can be sent to only the people in one room.', time: '10:03' },
  { id: 4, type: 'Observation', user: 'Ravi', text: 'Groups are a good fit for rooms because each room only needs its own updates.', time: '10:05' },
  { id: 5, type: 'Decision', user: 'Asha', text: 'Use one SignalR group per room.', time: '10:06' },
];

export const SAMPLE_TASKS: TaskItem[] = [
  { id: 1, title: 'Write down how reconnect works', isDone: false },
  { id: 2, title: 'Compare WebSockets with long polling', isDone: true },
];

export const SAMPLE_BRIEF: SmartJoinBrief = {
  headline: '1 page visited, 1 highlight, 1 decision, 1 open task.',
  pages: [
    {
      title: 'How real-time updates work',
      highlights: ['Clients can be placed in groups, so a message can be sent to only the people in one room.'],
    },
  ],
  decisions: ['Use one SignalR group per room.'],
  discussion: ['Groups are a good fit for rooms because each room only needs its own updates.'],
  openQuestions: [],
  pendingTasks: ['Write down how reconnect works'],
};
