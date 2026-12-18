import { path } from 'static-path'

const casesPath = path('/cases')
const proposedAddressesPath = casesPath.path(':crn/proposed-addresses')
const currentAddressPath = casesPath.path(':crn/current-address')
const dutyToReferPath = casesPath.path(':crn/dtr')
const externalReferralsPath = casesPath.path(':crn/external-referrals')
const eligibilityOverridePath = casesPath.path(':crn/eligibility-override')
const customListPath = path('/custom-list')
const publicProtectionPath = casesPath.path(':crn/public-protection')

export default {
  cases: {
    index: path('/'),
    show: casesPath.path(':crn'),
    search: path('/search'),
  },
  applications: {
    arrival: casesPath.path(':crn/applications/:applicationId/arrival'),
  },
  dutyToRefer: {
    show: dutyToReferPath.path(':id/details'),
    submission: dutyToReferPath.path('submission'),
    newSubmission: dutyToReferPath.path('submission/new'),
    edit: dutyToReferPath.path(':id/edit'),
    outcome: dutyToReferPath.path(':id/outcome'),
    withdraw: dutyToReferPath.path(':id/withdraw'),
  },
  externalReferrals: {
    show: externalReferralsPath.path(':id/details'),
    submission: externalReferralsPath.path('submission'),
    edit: externalReferralsPath.path(':id/edit'),
    outcome: externalReferralsPath.path(':id/outcome'),
    withdrawal: externalReferralsPath.path(':id/withdrawal'),
  },
  proposedAddresses: {
    show: proposedAddressesPath.path(':id/details'),
    start: proposedAddressesPath.path('start'),
    edit: proposedAddressesPath.path(':id/edit/:page'),
    lookup: proposedAddressesPath.path('lookup'),
    selectAddress: proposedAddressesPath.path('select-address'),
    details: proposedAddressesPath.path('details'),
    type: proposedAddressesPath.path('type'),
    status: proposedAddressesPath.path('status'),
    nextAccommodation: proposedAddressesPath.path('next-accommodation'),
    checkYourAnswers: proposedAddressesPath.path('check-your-answers'),
    submit: proposedAddressesPath.path('submit'),
    update: proposedAddressesPath.path('update'),
    cancel: proposedAddressesPath.path('cancel'),
    arrival: proposedAddressesPath.path(':id/arrival'),
  },
  currentAddress: {
    select: currentAddressPath.path('select'),
    new: currentAddressPath.path('new'),
  },
  static: {
    notAuthorised: path('/not-authorised'),
    maintenance: path('/maintenance'),
  },
  customList: {
    index: customListPath,
    addCrns: customListPath.path('add-crns'),
    confirmation: customListPath.path('confirmation'),
  },
  eligibilityOverride: {
    index: eligibilityOverridePath,
  },
  publicProtectionCheck: {
    start: publicProtectionPath.path('start'),
    questions: publicProtectionPath.path(':page'),
    root: publicProtectionPath,
    checkYourAnswers: publicProtectionPath.path('check-your-answers'),
    show: publicProtectionPath,
  },
}
