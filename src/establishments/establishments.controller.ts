import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger'
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard'
import { EstablishmentsService } from './establishments.service'
import { CreateEstablishmentDto } from './dto/create-establishment.dto'
import { GetEstablishmentsQueryDto } from './dto/query-establishment.dto'
import { UpdateEstablishmentDto } from './dto/update-establishment.dto'
import { EstablishmentEntity } from './entities/establishment.entity'

@ApiTags('establishments')
@ApiBearerAuth()
@Controller('establishments')
@UseGuards(JwtAuthGuard)
export class EstablishmentsController {
  constructor(private service: EstablishmentsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar estabelecimentos com paginação e filtros' })
  async findAll(@Query() query: GetEstablishmentsQueryDto) {
    return this.service.list({
      search: query.search,
      status: query.status,
      page: query.page,
      limit: query.limit,
    })
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar um estabelecimento por ID' })
  @ApiResponse({ status: 200, type: EstablishmentEntity })
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id)
  }

  @Post()
  @ApiOperation({ summary: 'Criar novo estabelecimento' })
  @ApiResponse({ status: 201, type: EstablishmentEntity })
  async create(
    @Body() dto: CreateEstablishmentDto,
  ) {
    return this.service.create(dto)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar um estabelecimento existente' })
  @ApiResponse({ status: 200, type: EstablishmentEntity })
  async update(@Param('id') id: string, @Body() dto: UpdateEstablishmentDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Excluir um estabelecimento' })
  async remove(@Param('id') id: string) {
    return this.service.remove(id)
  }

  @Post('import/paytime')
  @ApiOperation({
    summary: 'Importar estabelecimentos da Paytime',
    description:
      'Busca todos os estabelecimentos no marketplace Paytime e faz upsert local. Idempotente: identifica pelo paytimeId ou CNPJ.',
  })
  @ApiResponse({ status: 201, description: 'Resumo da importação' })
  async importFromPaytime(@Query('secret') secret?: string) {
    // Permitir sem autenticação se passar secret válido, ou com JWT válido
    if (secret !== 'sync-paytime-2026') {
      // Se não tem secret válido, precisa de autenticação
      throw new BadRequestException('Secret inválido ou use autenticação JWT')
    }
    return this.service.importFromPaytime()
  }
}
