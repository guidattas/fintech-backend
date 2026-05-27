import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from 'src/prisma/prisma.service'

@Injectable()
export class TransactionsService {
  constructor(private prisma: PrismaService) {}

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
}
