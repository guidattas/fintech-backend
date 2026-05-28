# Módulo `transactions`

## Propósito
Listagem de transações + simulação de taxas Paytime.

## Endpoints
| Método | Rota | Auth |
|---|---|---|
| GET | `/transactions` | JWT |
| POST | `/transactions/simulate` | JWT (rep-only) |

## Gotchas
- `/transactions/simulate` chama `paytime.adapter.simulateTransaction` (POST `/v1/marketplace/transactions/simulate`) — **valores em centavos** no request e na resposta.
- DTO `simulate-transaction.dto.ts` usa `@IsIn([1,2,3,4,5,6,8])` para `flag_id` (bandeiras) — não use `@IsEnum` com number literals.
- Hoje a listagem lê do DB local (tabela `Transaction`). Plano: deprecar e ler direto via `/paytime/transactions` (ver `arquitetura_dados.md`).

## Dependências
PaytimeModule.

## Skills relacionadas
- `paytime-integracao-endpoint` (adicionar novos endpoints de transação).
- `endpoint-financeiro-idempotente` (quando criar endpoints que mexem em dinheiro).
