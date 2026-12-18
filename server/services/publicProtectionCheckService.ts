import { PpcCommand } from '@sas/api'
import { PublicProtectionCheckClient } from '../data'

export default class PublicProtectionCheckService {
  constructor(private readonly publicProtectionCheckClient: PublicProtectionCheckClient) {}

  submit(token: string, crn: string, command: PpcCommand) {
    return this.publicProtectionCheckClient.submit(token, crn, command)
  }
}
