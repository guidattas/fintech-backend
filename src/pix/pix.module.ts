import { Module } from '@nestjs/common'
import { AuthModule } from 'src/auth/auth.module'
import { PrismaModule } from 'src/prisma/prisma.module'
import { PaytimeModule } from 'src/paytime/paytime.module'
import { RealtimeModule } from 'src/realtime/realtime.module'
import { WalletModule } from 'src/wallet/wallet.module'
import { PixController } from './pix.controller'
import { PixService } from './pix.service'

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    WalletModule,
    RealtimeModule,
    PaytimeModule,
  ],
  controllers: [PixController],
  providers: [PixService],
  exports: [PixService],
})
export class PixModule {}
