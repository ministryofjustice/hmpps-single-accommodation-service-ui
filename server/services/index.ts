/* istanbul ignore file */
import { dataAccess } from '../data'
import AuditService from './auditService'
import CasesService from './casesService'
import ReferenceDataService from './referenceDataService'
import ReferralsService from './referralsService'
import EligibilityService from './eligibilityService'
import DutyToReferService from './dutyToReferService'
import ProposedAddressesService from './proposedAddressesService'
import OsDataHubService from './osDataHubService'
import AccommodationService from './accommodationService'
import UserService from './userService'
import ExternalReferralsService from './externalReferralsService'
import CustomListService from './customListService'
import PublicProtectionCheckService from './publicProtectionCheckService'

export const services = () => {
  const {
    applicationInfo,
    hmppsAuditClient,
    casesClient,
    referenceDataClient,
    referralsClient,
    eligibilityClient,
    dutyToReferClient,
    externalReferralsClient,
    proposedAddressesClient,
    osDataHubClient,
    accommodationClient,
    userClient,
    customListClient,
    publicProtectionCheckClient,
  } = dataAccess()

  return {
    applicationInfo,
    auditService: new AuditService(hmppsAuditClient),
    casesService: new CasesService(casesClient),
    referenceDataService: new ReferenceDataService(referenceDataClient),
    referralsService: new ReferralsService(referralsClient),
    eligibilityService: new EligibilityService(eligibilityClient),
    dutyToReferService: new DutyToReferService(dutyToReferClient),
    externalReferralsService: new ExternalReferralsService(externalReferralsClient),
    proposedAddressesService: new ProposedAddressesService(proposedAddressesClient),
    osDataHubService: new OsDataHubService(osDataHubClient),
    accommodationService: new AccommodationService(accommodationClient),
    userService: new UserService(userClient),
    customListService: new CustomListService(customListClient),
    publicProtectionCheckService: new PublicProtectionCheckService(publicProtectionCheckClient),
  }
}

export type Services = ReturnType<typeof services>
