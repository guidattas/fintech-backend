import { PaytimeEstablishment } from 'src/paytime/paytime.types'

/**
 * Credenciadora (acquirer) dona da integração Paytime.
 * Todos os estabelecimentos listados pelas chaves de integração
 * pertencem a esta credenciadora.
 */
export const CREDENCIADORA = {
  nome: process.env.CREDENCIADORA_NOME ?? 'DATTAS INTERNET LTDA',
  cnpj: (process.env.CREDENCIADORA_CNPJ ?? '28266347000108').replace(/\D/g, ''),
}

export type MappedEstablishment = {
  paytimeId: number
  brandName: string
  companyName: string
  cnpj: string
  credenciadoraNome: string
  credenciadoraCnpj: string
  email: string
  phone: string
  activationCode: string
  companyType: string
  accountType: string
  monthlyRevenue: number
  mcc: string
  status: 'ENABLED' | 'DISABLED'
  paytimeRisk: string | null
  paytimeStatus: string | null
  paytimeCategory: string | null
  paytimeSyncedAt: Date
  address: {
    street: string
    number: string
    complement: string | null
    neighborhood: string
    city: string
    state: string
    zipCode: string
  } | null
  responsible: {
    name: string
    cpf: string
    email: string
    phone: string
    birthDate: Date
  } | null
}

const digitsOnly = (value: string | null | undefined) =>
  (value ?? '').replace(/\D/g, '')

/**
 * Paytime's address has a single `street` field that often includes the number
 * (e.g. "Rua 1471"). The local schema separates them, so we try to extract a
 * trailing digit group and fall back to "S/N" when there isn't one.
 */
function splitStreetAndNumber(street: string | null | undefined) {
  const raw = (street ?? '').trim()
  if (!raw) return { street: '', number: 'S/N' }

  const match = raw.match(/^(.*?)[ ,]+(\d+[A-Za-z]?)\s*$/)
  if (match) {
    return { street: match[1].trim(), number: match[2] }
  }
  return { street: raw, number: 'S/N' }
}

function fullName(first?: string | null, last?: string | null) {
  return [first, last].filter(Boolean).join(' ').trim()
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function mapStatus(status?: string | null): 'ENABLED' | 'DISABLED' {
  const normalized = String(status ?? '').toUpperCase()
  if (normalized === 'APPROVED' || normalized === 'ACTIVE') return 'ENABLED'
  return 'DISABLED'
}

export function mapPaytimeEstablishment(
  payload: PaytimeEstablishment,
): MappedEstablishment | null {
  if (!payload.id) return null

  const cnpj = digitsOnly(payload.document)
  if (!cnpj) return null

  const brand = (payload.first_name ?? '').trim()
  const company = (payload.last_name ?? '').trim() || brand
  if (!brand) return null

  const revenue = Number(payload.revenue ?? 0)

  const { street, number } = splitStreetAndNumber(payload.address?.street)

  const address = payload.address
    ? {
        street,
        number,
        complement: payload.address.complement ?? null,
        neighborhood: (payload.address.neighborhood ?? '').trim(),
        city: (payload.address.city ?? '').trim(),
        state: (payload.address.state ?? '').trim().toUpperCase(),
        zipCode: digitsOnly(payload.address.zip_code),
      }
    : null

  // Address sub-fields are required on the local schema. Skip the relation when
  // critical pieces are missing rather than persisting invalid rows.
  const addressIsComplete =
    !!address &&
    address.street &&
    address.neighborhood &&
    address.city &&
    address.state &&
    address.zipCode

  const responsibleBirth = parseDate(payload.responsible?.birthdate)
  const responsible =
    payload.responsible &&
    payload.responsible.document &&
    payload.responsible.email &&
    responsibleBirth
      ? {
          name: fullName(
            payload.responsible.first_name,
            payload.responsible.last_name,
          ),
          cpf: digitsOnly(payload.responsible.document),
          email: payload.responsible.email,
          phone: digitsOnly(payload.responsible.phone),
          birthDate: responsibleBirth,
        }
      : null

  return {
    paytimeId: payload.id,
    brandName: brand,
    companyName: company || brand,
    cnpj,
    credenciadoraNome: CREDENCIADORA.nome,
    credenciadoraCnpj: CREDENCIADORA.cnpj,
    email: (payload.email ?? '').trim(),
    phone: digitsOnly(payload.phone_number),
    activationCode: payload.code ?? `PAYTIME-${payload.id}`,
    companyType: payload.format ?? payload.type ?? 'BUSINESS',
    accountType: payload.type === 'INDIVIDUAL' ? 'PF' : 'PJ',
    monthlyRevenue: Number.isFinite(revenue) ? revenue : 0,
    mcc: payload.category ?? 'UNKNOWN',
    status: payload.active === false ? 'DISABLED' : mapStatus(payload.status),
    paytimeRisk: payload.risk ?? null,
    paytimeStatus: payload.status ?? null,
    paytimeCategory: payload.category ?? null,
    paytimeSyncedAt: new Date(),
    address: addressIsComplete ? address : null,
    responsible,
  }
}
