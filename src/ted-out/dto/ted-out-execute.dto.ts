import { ApiProperty } from '@nestjs/swagger'
import { IsString, IsUUID, MinLength } from 'class-validator'

export class TedOutExecuteDto {
  @ApiProperty({
    description: 'ID da intenção de TED (retornado pelo /ted-out/prepare)',
  })
  @IsUUID()
  intentId: string

  @ApiProperty({
    description: 'Senha de autorização (PIN de segurança)',
    minLength: 1,
  })
  @IsString()
  @MinLength(1)
  pin: string
}
