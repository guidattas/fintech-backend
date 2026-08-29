import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { AuditModule } from './audit/audit.module'
import { AuthModule } from './auth/auth.module'
import { PaytimeModule } from './paytime/paytime.module'
import { PixModule } from './pix/pix.module'
import { PixOutModule } from './pix-out/pix-out.module'
import { TedOutModule } from './ted-out/ted-out.module'
import { PrismaModule } from './prisma/prisma.module'
import { RealtimeModule } from './realtime/realtime.module'
import { TransactionsModule } from './transactions/transactions.module'
import { UsersModule } from './users/users.module'
import { WalletModule } from './wallet/wallet.module'
import { WebhookModule } from './webhook/webhook.module'
import { EstablishmentsModule } from './establishments/establishments.module'
import { DevicesModule } from './devices/devices.module'

@Module({
  imports: [
    AuditModule,
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 100,
      },
    ]),
    AuthModule,
    UsersModule,
    PixModule,
    PixOutModule,
    TedOutModule,
    PaytimeModule,
    WebhookModule,
    PrismaModule,
    WalletModule,
    TransactionsModule,
    RealtimeModule,
    EstablishmentsModule,
    DevicesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
