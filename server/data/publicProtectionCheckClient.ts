import { asUser, RestClient } from '@ministryofjustice/hmpps-rest-client'
import type { AuthenticationClient } from '@ministryofjustice/hmpps-auth-clients'
import { PpcCommand, PpcCommandResponse } from '@sas/api'
import config from '../config'
import logger from '../../logger'
import apiPaths from '../paths/api'

export default class PublicProtectionCheckClient extends RestClient {
  constructor(authenticationClient: AuthenticationClient) {
    super('Public protection check client', config.apis.sasApi, logger, authenticationClient)
  }

  submit(token: string, crn: string, command: PpcCommand) {
    return this.post<PpcCommandResponse>(
      {
        path: apiPaths.publicProtectionChecker({ crn }),
        data: command,
      },
      asUser(token),
    )
  }
}
