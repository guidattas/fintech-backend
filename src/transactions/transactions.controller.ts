import { Controller, Get, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard'
import { AuthUser } from 'src/auth/strategies/jwt.strategy'
import { TransactionsService } from './transactions.service'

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
}
