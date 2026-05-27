import { forwardRef, Module } from '@nestjs/common'
import { PrismaModule } from 'src/prisma/prisma.module'
import { WalletModule } from 'src/wallet/wallet.module'
import { AuditModule } from 'src/audit/audit.module'
import { PaytimeController } from './paytime.controller'
import { PaytimeService } from './paytime.service'
import { PaytimeAdapter } from './paytime.adapter'

@Module({
  imports: [PrismaModule, forwardRef(() => WalletModule), AuditModule],
  controllers: [PaytimeController],
  providers: [PaytimeAdapter, PaytimeService],
  exports: [PaytimeService, PaytimeAdapter],
})
export class PaytimeModule {}
