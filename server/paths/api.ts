import { path } from 'static-path'

const casePath = path('/cases/:crn')
const accommodationPath = casePath.path('accommodations')
const proposedAddressesPath = casePath.path('proposed-accommodations')
const proposedAddressPath = proposedAddressesPath.path(':id')
const dutyToReferPath = casePath.path('dtr')
const externalReferralsPath = casePath.path('external-referral')

export default {
  cases: {
    index: path('/case-list'),
    search: path('/search/:crn'),
    recentSearches: path('/case-list/search-history'),
    show: casePath,
    applications: {
      arrival: casePath.path('applications/:applicationId/arrival'),
    },
    accommodation: {
      summary: accommodationPath.path('summary'),
    },
    dutyToRefer: {
      current: dutyToReferPath,
      show: dutyToReferPath.path(':id'),
      update: dutyToReferPath.path(':id'),
      submit: dutyToReferPath,
      timeline: dutyToReferPath.path(':id/timeline'),
      notes: dutyToReferPath.path(':id/notes'),
    },
    externalReferrals: {
      search: externalReferralsPath.path('search'),
      show: externalReferralsPath.path(':id'),
      submit: externalReferralsPath,
      update: externalReferralsPath.path(':id'),
      timeline: externalReferralsPath.path(':id/timeline'),
      notes: externalReferralsPath.path(':id/notes'),
      withdrawal: externalReferralsPath.path(':id/withdrawal'),
    },
    eligibility: casePath.path('v2/eligibility'),
    referrals: casePath.path('applications'),
    proposedAddresses: {
      index: proposedAddressesPath,
      show: proposedAddressPath,
      submit: proposedAddressesPath,
      update: proposedAddressPath,
      timeline: proposedAddressPath.path('timeline'),
      notes: proposedAddressPath.path('notes'),
      arrival: proposedAddressPath.path('arrival'),
    },
    accommodationHistory: casePath.path('accommodation-history'),
  },
  publicProtectionChecker: path('/public-protection-checker/:crn'),
  referenceData: path('/reference-data'),
  user: {
    me: path('/users/me'),
    teams: path('/user/teams'),
    myTeamMembers: path('/users/me/team-members'),
  },
  customList: {
    getCases: path('/case-list/custom'),
    updateList: path('/case-list/custom'),
    getList: path('/case-list/custom/crns'),
  },
}
