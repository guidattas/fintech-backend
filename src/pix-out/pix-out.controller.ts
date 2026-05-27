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
import { PixOutConfirmDto } from './dto/pix-out-confirm.dto'
import { PixOutInitDto } from './dto/pix-out-init.dto'
import { PixOutService } from './pix-out.service'

@ApiTags('pix-out')
@ApiBearerAuth('access-token')
@Controller('pix-out')
@UseGuards(JwtAuthGuard)
export class PixOutController {
  constructor(private pixOutService: PixOutService) {}

  @Post('init')
  @ApiOperation({
    summary: 'PIX OUT — INIT',
    description:
      'Valida a chave PIX, identifica o recebedor e cria intenção de transferência pendente. Nenhum valor é debitado.',
  })
  init(@CurrentUser() user: AuthUser, @Body() dto: PixOutInitDto) {
    this.assertRepresentative(user)
    return this.pixOutService.init(user.establishmentId!, dto)
  }

  @Post('confirm')
  @ApiOperation({
    summary: 'PIX OUT — CONFIRM',
    description:
      'Confirma e efetiva a transferência após validação do PIN. Operação irreversível.',
  })
  confirm(@CurrentUser() user: AuthUser, @Body() dto: PixOutConfirmDto) {
    this.assertRepresentative(user)
    return this.pixOutService.confirm(user.establishmentId!, user.id, dto)
  }

  @Get()
  @ApiOperation({ summary: 'Histórico de transferências PIX OUT do estabelecimento' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'perPage', required: false, type: Number })
  list(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    this.assertRepresentative(user)
    return this.pixOutService.list(
      user.establishmentId!,
      page ? Number(page) : undefined,
      perPage ? Number(perPage) : undefined,
    )
  }

  private assertRepresentative(user: AuthUser) {
    if (user.type !== 'representative' || !user.establishmentId) {
      throw new ForbiddenException(
        'PIX OUT disponível apenas para representantes de estabelecimento',
      )
    }
  }
}
