import { UpdateUserPreferencesCommand, UserPreferencesDto } from '@sas/api'
import { UserClient } from '../data'

export default class UserService {
  constructor(private readonly userClient: UserClient) {}

  getTeams(token: string) {
    return this.userClient.getTeams(token)
  }

  async getUserLocationCode(token: string): Promise<string> {
    const response = await this.userClient.getMe(token)
    const { data } = response
    const rawCode =
      data?.userType === 'NOMIS' ? data?.nomisUserDetails?.prisonCode : data?.deliusUserDetails?.probationAreaCode
    const userLocationCode = typeof rawCode === 'string' ? rawCode.trim() : undefined

    if (response.upstreamFailures?.length || !userLocationCode) {
      throw new Error('Unable to determine user location from /users/me')
    }

    return userLocationCode
  }

  async getPreferences(token: string): Promise<UserPreferencesDto> {
    const { data, upstreamFailures } = await this.userClient.getPreferences(token)

    if (upstreamFailures?.length || typeof data?.tourDismissed !== 'boolean') {
      throw new Error('Unable to read user preferences from /users/me/preferences')
    }

    return data
  }

  updatePreferences(token: string, command: UpdateUserPreferencesCommand): Promise<void> {
    return this.userClient.updatePreferences(token, command)
  }
}
