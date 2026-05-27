import { Body, Controller, Post, Req } from '@nestjs/common'
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Request } from 'express'
import { AuthService } from './auth.service'
import { LoginDto } from './dto/login.dto'
import { RegisterDto } from './dto/register.dto'

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Cadastrar usuário e criar carteira' })
  @ApiBody({ type: RegisterDto })
  register(@Body() body: RegisterDto, @Req() req: Request) {
    return this.authService.register(body, req.ip)
  }

  @Post('login')
  @ApiOperation({ summary: 'Login e obtenção de JWT' })
  @ApiBody({ type: LoginDto })
  login(@Body() body: LoginDto, @Req() req: Request) {
    return this.authService.login(body, req.ip)
  }

  @Post('login-representante')
  @ApiOperation({ summary: 'Login do representante do estabelecimento' })
  @ApiBody({ type: LoginDto })
  async loginRepresentative(@Body() body: LoginDto, @Req() req: Request) {
    return this.authService.loginRepresentative(body, req.ip)
  }

  @Post('sync-paytime')
  @ApiOperation({
    summary: 'Sincronizar dados da Paytime (endpoint temporário - sem autenticação)',
    description: 'Busca estabelecimentos da Paytime e sincroniza no banco local'
  })
  async syncPaytime() {
    return this.authService.syncPaytimeData()
  }
}
