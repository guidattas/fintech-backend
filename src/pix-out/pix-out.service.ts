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
import { PixOutConfirmDto } from './dto/pix-out-confirm.dto'
import { PixOutInitDto } from './dto/pix-out-init.dto'

const PIN_MAX_ATTEMPTS = 3
const PIN_BLOCK_MINUTES = 15
const INTENT_TTL_MINUTES = 5

@Injectable()
export class PixOutService {
  private readonly logger = new Logger(PixOutService.name)

  constructor(
    private prisma: PrismaService,
    private paytime: PaytimeService,
    private audit: AuditService,
  ) {}

  /**
   * PASSO 1 — INIT
   * Valida a chave PIX e cria a intenção de transferência (pendente).
   * Nenhum valor é debitado.
   */
  async init(establishmentId: string, dto: PixOutInitDto) {
    const establishment = await this.prisma.establishment.findUnique({
      where: { id: establishmentId },
    })

    if (!establishment?.paytimeId) {
      throw new NotFoundException('Estabelecimento não encontrado ou sem integração Paytime')
    }

    // Chama Paytime INIT
    const paytimeResponse = await this.paytime.pixOutInit(
      establishment.paytimeId,
      {
        type: dto.type,
        key: dto.key,
        hash_code: dto.hash_code,
      },
    )

    const expiresAt = new Date(Date.now() + INTENT_TTL_MINUTES * 60 * 1000)

    const intent = await this.prisma.pixOutIntent.create({
      data: {
        establishmentId,
        paytimeId: paytimeResponse._id ?? null,
        initId: paytimeResponse.init_id ?? null, // usado no CONFIRM
        pixKey: dto.key ?? dto.hash_code ?? '',
        pixKeyType: dto.type,
        description: dto.description ?? paytimeResponse.description ?? null,
        status: 'PENDING',
        expiresAt,
        recipientName: paytimeResponse.recipient?.first_name ?? null,
        recipientDocument: paytimeResponse.recipient?.document ?? null,
        recipientBank: paytimeResponse.recipient?.bank_name ?? null,
      },
    })

    await this.audit.log(
      'PIX_OUT_INIT',
      {
        intentId: intent.id,
        paytimeId: paytimeResponse._id,
        initId: paytimeResponse.init_id,
        pixKey: dto.key ?? dto.hash_code,
        pixKeyType: dto.type,
        recipientName: paytimeResponse.recipient?.first_name,
        recipientDocument: paytimeResponse.recipient?.document,
        establishmentId,
        expiresAt,
      },
      { userId: undefined },
    )

    this.logger.log(`PIX OUT INIT: intent ${intent.id} criada para estabelecimento ${establishmentId}`)

    return {
      intentId: intent.id,
      paytimeId: paytimeResponse._id,
      initId: paytimeResponse.init_id,
      status: intent.status,
      expiresAt: intent.expiresAt,
      pixKey: dto.key ?? dto.hash_code,
      pixKeyType: dto.type,
      recipient: paytimeResponse.recipient
        ? {
            name: paytimeResponse.recipient.first_name,
            document: this.maskDocument(paytimeResponse.recipient.document),
            bank: paytimeResponse.recipient.bank_name,
            pixKeyType: paytimeResponse.recipient.pix_key_type,
          }
        : null,
    }
  }

  /**
   * PASSO 2 — CONFIRM
   * Valida o PIN do representante e efetiva a transferência.
   * Operação irreversível — só é chamada após validação do PIN.
   */
  async confirm(establishmentId: string, responsibleId: string, dto: PixOutConfirmDto) {
    // 1. Buscar intenção
    const intent = await this.prisma.pixOutIntent.findUnique({
      where: { id: dto.intentId },
    })

    if (!intent) {
      throw new NotFoundException('Intenção de transferência não encontrada')
    }

    if (intent.establishmentId !== establishmentId) {
      throw new ForbiddenException('Acesso negado a esta transferência')
    }

    if (intent.status !== 'PENDING') {
      throw new BadRequestException(`Transferência já processada (status: ${intent.status})`)
    }

    // 2. Verificar TTL
    if (new Date() > intent.expiresAt) {
      await this.prisma.pixOutIntent.update({
        where: { id: intent.id },
        data: { status: 'EXPIRED' },
      })
      throw new BadRequestException('Transferência expirada. Inicie novamente.')
    }

    // 3. Verificar bloqueio por tentativas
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

      await this.prisma.pixOutIntent.update({
        where: { id: intent.id },
        data: { pinAttempts: attempts, pinBlockedUntil },
      })

      // Log obrigatório conforme doc Paytime
      await this.audit.log(
        'PIX_OUT_PIN_FAILED',
        {
          intentId: intent.id,
          responsibleId,
          attempt: attempts,
          blocked,
        },
        { userId: undefined },
      )

      this.logger.warn(
        `PIX OUT PIN inválido — intent ${intent.id}, tentativa ${attempts}/${PIN_MAX_ATTEMPTS}`,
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

    // 5. PIN válido — log obrigatório (Paytime pode auditar)
    await this.audit.log(
      'PIX_OUT_PIN_SUCCESS',
      {
        intentId: intent.id,
        responsibleId,
        paytimeId: intent.paytimeId,
      },
      { userId: undefined },
    )

    // 6. Chamar Paytime CONFIRM
    const establishment = await this.prisma.establishment.findUnique({
      where: { id: establishmentId },
    })

    if (!establishment?.paytimeId) {
      throw new NotFoundException('Estabelecimento sem integração Paytime')
    }

    if (!intent.initId) {
      throw new BadRequestException('init_id não encontrado. Inicie a transferência novamente.')
    }

    // CONFIRM body: type + key + amount (centavos) + init_id
    const paytimeResponse = await this.paytime.pixOutConfirm(
      establishment.paytimeId,
      {
        type: intent.pixKeyType,
        key: intent.pixKeyType !== 'HASH' ? intent.pixKey : undefined,
        hash_code: intent.pixKeyType === 'HASH' ? intent.pixKey : undefined,
        amount: Math.round(dto.amount * 100), // reais → centavos
        init_id: intent.initId,
      },
    )

    // 7. Atualizar intenção como confirmada
    const confirmed = await this.prisma.pixOutIntent.update({
      where: { id: intent.id },
      data: {
        status: 'CONFIRMED',
        amount: dto.amount,
        confirmedAt: new Date(),
        paytimeResponse: paytimeResponse as any,
      },
    })

    await this.audit.log(
      'PIX_OUT_CONFIRMED',
      {
        intentId: confirmed.id,
        paytimeId: intent.paytimeId,
        amount: dto.amount,
        establishmentId,
        responsibleId,
        paytimeStatus: (paytimeResponse as any)?.status,
      },
      { userId: undefined },
    )

    this.logger.log(
      `PIX OUT CONFIRMED: intent ${confirmed.id}, R$ ${dto.amount}, estabelecimento ${establishmentId}`,
    )

    return {
      intentId: confirmed.id,
      status: confirmed.status,
      amount: dto.amount,
      confirmedAt: confirmed.confirmedAt,
      paytimeId: intent.paytimeId,
      paytimeStatus: (paytimeResponse as any)?.status,
    }
  }

  /** Lista intenções do estabelecimento (histórico) */
  async list(establishmentId: string, page = 1, perPage = 20) {
    const [data, total] = await this.prisma.$transaction([
      this.prisma.pixOutIntent.findMany({
        where: { establishmentId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.pixOutIntent.count({ where: { establishmentId } }),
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
        pixKey: i.pixKey,
        pixKeyType: i.pixKeyType,
        description: i.description,
        recipientName: i.recipientName,
        recipientDocument: i.recipientDocument ? this.maskDocument(i.recipientDocument) : null,
        recipientBank: i.recipientBank,
        expiresAt: i.expiresAt,
        confirmedAt: i.confirmedAt,
        createdAt: i.createdAt,
      })),
    }
  }

  private maskDocument(doc?: string | null): string {
    if (!doc) return '***'
    if (doc.length === 11) return `${doc.slice(0, 3)}.***.***-${doc.slice(-2)}`
    if (doc.length === 14) return `${doc.slice(0, 2)}.***.***/****-${doc.slice(-2)}`
    return doc.slice(0, 3) + '***'
  }
}
