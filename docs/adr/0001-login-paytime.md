# ADR 0001: Autenticação do representante — bcrypt local temporário, migrar para portal API

- **Status:** Aceito (com plano de migração)
- **Data:** 2026-05-28
- **Autores:** Guilherme
- **Substitui:** —

## Contexto

A Paytime tem **duas APIs separadas**:

- **API de Integração** (`api.paytime.com.br`) — autentica a aplicação via `integration-key + authentication-key + x-token`. **Não aceita** email/senha de usuário (confirmado empiricamente: retorna 422).
- **API do Portal** (`portal.api.paytime.dev`) — autentica usuário humano via `POST /oauth` com `{ email, password, marketplace_id }`. Descoberta via DevTools no portal `gestao.movibank.com.br`.

O Movibank precisa autenticar representantes humanos no nosso admin e no nosso portal cliente (web). Existem duas opções para validar a senha:

1. **Validar localmente** (bcrypt em `Responsible.password`).
2. **Validar via API do portal Paytime** (`POST /oauth`).

A Paytime é a fonte da verdade do cliente — incluindo a senha. Se o cliente trocar a senha no portal Paytime white-label, a senha local fica defasada → cliente não loga no nosso admin/web.

## Decisão

- **Hoje:** validar senha **localmente** com `bcrypt.compare` contra `Responsible.password`.
- **Migrar para `POST portal.api.paytime.dev/oauth`** quando construirmos a primeira feature do portal próprio Movibank que precise de sessão real do usuário.
- Quando migrar, **remover** o uso de `Responsible.password` (manter coluna nullable, sem ler/escrever) e guardar `{ token, refreshToken }` da Paytime no **Redis** (`paytime:session:<responsibleId>`, TTL 24h).

## Alternativas consideradas

- **Login só por email (sem senha):** rejeitada — usuário pediu senha real, e é prática esperada do mercado.
- **Senha local + sync periódica com Paytime:** rejeitada — drift inevitável, complexidade desnecessária.
- **Migrar para `/oauth` agora:** rejeitada por timing — preferimos validar a descoberta documentando antes de codificar, e fazer a migração quando uma feature do portal cliente realmente precisar.

## Consequências

### Positivas (estado atual)
- ✅ Login funciona end-to-end hoje
- ✅ Bcrypt + salt randomicos por linha = senhas seguras em repouso

### Negativas (aceitas como dívida)
- ⚠️ Cliente troca senha no portal Paytime → não loga no nosso (drift). **Conhecido, será resolvido na migração.**
- ⚠️ MFA/2FA que a Paytime ofereça **não é honrado**.
- ⚠️ Suspensão de usuário na Paytime só vai impedir login após próximo sync (não em tempo real).

### Reversibilidade
- Migrar para `/oauth` é mudança contida: novo adapter + reescrita de `loginRepresentative`. Frontend não muda (`{email, password}` continua o mesmo contrato).

## Notas de implementação

- Implementação atual: `backend/src/auth/auth.service.ts → loginRepresentative()`.
- DTO: `backend/src/auth/dto/login-representative.dto.ts` (email obrigatório + password obrigatório).
- Memória de referência: `~/.claude/projects/-Users-guilherme-fintech-project/memory/login_paytime_config.md`.
- Skill para a migração: `paytime-portal-endpoint` (já documenta o adapter a ser criado).

## Referências

- Doc oficial Paytime "Autenticação" — cobre só a API de integração.
- F12 no portal `gestao.movibank.com.br` (2026-05-28) — revelou o `/oauth` do portal API.
