import {
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  Min,
} from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class SimulateTransactionDto {
  @ApiProperty({
    description: 'Valor da transação em centavos (mínimo R$ 5,00 = 500)',
    example: 10000,
  })
  @IsInt()
  @IsPositive()
  @Min(500)
  amount: number

  @ApiProperty({
    description:
      'Bandeira do cartão: 1=MASTERCARD, 2=VISA, 3=ELO, 4=AMEX, 5=HIPER, 6=OTHERS, 8=BACEN(PIX)',
    enum: [1, 2, 3, 4, 5, 6, 8],
  })
  @IsIn([1, 2, 3, 4, 5, 6, 8])
  flag_id: 1 | 2 | 3 | 4 | 5 | 6 | 8

  @ApiPropertyOptional({
    description: 'Gateway: 1=ZOOP, 2=PAGSEGURO, 4=SUBPAYTIME',
    enum: [1, 2, 4],
  })
  @IsOptional()
  @IsIn([1, 2, 4])
  gateway_id?: 1 | 2 | 4

  @ApiProperty({
    description: 'Modalidade de venda',
    enum: ['ONLINE', 'PHYSICAL', 'TAP_PHONE'],
  })
  @IsEnum(['ONLINE', 'PHYSICAL', 'TAP_PHONE'])
  modality: 'ONLINE' | 'PHYSICAL' | 'TAP_PHONE'

  @ApiProperty({
    description:
      'CLIENT: taxas repassadas ao cliente. ESTABLISHMENT: taxas absorvidas pelo estabelecimento.',
    enum: ['CLIENT', 'ESTABLISHMENT'],
  })
  @IsEnum(['CLIENT', 'ESTABLISHMENT'])
  interest: 'CLIENT' | 'ESTABLISHMENT'

  @ApiPropertyOptional({
    description: 'Tipo de antifraude',
    enum: ['THREEDS', 'IDPAY'],
  })
  @IsOptional()
  @IsEnum(['THREEDS', 'IDPAY'])
  antifraud_type?: 'THREEDS' | 'IDPAY'
}
