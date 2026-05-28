# ADR 0002: Schema drift — usar `prisma db push` em vez de `migrate dev`

- **Status:** Aceito (transitório — limpar drift no futuro)
- **Data:** 2026-05-28
- **Autores:** Guilherme

## Contexto

Em algum momento do desenvolvimento o banco Postgres recebeu mudanças (tabelas `PixOutIntent`, `TedOutIntent`, índices em `Responsible.email`, etc.) sem que a migration correspondente tenha sido criada em `prisma/migrations/`. Isso é **drift**.

Quando rodamos `npx prisma migrate dev` para uma alteração nova, o Prisma detecta o delta e exige `prisma migrate reset` — que **drop + recria** o schema e **APAGA TODOS OS DADOS**.

Já temos dados produtivos em dev (login do representante, estabelecimentos sincronizados da Paytime, audit log). Resetar = perder tudo isso.

## Decisão

- Para **toda mudança de schema** neste projeto, usar `npx prisma db push --skip-generate`.
- **Proibido:** `prisma migrate dev` e `prisma migrate reset`.
- Mudanças preferencialmente aditivas (campos `nullable`).

## Alternativas consideradas

- **Limpar o drift agora** (`migrate dev --create-only --name baseline` para gerar a migration do estado atual): rejeitada — exige dump + replay dos dados, e o ganho é pequeno enquanto estamos em dev.
- **Aceitar perda de dados em dev** e usar `migrate reset`: rejeitada — destrói tempo de teste acumulado.

## Consequências

### Positivas
- ✅ Mudanças seguras, sem risco de perda de dados.
- ✅ Velocidade — `db push` é instantâneo.

### Negativas
- ⚠️ Histórico de migrations em `prisma/migrations/` fica incompleto.
- ⚠️ Deploy em produção sem migrations explícitas é arriscado — **antes da primeira instância de produção, precisamos limpar o drift** (item no `producao_gaps.md`).

### Reversibilidade
- A limpeza do drift é trabalho conhecido (~1 dia). Não há lock-in.

## Notas de implementação

- Skill que codifica o passo a passo: `prisma-mudanca-segura`.
- Memória: `schema_e_migrations.md`.
- Item em `producao_gaps.md`: "Limpar drift de migrations antes de deploy em prod".

## Referências

- Prisma docs: [`db push`](https://www.prisma.io/docs/orm/prisma-migrate/workflows/prototyping-your-schema).
