import { Routes } from '@angular/router';
import { Login } from './features/login/login';
import { Lobby } from './features/lobby/lobby';
import { Room } from './features/room/room';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', component: Login },
  { path: 'lobby', component: Lobby },
  { path: 'room/:id', component: Room },
  { path: '**', redirectTo: 'login' },
];
