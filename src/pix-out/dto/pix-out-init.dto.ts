import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, ValidateIf } from 'class-validator'

export const PIX_KEY_TYPES = ['HASH', 'CPF', 'CNPJ', 'EMAIL', 'PHONE', 'RANDOM'] as const
export type PixKeyType = typeof PIX_KEY_TYPES[number]

export class PixOutInitDto {
  @ApiProperty({
    enum: PIX_KEY_TYPES,
    description: 'Tipo da chave PIX',
    example: 'RANDOM',
  })
  @IsIn(PIX_KEY_TYPES)
  type: PixKeyType

  @ApiPropertyOptional({
    description: 'Chave PIX. Obrigatória quando type ≠ HASH.',
    example: '597b7eed-ab88-4c2b-947a-c8729f8e21ed',
  })
  @ValidateIf((o) => o.type !== 'HASH')
  @IsString()
  key?: string

  @ApiPropertyOptional({
    description: 'Código copia e cola. Obrigatório quando type = HASH.',
  })
  @ValidateIf((o) => o.type === 'HASH')
  @IsString()
  hash_code?: string

  @ApiPropertyOptional({ description: 'Descrição da transferência' })
  @IsOptional()
  @IsString()
  description?: string
}
