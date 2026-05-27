import {
  Controller,
  ForbiddenException,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard'
import { AuthUser } from 'src/auth/strategies/jwt.strategy'
import { WalletService } from './wallet.service'

@ApiTags('wallet')
@ApiBearerAuth('access-token')
@Controller('wallet')
@UseGuards(JwtAuthGuard)
export class WalletController {
  constructor(private walletService: WalletService) {}

  @Get()
  @ApiOperation({ summary: 'Saldo da carteira' })
  getWallet(@CurrentUser() user: AuthUser) {
    if (user.type === 'representative' && user.establishmentId) {
      return this.walletService.getEstablishmentBalance(user.establishmentId)
    }
    return this.walletService.getBalance(user.id)
  }

  @Get('extract')
  @ApiOperation({ summary: 'Extrato bancário do estabelecimento (Paytime)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'perPage', required: false, type: Number })
  getExtract(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    if (user.type !== 'representative' || !user.establishmentId) {
      throw new ForbiddenException(
        'Extrato bancário disponível apenas para representantes de estabelecimento',
      )
    }

    return this.walletService.getEstablishmentExtract(user.establishmentId, {
      page: page ? Number(page) : undefined,
      perPage: perPage ? Number(perPage) : undefined,
    })
  }

  @Get('transfers')
  @ApiOperation({ summary: 'Transferências do estabelecimento (Paytime)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'perPage', required: false, type: Number })
  getTransfers(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    if (user.type !== 'representative' || !user.establishmentId) {
      throw new ForbiddenException(
        'Transferências disponíveis apenas para representantes de estabelecimento',
      )
    }

    return this.walletService.getEstablishmentTransfers(user.establishmentId, {
      page: page ? Number(page) : undefined,
      perPage: perPage ? Number(perPage) : undefined,
    })
  }
}
