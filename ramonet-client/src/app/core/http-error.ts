// Turns an API error into one readable sentence for the user.
export function errorMessage(err: unknown): string {
  const e = err as { status?: number; error?: any };

  if (e?.status === 0) return 'Cannot reach the server. Is the API running?';

  const body = e?.error;
  if (body?.message) return body.message; // our own { message: "..." } replies

  if (body?.errors) {
    // ASP.NET validation: { errors: { Email: ["..."] } }
    const first = Object.values(body.errors as Record<string, string[]>)[0];
    if (first?.length) return first[0];
  }
  return 'Something went wrong. Please try again.';
}
