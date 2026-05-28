# Módulo `establishments`

## Propósito
CRUD local de estabelecimentos + import inicial vindo da Paytime. Hoje **espelha** dados da Paytime no `Establishment` local; planejamos migrar para read-through cache (ver [`arquitetura_dados.md`](~/.claude/projects/-Users-guilherme-fintech-project/memory/arquitetura_dados.md)).

## Endpoints
| Método | Rota | Auth |
|---|---|---|
| GET | `/establishments` | JWT |
| GET | `/establishments/:id` | JWT |
| POST | `/establishments` | JWT |
| PATCH | `/establishments/:id` | JWT |
| DELETE | `/establishments/:id` | JWT |
| POST | `/establishments/import/paytime` | JWT |

## Gotchas
- **Importação Paytime** é idempotente (identifica por `paytimeId` ou `cnpj` via `findForPaytimeUpsert`).
- O mapper preenche **credenciadora** (`credenciadoraNome`, `credenciadoraCnpj`) a partir de `CREDENCIADORA` constant — ver [ADR 0003](../../../docs/adr/0003-credenciadora.md).
- Schema do `Establishment` tem **muitos campos espelhados da Paytime**, hoje gera drift. Não adicionar mais — preferir ler direto da Paytime. Skill: `dado-paytime-ou-local`.
- Campos novos no schema → usar skill `prisma-mudanca-segura`.

## Dependências
PaytimeModule, PrismaModule.

## Skills relacionadas
- `dado-paytime-ou-local`, `prisma-mudanca-segura`, `proteger-endpoint`.
