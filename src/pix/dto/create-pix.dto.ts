import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsEnum, IsNumber, IsOptional, IsPositive, IsString } from 'class-validator'

export enum PixProvider {
  AUTO = 'auto',
  FAKE = 'fake',
  PAYTIME = 'paytime',
}

export class CreatePixDto {
  @ApiProperty({ example: 100.5 })
  @IsNumber()
  @IsPositive()
  amount: number

  @ApiPropertyOptional({ example: 'Pagamento teste' })
  @IsOptional()
  @IsString()
  description?: string

  @ApiPropertyOptional({
    enum: PixProvider,
    default: PixProvider.AUTO,
    description: 'auto = Paytime se configurado, senão fake',
  })
  @IsOptional()
  @IsEnum(PixProvider)
  provider?: PixProvider
}
