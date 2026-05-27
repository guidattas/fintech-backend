import { Test, TestingModule } from '@nestjs/testing'
import { PaytimeService } from './paytime.service'

describe('PaytimeService', () => {
  const originalEnv = process.env
  let service: PaytimeService

  beforeEach(async () => {
    process.env = { ...originalEnv }

    const module: TestingModule = await Test.createTestingModule({
      providers: [PaytimeService],
    }).compile()

    service = module.get<PaytimeService>(PaytimeService)
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it('should be defined', () => {
    expect(service).toBeDefined()
  })

  it('sends Paytime key auth headers separately', () => {
    process.env.PAYTIME_INTEGRATION_KEY = 'integration'
    process.env.PAYTIME_AUTHENTICATION_KEY = 'authentication'
    process.env.PAYTIME_X_TOKEN = 'token'
    process.env.PAYTIME_BEARER_TOKEN = 'bearer'
    process.env.PAYTIME_ESTABLISHMENT_ID = '1085'

    const headers = (service as any).getAuthHeaders()

    expect(headers).toMatchObject({
      'integration-key': 'integration',
      'authentication-key': 'authentication',
      'x-token': 'token',
      establishment_id: '1085',
      Authorization: 'Bearer bearer',
    })
  })

  it('builds Paytime marketplace PIX transaction payload', () => {
    process.env.PAYTIME_PIX_INTEREST = 'ESTABLISHMENT'

    const payload = (service as any).buildPixTransactionPayload({
      amount: 30.05,
      description: 'Pedido 123',
      external_id: 'local-reference',
    })

    expect(payload).toEqual({
      payment_type: 'PIX',
      amount: 3005,
      interest: 'ESTABLISHMENT',
      reference_id: 'local-reference',
      info_additional: [
        { key: 'external_id', value: 'local-reference' },
        { key: 'description', value: 'Pedido 123' },
      ],
    })
  })

  it('authenticates with Paytime login route and caches the bearer token', async () => {
    process.env.PAYTIME_INTEGRATION_KEY = 'integration'
    process.env.PAYTIME_AUTHENTICATION_KEY = 'authentication'
    process.env.PAYTIME_X_TOKEN = 'token'
    process.env.PAYTIME_TOKEN_PATH = '/v1/auth/login'

    const post = jest.fn().mockResolvedValue({
      data: {
        type: 'bearer',
        token: 'generated-token',
      },
    })

    ;(service as any).http = { post }

    await expect(service.getAccessToken()).resolves.toBe('generated-token')
    await expect(service.getAccessToken()).resolves.toBe('generated-token')

    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith('/v1/auth/login', {
      'integration-key': 'integration',
      'authentication-key': 'authentication',
      'x-token': 'token',
    })
  })

  it('ignores empty configured bearer token env vars', () => {
    process.env.PAYTIME_BEARER_TOKEN = ''
    process.env.PAYTIME_ACCESS_TOKEN = 'access-token'

    expect((service as any).getConfiguredBearerToken()).toBe('access-token')
  })
})
