# Módulo `webhook`

## Propósito
Recebe notificações da Paytime (PIX recebido, transação confirmada, etc.).

## Endpoints
| Método | Rota | Auth |
|---|---|---|
| POST | `/webhook` | público (assinatura HMAC) |

## Gotchas
- **PÚBLICO por natureza** — Paytime chama de fora. Proteção via assinatura HMAC: `verifyWebhookSignature(rawBody, signature)` no PaytimeAdapter.
- Em **dev**, sem `PAYTIME_WEBHOOK_SECRET` configurado, aceita sem validar (log de warning). **Não fazer isso em produção.**
- **TODO crítico:** idempotência. Paytime pode reenviar mesmo evento (timeout). Hoje não detectamos. Implementar tabela `WebhookEvent(eventId UNIQUE, processedAt)` — ver `producao_gaps.md` item 11.
- O body precisa ser o **raw body** para validar assinatura — configurar `bodyParser: false` ou usar `rawBody: true` no main.ts.

## Dependências
PaytimeModule, PrismaModule.
