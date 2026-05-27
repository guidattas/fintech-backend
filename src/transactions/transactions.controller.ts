import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard'
import { AuthUser } from 'src/auth/strategies/jwt.strategy'
import { TransactionsService } from './transactions.service'
import { SimulateTransactionDto } from './dto/simulate-transaction.dto'

@ApiTags('transactions')
@ApiBearerAuth('access-token')
@Controller('transactions')
@UseGuards(JwtAuthGuard)
export class TransactionsController {
  constructor(private transactionsService: TransactionsService) {}

  @Get()
  @ApiOperation({ summary: 'Extrato de transações da carteira' })
  list(@CurrentUser() user: AuthUser) {
    if (user.type === 'representative' && user.establishmentId) {
      return this.transactionsService.listEstablishmentTransactions(
        user.establishmentId,
      )
    }
    return this.transactionsService.listByUserId(user.id)
  }

  @Post('simulate')
  @ApiOperation({
    summary: 'Simula taxas e valores líquidos de uma transação (Paytime)',
  })
  simulate(
    @CurrentUser() user: AuthUser,
    @Body() dto: SimulateTransactionDto,
  ) {
    if (user.type !== 'representative' || !user.establishmentId) {
      throw new ForbiddenException(
        'Apenas representantes de estabelecimento podem simular transações.',
      )
    }
    return this.transactionsService.simulate(user.establishmentId, dto)
  }
}
