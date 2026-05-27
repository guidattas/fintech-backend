import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common'
import { AuditAction } from 'src/audit/audit.constants'
import { AuditService } from 'src/audit/audit.service'
import { PaytimeService } from 'src/paytime/paytime.service'
import { PaytimeWebhookPayload } from 'src/paytime/paytime.types'
import { PixService } from 'src/pix/pix.service'

const PAID_EVENTS = new Set([
  'pix.paid',
  'pix.payment.paid',
  'pix.charge.paid',
  'payment.paid',
  'payment.approved',
  'transaction.paid',
  'charge.paid',
  'boleto.paid',
  'invoice.paid',
])

const REFUND_EVENTS = new Set([
  'pix.refunded',
  'payment.refunded',
  'transaction.refunded',
  'charge.refunded',
  'refund.processed',
  'refund.completed',
])

const FAILURE_EVENTS = new Set([
  'pix.failed',
  'payment.failed',
  'transaction.failed',
  'charge.failed',
  'payment.rejected',
  'payment.cancelled',
  'payment.canceled',
  'charge.expired',
])

const PAID_STATUSES = new Set(['paid', 'approved', 'completed', 'confirmed'])
const REFUND_STATUSES = new Set(['refunded', 'returned', 'reversed'])
const FAILURE_STATUSES = new Set([
  'failed',
  'rejected',
  'cancelled',
  'canceled',
  'expired',
])

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name)

  constructor(
    private paytime: PaytimeService,
    private pix: PixService,
    private audit: AuditService,
  ) {}

  async handlePaytime(
    rawBody: string,
    signature: string | undefined,
    payload: PaytimeWebhookPayload,
  ) {
    if (!this.paytime.verifyWebhookSignature(rawBody, signature)) {
      throw new UnauthorizedException('Assinatura do webhook inválida')
    }

    await this.audit.log(AuditAction.PAYTIME_WEBHOOK_RECEIVED, {
      event: payload.event ?? payload.type,
      payload,
    })

    const externalId = this.extractExternalId(payload)
    const chargeId = this.extractChargeId(payload)

    if (!externalId && !chargeId) {
      throw new BadRequestException(
        'Webhook sem identificador de cobrança (external_id ou charge id)',
      )
    }

    if (this.isPaidEvent(payload)) {
      const result = await this.pix.settleFromWebhook(
        { externalId, chargeId },
        payload as Record<string, unknown>,
      )

      return {
        processed: true,
        action: 'paid',
        ...result,
      }
    }

    if (this.isRefundEvent(payload)) {
      const result = await this.pix.refundFromWebhook(
        { externalId, chargeId },
        payload as Record<string, unknown>,
      )

      return {
        processed: true,
        action: 'refund',
        ...result,
      }
    }

    if (this.isFailureEvent(payload)) {
      const result = await this.pix.failFromWebhook(
        { externalId, chargeId },
        payload as Record<string, unknown>,
      )

      return {
        processed: true,
        action: 'failed',
        ...result,
      }
    }

    this.logger.log(
      `Webhook ignorado (evento não tratado): ${payload.event ?? payload.type}`,
    )

    return { processed: false, reason: 'event_ignored' }
  }

  private isPaidEvent(payload: PaytimeWebhookPayload): boolean {
    const event = (payload.event ?? payload.type ?? '').toLowerCase()
    if (event && PAID_EVENTS.has(event)) return true

    const status = (
      payload.status ??
      (payload.data?.status as string) ??
      ''
    ).toLowerCase()

    return PAID_STATUSES.has(status)
  }

  private isRefundEvent(payload: PaytimeWebhookPayload): boolean {
    const event = (payload.event ?? payload.type ?? '').toLowerCase()
    if (event && REFUND_EVENTS.has(event)) return true

    const status = (
      payload.status ??
      (payload.data?.status as string) ??
      ''
    ).toLowerCase()

    return REFUND_STATUSES.has(status)
  }

  private isFailureEvent(payload: PaytimeWebhookPayload): boolean {
    const event = (payload.event ?? payload.type ?? '').toLowerCase()
    if (event && FAILURE_EVENTS.has(event)) return true

    const status = (
      payload.status ??
      (payload.data?.status as string) ??
      ''
    ).toLowerCase()

    return FAILURE_STATUSES.has(status)
  }

  private extractExternalId(payload: PaytimeWebhookPayload): string | undefined {
    return (
      payload.external_id ??
      (payload.data?.external_id as string) ??
      (payload.data?.id as string) ??
      payload.id
    )
  }

  private extractChargeId(payload: PaytimeWebhookPayload): string | undefined {
    return (
      payload.charge_id ??
      (payload as { local_charge_id?: string }).local_charge_id ??
      (payload.data?.charge_id as string) ??
      (payload.data?.local_charge_id as string)
    )
  }
}
