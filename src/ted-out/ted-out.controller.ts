import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard'
import { AuthUser } from 'src/auth/strategies/jwt.strategy'
import { TedOutExecuteDto } from './dto/ted-out-execute.dto'
import { TedOutPrepareDto } from './dto/ted-out-prepare.dto'
import { TedOutService } from './ted-out.service'

@ApiTags('ted-out')
@ApiBearerAuth('access-token')
@Controller('ted-out')
@UseGuards(JwtAuthGuard)
export class TedOutController {
  constructor(private tedOutService: TedOutService) {}

  @Post('prepare')
  @ApiOperation({
    summary: 'TED OUT — PREPARE',
    description:
      'Valida e armazena os dados da TED localmente. Nenhum valor debitado. Retorna intentId para confirmação.',
  })
  prepare(@CurrentUser() user: AuthUser, @Body() dto: TedOutPrepareDto) {
    this.assertRepresentative(user)
    return this.tedOutService.prepare(user.establishmentId!, dto)
  }

  @Post('execute')
  @ApiOperation({
    summary: 'TED OUT — EXECUTE',
    description:
      'Valida o PIN e efetiva a transferência via TED. Operação irreversível.',
  })
  execute(@CurrentUser() user: AuthUser, @Body() dto: TedOutExecuteDto) {
    this.assertRepresentative(user)
    return this.tedOutService.execute(user.establishmentId!, user.id, dto)
  }

  @Get()
  @ApiOperation({ summary: 'Histórico de TEDs do estabelecimento' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'perPage', required: false, type: Number })
  list(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    this.assertRepresentative(user)
    return this.tedOutService.list(
      user.establishmentId!,
      page ? Number(page) : undefined,
      perPage ? Number(perPage) : undefined,
    )
  }

  private assertRepresentative(user: AuthUser) {
    if (user.type !== 'representative' || !user.establishmentId) {
      throw new ForbiddenException(
        'TED OUT disponível apenas para representantes de estabelecimento',
      )
    }
  }
}
