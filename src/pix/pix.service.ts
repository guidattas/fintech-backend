import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { PixCharge } from '@prisma/client'
import { randomUUID } from 'crypto'
import { AuditAction } from 'src/audit/audit.constants'
import { AuditService } from 'src/audit/audit.service'
import { PaytimeService } from 'src/paytime/paytime.service'
import { PrismaService } from 'src/prisma/prisma.service'
import { RealtimeService } from 'src/realtime/realtime.service'
import { WalletService } from 'src/wallet/wallet.service'
import { CreatePixDto } from './dto/create-pix.dto'

type SettleSource = 'simulate' | 'webhook'

@Injectable()
export class PixService {
  constructor(
    private prisma: PrismaService,
    private walletService: WalletService,
    private audit: AuditService,
    private realtime: RealtimeService,
    private paytime: PaytimeService,
  ) {}

  async create(userId: string, dto: CreatePixDto, ip?: string) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
      include: { user: true },
    })

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada')
    }

    const usePaytime = this.paytime.shouldUsePaytime(dto.provider)

    if (usePaytime) {
      return this.createPaytimeCharge(userId, wallet.id, dto, ip)
    }

    return this.createFakeCharge(userId, wallet.id, dto, ip)
  }

  private async createFakeCharge(
    userId: string,
    walletId: string,
    dto: CreatePixDto,
    ip?: string,
  ) {
    const pixId = randomUUID()
    const qrCode = `PIX-FAKE|${pixId}|${dto.amount}|${walletId}`

    const charge = await this.prisma.pixCharge.create({
      data: {
        amount: dto.amount,
        status: 'PENDING',
        qrCode,
        walletId,
        provider: 'fake',
      },
    })

    await this.logChargeCreated(userId, charge, dto.description, ip)

    return {
      id: charge.id,
      provider: 'fake',
      amount: charge.amount,
      status: charge.status,
      qrCode: charge.qrCode,
      description: dto.description,
      message: 'Use POST /pix/:id/simulate para simular o pagamento',
    }
  }

  private async createPaytimeCharge(
    userId: string,
    walletId: string,
    dto: CreatePixDto,
    ip?: string,
  ) {
    const externalReference = randomUUID()

    const paytimeCharge = await this.paytime.createPixCharge({
      amount: dto.amount,
      description: dto.description,
      external_id: externalReference,
    })

    const paytimeId = paytimeCharge._id ?? paytimeCharge.id
    const qrCode = this.paytime.extractQrCode(paytimeCharge)

    const charge = await this.prisma.pixCharge.create({
      data: {
        amount: dto.amount,
        status: 'PENDING',
        qrCode,
        walletId,
        provider: 'paytime',
        externalId: paytimeId,
        externalReference,
        metadata: paytimeCharge as object,
      },
    })

    await this.logChargeCreated(userId, charge, dto.description, ip, {
      paytimeId,
      externalReference,
    })

    return {
      id: charge.id,
      provider: 'paytime',
      externalId: paytimeId,
      amount: charge.amount,
      status: charge.status,
      qrCode: charge.qrCode,
      description: dto.description,
      message: 'Aguardando pagamento via Paytime (webhook creditará automaticamente)',
    }
  }

  private async logChargeCreated(
    userId: string,
    charge: PixCharge,
    description: string | undefined,
    ip?: string,
    extra?: Record<string, unknown>,
  ) {
    await this.audit.log(
      AuditAction.PIX_CHARGE_CREATED,
      {
        chargeId: charge.id,
        walletId: charge.walletId,
        amount: charge.amount,
        provider: charge.provider,
        description,
        ...extra,
      },
      { userId, ip },
    )

    this.realtime.notification(userId, {
      type: 'info',
      title: 'Cobrança PIX criada',
      message: `Aguardando pagamento de R$ ${charge.amount.toFixed(2)}`,
    })
  }

  async simulatePayment(userId: string, chargeId: string, ip?: string) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
    })

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada')
    }

    const charge = await this.prisma.pixCharge.findFirst({
      where: { id: chargeId, walletId: wallet.id },
    })

    if (!charge) {
      throw new NotFoundException('Cobrança PIX não encontrada')
    }

    if (charge.provider === 'paytime') {
      throw new BadRequestException(
        'Cobrança Paytime não pode ser simulada. Aguarde o webhook de pagamento.',
      )
    }

    const result = await this.settleCharge(charge, wallet.userId, 'simulate', ip)

    return {
      message: 'Pagamento PIX simulado com sucesso',
      charge: {
        id: result.charge.id,
        amount: result.charge.amount,
        status: result.charge.status,
        paidAt: result.charge.paidAt,
      },
      transaction: result.transaction,
      wallet: {
        id: result.wallet.id,
        balance: result.wallet.balance,
        saldo: result.wallet.balance,
      },
    }
  }

  async settleFromWebhook(
    lookup: { chargeId?: string; externalId?: string },
    webhookPayload?: Record<string, unknown>,
  ) {
    const charge = await this.prisma.pixCharge.findFirst({
      where: {
        OR: [
          lookup.chargeId ? { id: lookup.chargeId } : undefined,
          lookup.externalId ? { externalId: lookup.externalId } : undefined,
          lookup.externalId
            ? { externalReference: lookup.externalId }
            : undefined,
        ].filter(Boolean) as { id?: string; externalId?: string; externalReference?: string }[],
      },
    })

    if (!charge) {
      throw new NotFoundException('Cobrança PIX não encontrada para webhook')
    }

    if (charge.status === 'PAID') {
      return { alreadyPaid: true, chargeId: charge.id }
    }

    const wallet = await this.prisma.wallet.findUnique({
      where: { id: charge.walletId },
    })

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada')
    }

    const result = await this.settleCharge(
      charge,
      wallet.userId,
      'webhook',
      undefined,
      webhookPayload,
    )

    return {
      alreadyPaid: false,
      chargeId: result.charge.id,
      transactionId: result.transaction.id,
      saldo: result.wallet.balance,
    }
  }

  async refundFromWebhook(
    lookup: { chargeId?: string; externalId?: string },
    webhookPayload?: Record<string, unknown>,
  ) {
    const charge = await this.prisma.pixCharge.findFirst({
      where: {
        OR: [
          lookup.chargeId ? { id: lookup.chargeId } : undefined,
          lookup.externalId ? { externalId: lookup.externalId } : undefined,
          lookup.externalId
            ? { externalReference: lookup.externalId }
            : undefined,
        ].filter(Boolean) as { id?: string; externalId?: string; externalReference?: string }[],
      },
    })

    if (!charge) {
      throw new NotFoundException('Cobrança PIX não encontrada para webhook')
    }

    if (charge.status === 'REFUNDED') {
      return { alreadyRefunded: true, chargeId: charge.id }
    }

    if (charge.status !== 'PAID') {
      throw new BadRequestException(
        'Cobrança PIX não pode ser estornada porque não foi paga',
      )
    }

    const wallet = await this.prisma.wallet.findUnique({
      where: { id: charge.walletId },
    })

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada')
    }

    const result = await this.prisma.$transaction(async (tx) => {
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
          description: 'Estorno Paytime',
        },
        tx,
      )

      await this.audit.log(
        AuditAction.PAYTIME_CHARGE_REFUNDED,
        {
          chargeId: updatedCharge.id,
          walletId: charge.walletId,
          amount: charge.amount,
          provider: charge.provider,
          transactionId: debit.transaction.id,
          balanceAfter: debit.wallet.balance,
          webhook: webhookPayload,
        },
        { userId: wallet.userId, tx },
      )

      return { charge: updatedCharge, ...debit }
    })

    const saldo = result.wallet.balance

    this.realtime.balanceUpdated(wallet.userId, {
      walletId: charge.walletId,
      saldo,
      balance: saldo,
    })

    this.realtime.notification(wallet.userId, {
      type: 'warning',
      title: 'Estorno Paytime',
      message: `Estorno registrado de R$ ${result.charge.amount.toFixed(2)}`,
    })

    return {
      alreadyRefunded: false,
      chargeId: result.charge.id,
      transactionId: result.transaction.id,
      saldo,
    }
  }

  async failFromWebhook(
    lookup: { chargeId?: string; externalId?: string },
    webhookPayload?: Record<string, unknown>,
  ) {
    const charge = await this.prisma.pixCharge.findFirst({
      where: {
        OR: [
          lookup.chargeId ? { id: lookup.chargeId } : undefined,
          lookup.externalId ? { externalId: lookup.externalId } : undefined,
          lookup.externalId
            ? { externalReference: lookup.externalId }
            : undefined,
        ].filter(Boolean) as { id?: string; externalId?: string; externalReference?: string }[],
      },
    })

    if (!charge) {
      throw new NotFoundException('Cobrança PIX não encontrada para webhook')
    }

    if (charge.status === 'FAILED') {
      return { alreadyFailed: true, chargeId: charge.id }
    }

    const updatedCharge = await this.prisma.pixCharge.update({
      where: { id: charge.id },
      data: {
        status: 'FAILED',
      },
    })

    const wallet = await this.prisma.wallet.findUnique({
      where: { id: charge.walletId },
    })

    const userId = wallet?.userId

    await this.audit.log(
      AuditAction.PAYTIME_CHARGE_FAILED,
      {
        chargeId: updatedCharge.id,
        walletId: charge.walletId,
        amount: charge.amount,
        provider: charge.provider,
        webhook: webhookPayload,
      },
      { userId },
    )

    if (userId) {
      this.realtime.notification(userId, {
        type: 'warning',
        title: 'Cobrança Paytime falhou',
        message: `Cobrança de R$ ${charge.amount.toFixed(2)} não foi concluída`,
      })
    }

    return {
      alreadyFailed: false,
      chargeId: updatedCharge.id,
      status: updatedCharge.status,
    }
  }

  private async settleCharge(
    charge: PixCharge,
    userId: string,
    source: SettleSource,
    ip?: string,
    webhookPayload?: Record<string, unknown>,
  ) {
    if (charge.status === 'PAID') {
      throw new BadRequestException('Cobrança PIX já paga')
    }

    const description =
      source === 'webhook'
        ? 'PIX recebido (Paytime)'
        : 'PIX recebido (simulado)'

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
          description,
        },
        tx,
      )

      const auditAction =
        source === 'webhook'
          ? AuditAction.PIX_PAYMENT_RECEIVED
          : AuditAction.PIX_PAYMENT_SIMULATED

      await this.audit.log(
        auditAction,
        {
          chargeId: updatedCharge.id,
          walletId: charge.walletId,
          amount: charge.amount,
          provider: charge.provider,
          transactionId: credit.transaction.id,
          balanceAfter: credit.wallet.balance,
          webhook: webhookPayload,
        },
        { userId, ip, tx },
      )

      return { charge: updatedCharge, ...credit }
    })

    const saldo = result.wallet.balance

    this.realtime.balanceUpdated(userId, {
      walletId: charge.walletId,
      saldo,
      balance: saldo,
    })

    this.realtime.pixReceived(userId, {
      chargeId: result.charge.id,
      amount: result.charge.amount,
      transactionId: result.transaction.id,
      saldo,
    })

    this.realtime.notification(userId, {
      type: 'success',
      title: 'PIX recebido',
      message: `Você recebeu R$ ${result.charge.amount.toFixed(2)}`,
    })

    return result
  }
}
