// SÓ PARA DEMONSTRAÇÃO: login direto no nova-report-server, token em memória.
// Em produção o token vem do backend do seu sistema (ex.: GET /minha-api/nova-report-token).
import type { TokenProvider } from "@nova-report/react";

export function createTokenProvider(server: string, user: string, pass: string): TokenProvider {
  let token: string | null = null;
  return async ({ forceRefresh }) => {
    if (token && !forceRefresh) return token;
    const res = await fetch(`${server}/api/v1/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: user, password: pass }),
    });
    if (!res.ok) throw new Error("usuário ou senha inválidos");
    token = ((await res.json()) as { access_token: string }).access_token;
    return token;
  };
}
