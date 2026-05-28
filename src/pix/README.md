# Módulo `pix`

## Propósito
Criação de cobranças PIX (PIX IN — receber). Para envio (PIX OUT), ver módulo `pix-out`.

## Endpoints
| Método | Rota | Auth |
|---|---|---|
| POST | `/pix/create` | JWT |
| POST | `/pix/:chargeId/simulate` | JWT |

## Gotchas
- Valor `amount` no body é em **reais** no nosso DTO; o adapter converte para centavos antes de enviar à Paytime (`Math.round(payload.amount * 100)`).
- Parâmetro `provider` aceita `auto | fake | paytime` — `fake` usa cobrança simulada local (útil em dev sem Paytime configurada).
- Cobrança gerada pode incluir `qr_code_text`, `copy_paste`, `emv` — use `extractQrCode(response)` no adapter para o valor canônico.

## Dependências
PaytimeModule.

## Skills relacionadas
- `paytime-integracao-endpoint`, `endpoint-financeiro-idempotente`.
