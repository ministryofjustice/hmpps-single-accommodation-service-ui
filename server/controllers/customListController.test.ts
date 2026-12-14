import { NextFunction, Request, Response } from 'express'
import { mock } from 'jest-mock-extended'
import { SanitisedError } from '@ministryofjustice/hmpps-rest-client'
import { ApiResponseDtoListString, ErrorResponse } from '@sas/api'
import AuditService, { Page } from '../services/auditService'
import { user } from '../routes/testutils/appSetup'
import { apiResponseFactory, caseFactory } from '../testutils/factories'
import { caseListSettingsType, casesResultsSummary, casesTableColumns, casesTabs, casesToRows } from '../utils/cases'
import CustomListController from './customListController'
import CustomListService from '../services/customListService'
import * as validationUtils from '../utils/validation'
import uiPaths from '../paths/ui'
import { listOfCrns } from '../testutils/crn'
import * as navUtils from '../utils/navigation'

describe('customListController', () => {
  const TEST_TOKEN = 'test-token'

  let request: Request
  const response = mock<Response>({
    locals: { user: { token: TEST_TOKEN, username: 'user1', userId: 'user-id-1', displayName: 'Jane Doe' } },
  })
  const next = mock<NextFunction>()

  const auditService = mock<AuditService>()
  const customListService = mock<CustomListService>()
  const setCaseListFilters = jest.spyOn(navUtils, 'setCaseListFilters')

  const customListController = new CustomListController(auditService, customListService)

  beforeEach(() => {
    jest.clearAllMocks()
    request = mock<Request>({ id: 'request-id', originalUrl: '/' })
    request.query = {}
  })

  afterEach(() => {
    if (jest.isMockFunction(validationUtils.fetchErrorsAndUserInput)) {
      jest.mocked(validationUtils.fetchErrorsAndUserInput).mockRestore()
    }
  })

  describe('setActiveCaseListUrl', () => {
    it('sets the active tab to the custom list and continues to the next handler', () => {
      const nextHandler = jest.fn()
      customListController.setActiveCaseListUrl(request, response, nextHandler)

      expect(response.locals.activePage).toBe('custom-list')
      expect(request.session.activeCaseListTab).toBe('/custom-list')
      expect(nextHandler).toHaveBeenCalled()
    })
  })

  describe('index', () => {
    it('renders the create custom list page when no list already exits', async () => {
      request.session.caseListFilters = 'riskLevel=HIGH'
      customListService.getCustomListCrns.mockResolvedValue(
        apiResponseFactory.buildResponse<ApiResponseDtoListString>([]),
      )
      await customListController.index()(request, response, next)

      expect(auditService.logPageView).toHaveBeenCalledWith(Page.CUSTOM_LIST_INDEX, {
        who: user.username,
        correlationId: 'request-id',
      })
      expect(setCaseListFilters).toHaveBeenCalledWith(request)
      expect(request.session.caseListFilters).toBe('')
      expect(customListService.getCustomListCases).not.toHaveBeenCalled()
      expect(response.render).toHaveBeenCalledWith('pages/customList/index', {
        addCrnsHref: '/custom-list/add-crns',
      })
    })

    it('renders the custom list page when a list already exists', async () => {
      const cases = caseFactory.buildList(3)
      customListService.getCustomListCrns.mockResolvedValue(
        apiResponseFactory.buildResponse<ApiResponseDtoListString>(cases.map(c => c.crn)),
      )
      customListService.getCustomListCases.mockResolvedValue(apiResponseFactory.caseList(cases))
      request.query = {}
      await customListController.index()(request, response, next)

      expect(auditService.logPageView).toHaveBeenCalledWith(Page.CUSTOM_LIST_SHOW, {
        who: user.username,
        correlationId: 'request-id',
      })
      expect(customListService.getCustomListCrns).toHaveBeenCalledWith(TEST_TOKEN)
      expect(customListService.getCustomListCases).toHaveBeenCalledWith(TEST_TOKEN, { peopleType: 'NFA_RISK' })
      const expectedSettings: caseListSettingsType = {
        tabs: casesTabs(request.originalUrl, 'NFA_RISK'),
        peopleType: 'NFA_RISK',
        resultsSummary: casesResultsSummary(cases),
        casesTableColumns: casesTableColumns(),
        casesRows: casesToRows(cases, user.username),
        filters: [],
        query: {},
        assignedToOptions: null,
        riskLevelOptions: [
          { value: '', text: 'All' },
          { value: 'VERY_HIGH', text: 'Very high' },
          { value: 'HIGH', text: 'High' },
          { value: 'MEDIUM', text: 'Medium' },
          { value: 'LOW', text: 'Low' },
        ],
      }
      expect(response.render).toHaveBeenCalledWith('pages/customList/show', {
        changeListHref: '/custom-list/add-crns',
        caseListSettings: expectedSettings,
      })
    })

    it('uses the saved list even when stale user input is present', async () => {
      customListService.getCustomListCrns.mockResolvedValue(
        apiResponseFactory.buildResponse<ApiResponseDtoListString>([]),
      )
      jest.spyOn(validationUtils, 'fetchErrorsAndUserInput').mockReturnValue({
        errors: {},
        errorSummary: [],
        userInput: { crnList: ['A123456', 'A123456'] },
      })

      await customListController.index()(request, response, next)

      expect(customListService.getCustomListCrns).toHaveBeenCalledWith(TEST_TOKEN)
      expect(response.render).toHaveBeenCalledWith('pages/customList/index', expect.anything())
    })

    it('stores the case list filters from the query when a list already exists', async () => {
      const cases = caseFactory.buildList(1)
      const query = { peopleType: 'NFA_RISK', riskLevel: 'HIGH' }
      request.query = query
      request.originalUrl = '/custom-list?peopleType=NFA_RISK&riskLevel=HIGH'
      customListService.getCustomListCrns.mockResolvedValue(
        apiResponseFactory.buildResponse<ApiResponseDtoListString>([cases.map(c => c.crn).join(',')]),
      )
      customListService.getCustomListCases.mockResolvedValue(apiResponseFactory.caseList(cases))

      await customListController.index()(request, response, next)

      expect(setCaseListFilters).toHaveBeenCalledWith(request)
      expect(request.session.caseListFilters).toBe('peopleType=NFA_RISK&riskLevel=HIGH')
      expect(customListService.getCustomListCases).toHaveBeenCalledWith(TEST_TOKEN, query)
      expect(response.render).toHaveBeenCalledWith(
        'pages/customList/show',
        expect.objectContaining({
          caseListSettings: expect.objectContaining({
            filters: [{ text: 'RoSH: High', href: '/custom-list?peopleType=NFA_RISK' }],
          }),
        }),
      )
    })
  })
  describe('addCrns', () => {
    it.each([
      { crnList: [], expectedCrnList: '' },
      { crnList: ['CRN1', 'CRN2'], expectedCrnList: 'CRN1\nCRN2' },
    ])('renders api crns on separate lines', async ({ crnList, expectedCrnList }) => {
      customListService.getCustomListCrns.mockResolvedValue(
        apiResponseFactory.buildResponse<ApiResponseDtoListString>(crnList),
      )
      const expectedError = new Error('Error Message')
      const expectedErrorSummary = ['Error Summary']
      jest
        .spyOn(validationUtils, 'fetchErrorsAndUserInput')
        .mockReturnValue({ errors: expectedError, errorSummary: expectedErrorSummary, userInput: null })
      await customListController.addCrns()(request, response, next)

      expect(auditService.logPageView).toHaveBeenCalledWith(Page.CUSTOM_LIST_ADD_CRNS, {
        who: user.username,
        correlationId: 'request-id',
      })
      expect(response.render).toHaveBeenCalledWith('pages/customList/addCrns', {
        crnList: expectedCrnList,
        backLinkHref: uiPaths.customList.index.pattern,
        errorSummary: expectedErrorSummary,
        errors: expectedError,
      })
    })

    it('renders a flashed CRN array on separate lines after an error', async () => {
      jest.spyOn(validationUtils, 'fetchErrorsAndUserInput').mockReturnValue({
        errors: { crnList: { text: 'Error' } },
        errorSummary: [{ text: 'Error', href: '#crnList' }],
        userInput: { crnList: ['CRN1', 'CRN2'] },
      })

      await customListController.addCrns()(request, response, next)

      expect(response.render).toHaveBeenCalledWith(
        'pages/customList/addCrns',
        expect.objectContaining({ crnList: 'CRN1\nCRN2' }),
      )
      expect(customListService.getCustomListCrns).not.toHaveBeenCalled()
    })

    it('preserves the entered text after a failed submission', async () => {
      const errors = { crnList: { text: 'Error' } }
      const errorSummary = [{ text: 'Error', href: '#crnList' }]
      jest.spyOn(validationUtils, 'fetchErrorsAndUserInput').mockReturnValue({
        errors,
        errorSummary,
        userInput: { crnList: 'CRN3, CRN4' },
      })

      await customListController.addCrns()(request, response, next)

      expect(response.render).toHaveBeenCalledWith('pages/customList/addCrns', {
        crnList: 'CRN3, CRN4',
        backLinkHref: uiPaths.customList.index.pattern,
        errorSummary,
        errors,
      })
      expect(customListService.getCustomListCrns).not.toHaveBeenCalled()
    })

    it('ignores stale input when opening the change screen without an error', async () => {
      customListService.getCustomListCrns.mockResolvedValue(
        apiResponseFactory.buildResponse<ApiResponseDtoListString>(['A123456']),
      )
      jest.spyOn(validationUtils, 'fetchErrorsAndUserInput').mockReturnValue({
        errors: {},
        errorSummary: [],
        userInput: { crnList: ['A123456', 'A123456'] },
      })

      await customListController.addCrns()(request, response, next)

      expect(customListService.getCustomListCrns).toHaveBeenCalledWith(TEST_TOKEN)
      expect(response.render).toHaveBeenCalledWith(
        'pages/customList/addCrns',
        expect.objectContaining({ crnList: 'A123456' }),
      )
    })
  })
  describe('submitCrnList', () => {
    it.each([
      ['A123456,B123456', ['A123456', 'B123456']],
      ['C123456', ['C123456']],
      ['A123456,A123456', ['A123456']],
    ])('uses the saved CRN count after submitting %s', async (crnList, savedCrns) => {
      request.body = { crnList }
      customListService.addCustomList.mockResolvedValue(
        apiResponseFactory.buildResponse<ApiResponseDtoListString>(savedCrns),
      )
      await customListController.submitCrnList()(request, response, next)

      expect(customListService.addCustomList).toHaveBeenCalledWith(TEST_TOKEN, crnList.split(','))
      expect(request.body).toEqual({ crnList })
      expect(request.flash).not.toHaveBeenCalledWith('userInput', expect.anything())
      expect(response.redirect).toHaveBeenCalledWith(`${uiPaths.customList.confirmation.pattern}?t=${savedCrns.length}`)
    })

    it.each([
      'A123456,\nB123456  C123456\n\nD123456',
      '\nA123456,,,,\nB123456  C123456\n\nD123456\n',
      ',,,A123456,\nB123456 ,\n, C123456\n\nD123456',
    ])('normalises CRNs separated by spaces, commas and line breaks', async crnList => {
      request.body = { crnList }
      customListService.addCustomList.mockResolvedValue(
        apiResponseFactory.buildResponse<ApiResponseDtoListString>(['A123456', 'B123456', 'C123456', 'D123456']),
      )

      await customListController.submitCrnList()(request, response, next)

      expect(customListService.addCustomList).toHaveBeenCalledWith(TEST_TOKEN, [
        'A123456',
        'B123456',
        'C123456',
        'D123456',
      ])
      expect(response.redirect).toHaveBeenCalledWith(`${uiPaths.customList.confirmation.pattern}?t=4`)
    })

    it('Errors when an empty list is submitted', async () => {
      request.body = { crnList: '' }
      const errorResponse = jest.spyOn(validationUtils, 'addErrorToFlash')

      await customListController.submitCrnList()(request, response, next)

      expect(request.body).toEqual({ crnList: '' })
      expect(response.redirect).toHaveBeenCalledWith(uiPaths.customList.addCrns.pattern)
      expect(errorResponse).toHaveBeenCalledWith(request, 'crnList', 'Enter 500 CRNs or fewer')
    })
    it('Errors when too many CRNs are submitted', async () => {
      const crnList = listOfCrns(501)
      request.body = { crnList }
      const errorResponse = jest.spyOn(validationUtils, 'addErrorToFlash')

      await customListController.submitCrnList()(request, response, next)

      expect(request.body).toEqual({ crnList })
      expect(response.redirect).toHaveBeenCalledWith(uiPaths.customList.addCrns.pattern)
      expect(errorResponse).toHaveBeenCalledWith(request, 'crnList', 'Enter 500 CRNs or fewer')
    })

    it('renders the addCrns page with errors on unsuccessful submission', async () => {
      const serverError: SanitisedError<ErrorResponse> = new Error('Server error')
      customListService.addCustomList.mockRejectedValue(serverError)
      const crnList = 'A123456,B123456'
      request.body = { crnList }

      const errorResponse = jest.spyOn(validationUtils, 'addErrorToFlash')
      await customListController.submitCrnList()(request, response, next)

      expect(response.redirect).toHaveBeenCalledWith(uiPaths.customList.addCrns.pattern)
      expect(errorResponse).toHaveBeenCalledWith(request, 'crnList', 'Server error')
      expect(request.body).toEqual({ crnList })
      expect(request.flash).toHaveBeenCalledWith('userInput', JSON.stringify({ crnList }))
    })
  })
  describe('formatErrorMessage', () => {
    it('formats two invalid CRNs without a comma before the final item', () => {
      const error: SanitisedError<ErrorResponse> = new SanitisedError('')
      error.data = { status: 400, userMessage: 'A123456, B123456', errorCode: 'invalidCrns' }
      expect(customListController.formatErrorMessage(error)).toBe('A123456 and B123456 are not recognised CRNs')
    })
    it('handles 0 crns', () => {
      const error: SanitisedError<ErrorResponse> = new SanitisedError('')
      error.data = { status: 400, errorCode: 'invalidCrns' }
      error.message = 'BAD REQUEST'

      expect(customListController.formatErrorMessage(error)).toBe('BAD REQUEST')
    })

    it('formats three invalid CRNs with commas between earlier items and "and" before the final item', () => {
      const error: SanitisedError<ErrorResponse> = new SanitisedError('')
      error.data = { status: 400, userMessage: 'A123456,B123456,C123456', errorCode: 'invalidCrns' }
      expect(customListController.formatErrorMessage(error)).toBe(
        'A123456, B123456 and C123456 are not recognised CRNs',
      )
    })

    it('formats a single invalid CRN without a list separator', () => {
      const error: SanitisedError<ErrorResponse> = new SanitisedError('')
      error.data = { status: 400, userMessage: 'A123456', errorCode: 'invalidCrns' }
      expect(customListController.formatErrorMessage(error)).toBe('A123456 is not a recognised CRN')
    })

    it('falls back to the raw message when no CRN list can be extracted', () => {
      const error: SanitisedError<ErrorResponse> = new SanitisedError('')
      error.message = 'CRN validation failed'
      expect(customListController.formatErrorMessage(error)).toBe('CRN validation failed')
    })
  })

  describe('confirmation', () => {
    it.each([
      [1, 'CRN added'],
      [2, 'CRNs added'],
    ])('renders the confirmation page with correct wording for %i CRN(s)', async (crnTotalText, crnAddedText) => {
      request.query = { t: crnTotalText.toString() }
      await customListController.confirmation()(request, response, next)

      expect(response.render).toHaveBeenCalledWith('pages/customList/confirmation', {
        crnTotalText,
        crnAddedText,
        showHref: uiPaths.customList.index.pattern,
      })
    })
    it('redirects when no CRN list provided', async () => {
      request.query = {}
      await customListController.confirmation()(request, response, next)

      expect(response.redirect).toHaveBeenCalledWith(uiPaths.customList.index.pattern)
    })
  })
})
