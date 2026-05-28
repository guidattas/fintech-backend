# Módulo `pix-out`

## Propósito
Envio de PIX (PIX OUT). Fluxo **two-step**: `init` (valida chave PIX, identifica recebedor, cria intent) → `confirm` (efetiva o débito com PIN).

## Endpoints
| Método | Rota | Auth |
|---|---|---|
| POST | `/pix-out/init` | JWT |
| POST | `/pix-out/confirm` | JWT |
| GET | `/pix-out` | JWT |

## Gotchas
- **Confirm é IRREVERSÍVEL**. Validar PIN antes.
- Operação financeira → toda criação de intent deveria ter `Idempotency-Key` (TODO — ver skill `endpoint-financeiro-idempotente`).
- **Sandbox Paytime bloqueia PIX OUT** com erro `BNK000172` "Sem permissão para criação de PIX". Provisão a ser ativada no portal Paytime.
- Tabela `PixOutIntent` local persiste o intent — não está nas migrations explícitas (drift, ver ADR 0002).

## Dependências
PaytimeModule, PrismaModule.

## Skills relacionadas
- `endpoint-financeiro-idempotente`, `paytime-integracao-endpoint`.
