import { SuperAgentRequest } from 'superagent'
import { stubFor } from './wiremock'
import apiPaths from '../../server/paths/api'

export default {
  mockSubmit: (crn: string): SuperAgentRequest =>
    stubFor({
      request: {
        method: 'POST',
        urlPath: apiPaths.publicProtectionChecker({ crn }),
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: {
          publicProtectionRequired: false,
        },
      },
    }),
}
