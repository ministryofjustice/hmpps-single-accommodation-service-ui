import { PpcCommand, PpcCommandResponse } from '@sas/api'
import PublicProtectionCheckService from './publicProtectionCheckService'
import PublicProtectionCheckClient from '../data/publicProtectionCheckClient'
import crnFactory from '../testutils/crn'

jest.mock('../data/publicProtectionCheckClient')

describe('PublicProtectionCheckService', () => {
  const publicProtectionCheckClient = new PublicProtectionCheckClient(null) as jest.Mocked<PublicProtectionCheckClient>
  let publicProtectionCheckService: PublicProtectionCheckService

  const token = 'test-user-token'

  beforeEach(() => {
    publicProtectionCheckService = new PublicProtectionCheckService(publicProtectionCheckClient)
  })

  it('should call submit on the api client and return its result', async () => {
    const crn = crnFactory()
    const command: PpcCommand = {
      supervisionRequired: true,
      controlMeasuresSuitable: false,
      practicalSupportSufficient: true,
    }
    const response: PpcCommandResponse = { publicProtectionRequired: true }
    publicProtectionCheckClient.submit.mockResolvedValue(response)

    const result = await publicProtectionCheckService.submit(token, crn, command)

    expect(publicProtectionCheckClient.submit).toHaveBeenCalledWith(token, crn, command)
    expect(result).toEqual(response)
  })
})
