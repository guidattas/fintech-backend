# Módulo `ted-out`

## Propósito
Envio de TED. Fluxo **two-step**: `prepare` (cria intent com dados bancários) → `execute` (efetiva o débito com PIN).

## Endpoints
| Método | Rota | Auth |
|---|---|---|
| POST | `/ted-out/prepare` | JWT |
| POST | `/ted-out/execute` | JWT |
| GET | `/ted-out` | JWT |

## Gotchas
- **Execute é IRREVERSÍVEL**.
- Operação financeira → idempotência obrigatória (ver `endpoint-financeiro-idempotente`).
- Tabela `TedOutIntent` local também sob drift (ver ADR 0002).
- Mesmo bloqueio de PIX OUT em sandbox (`BNK000172`) afeta TED dependendo da provisão.

## Dependências
PaytimeModule, PrismaModule.
