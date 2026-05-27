import { Module } from '@nestjs/common'
import { AuditModule } from 'src/audit/audit.module'
import { AuthModule } from 'src/auth/auth.module'
import { PaytimeModule } from 'src/paytime/paytime.module'
import { PrismaModule } from 'src/prisma/prisma.module'
import { TedOutController } from './ted-out.controller'
import { TedOutService } from './ted-out.service'

@Module({
  imports: [PrismaModule, AuthModule, PaytimeModule, AuditModule],
  controllers: [TedOutController],
  providers: [TedOutService],
  exports: [TedOutService],
})
export class TedOutModule {}
