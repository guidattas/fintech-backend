import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common'
import axios, { AxiosInstance } from 'axios'
import { createHmac, timingSafeEqual } from 'crypto'
import {
  PaytimeBalanceResponse,
  PaytimeEstablishment,
  PaytimeListEstablishmentsParams,
  PaytimeListEstablishmentsResponse,
  PaytimeListTransactionsParams,
  PaytimeListTransactionsResponse,
  PaytimeExtractParams,
  PaytimeExtractResponse,
  PaytimeTransfersParams,
  PaytimeTransfersResponse,
  PaytimePixOutInitRequest,
  PaytimePixOutInitResponse,
  PaytimePixOutConfirmRequest,
  PaytimePixOutConfirmResponse,
  PaytimeTedOutRequest,
  PaytimeTedOutResponse,
  PaytimeSimulateRequest,
  PaytimeSimulateResponse,
  PaytimePixChargeRequest,

  PaytimePixChargeResponse,
  PaytimeTokenResponse,
  PaytimeTransaction,
  PaytimeWebhookPayload,
} from './paytime.types'

@Injectable()
export class PaytimeAdapter {
  private readonly logger = new Logger(PaytimeAdapter.name)
  private readonly http: AxiosInstance
  private accessToken: string | null = null
  private tokenExpiresAt = 0

  constructor() {
    this.http = axios.create({
      baseURL: process.env.PAYTIME_BASE_URL ?? 'https://api.paytime.com.br',
      timeout: 30_000,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'Paytime-API-Client/1.0',
      },
    })
  }

  private getConfiguredBearerToken(): string | undefined {
    return [
      process.env.PAYTIME_BEARER_TOKEN,
      process.env.PAYTIME_ACCESS_TOKEN,
      process.env.PAYTIME_AUTHORIZATION_TOKEN,
    ].find((value) => !!value)
  }

  private getAuthHeaders(token?: string) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'Paytime-API-Client/1.0',
    }

    const integrationKey = process.env.PAYTIME_INTEGRATION_KEY
    const xToken = process.env.PAYTIME_X_TOKEN
    const authKey = process.env.PAYTIME_AUTHENTICATION_KEY
    const establishmentId = process.env.PAYTIME_ESTABLISHMENT_ID
    const bearerToken = token ?? this.getConfiguredBearerToken()

    if (integrationKey) {
      headers['integration-key'] = integrationKey
    }

    if (xToken) {
      headers['x-token'] = xToken
    }

    if (authKey) {
      headers['authentication-key'] = authKey
    }

    if (establishmentId) {
      headers.establishment_id = establishmentId
    }

    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`
    }

    return headers
  }

  private async getAccessToken(): Promise<string> {
    if (!process.env.PAYTIME_INTEGRATION_KEY) {
      throw new ServiceUnavailableException(
        'Paytime Auth não configurado. Defina PAYTIME_INTEGRATION_KEY, PAYTIME_AUTHENTICATION_KEY e PAYTIME_X_TOKEN.',
      )
    }

    if (this.accessToken && Date.now() < this.tokenExpiresAt - 60_000) {
      return this.accessToken
    }

    const tokenPath = process.env.PAYTIME_TOKEN_PATH ?? '/v1/auth/login'

    try {
      const { data } = await this.http.post<PaytimeTokenResponse>(tokenPath, {
        'integration-key': process.env.PAYTIME_INTEGRATION_KEY,
        'authentication-key': process.env.PAYTIME_AUTHENTICATION_KEY,
        'x-token': process.env.PAYTIME_X_TOKEN,
      })

      this.accessToken = data.token ?? data.access_token
      if (!this.accessToken) {
        throw new Error('Resposta de autenticação Paytime sem token')
      }

      this.tokenExpiresAt = Date.now() + (data.expires_in ?? 30 * 60) * 1000

      return this.accessToken
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro ao autenticar na Paytime', {
          status: error.response?.status,
          path: tokenPath,
          response: error.response?.data,
        })
      } else {
        this.logger.error('Erro ao autenticar na Paytime', error)
      }

      throw new ServiceUnavailableException(
        'Falha na autenticação Paytime. Verifique integration-key, authentication-key e x-token.',
      )
    }
  }

  async createPixCharge(
    payload: PaytimePixChargeRequest,
  ): Promise<PaytimePixChargeResponse> {
    const path =
      process.env.PAYTIME_PIX_CHARGE_PATH ?? '/v1/marketplace/transactions'

    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )

    try {
      const { data } = await this.http.post<PaytimePixChargeResponse>(
        path,
        {
          payment_type: 'PIX',
          amount: Math.round(payload.amount * 100),
          interest: process.env.PAYTIME_PIX_INTEREST ?? 'CLIENT',
          reference_id: payload.external_id,
          info_additional: [
            {
              key: 'external_id',
              value: payload.external_id,
            },
            ...(payload.description
              ? [{ key: 'description', value: payload.description }]
              : []),
          ],
        },
        {
          headers: authHeaders,
        },
      )

      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro ao criar cobrança PIX na Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
      } else {
        this.logger.error('Erro ao criar cobrança PIX na Paytime', error)
      }

      throw new ServiceUnavailableException(
        'Não foi possível criar cobrança PIX na Paytime. Verifique credenciais e endpoints.',
      )
    }
  }

  async listTransactions(
    params: PaytimeListTransactionsParams = {},
  ): Promise<PaytimeListTransactionsResponse> {
    const path = process.env.PAYTIME_TRANSACTIONS_PATH ?? '/v1/marketplace/transactions'
    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )

    const requestParams: Record<string, unknown> = {}
    if (params.filters) {
      requestParams.filters =
        typeof params.filters === 'string'
          ? params.filters
          : JSON.stringify(params.filters)
    }
    if (params.search) {
      requestParams.search = params.search
    }
    if (params.perPage !== undefined) {
      requestParams.perPage = params.perPage
    }
    if (params.page !== undefined) {
      requestParams.page = params.page
    }
    if (params.sorters) {
      requestParams.sorters =
        typeof params.sorters === 'string'
          ? params.sorters
          : JSON.stringify(params.sorters)
    }

    try {
      const { data } = await this.http.get<PaytimeListTransactionsResponse>(path, {
        headers: authHeaders,
        params: requestParams,
      })

      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro ao listar transações Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
      } else {
        this.logger.error('Erro ao listar transações Paytime', error)
      }

      throw new ServiceUnavailableException(
        'Não foi possível listar transações Paytime. Verifique credenciais e endpoint.',
      )
    }
  }

  async listEstablishments(
    params: PaytimeListEstablishmentsParams = {},
  ): Promise<PaytimeListEstablishmentsResponse> {
    const path =
      process.env.PAYTIME_ESTABLISHMENTS_PATH ?? '/v1/marketplace/establishments'
    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )

    const requestParams: Record<string, unknown> = {}
    if (params.filters) {
      requestParams.filters =
        typeof params.filters === 'string'
          ? params.filters
          : JSON.stringify(params.filters)
    }
    if (params.search) {
      requestParams.search = params.search
    }
    if (params.perPage !== undefined) {
      requestParams.perPage = params.perPage
    }
    if (params.page !== undefined) {
      requestParams.page = params.page
    }
    if (params.sorters) {
      requestParams.sorters =
        typeof params.sorters === 'string'
          ? params.sorters
          : JSON.stringify(params.sorters)
    }

    try {
      const { data } = await this.http.get<PaytimeListEstablishmentsResponse>(
        path,
        {
          headers: authHeaders,
          params: requestParams,
        },
      )

      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro ao listar estabelecimentos Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
      } else {
        this.logger.error('Erro ao listar estabelecimentos Paytime', error)
      }

      throw new ServiceUnavailableException(
        'Não foi possível listar estabelecimentos Paytime. Verifique credenciais e endpoint.',
      )
    }
  }

  async getEstablishment(
    establishmentId: string | number,
  ): Promise<PaytimeEstablishment> {
    const basePath =
      process.env.PAYTIME_ESTABLISHMENTS_PATH ?? '/v1/marketplace/establishments'
    const path = `${basePath}/${establishmentId}`
    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )

    try {
      const { data } = await this.http.get<PaytimeEstablishment>(path, {
        headers: authHeaders,
      })

      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro ao buscar estabelecimento Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
      } else {
        this.logger.error('Erro ao buscar estabelecimento Paytime', error)
      }

      throw new ServiceUnavailableException(
        'Não foi possível buscar o estabelecimento Paytime. Verifique credenciais e endpoint.',
      )
    }
  }

  async listAllEstablishments(
    params: PaytimeListEstablishmentsParams = {},
  ): Promise<Array<PaytimeEstablishment>> {
    const perPage = Number(params.perPage ?? 100)
    let page = Number(params.page ?? 1)
    const results: Array<PaytimeEstablishment> = []

    while (true) {
      const response = await this.listEstablishments({
        ...params,
        perPage,
        page,
      })

      results.push(...response.data)

      if (page >= response.lastPage) break
      page += 1
    }

    return results
  }

  async listAllTransactions(
    params: PaytimeListTransactionsParams = {},
  ): Promise<Array<PaytimeTransaction>> {
    const perPage = Number(params.perPage ?? 100)
    let page = Number(params.page ?? 1)
    const results: Array<PaytimeTransaction> = []

    while (true) {
      const response = await this.listTransactions({
        ...params,
        perPage,
        page,
      })

      results.push(...response.data)

      if (page >= response.lastPage) break
      page += 1
    }

    return results
  }

  async loginUser(email: string, password: string): Promise<{ token: string; user: any }> {
    const endpoints = [
      process.env.PAYTIME_USER_LOGIN_PATH,
      '/v1/auth/login',
      '/v1/users/login',
      '/v1/marketplace/users/login',
    ].filter(Boolean)

    let lastError: any = null

    for (const path of endpoints) {
      try {
        const { data } = await this.http.post(path, {
          email,
          password,
        })

        return {
          token: data.token ?? data.access_token,
          user: data.user ?? data,
        }
      } catch (error) {
        lastError = error
        if (axios.isAxiosError(error) && error.response?.status !== 404) {
          // If it's not a 404, it might be a real auth error, so try next endpoint
          continue
        }
        continue
      }
    }

    this.logger.error('Erro ao autenticar usuário Paytime - nenhum endpoint disponível', lastError)
    throw new BadRequestException('Email ou senha inválidos')
  }

  async getEstablishmentBalance(
    establishmentId: string | number,
  ): Promise<PaytimeBalanceResponse> {
    const path =
      process.env.PAYTIME_BALANCE_PATH ??
      '/v1/marketplace/establishments/balance'
    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )
    authHeaders.establishment_id = String(establishmentId)

    try {
      const { data } = await this.http.get<PaytimeBalanceResponse>(path, {
        headers: authHeaders,
      })
      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro ao consultar saldo Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
      } else {
        this.logger.error('Erro ao consultar saldo Paytime', error)
      }

      throw new ServiceUnavailableException(
        'Não foi possível consultar o saldo Paytime. Verifique credenciais e establishment_id.',
      )
    }
  }

  async getEstablishmentExtract(
    establishmentId: string | number,
    params: PaytimeExtractParams = {},
  ): Promise<PaytimeExtractResponse> {
    const path =
      process.env.PAYTIME_EXTRACT_PATH ??
      '/v1/marketplace/establishments/extract'
    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )
    authHeaders.establishment_id = String(establishmentId)

    const requestParams: Record<string, unknown> = {}
    if (params.filters) {
      requestParams.filters =
        typeof params.filters === 'string'
          ? params.filters
          : JSON.stringify(params.filters)
    }
    if (params.search) {
      requestParams.search = params.search
    }
    if (params.perPage !== undefined) {
      requestParams.perPage = params.perPage
    }
    if (params.page !== undefined) {
      requestParams.page = params.page
    }
    if (params.sorters) {
      requestParams.sorters =
        typeof params.sorters === 'string'
          ? params.sorters
          : JSON.stringify(params.sorters)
    }

    try {
      const { data } = await this.http.get<PaytimeExtractResponse>(path, {
        headers: authHeaders,
        params: requestParams,
      })
      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro ao consultar extrato Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
      } else {
        this.logger.error('Erro ao consultar extrato Paytime', error)
      }

      throw new ServiceUnavailableException(
        'Não foi possível consultar o extrato Paytime. Verifique credenciais e establishment_id.',
      )
    }
  }

  /**
   * PIX OUT — INIT
   * Valida chave PIX, identifica recebedor e cria transferência pendente.
   * Nenhum valor é debitado nesta etapa.
   * POST /v1/marketplace/banking/transfers/pix-init
   */
  async pixOutInit(
    establishmentId: string | number,
    payload: PaytimePixOutInitRequest,
  ): Promise<PaytimePixOutInitResponse> {
    const path =
      process.env.PAYTIME_PIX_OUT_INIT_PATH ??
      '/v1/marketplace/banking/transfers/pix-init'

    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )
    authHeaders.establishment_id = String(establishmentId)

    try {
      const { data } = await this.http.post<PaytimePixOutInitResponse>(
        path,
        payload,
        { headers: authHeaders },
      )
      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro no INIT PIX OUT Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
        throw new BadRequestException(
          (error.response?.data as any)?.message ??
            'Não foi possível iniciar o pagamento PIX. Verifique a chave informada.',
        )
      }
      throw new ServiceUnavailableException('Serviço Paytime indisponível.')
    }
  }

  /**
   * PIX OUT — CONFIRM
   * Efetiva o débito após validação do PIN pelo parceiro.
   * Esta etapa é irreversível.
   * Endpoint configurável via PAYTIME_PIX_OUT_CONFIRM_PATH
   */
  async pixOutConfirm(
    establishmentId: string | number,
    payload: PaytimePixOutConfirmRequest,
  ): Promise<PaytimePixOutConfirmResponse> {
    const path =
      process.env.PAYTIME_PIX_OUT_CONFIRM_PATH ??
      '/v1/marketplace/banking/transfers/pix-confirm'

    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )
    authHeaders.establishment_id = String(establishmentId)

    try {
      const { data } = await this.http.post<PaytimePixOutConfirmResponse>(
        path,
        payload,
        { headers: authHeaders },
      )
      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro no CONFIRM PIX OUT Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
        throw new BadRequestException(
          (error.response?.data as any)?.message ??
            'Não foi possível confirmar o pagamento PIX.',
        )
      }
      throw new ServiceUnavailableException('Serviço Paytime indisponível.')
    }
  }

  /**
   * TED OUT
   * Cria e efetiva transferência bancária via TED. Operação irreversível.
   * POST /v1/marketplace/banking/transfers/ted
   */
  async tedOut(
    establishmentId: string | number,
    payload: PaytimeTedOutRequest,
  ): Promise<PaytimeTedOutResponse> {
    const path =
      process.env.PAYTIME_TED_OUT_PATH ??
      '/v1/marketplace/banking/transfers/ted'

    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )
    authHeaders.establishment_id = String(establishmentId)

    try {
      const { data } = await this.http.post<PaytimeTedOutResponse>(
        path,
        payload,
        { headers: authHeaders },
      )
      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro na TED OUT Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
        throw new BadRequestException(
          (error.response?.data as any)?.message ??
            'Não foi possível realizar a transferência TED.',
        )
      }
      throw new ServiceUnavailableException('Serviço Paytime indisponível.')
    }
  }

  async getEstablishmentTransfers(
    establishmentId: string | number,
    params: PaytimeTransfersParams = {},
  ): Promise<PaytimeTransfersResponse> {
    const path =
      process.env.PAYTIME_TRANSFERS_PATH ??
      '/v1/marketplace/establishments/transfers'
    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )
    authHeaders.establishment_id = String(establishmentId)

    const requestParams: Record<string, unknown> = {}
    if (params.filters) {
      requestParams.filters =
        typeof params.filters === 'string'
          ? params.filters
          : JSON.stringify(params.filters)
    }
    if (params.search) {
      requestParams.search = params.search
    }
    if (params.perPage !== undefined) {
      requestParams.perPage = params.perPage
    }
    if (params.page !== undefined) {
      requestParams.page = params.page
    }
    if (params.sorters) {
      requestParams.sorters =
        typeof params.sorters === 'string'
          ? params.sorters
          : JSON.stringify(params.sorters)
    }

    try {
      const { data } = await this.http.get<PaytimeTransfersResponse>(path, {
        headers: authHeaders,
        params: requestParams,
      })
      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro ao listar transferências Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
      } else {
        this.logger.error('Erro ao listar transferências Paytime', error)
      }

      throw new ServiceUnavailableException(
        'Não foi possível listar as transferências Paytime. Verifique credenciais e establishment_id.',
      )
    }
  }

  /**
   * Simulação de valores de transação
   * POST /v1/marketplace/transactions/simulate
   * Retorna taxas e valores líquidos para crédito (parcelas), débito e PIX.
   */
  async simulateTransaction(
    establishmentId: string | number,
    payload: PaytimeSimulateRequest,
  ): Promise<PaytimeSimulateResponse> {
    const path = '/v1/marketplace/transactions/simulate'
    const bearerToken = this.getConfiguredBearerToken()
    const authHeaders = this.getAuthHeaders(
      bearerToken ?? (await this.getAccessToken()),
    )
    authHeaders.establishment_id = String(establishmentId)

    try {
      const { data } = await this.http.post<PaytimeSimulateResponse>(
        path,
        payload,
        { headers: authHeaders },
      )
      return data
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.error('Erro na simulação de transação Paytime', {
          status: error.response?.status,
          path,
          response: error.response?.data,
        })
        throw new BadRequestException(
          (error.response?.data as any)?.message ??
            'Não foi possível simular a transação.',
        )
      }
      throw new ServiceUnavailableException('Serviço Paytime indisponível.')
    }
  }

  verifyWebhookSignature(rawBody: string, signature?: string): boolean {
    const secret = process.env.PAYTIME_WEBHOOK_SECRET
    if (!secret || secret === 'SEU_WEBHOOK_SECRET') {
      this.logger.warn(
        'PAYTIME_WEBHOOK_SECRET não configurado — webhook aceito sem validação (apenas dev)',
      )
      return process.env.NODE_ENV !== 'production'
    }

    if (!signature) return false

    const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
    const received = signature.replace(/^sha256=/, '')

    try {
      return timingSafeEqual(
        Buffer.from(expected, 'hex'),
        Buffer.from(received, 'hex'),
      )
    } catch {
      return expected === received
    }
  }

  extractQrCode(response: PaytimePixChargeResponse): string {
    return (
      response.qr_code_text ?? response.copy_paste ?? response.emv ?? ''
    )
  }

  isConfigured(): boolean {
    return this.isKeyAuthConfigured() || this.isOauthConfigured()
  }

  isKeyAuthConfigured(): boolean {
    return !!(
      process.env.PAYTIME_X_TOKEN ||
      process.env.PAYTIME_AUTHENTICATION_KEY ||
      process.env.PAYTIME_INTEGRATION_KEY ||
      this.getConfiguredBearerToken()
    )
  }

  isOauthConfigured(): boolean {
    return !!(
      process.env.PAYTIME_INTEGRATION_KEY &&
      process.env.PAYTIME_AUTHENTICATION_KEY &&
      process.env.PAYTIME_X_TOKEN
    )
  }

  shouldUsePaytime(requested?: string): boolean {
    const mode = requested ?? (process.env.PIX_PROVIDER as string) ?? 'auto'
    if (mode === 'fake') return false
    if (mode === 'paytime') {
      if (!this.isConfigured()) {
        throw new BadRequestException(
          'Paytime não configurado. Defina credenciais Paytime no .env',
        )
      }
      return true
    }
    return this.isConfigured()
  }
}
