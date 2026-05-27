import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { AuditAction } from 'src/audit/audit.constants'
import { AuditService } from 'src/audit/audit.service'
import { PrismaService } from 'src/prisma/prisma.service'
import { RealtimeService } from 'src/realtime/realtime.service'

@Injectable()
export class WalletService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private realtime: RealtimeService,
  ) {}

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
