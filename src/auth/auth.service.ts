import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcrypt'
import { AuditAction } from 'src/audit/audit.constants'
import { AuditService } from 'src/audit/audit.service'
import { PrismaService } from 'src/prisma/prisma.service'
import { PaytimeService } from 'src/paytime/paytime.service'
import { LoginDto } from './dto/login.dto'
import { RegisterDto } from './dto/register.dto'

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private audit: AuditService,
    private paytime: PaytimeService,
  ) {}

  async register(data: RegisterDto, ip?: string) {
    const userExists = await this.prisma.user.findUnique({
      where: {
        email: data.email,
      },
    })

    if (userExists) {
      throw new BadRequestException('E-mail já cadastrado')
    }

    const hashedPassword = await bcrypt.hash(data.password, 10)

    const user = await this.prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        password: hashedPassword,
      },
    })

    const wallet = await this.prisma.wallet.create({
      data: {
        userId: user.id,
      },
    })

    await this.audit.log(
      AuditAction.USER_REGISTER,
      {
        userId: user.id,
        email: user.email,
        walletId: wallet.id,
      },
      { userId: user.id, ip },
    )

    await this.audit.log(
      AuditAction.WALLET_CREATED,
      {
        walletId: wallet.id,
        userId: user.id,
        balance: wallet.balance,
      },
      { userId: user.id, ip },
    )

    return {
      id: user.id,
      name: user.name,
      email: user.email,
    }
  }

  async login(data: LoginDto, ip?: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: data.email,
      },
    })

    if (!user) {
      throw new UnauthorizedException('Credenciais inválidas')
    }

    const passwordMatch = await bcrypt.compare(data.password, user.password)

    if (!passwordMatch) {
      throw new UnauthorizedException('Credenciais inválidas')
    }

    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
    })

    const refreshToken = this.jwtService.sign(
      {
        sub: user.id,
      },
      {
        expiresIn: '7d',
      },
    )

    await this.prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        refreshToken,
      },
    })

    await this.audit.log(
      AuditAction.USER_LOGIN,
      { email: user.email },
      { userId: user.id, ip },
    )

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    }
  }

  async loginRepresentative(data: LoginDto, ip?: string) {
    try {
      // Procura o estabelecimento pelo email
      const establishment = await this.prisma.establishment.findFirst({
        where: {
          email: data.email,
        },
        include: {
          address: true,
          banking: true,
        },
      })

      if (!establishment) {
        throw new UnauthorizedException('Credenciais inválidas')
      }

      const hashedPassword = await bcrypt.hash(data.password, 10)

      // Try to find or create the responsible
      let responsible = await this.prisma.responsible.findUnique({
        where: { email: data.email },
        include: {
          establishment: {
            include: {
              address: true,
              banking: true,
            },
          },
        },
      })

      if (!responsible) {
        // Create new responsible
        responsible = await this.prisma.responsible.create({
          data: {
            email: data.email,
            name: establishment.brandName,
            password: hashedPassword,
            cpf: '',
            phone: establishment.phone || '',
            birthDate: new Date('2000-01-01'),
            establishmentId: establishment.id,
          },
          include: {
            establishment: {
              include: {
                address: true,
                banking: true,
              },
            },
          },
        })
      } else {
        // Verify password for existing responsible
        if (responsible.password) {
          const passwordMatch = await bcrypt.compare(data.password, responsible.password)
          if (!passwordMatch) {
            throw new UnauthorizedException('Credenciais inválidas')
          }
        } else {
          // No password set, update with the provided password
          responsible = await this.prisma.responsible.update({
            where: { id: responsible.id },
            data: { password: hashedPassword },
            include: {
              establishment: {
                include: {
                  address: true,
                  banking: true,
                },
              },
            },
          })
        }
      }

      const accessToken = this.jwtService.sign({
        sub: responsible.id,
        email: responsible.email,
        type: 'representative',
      })

      const refreshToken = this.jwtService.sign(
        {
          sub: responsible.id,
          email: responsible.email,
          type: 'representative',
        },
        {
          expiresIn: '7d',
        },
      )

      await this.audit.log(
        AuditAction.USER_LOGIN,
        { email: responsible.email, type: 'representative' },
        { userId: responsible.id, ip },
      )

      return {
        accessToken,
        refreshToken,
        user: {
          id: responsible.id,
          name: responsible.name,
          email: responsible.email,
          establishment: responsible.establishment,
        },
      }
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error
      }
      throw new UnauthorizedException('Credenciais inválidas')
    }
  }

  async syncPaytimeData() {
    return {
      status: 'info',
      message:
        'Os dados da Paytime serão sincronizados automaticamente quando você primeiro acessar GET /establishments ou fazer login',
      instructions: 'Faça login com suas credenciais da Paytime para sincronizar os dados automaticamente',
    }
  }
}
