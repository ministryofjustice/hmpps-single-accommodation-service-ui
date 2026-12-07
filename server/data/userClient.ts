import { asUser, RestClient } from '@ministryofjustice/hmpps-rest-client'
import type { AuthenticationClient } from '@ministryofjustice/hmpps-auth-clients'
import { ApiResponseDtoListTeamDto, UpdateUserPreferencesCommand } from '@sas/api'
import type { ApiResponseDtoUserDto, ApiResponseDtoUserPreferencesDto } from '@sas/api'
import config from '../config'
import logger from '../../logger'
import apiPaths from '../paths/api'

export default class UserClient extends RestClient {
  constructor(authenticationClient: AuthenticationClient) {
    super('User client', config.apis.sasApi, logger, authenticationClient)
  }

  getTeams(token: string) {
    return this.get<ApiResponseDtoListTeamDto>({ path: apiPaths.user.teams({}) }, asUser(token))
  }

  getMe(token: string) {
    return this.get<ApiResponseDtoUserDto>({ path: apiPaths.user.me({}) }, asUser(token))
  }

  getPreferences(token: string) {
    return this.get<ApiResponseDtoUserPreferencesDto>({ path: apiPaths.user.preferences({}) }, asUser(token))
  }

  async updatePreferences(token: string, command: UpdateUserPreferencesCommand): Promise<void> {
    await this.patch<void>({ path: apiPaths.user.preferences({}), data: command }, asUser(token))
  }
}
