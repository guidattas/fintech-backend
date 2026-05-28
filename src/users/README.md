# Módulo `users`

## Propósito
Perfil do usuário autenticado (tabela `User` local).

## Endpoints
| Método | Rota | Auth |
|---|---|---|
| GET | `/users/me` | JWT |

## Gotchas
- Retorna dados do `User` (não do `Responsible`). Para representantes vindos de `loginRepresentative`, o JWT tem `type: 'representative'` e referencia `Responsible.id` — esse endpoint pode não bater. Conferir antes de assumir.

## Dependências
PrismaModule.
