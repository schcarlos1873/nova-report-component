import { Injectable } from "@angular/core";

/**
 * SÓ PARA DEMONSTRAÇÃO: login direto no nova-report-server, token em memória.
 * Em produção peça o token ao backend do seu sistema (HttpClient + interceptor da sua autenticação).
 */
@Injectable({ providedIn: "root" })
export class AuthService {
  server = "http://localhost:8080";
  private user = "";
  private pass = "";
  private cached: string | null = null;

  configure(server: string, user: string, pass: string): void {
    this.server = server.replace(/\/+$/, "");
    this.user = user;
    this.pass = pass;
    this.cached = null;
  }

  async token(forceRefresh: boolean): Promise<string | null> {
    if (!this.user) return null;
    if (this.cached && !forceRefresh) return this.cached;
    const res = await fetch(`${this.server}/api/v1/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: this.user, password: this.pass }),
    });
    if (!res.ok) throw new Error("usuário ou senha inválidos");
    this.cached = ((await res.json()) as { access_token: string }).access_token;
    return this.cached;
  }
}
