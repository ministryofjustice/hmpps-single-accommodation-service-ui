import { NextFunction, Request, Response } from 'express'
import { mock } from 'jest-mock-extended'
import EligibilityOverrideController from './eligibilityOverrideController'
import AuditService, { Page } from '../services/auditService'
import config from '../config'
import * as validation from '../utils/validation'

describe('EligibilityOverrideController', () => {
  const auditService = mock<AuditService>()
  const controller = new EligibilityOverrideController(auditService)
  const next = mock<NextFunction>()
  const response = mock<Response>({ locals: { user: { username: 'user1', token: 'token-1' } } })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('renders the initial page without errors', async () => {
    const request = mock<Request>({
      id: 'request-id',
      params: { crn: 'X123456' },
      flash: jest.fn().mockReturnValue([]),
    })

    await controller.index()(request, response, next)

    expect(auditService.logPageView).toHaveBeenCalledWith(Page.ELIGIBILITY_OVERRIDE, {
      who: 'user1',
      correlationId: 'request-id',
    })
    expect(response.render).toHaveBeenCalledWith('pages/eligibilityOverride', {
      crn: 'X123456',
      errors: {},
      errorSummary: [],
    })
  })

  it.each([
    ['CAS1', config.uis.cas1Url],
    ['CAS2', config.uis.cas2Url],
    ['CAS3', config.uis.cas3Url],
  ])('redirects %s using a GET redirect', async (casReferral, url) => {
    const request = mock<Request>({ params: { crn: 'X123456' }, body: { casReferral } })

    await controller.submit()(request, response, next)

    expect(response.redirect).toHaveBeenCalledWith(303, url)
  })

  it.each([undefined, 'invalid', ['CAS1', 'CAS2']])(
    'flashes a validation error for an invalid selection: %s',
    async casReferral => {
      const request = mock<Request>({
        params: { crn: 'X123456' },
        body: { casReferral },
        flash: jest.fn(),
      })

      await controller.submit()(request, response, next)

      expect(request.flash).toHaveBeenCalledWith(
        'errors',
        JSON.stringify({ casReferral: { text: 'Select which CAS referral you want to apply for' } }),
      )
      expect(request.flash).toHaveBeenCalledWith(
        'errorSummary',
        JSON.stringify([{ text: 'Select which CAS referral you want to apply for', href: '#casReferral' }]),
      )
      expect(response.redirect).toHaveBeenCalledWith(303, '/cases/X123456/eligibility-override')
    },
  )

  it('renders the flashed validation errors on the subsequent GET', async () => {
    const request = mock<Request>({ params: { crn: 'X123456' } })
    jest.spyOn(validation, 'fetchErrorsAndUserInput').mockReturnValue({
      errors: { casReferral: { text: 'Select a referral' } },
      errorSummary: [{ text: 'Select a referral', href: '#casReferral' }],
      userInput: {},
    })

    await controller.index()(request, response, next)

    expect(response.render).toHaveBeenCalledWith('pages/eligibilityOverride', {
      crn: 'X123456',
      errors: { casReferral: { text: 'Select a referral' } },
      errorSummary: [{ text: 'Select a referral', href: '#casReferral' }],
    })
  })
})
