import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from 'src/prisma/prisma.service'

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { wallet: true },
    })

    if (!user) {
      throw new NotFoundException('Usuário não encontrado')
    }

    return {
      id: user.id,
      nome: user.name,
      email: user.email,
      wallet: user.wallet
        ? {
            id: user.wallet.id,
            balance: user.wallet.balance,
          }
        : null,
      saldo: user.wallet?.balance ?? 0,
    }
  }
}
