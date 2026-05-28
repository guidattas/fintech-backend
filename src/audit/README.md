# Módulo `audit`

## Propósito
Serviço transversal para registrar ações no `AuditLog` (LGPD/compliance — registra o que **nós** fizemos; a Paytime audita o que **ela** faz).

## API (injeção)
`AuditService.log(action, payload, { userId, ip })` — chamado por outros módulos.

## Ações conhecidas
Ver `audit/audit.constants.ts → AuditAction`:
- `USER_REGISTER`, `USER_LOGIN`, `WALLET_CREATED`, etc.

## Gotchas
- Não expõe rota HTTP — é serviço puro.
- Toda ação financeira ou mudança em dado sensível deveria gerar entry. **Auditar cobertura** é item em `producao_gaps.md`.

## Dependências
PrismaModule.
