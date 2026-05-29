import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'
import { PrismaService } from 'src/prisma/prisma.service'
import { WalletService } from 'src/wallet/wallet.service'
import { AuditService } from 'src/audit/audit.service'
import { PaytimeAdapter } from './paytime.adapter'
import {
  PaytimeEstablishment,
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
  PaytimeListEstablishmentsParams,
  PaytimeListEstablishmentsResponse,
  PaytimeListTransactionsParams,
  PaytimeListTransactionsResponse,
  PaytimePixChargeRequest,
  PaytimePixChargeResponse,
  PaytimeTransaction,
} from './paytime.types'

type PaytimeCharge = {
  id: string
  walletId: string
  amount: number
  status: string
  provider: string
  externalId?: string | null
  externalReference?: string | null
}

const PAID_STATUSES = new Set(['paid', 'approved', 'completed', 'confirmed'])
const REFUND_STATUSES = new Set(['refunded', 'returned', 'reversed'])
const FAILURE_STATUSES = new Set([
  'failed',
  'rejected',
  'cancelled',
  'canceled',
  'expired',
])

@Injectable()
export class PaytimeService {
  private readonly logger = new Logger(PaytimeService.name)

  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WalletService))
    private walletService: WalletService,
    private audit: AuditService,
    private paytimeAdapter: PaytimeAdapter,
  ) {}

  isConfigured(): boolean {
    return this.paytimeAdapter.isConfigured()
  }

  isKeyAuthConfigured(): boolean {
    return this.paytimeAdapter.isKeyAuthConfigured()
  }

  isOauthConfigured(): boolean {
    return this.paytimeAdapter.isOauthConfigured()
  }

  shouldUsePaytime(requested?: string): boolean {
    return this.paytimeAdapter.shouldUsePaytime(requested)
  }

  async createPixCharge(
    payload: PaytimePixChargeRequest,
  ): Promise<PaytimePixChargeResponse> {
    return this.paytimeAdapter.createPixCharge(payload)
  }

  extractQrCode(response: PaytimePixChargeResponse): string {
    return this.paytimeAdapter.extractQrCode(response)
  }

  async listTransactions(
    params: PaytimeListTransactionsParams = {},
  ): Promise<PaytimeListTransactionsResponse> {
    return this.paytimeAdapter.listTransactions(params)
  }

  async listEstablishments(
    params: PaytimeListEstablishmentsParams = {},
  ): Promise<PaytimeListEstablishmentsResponse> {
    return this.paytimeAdapter.listEstablishments(params)
  }

  async getEstablishment(
    establishmentId: string | number,
  ): Promise<PaytimeEstablishment> {
    return this.paytimeAdapter.getEstablishment(establishmentId)
  }

  async listAllEstablishments(
    params: PaytimeListEstablishmentsParams = {},
  ): Promise<Array<PaytimeEstablishment>> {
    return this.paytimeAdapter.listAllEstablishments(params)
  }

  async loginUser(email: string, password: string): Promise<{ token: string; user: any }> {
    return this.paytimeAdapter.loginUser(email, password)
  }

  async getEstablishmentBalance(establishmentId: string | number) {
    return this.paytimeAdapter.getEstablishmentBalance(establishmentId)
  }

  async getEstablishmentExtract(
    establishmentId: string | number,
    params: PaytimeExtractParams = {},
  ): Promise<PaytimeExtractResponse> {
    return this.paytimeAdapter.getEstablishmentExtract(establishmentId, params)
  }

  async getEstablishmentTransfers(
    establishmentId: string | number,
    params: PaytimeTransfersParams = {},
  ): Promise<PaytimeTransfersResponse> {
    return this.paytimeAdapter.getEstablishmentTransfers(establishmentId, params)
  }

  async pixOutInit(
    establishmentId: string | number,
    payload: PaytimePixOutInitRequest,
  ): Promise<PaytimePixOutInitResponse> {
    return this.paytimeAdapter.pixOutInit(establishmentId, payload)
  }

  async pixOutConfirm(
    establishmentId: string | number,
    payload: PaytimePixOutConfirmRequest,
  ): Promise<PaytimePixOutConfirmResponse> {
    return this.paytimeAdapter.pixOutConfirm(establishmentId, payload)
  }

  async tedOut(
    establishmentId: string | number,
    payload: PaytimeTedOutRequest,
  ): Promise<PaytimeTedOutResponse> {
    return this.paytimeAdapter.tedOut(establishmentId, payload)
  }

  verifyWebhookSignature(rawBody: string, signature?: string): boolean {
    return this.paytimeAdapter.verifyWebhookSignature(rawBody, signature)
  }

  async syncTransactions(userId: string) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
    })

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada')
    }

    const paytimeTransactions = await this.paytimeAdapter.listAllTransactions({
      perPage: 100,
      page: 1,
    })

    const localCharges = await this.prisma.pixCharge.findMany({
      where: {
        walletId: wallet.id,
        provider: 'paytime',
      },
    })

    const chargeMap = localCharges.reduce((map, charge) => {
      if (charge.externalId) {
        map.set(charge.externalId, charge)
      }
      if (charge.externalReference) {
        map.set(charge.externalReference, charge)
      }
      return map
    }, new Map<string, typeof localCharges[number]>())

    const reconciled: Array<{ chargeId: string; action: string }> = []
    const missingLocal: Array<string> = []

    for (const transaction of paytimeTransactions) {
      const transactionId = String(
        transaction._id ??
          transaction.id ??
          transaction.external_id ??
          transaction.external_reference ??
          '',
      )
      if (!transactionId) continue

      const localCharge = chargeMap.get(transactionId)
      if (!localCharge) {
        if (this.isPaidTransaction(transaction)) {
          missingLocal.push(transactionId)
        }
        continue
      }

      const status = this.normalizeStatus(transaction.status)
      if (status === 'PAID' && localCharge.status !== 'PAID') {
        await this.settlePaytimeCharge(localCharge)
        reconciled.push({ chargeId: localCharge.id, action: 'settled' })
        continue
      }

      if (status === 'REFUNDED' && localCharge.status === 'PAID') {
        await this.refundPaytimeCharge(localCharge)
        reconciled.push({ chargeId: localCharge.id, action: 'refunded' })
        continue
      }

      if (status === 'FAILED' && localCharge.status !== 'FAILED') {
        await this.failPaytimeCharge(localCharge)
        reconciled.push({ chargeId: localCharge.id, action: 'failed' })
      }
    }

    return {
      reconciled,
      missingLocal,
      localCharges: localCharges.length,
      paytimeTransactions: paytimeTransactions.length,
    }
  }

  private normalizeStatus(
    status: unknown,
  ): 'PAID' | 'REFUNDED' | 'FAILED' | 'PENDING' {
    const normalized = String(status ?? '').toLowerCase()
    if (PAID_STATUSES.has(normalized)) return 'PAID'
    if (REFUND_STATUSES.has(normalized)) return 'REFUNDED'
    if (FAILURE_STATUSES.has(normalized)) return 'FAILED'
    return 'PENDING'
  }

  private isPaidTransaction(transaction: PaytimeTransaction) {
    return this.normalizeStatus(transaction.status) === 'PAID'
  }

  private async settlePaytimeCharge(charge: PaytimeCharge) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { id: charge.walletId },
    })

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada')
    }

    if (charge.status === 'PAID') {
      return { alreadyPaid: true, chargeId: charge.id }
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedCharge = await tx.pixCharge.update({
        where: { id: charge.id },
        data: {
          status: 'PAID',
          paidAt: new Date(),
        },
      })

      const credit = await this.walletService.credit(
        charge.walletId,
        charge.amount,
        {
          type: 'PIX_IN',
          category: 'PIX',
          status: 'COMPLETED',
          referenceId: charge.id,
          description: 'PIX recebido (reconciliação Paytime)',
        },
        tx,
      )

      await this.audit.log(
        'PAYTIME_CHARGE_SETTLED',
        {
          chargeId: updatedCharge.id,
          walletId: charge.walletId,
          amount: charge.amount,
          provider: charge.provider,
          transactionId: credit.transaction.id,
          balanceAfter: credit.wallet.balance,
        },
        { userId: wallet.userId, tx },
      )

      return { charge: updatedCharge, ...credit }
    })

    this.logger.log(`Reconciliação: cobrança Paytime ${charge.id} registrada como PAID`)

    return result
  }

  private async refundPaytimeCharge(charge: PaytimeCharge) {
    if (charge.status !== 'PAID') {
      throw new BadRequestException(
        'Cobrança Paytime não pode ser estornada porque não foi paga',
      )
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedCharge = await tx.pixCharge.update({
        where: { id: charge.id },
        data: {
          status: 'REFUNDED',
        },
      })

      const debit = await this.walletService.debit(
        charge.walletId,
        charge.amount,
        {
          type: 'REFUND',
          category: 'PIX',
          status: 'COMPLETED',
          referenceId: charge.id,
          description: 'Estorno Paytime (reconciliação)',
        },
        tx,
      )

      await this.audit.log(
        'PAYTIME_CHARGE_REFUNDED',
        {
          chargeId: updatedCharge.id,
          walletId: charge.walletId,
          amount: charge.amount,
          provider: charge.provider,
          transactionId: debit.transaction.id,
          balanceAfter: debit.wallet.balance,
        },
        { userId: debit.wallet.userId, tx },
      )

      return { charge: updatedCharge, ...debit }
    })
  }

  private async failPaytimeCharge(charge: PaytimeCharge) {
    if (charge.status === 'FAILED') {
      return { alreadyFailed: true, chargeId: charge.id }
    }

    const updatedCharge = await this.prisma.pixCharge.update({
      where: { id: charge.id },
      data: {
        status: 'FAILED',
      },
    })

    await this.audit.log(
      'PAYTIME_CHARGE_FAILED',
      {
        chargeId: updatedCharge.id,
        walletId: charge.walletId,
        amount: charge.amount,
        provider: charge.provider,
      },
      { userId: (await this.prisma.wallet.findUnique({ where: { id: charge.walletId } }))?.userId },
    )

    this.logger.log(`Reconciliação: cobrança Paytime ${charge.id} registrada como FAILED`)

    return { alreadyFailed: false, chargeId: updatedCharge.id }
  }
}
