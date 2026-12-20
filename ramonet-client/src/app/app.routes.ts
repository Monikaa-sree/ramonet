import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { Lobby } from './features/lobby/lobby';
import { Login } from './features/login/login';
import { Room } from './features/room/room';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', component: Login },
  { path: 'lobby', component: Lobby, canActivate: [authGuard] },
  { path: 'room/:id', component: Room, canActivate: [authGuard] },
  { path: '**', redirectTo: 'login' },
];
