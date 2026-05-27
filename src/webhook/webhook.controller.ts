import {
  Body,
  Controller,
  Headers,
  Post,
  Req,
  RawBodyRequest,
} from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import { SkipThrottle } from '@nestjs/throttler'
import { Request } from 'express'
import { PaytimeWebhookPayload } from 'src/paytime/paytime.types'
import { WebhookService } from './webhook.service'

@ApiTags('webhook')
@Controller('webhook')
export class WebhookController {
  constructor(private webhookService: WebhookService) {}

  @Post('paytime')
  @SkipThrottle()
  @ApiOperation({
    summary: 'Webhook Paytime — confirmação de PIX pago',
    description:
      'Configure esta URL no painel Paytime. Em dev, PAYTIME_WEBHOOK_SECRET pode estar vazio.',
  })
  paytime(
    @Req() req: RawBodyRequest<Request>,
    @Body() body: PaytimeWebhookPayload,
    @Headers('x-paytime-signature') signature?: string,
    @Headers('x-webhook-signature') altSignature?: string,
  ) {
    const rawBody =
      req.rawBody?.toString('utf8') ?? JSON.stringify(body ?? {})

    return this.webhookService.handlePaytime(
      rawBody,
      signature ?? altSignature,
      body,
    )
  }
}
