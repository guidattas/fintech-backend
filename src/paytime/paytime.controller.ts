import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger'
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import { AuthUser } from 'src/auth/strategies/jwt.strategy'
import { PaytimeListTransactionsParams } from './paytime.types'
import { PaytimeService } from './paytime.service'

@ApiTags('paytime')
@Controller('paytime')
export class PaytimeController {
  constructor(private paytime: PaytimeService) {}

  @Get('status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Status da integração Paytime' })
  status() {
    return {
      configured: this.paytime.isConfigured(),
      authMode: this.paytime.isKeyAuthConfigured()
        ? 'key'
        : this.paytime.isOauthConfigured()
        ? 'oauth'
        : 'none',
      provider: process.env.PIX_PROVIDER ?? 'auto',
      baseUrl: process.env.PAYTIME_BASE_URL,
      message: this.paytime.isConfigured()
        ? 'Paytime configurado — cobranças podem usar provider paytime'
        : 'Use PIX fake ou configure credenciais Paytime no .env',
    }
  }

  @Get('transactions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Listar transações Paytime' })
  @ApiQuery({
    name: 'filters',
    required: false,
    description:
      'JSON string de filtros. Ex: { "status": "PAID" }',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Texto para pesquisa em vários campos.',
  })
  @ApiQuery({
    name: 'perPage',
    required: false,
    description: 'Quantidade de registros por página (máximo 100).',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Página atual.',
  })
  @ApiQuery({
    name: 'sorters',
    required: false,
    description:
      'JSON string de ordenadores. Ex: [{ "field": "created_at", "direction": "desc" }]',
  })
  transactions(@Query() query: PaytimeListTransactionsParams) {
    return this.paytime.listTransactions(query)
  }

  @Get('establishments')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Listar estabelecimentos Paytime' })
  @ApiQuery({
    name: 'filters',
    required: false,
    description:
      'JSON string de filtros. Ex: { "status": "APPROVED" }',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Texto para pesquisa em vários campos.',
  })
  @ApiQuery({
    name: 'perPage',
    required: false,
    description: 'Quantidade de registros por página (máximo 100).',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Página atual.',
  })
  establishments(@Query() query: any) {
    return this.paytime.listEstablishments(query)
  }

  @Get('establishments/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Buscar um estabelecimento Paytime por ID' })
  establishment(@Param('id') id: string) {
    return this.paytime.getEstablishment(id)
  }

  @Post('sync')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Sincronizar transações Paytime no banco local',
    description:
      'Limpa as transações locais do usuário e importa os dados atuais do Paytime.',
  })
  sync(@CurrentUser() user: AuthUser) {
    return this.paytime.syncTransactions(user.id)
  }
}
