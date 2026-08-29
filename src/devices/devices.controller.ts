import {
  Body,
  Controller,
  ForbiddenException,
  Post,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { IsEnum, IsString, MinLength } from 'class-validator'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard'
import { AuthUser } from 'src/auth/strategies/jwt.strategy'
import { DevicesService } from './devices.service'

export class RegisterDeviceDto {
  @IsString()
  @MinLength(10)
  token: string

  @IsEnum(['ios', 'android'])
  platform: 'ios' | 'android'
}

@ApiTags('devices')
@ApiBearerAuth('access-token')
@Controller('devices')
@UseGuards(JwtAuthGuard)
export class DevicesController {
  constructor(private devices: DevicesService) {}

  @Post('register')
  @ApiOperation({ summary: 'Registra Expo push token do dispositivo' })
  register(@CurrentUser() user: AuthUser, @Body() dto: RegisterDeviceDto) {
    if (user.type !== 'representative') {
      throw new ForbiddenException('Apenas representantes podem registrar dispositivo.')
    }
    return this.devices.register(user.id, dto.token, dto.platform)
  }
}
