import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

// Runs on every HTTP call: adds "Authorization: Bearer <token>" to /api requests.
// If the API says 401 (token missing or expired), log out and go to the login page.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token;

  const request =
    token && req.url.startsWith('/api')
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(request).pipe(
    catchError((err) => {
      if (err.status === 401 && !req.url.startsWith('/api/auth/')) {
        auth.logout();
      }
      return throwError(() => err);
    }),
  );
};
