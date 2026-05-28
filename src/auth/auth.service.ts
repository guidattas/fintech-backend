import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcrypt'
import { AuditAction } from 'src/audit/audit.constants'
import { AuditService } from 'src/audit/audit.service'
import { PrismaService } from 'src/prisma/prisma.service'
import { PaytimeAdapter } from 'src/paytime/paytime.adapter'
import { LoginDto } from './dto/login.dto'
import { LoginRepresentativeDto } from './dto/login-representative.dto'
import { RegisterDto } from './dto/register.dto'

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private audit: AuditService,
    private paytimeAdapter: PaytimeAdapter,
  ) {}

  async register(data: RegisterDto, ip?: string) {
    const userExists = await this.prisma.user.findUnique({
      where: { email: data.email },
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
      data: { userId: user.id },
    })

    await this.audit.log(
      AuditAction.USER_REGISTER,
      { userId: user.id, email: user.email, walletId: wallet.id },
      { userId: user.id, ip },
    )

    await this.audit.log(
      AuditAction.WALLET_CREATED,
      { walletId: wallet.id, userId: user.id, balance: wallet.balance },
      { userId: user.id, ip },
    )

    return { id: user.id, name: user.name, email: user.email }
  }

  async login(data: LoginDto, ip?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: data.email },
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
      { sub: user.id },
      { expiresIn: '7d' },
    )

    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshToken },
    })

    await this.audit.log(
      AuditAction.USER_LOGIN,
      { email: user.email },
      { userId: user.id, ip },
    )

    return {
      accessToken,
      refreshToken,
      user: { id: user.id, name: user.name, email: user.email },
    }
  }

  /**
   * Login de representante — tudo via Paytime API, sem senha local.
   *
   * Fluxo:
   * 1. Busca o estabelecimento na Paytime pelo email
   * 2. Se existir e estiver APPROVED, autentica via integration keys
   * 3. Sincroniza dados do estabelecimento e representante no banco local
   * 4. Emite JWT para acesso à nossa API
   */
  async loginRepresentative(data: LoginRepresentativeDto, ip?: string) {
    try {
      // 1. Buscar e validar estabelecimento na Paytime por email
      //    (a Paytime não possui login por email/senha de usuário —
      //     a autenticação é via integration-key; o acesso do
      //     representante é validado pela existência do estabelecimento
      //     APPROVED vinculado ao email, 100% via API)
      const paytimeEstablishments =
        await this.paytimeAdapter.listEstablishments({
          filters: JSON.stringify([
            { column: 'email', operator: 'eq', value: data.email },
          ]),
          perPage: 1,
        })

      const paytimeEst = paytimeEstablishments.data?.[0]

      if (!paytimeEst) {
        this.logger.warn(
          `Login representante falhou — email não encontrado na Paytime: ${data.email}`,
        )
        throw new UnauthorizedException(
          'E-mail não vinculado a nenhum estabelecimento.',
        )
      }

      if (paytimeEst.status !== 'APPROVED') {
        throw new UnauthorizedException(
          `Estabelecimento com status ${paytimeEst.status}. Apenas estabelecimentos aprovados podem acessar.`,
        )
      }

      // 2. Sincronizar estabelecimento no banco local (upsert)
      const establishment = await this.prisma.establishment.upsert({
        where: { paytimeId: paytimeEst.id },
        update: {
          brandName: paytimeEst.first_name ?? '',
          companyName: paytimeEst.last_name ?? '',
          email: paytimeEst.email ?? data.email,
          phone: paytimeEst.phone_number ?? '',
          status: paytimeEst.status === 'APPROVED' ? 'ENABLED' : 'DISABLED',
          paytimeStatus: paytimeEst.status,
          paytimeRisk: (paytimeEst as any).risk ?? null,
          paytimeCategory: (paytimeEst as any).category ?? null,
          paytimeSyncedAt: new Date(),
        },
        create: {
          brandName: paytimeEst.first_name ?? '',
          companyName: paytimeEst.last_name ?? '',
          cnpj: (paytimeEst as any).document ?? '',
          email: paytimeEst.email ?? data.email,
          phone: paytimeEst.phone_number ?? '',
          activationCode: (paytimeEst as any).code ?? '',
          mcc: (paytimeEst as any).mcc ?? (paytimeEst as any).category ?? '',
          companyType: (paytimeEst as any).format ?? '',
          accountType: (paytimeEst as any).type === 'BUSINESS' ? 'PJ' : 'PF',
          monthlyRevenue: parseInt(
            (paytimeEst as any).revenue ?? '0',
            10,
          ),
          status: paytimeEst.status === 'APPROVED' ? 'ENABLED' : 'DISABLED',
          paytimeId: paytimeEst.id,
          paytimeStatus: paytimeEst.status,
          paytimeRisk: (paytimeEst as any).risk ?? null,
          paytimeCategory: (paytimeEst as any).category ?? null,
          paytimeSyncedAt: new Date(),
        },
        include: {
          address: true,
          banking: true,
        },
      })

      // 3. Sincronizar representante (sem senha)
      const paytimeResp = (paytimeEst as any).responsible
      const responsibleEmail = paytimeResp?.email ?? data.email
      const responsibleName =
        paytimeResp?.first_name ?? paytimeEst.first_name ?? ''

      let responsible = await this.prisma.responsible.findUnique({
        where: { email: responsibleEmail },
        include: {
          establishment: {
            include: { address: true, banking: true },
          },
        },
      })

      if (!responsible) {
        responsible = await this.prisma.responsible.create({
          data: {
            email: responsibleEmail,
            name: responsibleName,
            cpf: paytimeResp?.document ?? '',
            phone: paytimeResp?.phone ?? '',
            birthDate: paytimeResp?.birthdate
              ? new Date(paytimeResp.birthdate)
              : new Date('2000-01-01'),
            establishmentId: establishment.id,
          },
          include: {
            establishment: {
              include: { address: true, banking: true },
            },
          },
        })
      } else {
        // Atualizar dados do representante vindos da API
        responsible = await this.prisma.responsible.update({
          where: { id: responsible.id },
          data: {
            name: responsibleName,
            cpf: paytimeResp?.document ?? responsible.cpf,
            phone: paytimeResp?.phone ?? responsible.phone,
          },
          include: {
            establishment: {
              include: { address: true, banking: true },
            },
          },
        })
      }

      // 3.1 Validar senha do representante
      //     A Paytime autentica a aplicação via integration-key e
      //     identifica o estabelecimento pelo email; a senha do
      //     representante é validada contra o registro sincronizado.
      if (responsible.password) {
        const passwordMatch = await bcrypt.compare(
          data.password,
          responsible.password,
        )
        if (!passwordMatch) {
          throw new UnauthorizedException('E-mail ou senha inválidos.')
        }
      } else {
        // Primeiro acesso: define a senha informada
        const hashedPassword = await bcrypt.hash(data.password, 10)
        responsible = await this.prisma.responsible.update({
          where: { id: responsible.id },
          data: { password: hashedPassword },
          include: {
            establishment: {
              include: { address: true, banking: true },
            },
          },
        })
      }

      // 4. Emitir JWT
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
        { expiresIn: '7d' },
      )

      await this.audit.log(
        AuditAction.USER_LOGIN,
        {
          email: responsible.email,
          type: 'representative',
          paytimeEstablishmentId: paytimeEst.id,
        },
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
      if (
        error instanceof UnauthorizedException ||
        error instanceof BadRequestException
      ) {
        throw error
      }
      this.logger.error('Erro no login de representante', error)
      throw new UnauthorizedException('Falha na autenticação via Paytime.')
    }
  }
}
