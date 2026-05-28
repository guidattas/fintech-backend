# ADR 0003: Credenciadora — campos diretos no `Establishment` em vez de tabela própria

- **Status:** Aceito (revisitar se virar multi-credenciadora)
- **Data:** 2026-05-28
- **Autores:** Guilherme

## Contexto

A Paytime opera em modelo multi-tenant: cada **credenciadora (marketplace)** tem suas chaves de integração e seus estabelecimentos. Hoje, nossa instância serve **uma única credenciadora**: DATTAS INTERNET LTDA (CNPJ 28.266.347/0001-08, marketplace_id Paytime = 1154).

A relação credenciadora → estabelecimentos já é **implícita** pelas chaves de integração: ao listar `/v1/marketplace/establishments`, recebemos apenas os estabelecimentos atrelados à credenciadora dona da chave.

Mesmo assim, o usuário pediu que essa informação seja **visível no admin** (box "Credenciadora" abaixo do histórico, na tela de detalhe do estabelecimento) e **persistida no banco**.

## Decisão

- Adicionar campos diretos no `Establishment`: `credenciadoraNome String?` e `credenciadoraCnpj String?`.
- Valores vêm de constante `CREDENCIADORA` em `paytime-establishment.mapper.ts`, configurável via env (`CREDENCIADORA_NOME`, `CREDENCIADORA_CNPJ`).
- Box visual no admin lê esses campos via tipo `EstablishmentSummary`.

## Alternativas consideradas

- **Tabela `Credenciadora` (FK em `Establishment`)**: rejeitada para hoje — temos uma credenciadora só, e é caro normalizar agora sem ganho. **Se virar multi-credenciadora**, refator vira FK em uma migration.
- **Só config/env (sem persistir)**: rejeitada — o usuário pediu explicitamente "tabela e tela", e a persistência permite filtros futuros.
- **Ler em tempo real da Paytime**: rejeitada — a Paytime não retorna a credenciadora no payload do estabelecimento; ela é implícita.

## Consequências

### Positivas
- ✅ Box renderiza sem chamada extra.
- ✅ Schema simples.
- ✅ Configurável via env (sem hardcode).

### Negativas / trade-offs aceitos
- ⚠️ Dado redundante por design (todos os registros têm o mesmo valor enquanto for monoempresa). Aceito.

### Reversibilidade
- Migrar para tabela: backfill via SQL + adicionar relation + drop dos dois campos. Tempo: ~2h.

## Notas de implementação

- Schema: `backend/prisma/schema.prisma → model Establishment`.
- Mapper + constante: `backend/src/establishments/paytime-establishment.mapper.ts → CREDENCIADORA`.
- Tela: `admin/components/establishments/establishment-detail.tsx` (box abaixo do `EstablishmentTimeline`).
- Memória: `~/.claude/projects/-Users-guilherme-fintech-project/memory/credenciadora.md`.

## Referências

- Conversa de design 2026-05-28 (decisão "campos diretos no Establishment" + "box abaixo do histórico").
