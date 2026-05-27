import { Module } from '@nestjs/common'
import { AuditModule } from 'src/audit/audit.module'
import { PaytimeModule } from 'src/paytime/paytime.module'
import { PixModule } from 'src/pix/pix.module'
import { WebhookController } from './webhook.controller'
import { WebhookService } from './webhook.service'

@Module({
  imports: [PaytimeModule, PixModule, AuditModule],
  controllers: [WebhookController],
  providers: [WebhookService],
})
export class WebhookModule {}
