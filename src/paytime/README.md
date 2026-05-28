# Módulo `paytime`

## Propósito
Cliente HTTP da **API de Integração** Paytime (`api.[sandbox.]paytime.com.br`) + endpoints de proxy expostos ao nosso frontend para consultas read-only.

> A API do **portal** Paytime (`portal.api.paytime.dev`, email/senha) ainda não tem adapter — quando criar, ficará em `paytime-portal.adapter.ts` neste módulo. Ver `paytime-portal-endpoint` skill.

## Endpoints (rotas expostas)
| Método | Rota | Auth | Função |
|---|---|---|---|
| GET | `/paytime/status` | JWT | Status da configuração Paytime |
| GET | `/paytime/transactions` | JWT | Lista transações Paytime (proxy) |
| GET | `/paytime/establishments` | JWT | Lista estabelecimentos Paytime (proxy) |
| GET | `/paytime/establishments/:id` | JWT | Detalhe de estabelecimento Paytime |
| POST | `/paytime/sync` | JWT | Sincronização manual |

## Gotchas
- **Token de integração cacheado** em `getAccessToken()` (validade 30 min, renova automaticamente com margem).
- Headers obrigatórios em chamadas autenticadas: `Authorization`, `integration-key`, `x-token`. Header `establishment_id` quando for por estabelecimento específico.
- **Todos os valores monetários são em CENTAVOS** (não reais). Multiplique x100 ao enviar; divida /100 ao receber.
- `PIX OUT` em sandbox bloqueado por `BNK000172` ("Sem permissão") — questão de provisão Paytime, não bug nosso.

## Dependências
PrismaModule.

## Skills relacionadas
- `paytime-integracao-endpoint` — para adicionar novos métodos no adapter.
- `paytime-portal-endpoint` — quando precisar do portal API.
- `dado-paytime-ou-local` — decidir se proxy ou persistir local.
