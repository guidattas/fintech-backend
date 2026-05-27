import { WebhookService } from './webhook.service'

describe('WebhookService', () => {
  const paytime = {
    verifyWebhookSignature: jest.fn().mockReturnValue(true),
  }
  const pix = {
    settleFromWebhook: jest.fn(),
    refundFromWebhook: jest.fn(),
    failFromWebhook: jest.fn(),
  }
  const audit = {
    log: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('uses top-level charge_id from Paytime paid webhook payloads', async () => {
    pix.settleFromWebhook.mockResolvedValue({
      alreadyPaid: false,
      chargeId: 'local-charge-id',
    })

    const service = new WebhookService(paytime as any, pix as any, audit as any)

    await service.handlePaytime(
      '{"event":"pix.paid","charge_id":"local-charge-id"}',
      'signature',
      {
        event: 'pix.paid',
        charge_id: 'local-charge-id',
      },
    )

    expect(pix.settleFromWebhook).toHaveBeenCalledWith(
      { externalId: undefined, chargeId: 'local-charge-id' },
      {
        event: 'pix.paid',
        charge_id: 'local-charge-id',
      },
    )
  })
})
