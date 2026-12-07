/* istanbul ignore file */
import express from 'express'
import { telemetryMiddleware } from '@ministryofjustice/hmpps-azure-telemetry'
import createError from 'http-errors'
import * as Sentry from '@sentry/node'
import nunjucksSetup from './utils/nunjucksSetup'
import errorHandler from './errorHandler'
import authorisationMiddleware from './middleware/authorisationMiddleware'

import setUpAuthentication, { setUpAuthenticationErrorRoute } from './middleware/setUpAuthentication'
import setUpCsrf from './middleware/setUpCsrf'
import setUpCurrentUser from './middleware/setUpCurrentUser'
import clearInboundBaggage from './middleware/clearInboundBaggage'
import setUpFrontendComponents from './middleware/setUpFrontendComponents'
import setUpHealthChecks from './middleware/setUpHealthChecks'
import setUpStaticResources from './middleware/setUpStaticResources'
import setUpWebRequestParsing from './middleware/setupRequestParsing'
import setUpWebSecurity from './middleware/setUpWebSecurity'
import setUpWebSession from './middleware/setUpWebSession'

import routes from './routes'
import type { Services } from './services'
import config from './config'
import setUpMaintenancePageRedirect from './middleware/setUpMaintenancePageRedirect'
import setUpSentryProcessor from './middleware/setUpSentryProcessor'
import setUpUserTelemetry from './middleware/setUpUserTelemetry'
import { getActivePage, getCaseListUrl } from './utils/navigation'
import setUpTourRedirect from './middleware/setUpTourRedirect'

export default function createApp(services: Services): express.Application {
  const app = express()

  app.set('json spaces', 2)
  app.set('trust proxy', true)
  app.set('port', process.env.PORT || 3000)

  app.use(clearInboundBaggage())
  app.use(setUpHealthChecks(services.applicationInfo))
  app.use(setUpWebSecurity())
  app.use(setUpWebSession())
  app.use(setUpWebRequestParsing())
  app.use(setUpStaticResources())
  nunjucksSetup(app)
  app.use(setUpAuthenticationErrorRoute())
  app.use(setUpAuthentication())
  app.use(setUpCsrf())
  app.use(setUpCurrentUser())
  app.use(telemetryMiddleware.addUserMetadataToTelemetry())
  app.use(setUpMaintenancePageRedirect())
  app.use((req, res, next) => {
    res.locals.successMessages = req.flash('success')
    res.locals.caseListUrl = getCaseListUrl(req)
    res.locals.activePage = getActivePage(req)
    next()
  })
  app.use(setUpFrontendComponents())
  app.use(authorisationMiddleware(config.allowedRoles))
  app.use(setUpTourRedirect(services.userService))
  app.use(setUpUserTelemetry(services.userService))

  app.use(routes(services))

  app.use((req, res, next) => next(createError(404, 'Not found')))

  if (config.sentry.dsn) {
    app.use(setUpSentryProcessor())
    Sentry.setupExpressErrorHandler(app)
  }

  app.use(errorHandler(process.env.NODE_ENV === 'production'))

  return app
}
