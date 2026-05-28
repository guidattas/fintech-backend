# Módulo `auth`

## Propósito
Autenticação e emissão de JWT. Inclui login de usuário comum (tabela `User`, bcrypt) e login do **representante** vinculado a um estabelecimento na Paytime.

## Endpoints
| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | `/auth/register` | público | Cria `User` + `Wallet` |
| POST | `/auth/login` | público | Login por `email + password` na tabela `User` |
| POST | `/auth/login-representante` | público | Login do representante via email+senha (ver gotcha) |

## Gotchas (CRÍTICO — leia antes de mudar)
- O **login do representante** valida senha **localmente com bcrypt** contra `Responsible.password` HOJE. **Não remova esse campo nem mude o fluxo sem ler** [`login_paytime_config.md`](~/.claude/projects/-Users-guilherme-fintech-project/memory/login_paytime_config.md).
- A Paytime **não tem login email/senha na API de integração**. Quando migrarmos para usar a API do portal (`portal.api.paytime.dev/oauth`), seguir o ADR [`0001-login-paytime.md`](../../../docs/adr/0001-login-paytime.md).
- `loginRepresentative` faz upsert de `Establishment` + `Responsible` com dados vindos da Paytime — não mude esses campos sem entender o efeito no sync.

## Dependências
PrismaModule, AuditModule, PaytimeModule (forwardRef), JwtModule, PassportModule.

## Skills relacionadas
- `paytime-portal-endpoint` — quando for migrar o login para portal API.
- `proteger-endpoint` — para guards.
