export type PaytimeTokenResponse = {
  token?: string
  type?: string
  access_token: string
  token_type?: string
  expires_in?: number
}

export type PaytimePixChargeRequest = {
  amount: number
  description?: string
  external_id: string
}

export type PaytimePixChargeResponse = {
  id?: string
  _id?: string
  status: string
  amount: number
  original_amount?: number
  type?: string
  qr_code?: string
  qr_code_text?: string
  copy_paste?: string
  emv?: string
}

export type PaytimeListTransactionsParams = {
  filters?: string | Record<string, unknown>
  search?: string
  perPage?: number | string
  page?: number | string
  sorters?: string | Record<string, unknown>
}

export type PaytimeListTransactionsResponse = {
  total: number
  perPage: number
  page: number
  lastPage: number
  data: Array<Record<string, unknown>>
}

export type PaytimeTransaction = {
  id?: string
  _id?: string
  external_id?: string
  external_reference?: string
  status?: string
  type?: string
  amount?: number
  created_at?: string
  createdAt?: string
  data?: Record<string, unknown>
  [key: string]: unknown
}

export type PaytimeListEstablishmentsParams = {
  filters?: string | Record<string, unknown>
  search?: string
  perPage?: number | string
  page?: number | string
  sorters?: string | Array<Record<string, unknown>>
}

export type PaytimeEstablishmentAddress = {
  zip_code?: string | null
  street?: string | null
  neighborhood?: string | null
  city?: string | null
  state?: string | null
  complement?: string | null
}

export type PaytimeEstablishmentResponsible = {
  id?: number
  first_name?: string | null
  last_name?: string | null
  email?: string | null
  document?: string | null
  phone?: string | null
  birthdate?: string | null
}

export type PaytimeEstablishment = {
  id: number
  type?: string | null
  first_name?: string | null
  last_name?: string | null
  document?: string | null
  birthdate?: string | null
  phone_number?: string | null
  active?: boolean
  revenue?: string | number | null
  format?: string | null
  email?: string | null
  risk?: string | null
  status?: string | null
  address?: PaytimeEstablishmentAddress | null
  category?: string | null
  code?: string | null
  created_at?: string | null
  updated_at?: string | null
  deleted_at?: string | null
  responsible?: PaytimeEstablishmentResponsible | null
}

export type PaytimeListEstablishmentsResponse = {
  total: number
  page: number
  perPage: number
  lastPage: number
  data: Array<PaytimeEstablishment>
}

export type PaytimeWebhookPayload = {
  event?: string
  type?: string
  data?: {
    id?: string
    external_id?: string
    charge_id?: string
    local_charge_id?: string
    status?: string
    amount?: number
    [key: string]: unknown
  }
  id?: string
  status?: string
  amount?: number
  external_id?: string
  charge_id?: string
  reason?: string
}
