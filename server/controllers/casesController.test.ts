import { NextFunction, Request, Response } from 'express'
import { mock, mockReset } from 'jest-mock-extended'
import { SanitisedError } from '@ministryofjustice/hmpps-rest-client'
import CasesController from './casesController'
import AuditService, { Page } from '../services/auditService'
import CasesService from '../services/casesService'
import ReferralsService from '../services/referralsService'
import { user } from '../routes/testutils/appSetup'
import {
  accommodationSummariesFactory,
  accommodationSummaryFactory,
  apiResponseFactory,
  caseFactory,
  eligibilityFactory,
  externalReferralFactory,
  proposedAccommodationFactory,
  referralFactory,
} from '../testutils/factories'
import {
  caseAssignedTo,
  caseListSettingsType,
  casesResultsSummary,
  casesTableColumns,
  casesTabs,
  casesToRows,
  caseToRows,
  recentSearchItems,
} from '../utils/cases'
import EligibilityService from '../services/eligibilityService'
import DutyToReferService from '../services/dutyToReferService'
import ProposedAddressesService from '../services/proposedAddressesService'
import { eligibilityToEligibilityCards } from '../utils/eligibility'
import { proposedAddressStatusCard } from '../utils/proposedAddresses'
import { referralHistoryRows } from '../utils/referrals'
import AccommodationService from '../services/accommodationService'
import { accommodationCard, accommodationHistoryRows, noFixedAbodeAlert } from '../utils/accommodationSummary'
import UserService from '../services/userService'
import { renderActions } from '../utils/actions'
import * as validationUtils from '../utils/validation'
import breadcrumbs from '../utils/breadcrumbs'
import ExternalReferralsService from '../services/externalReferralsService'
import { externalReferralCards } from '../utils/externalReferrals'
import * as navUtils from '../utils/navigation'

describe('casesController', () => {
  const TEST_TOKEN = 'test-token'

  let request: Request
  const response = mock<Response>({
    locals: { user: { token: TEST_TOKEN, username: 'user1', userId: 'user-id-1', displayName: 'Jane Doe' } },
  })
  const next = mock<NextFunction>()

  const auditService = mock<AuditService>()
  const casesService = mock<CasesService>()
  const referralsService = mock<ReferralsService>()
  const eligibilityService = mock<EligibilityService>()
  const dutyToReferService = mock<DutyToReferService>()
  const proposedAddressesService = mock<ProposedAddressesService>()
  const accommodationService = mock<AccommodationService>()
  const userService = mock<UserService>()
  const externalReferralsService = mock<ExternalReferralsService>()
  const setActiveCaseListTab = jest.spyOn(navUtils, 'setActiveCaseListTab')
  const setCaseListFilters = jest.spyOn(navUtils, 'setCaseListFilters')
  jest.spyOn(navUtils, 'getCaseListUrl')

  const casesController = new CasesController(
    auditService,
    casesService,
    referralsService,
    eligibilityService,
    dutyToReferService,
    proposedAddressesService,
    accommodationService,
    userService,
    externalReferralsService,
  )

  beforeEach(() => {
    jest.clearAllMocks()
    mockReset(auditService)
    mockReset(casesService)
    mockReset(referralsService)
    mockReset(eligibilityService)
    mockReset(dutyToReferService)
    mockReset(proposedAddressesService)
    mockReset(accommodationService)
    mockReset(userService)
    mockReset(externalReferralsService)
    request = mock<Request>({ id: 'request-id', originalUrl: '/' })
    request.query = {}
  })

  describe('index', () => {
    const teams = [{ code: 'team-code', name: 'Team Name' }]
    const teamMembers = [{ username: 'username', forename: 'forename', surname: 'surname' }]
    const riskLevelOptions = [
      { value: '', text: 'All' },
      { value: 'VERY_HIGH', text: 'Very high' },
      { value: 'HIGH', text: 'High' },
      { value: 'MEDIUM', text: 'Medium' },
      { value: 'LOW', text: 'Low' },
    ]
    const expectedAssignedToOptions = (
      selected: 'user' | 'team' | 'member',
    ): caseListSettingsType['assignedToOptions'] => ({
      user: { value: '', text: 'You (J. Doe)', selected: selected === 'user' },
      teams: [{ value: 'team-code', text: 'Team Name', selected: selected === 'team' }],
      teamMembers: [{ value: 'username', text: 'forename surname', selected: selected === 'member' }],
    })

    beforeEach(() => {
      userService.getTeams.mockResolvedValue(apiResponseFactory.buildResponse(teams))
      userService.getMyTeamMembers.mockResolvedValue(apiResponseFactory.buildResponse(teamMembers))
      jest.spyOn(navUtils, 'setActiveCaseListTab')
    })

    it('renders the case list page for the current user by default', async () => {
      const cases = caseFactory.buildList(3)
      casesService.getCases.mockResolvedValue(apiResponseFactory.caseList(cases))

      request.query = {}
      const expectedContext: caseListSettingsType = {
        riskLevelOptions,
        tabs: casesTabs(request.originalUrl, 'NFA_RISK'),
        peopleType: 'NFA_RISK',
        resultsSummary: casesResultsSummary(cases),
        casesTableColumns: casesTableColumns(),
        casesRows: casesToRows(cases),
        filters: [],
        query: {},
        assignedToOptions: expectedAssignedToOptions('user'),
      }

      await casesController.index()(request, response, next)
      expect(auditService.logPageView).toHaveBeenCalledWith(Page.CASES_LIST, {
        who: user.username,
        correlationId: 'request-id',
      })
      expect(request.session.activeCaseListTab).toEqual('/')
      expect(request.session.caseListFilters).toEqual('')
      expect(setActiveCaseListTab).toHaveBeenCalledWith(request, response, 'case-list')
      expect(setCaseListFilters).toHaveBeenCalledWith(request)
      expect(userService.getTeams).toHaveBeenCalledWith(TEST_TOKEN)
      expect(userService.getMyTeamMembers).toHaveBeenCalledWith(TEST_TOKEN)
      expect(casesService.getCases).toHaveBeenCalledWith(TEST_TOKEN, { peopleType: 'NFA_RISK' })
      expect(response.render).toHaveBeenCalledWith('pages/index', {
        caseListSettings: expectedContext,
      })
    })

    it('renders a filtered case list page - team', async () => {
      const cases = caseFactory.buildList(3, { riskLevel: 'HIGH' })
      casesService.getCases.mockResolvedValue(apiResponseFactory.caseList(cases))

      request.query = {
        searchTerm: 'some-crn',
        riskLevel: 'HIGH',
        assignedTo: 'team_team-code',
        peopleType: 'HOUSED',
      }
      request.originalUrl = '/?assignedTo=team_team-code&searchTerm=some-crn&riskLevel=HIGH'
      const expectedContext: caseListSettingsType = {
        riskLevelOptions,
        tabs: casesTabs(request.originalUrl, 'HOUSED'),
        peopleType: 'HOUSED',
        resultsSummary: casesResultsSummary(cases),
        casesTableColumns: casesTableColumns(),
        casesRows: casesToRows(cases, user.username),
        filters: [
          { href: '/?assignedTo=team_team-code&riskLevel=HIGH', text: '‘some-crn’' },
          { href: '/?searchTerm=some-crn&riskLevel=HIGH', text: 'Assigned to: Team Name' },
          { href: '/?assignedTo=team_team-code&searchTerm=some-crn', text: 'RoSH: High' },
        ],
        query: {
          searchTerm: 'some-crn',
          riskLevel: 'HIGH',
          assignedTo: 'team_team-code',
          peopleType: 'HOUSED',
        },
        assignedToOptions: expectedAssignedToOptions('team'),
      }
      await casesController.index()(request, response, next)

      expect(request.session.caseListFilters).toEqual(
        'searchTerm=some-crn&riskLevel=HIGH&assignedTo=team_team-code&peopleType=HOUSED',
      )
      expect(userService.getTeams).toHaveBeenCalledWith(TEST_TOKEN)
      expect(userService.getMyTeamMembers).toHaveBeenCalledWith(TEST_TOKEN)
      expect(casesService.getCases).toHaveBeenCalledWith(TEST_TOKEN, {
        searchTerm: 'some-crn',
        riskLevel: 'HIGH',
        teamCode: 'team-code',
        peopleType: 'HOUSED',
        assignedToUsername: undefined,
      })
      expect(response.render).toHaveBeenCalledWith('pages/index', {
        caseListSettings: expectedContext,
      })
    })

    it('filters the case list by a team member', async () => {
      const cases = caseFactory.buildList(2)
      casesService.getCases.mockResolvedValue(apiResponseFactory.caseList(cases))
      request.query = { assignedTo: 'member_username', peopleType: 'HOUSED' }
      request.originalUrl = '/?assignedTo=member_username&peopleType=HOUSED'

      await casesController.index()(request, response, next)

      expect(casesService.getCases).toHaveBeenCalledTimes(1)
      expect(casesService.getCases.mock.calls[0]).toStrictEqual([
        TEST_TOKEN,
        { peopleType: 'HOUSED', assignedToUsername: 'username', teamCode: undefined },
      ])
      expect(response.render).toHaveBeenCalledWith('pages/index', {
        caseListSettings: expect.objectContaining({
          casesRows: casesToRows(cases),
          filters: [{ text: 'Assigned to: forename surname', href: '/?peopleType=HOUSED' }],
          assignedToOptions: expectedAssignedToOptions('member'),
        }),
      })
    })
  })

  describe('search', () => {
    beforeEach(() => {
      jest
        .spyOn(validationUtils, 'fetchErrorsAndUserInput')
        .mockReturnValue({ errors: {}, errorSummary: [], userInput: {} })
      casesService.getRecentSearches.mockResolvedValue(apiResponseFactory.caseList([]))
    })

    it('renders the search page', async () => {
      request = mock<Request>({
        id: 'request-id',
        originalUrl: '/',
        session: {
          activeCaseListTab: '/',
          caseListFilters: '?peopleType=NFA_RISK&searchTerm=&teamCode=N07CAT&riskLevel=',
          searchTerm: undefined,
        },
      })
      request.query = { peopleType: 'NFA_RISK' }

      await casesController.search()(request, response, next)

      expect(auditService.logPageView).toHaveBeenCalledWith(Page.CASES_SEARCH, {
        who: user.username,
        correlationId: 'request-id',
      })
      expect(request.session.activeCaseListTab).toEqual('/search')
      expect(request.session.caseListFilters).toEqual('?peopleType=NFA_RISK&searchTerm=&teamCode=N07CAT&riskLevel=')
      expect(setActiveCaseListTab).toHaveBeenCalledWith(request, response, 'search')
      expect(setCaseListFilters).not.toHaveBeenCalled()
      expect(casesService.searchByCrn).not.toHaveBeenCalled()
      expect(response.render).toHaveBeenCalledWith('pages/search', {
        casesRows: [],
        casesTableColumns: casesTableColumns(),
        crn: undefined,
        errors: {},
        errorSummary: [],
        recentSearches: [],
        resultsSummary: undefined,
      })
    })

    it('renders the search page when a valid CRN is provided', async () => {
      request.query = { searchTerm: 'X123456' }
      const caseData = caseFactory.build({ crn: 'X123456' })
      casesService.searchByCrn.mockResolvedValue(apiResponseFactory.case(caseData))
      await casesController.search()(request, response, next)

      expect(casesService.searchByCrn).toHaveBeenCalledWith(TEST_TOKEN, 'X123456')
      expect(request.session.searchTerm).toEqual('X123456')
      expect(response.render).toHaveBeenCalledWith('pages/search', {
        casesRows: caseToRows(caseData),
        casesTableColumns: casesTableColumns(),
        crn: 'X123456',
        errors: {},
        errorSummary: [],
        recentSearches: [],
        resultsSummary: `Result for ‘X123456’`,
      })
    })

    it('trims a CRN from the query before searching', async () => {
      request.query = { searchTerm: '  X123456  ' }
      const caseData = caseFactory.build({ crn: 'X123456' })
      casesService.searchByCrn.mockResolvedValue(apiResponseFactory.case(caseData))

      await casesController.search()(request, response, next)

      expect(casesService.searchByCrn).toHaveBeenCalledWith(TEST_TOKEN, 'X123456')
      expect(request.session.searchTerm).toEqual('X123456')
      expect(response.render).toHaveBeenCalledWith(
        'pages/search',
        expect.objectContaining({ crn: 'X123456', resultsSummary: 'Result for ‘X123456’' }),
      )
    })

    it('renders the search page when a CRN is saved in session', async () => {
      request.query = {}
      request.session.searchTerm = 'X123456'
      const caseData = caseFactory.build({ crn: 'X123456' })
      casesService.searchByCrn.mockResolvedValue(apiResponseFactory.case(caseData))

      await casesController.search()(request, response, next)

      expect(casesService.searchByCrn).toHaveBeenCalledWith(TEST_TOKEN, 'X123456')
      expect(response.render).toHaveBeenCalledWith(
        'pages/search',
        expect.objectContaining({
          crn: 'X123456',
          resultsSummary: `Result for ‘X123456’`,
        }),
      )
    })

    it('renders the search page with recent searches', async () => {
      request.query = {}
      const recentSearches = caseFactory.buildList(3)
      casesService.getRecentSearches.mockResolvedValue(apiResponseFactory.caseList(recentSearches))

      await casesController.search()(request, response, next)

      expect(casesService.getRecentSearches).toHaveBeenCalledWith(TEST_TOKEN)
      expect(response.render).toHaveBeenCalledWith(
        'pages/search',
        expect.objectContaining({
          recentSearches: recentSearchItems(recentSearches),
        }),
      )
    })

    it('renders a 0 results summary when a valid CRN returns a 404', async () => {
      request.query = { searchTerm: 'X123456' }
      request.session.searchTerm = 'X654321'
      const notFoundError: SanitisedError = new Error('Not found')
      notFoundError.responseStatus = 404
      casesService.searchByCrn.mockRejectedValue(notFoundError)

      await casesController.search()(request, response, next)

      expect(casesService.searchByCrn).toHaveBeenCalledWith(TEST_TOKEN, 'X123456')
      expect(Object.prototype.hasOwnProperty.call(request.session, 'searchTerm')).toBe(false)
      expect(response.render).toHaveBeenCalledWith('pages/search', {
        casesRows: [],
        casesTableColumns: casesTableColumns(),
        crn: 'X123456',
        errors: {},
        errorSummary: [],
        recentSearches: [],
        resultsSummary: `0 results for ‘X123456’`,
      })
    })

    it('renders a validation error when the CRN is invalid', async () => {
      request.query = { searchTerm: 'not-a-crn' }
      request.session.searchTerm = 'X123456'
      const errors = { searchTerm: { text: 'Enter a valid CRN' } }
      const errorSummary = [{ text: 'Enter a valid CRN', href: '#searchTerm' }]
      jest.spyOn(validationUtils, 'fetchErrorsAndUserInput').mockReturnValue({ errors, errorSummary, userInput: {} })

      await casesController.search()(request, response, next)

      expect(request.flash).toHaveBeenCalledWith(
        'errors',
        JSON.stringify({ searchTerm: { text: 'Enter a valid CRN' } }),
      )
      expect(casesService.searchByCrn).not.toHaveBeenCalled()
      expect(Object.prototype.hasOwnProperty.call(request.session, 'searchTerm')).toBe(false)
      expect(response.render).toHaveBeenCalledWith('pages/search', {
        casesRows: [],
        casesTableColumns: casesTableColumns(),
        crn: 'not-a-crn',
        errors,
        errorSummary,
        recentSearches: [],
        resultsSummary: undefined,
      })
    })

    it('throws an error when a valid CRN returns a non 404 error', async () => {
      request.query = { searchTerm: 'X123456' }
      const serverError: SanitisedError = new Error('Server error')
      serverError.responseStatus = 500
      casesService.searchByCrn.mockRejectedValue(serverError)

      await expect(casesController.search()(request, response, next)).rejects.toThrow(serverError)

      expect(response.render).not.toHaveBeenCalled()
    })
  })

  describe('show', () => {
    it('renders the case details page', async () => {
      const crn = 'X123456'
      request.params.crn = crn

      const caseData = caseFactory.build({
        crn,
        forename: 'John',
        surname: 'Smith',
        limitedAccess: true,
      })
      const referralHistory = referralFactory.buildList(2)
      const eligibility = eligibilityFactory.build()
      const proposed = proposedAccommodationFactory.buildList(2, { verificationStatus: 'NOT_CHECKED_YET' })
      const failedChecks = proposedAccommodationFactory.buildList(1, { verificationStatus: 'FAILED' })
      const accommodationHistory = accommodationSummaryFactory.buildListSequential(2)
      const accommodationSummaries = accommodationSummariesFactory.build()
      const externalReferrals = externalReferralFactory.buildList(2)

      casesService.getCase.mockResolvedValue(apiResponseFactory.case(caseData))
      referralsService.getReferralHistory.mockResolvedValue(apiResponseFactory.referralHistory(referralHistory))
      eligibilityService.getEligibility.mockResolvedValue(apiResponseFactory.eligibility(eligibility))
      proposedAddressesService.getProposedAddresses.mockResolvedValue({ data: { proposed, failedChecks } })
      accommodationService.getAccommodationHistory.mockResolvedValue(
        apiResponseFactory.accommodationHistory(accommodationHistory),
      )
      accommodationService.getAccommodationSummary.mockResolvedValue(
        apiResponseFactory.accommodationSummaries(accommodationSummaries),
      )
      externalReferralsService.search.mockResolvedValue(apiResponseFactory.externalReferrals(externalReferrals))

      await casesController.show()(request, response, next)

      expect(auditService.logPageView).toHaveBeenCalledWith(Page.CASE_PROFILE_TRACKER, {
        who: user.username,
        correlationId: 'request-id',
      })
      expect(casesService.getCase).toHaveBeenCalledWith(TEST_TOKEN, crn)
      expect(referralsService.getReferralHistory).toHaveBeenCalledWith(TEST_TOKEN, crn)
      expect(eligibilityService.getEligibility).toHaveBeenCalledWith(TEST_TOKEN, crn)
      expect(proposedAddressesService.getProposedAddresses).toHaveBeenCalledWith(TEST_TOKEN, crn)
      expect(accommodationService.getAccommodationHistory).toHaveBeenCalledWith(TEST_TOKEN, crn)
      expect(externalReferralsService.search).toHaveBeenCalledWith(TEST_TOKEN, crn, true)

      expect(response.render).toHaveBeenCalledWith('pages/show', {
        breadcrumbs: breadcrumbs(request),
        displayName: 'John Smith (limited access offender)',
        caseData,
        upstreamFailures: [],
        assignedTo: caseAssignedTo(caseData, response.locals.user.username),
        nextActions: renderActions(eligibility),
        noFixedAbode: noFixedAbodeAlert(accommodationSummaries),
        nextAccommodationCard: accommodationCard('next', accommodationSummaries.nextAccommodation),
        currentAccommodationCard: accommodationCard('current', accommodationSummaries.currentAccommodation),
        referralHistoryRows: referralHistoryRows(referralHistory),
        eligibilityCards: eligibilityToEligibilityCards(eligibility, crn),
        proposedAddresses: proposed.map(proposedAddressStatusCard),
        accommodationHistoryRows: accommodationHistoryRows(accommodationHistory),
        failedChecksAddresses: failedChecks.map(proposedAddressStatusCard),
        externalReferralCards: externalReferralCards(externalReferrals),
      })
    })

    it('renders a separate template for an LAO case and does not call the API for extra info', async () => {
      const crn = 'X666667'
      request.params.crn = crn

      const caseData = caseFactory.limitedAccess().build({ crn })
      casesService.getCase.mockResolvedValue(apiResponseFactory.case(caseData))

      await casesController.show()(request, response, next)

      expect(casesService.getCase).toHaveBeenCalledWith(TEST_TOKEN, crn)

      expect(referralsService.getReferralHistory).not.toHaveBeenCalled()
      expect(eligibilityService.getEligibility).not.toHaveBeenCalled()
      expect(proposedAddressesService.getProposedAddresses).not.toHaveBeenCalled()
      expect(accommodationService.getAccommodationHistory).not.toHaveBeenCalled()

      expect(response.render).toHaveBeenCalledWith('pages/show-excluded', {
        caseData,
      })
    })

    it('renders the case details page with upstream failures', async () => {
      const crn = 'X666667'
      request.params.crn = crn

      const caseData = caseFactory.build({ crn })

      casesService.getCase.mockResolvedValue(apiResponseFactory.case(caseData))
      proposedAddressesService.getProposedAddresses.mockResolvedValue({ data: { proposed: [], failedChecks: [] } })
      accommodationService.getAccommodationSummary.mockResolvedValue(apiResponseFactory.accommodationSummaries())
      externalReferralsService.search.mockResolvedValue(apiResponseFactory.externalReferrals([]))

      eligibilityService.getEligibility.mockResolvedValue(apiResponseFactory.withUpstreamFailures())
      referralsService.getReferralHistory.mockResolvedValue(apiResponseFactory.withUpstreamFailures())
      accommodationService.getAccommodationHistory.mockResolvedValue(apiResponseFactory.withUpstreamFailures())

      await casesController.show()(request, response, next)

      expect(response.render).toHaveBeenCalledWith(
        'pages/show',
        expect.objectContaining({
          nextActions: [],
          eligibilityCards: [],
          upstreamFailures: expect.arrayContaining(['eligibility', 'referralHistory', 'accommodationHistory']),
        }),
      )
    })
  })
})
