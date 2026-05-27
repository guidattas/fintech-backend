import { Module } from '@nestjs/common'
import { AuditModule } from 'src/audit/audit.module'
import { AuthModule } from 'src/auth/auth.module'
import { PaytimeModule } from 'src/paytime/paytime.module'
import { PrismaModule } from 'src/prisma/prisma.module'
import { PixOutController } from './pix-out.controller'
import { PixOutService } from './pix-out.service'

@Module({
  imports: [PrismaModule, AuthModule, PaytimeModule, AuditModule],
  controllers: [PixOutController],
  providers: [PixOutService],
  exports: [PixOutService],
})
export class PixOutModule {}
