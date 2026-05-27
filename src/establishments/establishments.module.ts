import { Module } from '@nestjs/common'
import { PaytimeModule } from 'src/paytime/paytime.module'
import { PrismaModule } from 'src/prisma/prisma.module'
import { EstablishmentsController } from './establishments.controller'
import { EstablishmentsService } from './establishments.service'
import { EstablishmentsRepository } from './establishments.repository'

@Module({
  imports: [PrismaModule, PaytimeModule],
  controllers: [EstablishmentsController],
  providers: [EstablishmentsService, EstablishmentsRepository],
  exports: [EstablishmentsService],
})
export class EstablishmentsModule {}
