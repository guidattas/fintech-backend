import { ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator'
import { EstablishmentStatus } from './create-establishment.dto'

export class GetEstablishmentsQueryDto {
  @ApiPropertyOptional({ description: 'Busca por nome, razão social, CNPJ ou email' })
  @IsOptional()
  @IsString()
  search?: string

  @ApiPropertyOptional({ enum: EstablishmentStatus, description: 'Filtrar por status' })
  @IsOptional()
  @IsEnum(EstablishmentStatus)
  status?: EstablishmentStatus

  @ApiPropertyOptional({ description: 'Página atual', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number

  @ApiPropertyOptional({ description: 'Quantidade por página', default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number
}
