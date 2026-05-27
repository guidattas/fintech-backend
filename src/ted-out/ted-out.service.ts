import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'
import * as bcrypt from 'bcrypt'
import { AuditService } from 'src/audit/audit.service'
import { PaytimeService } from 'src/paytime/paytime.service'
import { PrismaService } from 'src/prisma/prisma.service'
import { TedOutExecuteDto } from './dto/ted-out-execute.dto'
import { TedOutPrepareDto } from './dto/ted-out-prepare.dto'

const PIN_MAX_ATTEMPTS = 3
const PIN_BLOCK_MINUTES = 15
const INTENT_TTL_MINUTES = 10 // TED tem mais campos, dá mais tempo

@Injectable()
export class TedOutService {
  private readonly logger = new Logger(TedOutService.name)

  constructor(
    private prisma: PrismaService,
    private paytime: PaytimeService,
    private audit: AuditService,
  ) {}

  /**
   * PASSO 1 — PREPARE
   * Valida e armazena localmente os dados da TED.
   * Nenhuma chamada à Paytime — nenhum valor debitado.
   */
  async prepare(establishmentId: string, dto: TedOutPrepareDto) {
    const expiresAt = new Date(Date.now() + INTENT_TTL_MINUTES * 60 * 1000)

    const intent = await this.prisma.tedOutIntent.create({
      data: {
        establishmentId,
        firstName: dto.first_name,
        lastName: dto.last_name,
        document: dto.document,
        phoneNumber: dto.phone_number,
        email: dto.email,
        bankCode: dto.bank_account.bank_code,
        routingNumber: dto.bank_account.routing_number,
        routingCheckDigit: dto.bank_account.routing_check_digit ?? null,
        accountNumber: dto.bank_account.account_number,
        accountCheckDigit: dto.bank_account.account_check_digit,
        accountType: dto.bank_account.type,
        amount: dto.amount,
        expectedAt: dto.expected_at ?? null,
        description: dto.description ?? null,
        status: 'PENDING',
        expiresAt,
      },
    })

    await this.audit.log(
      'TED_OUT_PREPARE',
      {
        intentId: intent.id,
        establishmentId,
        recipientDocument: dto.document,
        recipientName: `${dto.first_name} ${dto.last_name}`,
        bankCode: dto.bank_account.bank_code,
        amount: dto.amount,
        expiresAt,
      },
      { userId: undefined },
    )

    this.logger.log(`TED OUT PREPARE: intent ${intent.id} criada para estabelecimento ${establishmentId}`)

    return {
      intentId: intent.id,
      status: intent.status,
      expiresAt: intent.expiresAt,
      recipient: {
        name: `${dto.first_name} ${dto.last_name}`,
        document: this.maskDocument(dto.document),
        bank: dto.bank_account.bank_code,
        accountType: dto.bank_account.type,
        account: `${dto.bank_account.routing_number} / ${dto.bank_account.account_number}-${dto.bank_account.account_check_digit}`,
      },
      amount: dto.amount,
    }
  }

  /**
   * PASSO 2 — EXECUTE
   * Valida o PIN e efetiva a TED via Paytime.
   * Operação irreversível.
   */
  async execute(establishmentId: string, responsibleId: string, dto: TedOutExecuteDto) {
    // 1. Buscar intenção
    const intent = await this.prisma.tedOutIntent.findUnique({
      where: { id: dto.intentId },
    })

    if (!intent) {
      throw new NotFoundException('Intenção de TED não encontrada')
    }

    if (intent.establishmentId !== establishmentId) {
      throw new ForbiddenException('Acesso negado a esta transferência')
    }

    if (intent.status !== 'PENDING') {
      throw new BadRequestException(`Transferência já processada (status: ${intent.status})`)
    }

    // 2. TTL
    if (new Date() > intent.expiresAt) {
      await this.prisma.tedOutIntent.update({
        where: { id: intent.id },
        data: { status: 'EXPIRED' },
      })
      throw new BadRequestException('Intenção de TED expirada. Preencha os dados novamente.')
    }

    // 3. Bloqueio por tentativas
    if (intent.pinBlockedUntil && new Date() < intent.pinBlockedUntil) {
      const remaining = Math.ceil(
        (intent.pinBlockedUntil.getTime() - Date.now()) / 60_000,
      )
      throw new BadRequestException(
        `PIN bloqueado por excesso de tentativas. Tente novamente em ${remaining} min.`,
      )
    }

    // 4. Validar PIN (senha do responsável)
    const responsible = await this.prisma.responsible.findUnique({
      where: { id: responsibleId },
    })

    if (!responsible?.password) {
      throw new BadRequestException('Responsável sem senha cadastrada')
    }

    const pinValid = await bcrypt.compare(dto.pin, responsible.password)

    if (!pinValid) {
      const attempts = intent.pinAttempts + 1
      const blocked = attempts >= PIN_MAX_ATTEMPTS
      const pinBlockedUntil = blocked
        ? new Date(Date.now() + PIN_BLOCK_MINUTES * 60 * 1000)
        : null

      await this.prisma.tedOutIntent.update({
        where: { id: intent.id },
        data: { pinAttempts: attempts, pinBlockedUntil },
      })

      // Log obrigatório — Paytime pode auditar
      await this.audit.log(
        'TED_OUT_PIN_FAILED',
        {
          intentId: intent.id,
          responsibleId,
          attempt: attempts,
          blocked,
        },
        { userId: undefined },
      )

      this.logger.warn(
        `TED OUT PIN inválido — intent ${intent.id}, tentativa ${attempts}/${PIN_MAX_ATTEMPTS}`,
      )

      if (blocked) {
        throw new BadRequestException(
          `PIN incorreto. Tentativas esgotadas — bloqueado por ${PIN_BLOCK_MINUTES} min.`,
        )
      }

      const remaining = PIN_MAX_ATTEMPTS - attempts
      throw new BadRequestException(
        `PIN incorreto. ${remaining} tentativa${remaining !== 1 ? 's' : ''} restante${remaining !== 1 ? 's' : ''}.`,
      )
    }

    // 5. PIN válido — log obrigatório
    await this.audit.log(
      'TED_OUT_PIN_SUCCESS',
      { intentId: intent.id, responsibleId },
      { userId: undefined },
    )

    // 6. Buscar paytimeId do estabelecimento
    const establishment = await this.prisma.establishment.findUnique({
      where: { id: establishmentId },
    })

    if (!establishment?.paytimeId) {
      throw new NotFoundException('Estabelecimento sem integração Paytime')
    }

    // 7. Chamar Paytime TED
    const paytimeResponse = await this.paytime.tedOut(establishment.paytimeId, {
      first_name: intent.firstName,
      last_name: intent.lastName,
      document: intent.document,
      phone_number: intent.phoneNumber,
      email: intent.email,
      bank_account: {
        bank_code: intent.bankCode,
        routing_number: intent.routingNumber,
        routing_check_digit: intent.routingCheckDigit ?? undefined,
        account_number: intent.accountNumber,
        account_check_digit: intent.accountCheckDigit,
        type: intent.accountType as 'CHECKING' | 'SAVINGS',
        main: true,
      },
      recipient: {
        amount: Math.round(intent.amount * 100), // reais → centavos
        expected_at: intent.expectedAt ?? undefined,
      },
    })

    // 8. Atualizar intenção
    const executed = await this.prisma.tedOutIntent.update({
      where: { id: intent.id },
      data: {
        status: 'EXECUTED',
        paytimeId: paytimeResponse._id ?? null,
        paytimeStatus: paytimeResponse.status ?? null,
        paytimeResponse: paytimeResponse as any,
        executedAt: new Date(),
      },
    })

    await this.audit.log(
      'TED_OUT_EXECUTED',
      {
        intentId: executed.id,
        paytimeId: paytimeResponse._id,
        amount: intent.amount,
        establishmentId,
        responsibleId,
        paytimeStatus: paytimeResponse.status,
      },
      { userId: undefined },
    )

    this.logger.log(
      `TED OUT EXECUTED: intent ${executed.id}, R$ ${intent.amount}, estabelecimento ${establishmentId}`,
    )

    return {
      intentId: executed.id,
      status: executed.status,
      amount: intent.amount,
      executedAt: executed.executedAt,
      paytimeId: paytimeResponse._id,
      paytimeStatus: paytimeResponse.status,
    }
  }

  /** Histórico de TED do estabelecimento */
  async list(establishmentId: string, page = 1, perPage = 20) {
    const [data, total] = await this.prisma.$transaction([
      this.prisma.tedOutIntent.findMany({
        where: { establishmentId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.tedOutIntent.count({ where: { establishmentId } }),
    ])

    return {
      total,
      page,
      perPage,
      lastPage: Math.ceil(total / perPage) || 1,
      data: data.map((i) => ({
        id: i.id,
        status: i.status,
        amount: i.amount,
        recipientName: `${i.firstName} ${i.lastName}`,
        recipientDocument: this.maskDocument(i.document),
        bankCode: i.bankCode,
        accountType: i.accountType,
        description: i.description,
        paytimeId: i.paytimeId,
        paytimeStatus: i.paytimeStatus,
        executedAt: i.executedAt,
        expiresAt: i.expiresAt,
        createdAt: i.createdAt,
      })),
    }
  }

  private maskDocument(doc: string): string {
    if (doc.length === 11) return `${doc.slice(0, 3)}.***.***-${doc.slice(-2)}`
    if (doc.length === 14) return `${doc.slice(0, 2)}.***.***/****-${doc.slice(-2)}`
    return doc.slice(0, 3) + '***'
  }
}
