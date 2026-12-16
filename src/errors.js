// Lançado quando o login do Google venceu e é preciso entrar de novo.
export class AuthExpired extends Error {
  constructor() {
    super('Sua sessão expirou.');
    this.name = 'AuthExpired';
  }
}
