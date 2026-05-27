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

export type PaytimeBalanceResponse = {
  total_balance: number
  blocked_balance: number
  balance: number
}

export type PaytimeExtractAdditionalInfo = {
  old_balance?: number
  current_balance?: number
  [key: string]: unknown
}

export type PaytimeExtractEntry = {
  id?: string | number
  type?: string // FEES, PIX, TED, BILLET, P2P
  modality?: string // IN, OUT
  created_at?: string
  description?: string
  gateway_key?: string
  amount?: number // centavos, negativo para OUT
  status?: string
  additionalInformation?: PaytimeExtractAdditionalInfo
  [key: string]: unknown
}

export type PaytimeExtractResponse = {
  total: number
  perPage: number
  page: number
  lastPage: number
  data: Array<PaytimeExtractEntry>
}

export type PaytimeExtractParams = {
  filters?: string | Record<string, unknown>
  search?: string
  perPage?: number | string
  page?: number | string
  sorters?: string | Record<string, unknown>
}

export type PaytimeTransferParty = {
  account_number?: string
  account_check_digit?: string
  establishment?: {
    id?: number
    first_name?: string
    last_name?: string | null
    document?: string
  }
  marketplace?: {
    id?: number
    first_name?: string
    last_name?: string | null
    document?: string
  }
  representative?: {
    id?: number
    first_name?: string
    last_name?: string | null
    document?: string
  }
  type?: string
}

export type PaytimeTransferEntry = {
  _id?: string
  type?: string // TED, P2P, PIX, WITHDRAW
  status?: string // CREATED, PENDING, PAID, FAILED, REFUNDED, CANCELED, PROCESSING
  amount?: number // centavos
  original_amount?: number
  establishment_id?: string
  gateway_key?: string
  gateway_authorization?: string
  expected_at?: string
  recipient?: PaytimeTransferParty
  payer?: PaytimeTransferParty
  history?: Array<Record<string, unknown>>
  method?: string // IN ou OUT
  pixKey?: string
  end_to_end?: string
  description?: string | null
  reprocessed?: boolean
  created_at?: string
  updated_at?: string
  fees?: number
  user?: Record<string, unknown>
  [key: string]: unknown
}

export type PaytimeTransfersResponse = {
  total: number
  perPage: number
  page: number
  lastPage: number
  data: Array<PaytimeTransferEntry>
}

export type PaytimeTransfersParams = {
  filters?: string | Record<string, unknown>
  search?: string
  perPage?: number | string
  page?: number | string
  sorters?: string | Array<Record<string, unknown>>
}

// PIX OUT — INIT
// POST /v1/marketplace/banking/transfers/pix-init
export type PaytimePixOutInitRequest = {
  type: 'HASH' | 'CPF' | 'CNPJ' | 'EMAIL' | 'PHONE' | 'RANDOM' | string
  key?: string        // obrigatório quando type != HASH
  hash_code?: string  // obrigatório quando type == HASH
}

export type PaytimePixOutRecipient = {
  first_name?: string
  document?: string
  bank_ispb?: string
  bank_name?: string
  routing_number?: string
  account_number?: string
  account_type?: string
  pix_key?: string
  pix_key_type?: string
  type?: string
  [key: string]: unknown
}

export type PaytimePixOutInitResponse = {
  _id?: string
  type?: string
  status?: string
  establishment_id?: string
  init_type?: string
  pixKey?: string
  recipient?: PaytimePixOutRecipient
  payer?: Record<string, unknown>
  method?: string
  description?: string
  init_id?: string
  end_to_end?: string
  expected_at?: string
  fees_details?: unknown[]
  gateway_authorization?: string
  reprocessed?: boolean
  created_at?: string
  updated_at?: string
  [key: string]: unknown
}

// PIX OUT — CONFIRM
// POST /v1/marketplace/banking/transfers/pix-confirm
export type PaytimePixOutConfirmRequest = {
  type: string        // mesmo type do INIT
  key?: string        // chave PIX (obrigatória quando type != HASH)
  hash_code?: string  // código copia e cola (obrigatório quando type == HASH)
  amount: number      // valor em centavos
  init_id: string     // init_id retornado pelo INIT
}

export type PaytimePixOutConfirmResponse = {
  _id?: string
  id?: string
  status?: string
  amount?: number
  created_at?: string
  [key: string]: unknown
}

// TED OUT
// POST /v1/marketplace/banking/transfers/ted
export type PaytimeTedOutRequest = {
  first_name: string
  last_name: string
  document: string   // CPF ou CNPJ
  phone_number: string
  email: string
  bank_account: {
    bank_code: string
    routing_number: string
    routing_check_digit?: string
    account_number: string
    account_check_digit: string
    type: 'CHECKING' | 'SAVINGS'
    main?: boolean
  }
  recipient: {
    amount: number   // centavos
    expected_at?: string // "YYYYMMDD"
  }
}

export type PaytimeTedOutResponse = {
  _id?: string
  type?: string
  status?: string
  amount?: number
  original_amount?: number
  establishment_id?: string
  gateway_key?: string
  gateway_authorization?: string
  expected_at?: string
  recipient?: Record<string, unknown>
  payer?: Record<string, unknown>
  history?: Array<{ status: string; created_at: string; _id: string }>
  method?: string
  end_to_end?: string
  description?: string
  reprocessed?: boolean
  created_at?: string
  updated_at?: string
  fees?: number
  [key: string]: unknown
}

// Transaction Simulate
// POST /v1/marketplace/transactions/simulate
export type PaytimeSimulateRequest = {
  amount: number              // centavos
  flag_id: 1 | 2 | 3 | 4 | 5 | 6 | 8  // 1=MASTERCARD, 2=VISA, 3=ELO, 4=AMEX, 5=HIPER, 6=OTHERS, 8=BACEN(PIX)
  gateway_id?: 1 | 2 | 4     // 1=ZOOP, 2=PAGSEGURO, 4=SUBPAYTIME
  modality: 'ONLINE' | 'PHYSICAL' | 'TAP_PHONE'
  interest: 'CLIENT' | 'ESTABLISHMENT'
  antifraud_type?: 'THREEDS' | 'IDPAY'
}

export type PaytimeSimulateInstallment = {
  total: number       // centavos que o estabelecimento recebe
  installment: number // centavos por parcela
}

export type PaytimeSimulateResponse = {
  amount: number
  simulation: {
    credit: Record<string, PaytimeSimulateInstallment>  // "1x", "2x", ...
    debit?: number
    pix?: number
  }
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
