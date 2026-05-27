import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger'
import { Request } from 'express'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard'
import { AuthUser } from 'src/auth/strategies/jwt.strategy'
import { CreatePixDto } from './dto/create-pix.dto'
import { PixService } from './pix.service'

@ApiTags('pix')
@ApiBearerAuth('access-token')
@Controller('pix')
@UseGuards(JwtAuthGuard)
export class PixController {
  constructor(private pixService: PixService) {}

  @Post('create')
  @ApiOperation({
    summary: 'Criar cobrança PIX (fake ou Paytime)',
    description:
      'provider: auto | fake | paytime. Paytime exige credenciais no .env e confirma via webhook.',
  })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePixDto,
    @Req() req: Request,
  ) {
    return this.pixService.create(user.id, dto, req.ip)
  }

  @Post(':id/simulate')
  @ApiOperation({ summary: 'Simular pagamento PIX e creditar saldo' })
  @ApiParam({ name: 'id', description: 'ID da cobrança PIX' })
  simulate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.pixService.simulatePayment(user.id, id, req.ip)
  }
}
