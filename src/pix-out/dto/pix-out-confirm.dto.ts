import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsNumber,
  IsPositive,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator'

export class PixOutConfirmDto {
  @ApiProperty({
    description: 'ID da intenção de transferência (retornado pelo INIT)',
    example: 'a1b2c3d4-...',
  })
  @IsUUID()
  intentId: string

  @ApiProperty({
    description: 'Valor a transferir em reais',
    example: 100.5,
  })
  @IsNumber()
  @IsPositive()
  amount: number

  @ApiProperty({
    description: 'Senha de autorização (PIN de segurança)',
    minLength: 1,
  })
  @IsString()
  @MinLength(1)
  pin: string

  @ApiPropertyOptional({ description: 'Descrição da transferência' })
  description?: string
}
