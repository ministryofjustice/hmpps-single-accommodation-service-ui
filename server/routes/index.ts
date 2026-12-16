import { Router } from 'express'
import { Services } from '../services'
import { controllers } from '../controllers'
import uiPaths from '../paths/ui'
import proposedAddressesRoutes from './proposedAddresses'
import currentAddressRoutes from './currentAddress'
import dutyToReferRoutes from './dutyToRefer'
import externalReferralsRoutes from './externalReferrals'
import customListRoutes from './customList'
import applicationsRoutes from './applications'
import publicProtectionCheckRoutes from './publicProtectionCheck'

export default function routes(services: Services): Router {
  const router = Router()
  const {
    applicationsController,
    casesController,
    proposedAddressesController,
    currentAddressController,
    dutyToReferController,
    externalReferralsController,
    customListController,
    eligibilityOverrideController,
    staticController,
    publicProtectionCheckController,
  } = controllers(services)

  router.get(uiPaths.cases.index.pattern, casesController.index())
  router.get(uiPaths.cases.search.pattern, casesController.search())
  router.get(uiPaths.cases.show.pattern, casesController.show())
  router.get(uiPaths.eligibilityOverride.index.pattern, eligibilityOverrideController.index())
  router.post(uiPaths.eligibilityOverride.index.pattern, eligibilityOverrideController.submit())

  proposedAddressesRoutes(router, proposedAddressesController)
  currentAddressRoutes(router, currentAddressController)
  dutyToReferRoutes(router, dutyToReferController)
  externalReferralsRoutes(router, externalReferralsController)
  customListRoutes(router, customListController)
  applicationsRoutes(router, applicationsController)
  publicProtectionCheckRoutes(router, publicProtectionCheckController)

  router.get(uiPaths.static.maintenance.pattern, staticController.maintenance())

  return router
}
