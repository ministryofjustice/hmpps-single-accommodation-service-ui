import { AuthenticationClient } from '@ministryofjustice/hmpps-auth-clients'
import { PpcCommand, PpcCommandResponse } from '@sas/api'
import describeClient from '../testutils/describeClient'
import PublicProtectionCheckClient from './publicProtectionCheckClient'
import apiPaths from '../paths/api'
import crnFactory from '../testutils/crn'

describeClient('PublicProtectionCheckClient', provider => {
  let publicProtectionCheckClient: PublicProtectionCheckClient
  let mockAuthenticationClient: jest.Mocked<AuthenticationClient>

  beforeEach(() => {
    publicProtectionCheckClient = new PublicProtectionCheckClient(mockAuthenticationClient)
  })

  it('should make a POST request to /public-protection-checker/:crn with data and return the response', async () => {
    const crn = crnFactory()
    const command: PpcCommand = {
      supervisionRequired: true,
      controlMeasuresSuitable: false,
      practicalSupportSufficient: true,
    }
    const body: PpcCommandResponse = { publicProtectionRequired: true }

    await provider.addInteraction({
      state: `Public protection check can be submitted for case with CRN ${crn}`,
      uponReceiving: 'a request to submit a public protection check for a case by CRN',
      withRequest: {
        method: 'POST',
        path: apiPaths.publicProtectionChecker({ crn }),
        headers: {
          authorization: 'Bearer test-user-token',
        },
        body: command,
      },
      willRespondWith: {
        status: 201,
        body,
      },
    })

    const response = await publicProtectionCheckClient.submit('test-user-token', crn, command)
    expect(response).toEqual(body)
  })
})
