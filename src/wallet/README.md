# Módulo `wallet`

## Propósito
Saldo, extrato e transferências do estabelecimento (proxy da Paytime, com `establishment_id` resolvido a partir do usuário autenticado).

## Endpoints
| Método | Rota | Auth |
|---|---|---|
| GET | `/wallet` | JWT |
| GET | `/wallet/extract` | JWT |
| GET | `/wallet/transfers` | JWT |

## Gotchas
- O `establishment_id` é derivado do `responsible.establishmentId` do usuário logado — não aceita query param para evitar acesso cruzado.
- Saldo da Paytime liquida em prazos diferentes por método (crédito = 30 dias, débito/PIX = menor). **Não há endpoint Paytime em sandbox para depositar saldo manualmente.**
- Valores na resposta vêm em centavos (vindos da Paytime). Frontend formata.

## Dependências
PaytimeModule, PrismaModule.
