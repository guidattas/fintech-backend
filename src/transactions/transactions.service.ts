import {
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { PrismaService } from 'src/prisma/prisma.service'
import { PaytimeService } from 'src/paytime/paytime.service'
import { PaytimeAdapter } from 'src/paytime/paytime.adapter'
import type { PaytimeSimulateRequest } from 'src/paytime/paytime.types'

const PAID_STATUSES = new Set([
  'PAID',
  'APPROVED',
  'COMPLETED',
  'CONFIRMED',
  'SETTLED',
])
const REFUND_STATUSES = new Set(['REFUNDED', 'RETURNED', 'REVERSED'])

@Injectable()
export class TransactionsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => PaytimeService))
    private paytime: PaytimeService,
    private paytimeAdapter: PaytimeAdapter,
  ) {}

  /**
   * Extrato ao vivo do estabelecimento a partir das transações da Paytime.
   * Usado quando quem acessa é um representante (sem carteira local).
   */
  async listEstablishmentTransactions(establishmentId: string) {
    const establishment = await this.prisma.establishment.findUnique({
      where: { id: establishmentId },
    })

    if (!establishment) {
      throw new NotFoundException('Estabelecimento não encontrado')
    }

    try {
      const response = await this.paytime.listTransactions({ perPage: 100 })
      return response.data.map((tx) =>
        this.mapPaytimeTransaction(tx as Record<string, any>),
      )
    } catch {
      // Paytime indisponível: extrato vazio sem derrubar a tela
      return []
    }
  }

  private mapPaytimeTransaction(tx: Record<string, any>) {
    const status = String(tx.status ?? '').toUpperCase()
    const isRefund = REFUND_STATUSES.has(status)
    const ptType = String(tx.type ?? '').toUpperCase()

    let type = 'PIX_IN'
    if (isRefund) type = 'REFUND'
    else if (ptType && ptType !== 'PIX') type = ptType

    const acquirer = tx.acquirer?.name as string | undefined

    return {
      id: String(tx._id ?? tx.id ?? ''),
      type,
      category: (tx.point_of_sale?.type as string) ?? null,
      amount: Number(tx.amount ?? 0) / 100,
      status: PAID_STATUSES.has(status) ? 'COMPLETED' : status,
      referenceId: (tx.external_id as string) ?? (tx.gateway_key as string) ?? null,
      description: acquirer
        ? `PIX · ${acquirer}`
        : (tx.gateway_authorization as string) ?? null,
      walletId: '',
      createdAt:
        (tx.created_at as string) ??
        (tx.createdAt as string) ??
        new Date().toISOString(),
    }
  }

  async create(data: {
    walletId: string
    type: string
    amount: number
    status: string
    category?: string
    referenceId?: string
    description?: string
  }) {
    return this.prisma.transaction.create({
      data,
    })
  }

  async listByUserId(userId: string) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
    })

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada')
    }

    return this.list(wallet.id)
  }

  async list(walletId: string) {
    return this.prisma.transaction.findMany({
      where: {
        walletId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })
  }

  /**
   * Simula taxas e valores líquidos de uma transação via Paytime.
   * Retorna crédito parcelado, débito e PIX.
   */
  async simulate(
    establishmentId: string,
    dto: PaytimeSimulateRequest,
  ) {
    const establishment = await this.prisma.establishment.findUnique({
      where: { id: establishmentId },
    })

    if (!establishment) {
      throw new NotFoundException('Estabelecimento não encontrado')
    }

    return this.paytimeAdapter.simulateTransaction(
      establishment.paytimeId,
      dto,
    )
  }
}
