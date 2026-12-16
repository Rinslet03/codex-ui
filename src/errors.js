// Thrown when the Google sign-in has expired and the user must sign in again.
export class AuthExpired extends Error {
  constructor() {
    super('Your session has expired.');
    this.name = 'AuthExpired';
  }
}
