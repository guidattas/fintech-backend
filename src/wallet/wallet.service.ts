import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { AuditAction } from 'src/audit/audit.constants'
import { AuditService } from 'src/audit/audit.service'
import { PrismaService } from 'src/prisma/prisma.service'
import { PaytimeService } from 'src/paytime/paytime.service'
import { RealtimeService } from 'src/realtime/realtime.service'

@Injectable()
export class WalletService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private realtime: RealtimeService,
    @Inject(forwardRef(() => PaytimeService))
    private paytime: PaytimeService,
  ) {}

  /**
   * Saldo do estabelecimento direto da Paytime (Banking / Conta Digital).
   * Retorna total, bloqueado e disponível (em reais). Usado quando quem
   * acessa é um representante (sem carteira local).
   */
  async getEstablishmentBalance(establishmentId: string) {
    const establishment = await this.prisma.establishment.findUnique({
      where: { id: establishmentId },
    })

    if (!establishment) {
      throw new NotFoundException('Estabelecimento não encontrado')
    }

    let total = 0
    let blocked = 0
    let available = 0

    if (establishment.paytimeId) {
      try {
        const balance = await this.paytime.getEstablishmentBalance(
          establishment.paytimeId,
        )
        // Paytime retorna valores em centavos
        total = Number(balance.total_balance ?? 0) / 100
        blocked = Number(balance.blocked_balance ?? 0) / 100
        available = Number(balance.balance ?? 0) / 100
      } catch {
        // Paytime indisponível: mantém zeros sem derrubar o dashboard
      }
    }

    return {
      id: establishment.id,
      balance: available,
      saldo: available,
      totalBalance: total,
      blockedBalance: blocked,
      establishmentId: establishment.id,
      updatedAt: new Date(),
    }
  }

  /**
   * Extrato do estabelecimento direto da Paytime (Banking / Conta Digital).
   * Retorna movimentações: PIX, TED, taxas, P2P, etc. Valores convertidos
   * de centavos para reais.
   */
  async getEstablishmentExtract(
    establishmentId: string,
    params: { page?: number; perPage?: number } = {},
  ) {
    const establishment = await this.prisma.establishment.findUnique({
      where: { id: establishmentId },
    })

    if (!establishment) {
      throw new NotFoundException('Estabelecimento não encontrado')
    }

    if (!establishment.paytimeId) {
      return {
        total: 0,
        perPage: params.perPage ?? 20,
        page: params.page ?? 1,
        lastPage: 1,
        data: [],
      }
    }

    try {
      const extract = await this.paytime.getEstablishmentExtract(
        establishment.paytimeId,
        {
          page: params.page ?? 1,
          perPage: params.perPage ?? 20,
        },
      )

      // Converter centavos → reais nos valores
      const data = extract.data.map((entry) => ({
        id: entry.id,
        type: entry.type,
        modality: entry.modality,
        createdAt: entry.created_at,
        description: entry.description,
        gatewayKey: entry.gateway_key,
        amount: Number(entry.amount ?? 0) / 100,
        status: entry.status,
        oldBalance:
          entry.additionalInformation?.old_balance != null
            ? Number(entry.additionalInformation.old_balance) / 100
            : undefined,
        currentBalance:
          entry.additionalInformation?.current_balance != null
            ? Number(entry.additionalInformation.current_balance) / 100
            : undefined,
      }))

      return {
        total: extract.total,
        perPage: extract.perPage,
        page: extract.page,
        lastPage: extract.lastPage,
        data,
      }
    } catch {
      // Paytime indisponível: retorna vazio sem derrubar o dashboard
      return {
        total: 0,
        perPage: params.perPage ?? 20,
        page: params.page ?? 1,
        lastPage: 1,
        data: [],
      }
    }
  }

  /**
   * Lista transferências do estabelecimento direto da Paytime (Banking / Conta Digital).
   * Retorna TED, P2P, PIX, WITHDRAW. Valores convertidos de centavos para reais.
   */
  async getEstablishmentTransfers(
    establishmentId: string,
    params: { page?: number; perPage?: number; filters?: Record<string, unknown> } = {},
  ) {
    const establishment = await this.prisma.establishment.findUnique({
      where: { id: establishmentId },
    })

    if (!establishment) {
      throw new NotFoundException('Estabelecimento não encontrado')
    }

    if (!establishment.paytimeId) {
      return { total: 0, perPage: params.perPage ?? 20, page: params.page ?? 1, lastPage: 1, data: [] }
    }

    try {
      const result = await this.paytime.getEstablishmentTransfers(
        establishment.paytimeId,
        {
          page: params.page ?? 1,
          perPage: params.perPage ?? 20,
          filters: params.filters,
        },
      )

      const data = result.data.map((t) => {
        const payerName = [
          t.payer?.establishment?.first_name,
          t.payer?.establishment?.last_name,
        ]
          .filter(Boolean)
          .join(' ') || null

        const recipientName = [
          t.recipient?.establishment?.first_name,
          t.recipient?.establishment?.last_name,
        ]
          .filter(Boolean)
          .join(' ') || null

        return {
          id: t._id,
          type: t.type,
          status: t.status,
          amount: Number(t.amount ?? 0) / 100,
          originalAmount: t.original_amount != null ? Number(t.original_amount) / 100 : undefined,
          fees: t.fees != null ? Number(t.fees) / 100 : undefined,
          method: t.method, // IN ou OUT
          description: t.description ?? null,
          pixKey: t.pixKey ?? null,
          endToEnd: t.end_to_end ?? null,
          gatewayKey: t.gateway_key ?? null,
          gatewayAuthorization: t.gateway_authorization ?? null,
          expectedAt: t.expected_at ?? null,
          createdAt: t.created_at,
          updatedAt: t.updated_at ?? null,
          payer: t.payer
            ? {
                name: payerName,
                document: t.payer.establishment?.document ?? null,
                accountNumber: t.payer.account_number ?? null,
                accountType: t.payer.type ?? null,
              }
            : null,
          recipient: t.recipient
            ? {
                name: recipientName,
                document: t.recipient.establishment?.document ?? null,
                accountNumber: t.recipient.account_number ?? null,
                accountType: t.recipient.type ?? null,
              }
            : null,
        }
      })

      return {
        total: result.total,
        perPage: result.perPage,
        page: result.page,
        lastPage: result.lastPage,
        data,
      }
    } catch {
      return { total: 0, perPage: params.perPage ?? 20, page: params.page ?? 1, lastPage: 1, data: [] }
    }
  }

  async create(userId: string) {
    return this.prisma.wallet.create({
      data: {
        userId,
      },
    })
  }

  async getBalance(userId: string) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
    })

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada')
    }

    return {
      id: wallet.id,
      balance: wallet.balance,
      saldo: wallet.balance,
      userId: wallet.userId,
      updatedAt: wallet.updatedAt,
    }
  }

  /**
   * Crédito seguro: cria transação + atualiza saldo em uma única transação DB.
   */
  async credit(
    walletId: string,
    amount: number,
    data: {
      type: string
      category?: string
      status?: string
      referenceId?: string
      description?: string
    },
    tx?: Prisma.TransactionClient,
  ) {
    const db = tx ?? this.prisma

    const wallet = await db.wallet.findUnique({
      where: { id: walletId },
    })

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada')
    }

    if (amount <= 0) {
      throw new BadRequestException('Valor inválido para crédito')
    }

    const balanceBefore = wallet.balance

    const transaction = await db.transaction.create({
      data: {
        walletId,
        amount,
        type: data.type,
        category: data.category,
        status: data.status ?? 'COMPLETED',
        referenceId: data.referenceId,
        description: data.description,
      },
    })

    const updatedWallet = await db.wallet.update({
      where: { id: walletId },
      data: {
        balance: wallet.balance + amount,
      },
    })

    await this.audit.log(
      AuditAction.WALLET_CREDIT,
      {
        walletId,
        transactionId: transaction.id,
        type: data.type,
        category: data.category,
        amount,
        balanceBefore,
        balanceAfter: updatedWallet.balance,
        referenceId: data.referenceId,
      },
      { userId: wallet.userId, tx },
    )

    if (!tx) {
      this.realtime.balanceUpdated(wallet.userId, {
        walletId,
        saldo: updatedWallet.balance,
        balance: updatedWallet.balance,
      })
    }

    return { transaction, wallet: updatedWallet }
  }

  async debit(
    walletId: string,
    amount: number,
    data: {
      type: string
      category?: string
      status?: string
      referenceId?: string
      description?: string
    },
    tx?: Prisma.TransactionClient,
  ) {
    const db = tx ?? this.prisma

    const wallet = await db.wallet.findUnique({
      where: { id: walletId },
    })

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada')
    }

    if (amount <= 0) {
      throw new BadRequestException('Valor inválido para débito')
    }

    const balanceBefore = wallet.balance

    const transaction = await db.transaction.create({
      data: {
        walletId,
        amount,
        type: data.type,
        category: data.category,
        status: data.status ?? 'COMPLETED',
        referenceId: data.referenceId,
        description: data.description,
      },
    })

    const updatedWallet = await db.wallet.update({
      where: { id: walletId },
      data: {
        balance: wallet.balance - amount,
      },
    })

    await this.audit.log(
      AuditAction.WALLET_DEBIT,
      {
        walletId,
        transactionId: transaction.id,
        type: data.type,
        category: data.category,
        amount,
        balanceBefore,
        balanceAfter: updatedWallet.balance,
        referenceId: data.referenceId,
      },
      { userId: wallet.userId, tx },
    )

    if (!tx) {
      this.realtime.balanceUpdated(wallet.userId, {
        walletId,
        saldo: updatedWallet.balance,
        balance: updatedWallet.balance,
      })
    }

    return { transaction, wallet: updatedWallet }
  }
}
