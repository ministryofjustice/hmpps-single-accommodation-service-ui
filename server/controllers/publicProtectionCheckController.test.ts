import { mock } from 'jest-mock-extended'
import { faker } from '@faker-js/faker'
import { NextFunction, Request, Response } from 'express'
import { PublicProtectionFormData } from '@sas/ui'
import { ServiceResultV2 } from '@sas/api'
import {
  checkYourAnswersRows,
  publicProtectionQuestionPages,
  PublicProtectionCheckPageName,
  publicProtectionCheckPageNames as pageNames,
} from '../utils/publicProtectionCheck'
import * as utils from '../utils/publicProtectionCheck'
import AuditService from '../services/auditService'
import CasesService from '../services/casesService'
import PublicProtectionCheckService from '../services/publicProtectionCheckService'
import EligibilityService from '../services/eligibilityService'
import { apiResponseFactory, caseFactory, eligibilityFactory } from '../testutils/factories'
import PublicProtectionCheckController from './publicProtectionCheckController'
import uiPaths from '../paths/ui'
import { displayName } from '../utils/cases'

const token = 'token-1'
const crn = 'C12345'
const forename = faker.person.firstName()
const surname = faker.person.lastName()
const personName = `${forename} ${surname}`
const caseData = caseFactory.build({ forename, surname, crn })

const auditService = mock<AuditService>()
const casesService = mock<CasesService>()
const publicProtectionCheckService = mock<PublicProtectionCheckService>()
const eligibilityService = mock<EligibilityService>()

const casePath = uiPaths.cases.show({ crn })
const startPath = uiPaths.publicProtectionCheck.start({ crn })

describe('publicProtectionCheckController', () => {
  let request: Request
  let response: Response
  let controller: PublicProtectionCheckController
  const next = mock<NextFunction>()

  const setFormData = (data: Partial<PublicProtectionFormData>) => {
    request.session.multiPageFormData = {
      publicProtectionChecker: {
        [crn]: data,
      },
    }
  }

  beforeEach(() => {
    jest.resetAllMocks()
    controller = new PublicProtectionCheckController(
      auditService,
      casesService,
      publicProtectionCheckService,
      eligibilityService,
    )
    response = mock<Response>({ locals: { user: { userId: 'user-id', username: 'user1', token } } })
    request = mock<Request>({
      id: 'request-id',
      params: { crn },
      session: {
        save: jest.fn().mockImplementation((callback: () => unknown) => callback()),
      },
    })

    casesService.getCase.mockResolvedValue(apiResponseFactory.case(caseData))

    jest.spyOn(utils, 'getResultPageContent').mockReturnValue({ title: 'test-title', content: 'test-content' })
  })

  describe('start', () => {
    it('should initialise the form data', async () => {
      const data = { seriousRisk: 'yes' }
      setFormData(data)

      await controller.start()(request, response, next)

      expect(request.session.multiPageFormData.publicProtectionChecker).toEqual({ [crn]: {} })
      expect(response.redirect).toHaveBeenCalledWith(
        uiPaths.publicProtectionCheck.questions({ crn, page: pageNames[0] }),
      )
    })
  })

  describe('questionShow', () => {
    it.each(pageNames)('the %s question page should redirect if no form data', async pageName => {
      await controller.questionShow(pageName)(request, response, next)

      expect(response.render).not.toHaveBeenCalled()
      expect(response.redirect).toHaveBeenCalledWith(startPath)
    })

    it.each(pageNames)('the %s question page should render if form data initialised', async pageName => {
      const data = { seriousRisk: 'yes' }
      setFormData(data)

      await controller.questionShow(pageName)(request, response, next)

      expect(auditService.logPageView).toHaveBeenCalledWith('PUBLIC_PROTECTION_CHECK_QUESTION', {
        correlationId: 'request-id',
        who: 'user1',
        subjectId: 'C12345',
        subjectType: pageName,
      })

      const lastPage = pageNames[pageNames.indexOf(pageName) - 1]
      const backLinkHref = lastPage ? uiPaths.publicProtectionCheck.questions({ crn, page: lastPage }) : casePath
      const expectedPage = publicProtectionQuestionPages(personName, data)[pageName as PublicProtectionCheckPageName]

      expect(response.render).toHaveBeenCalledWith('pages/public-protection-check/question', {
        backLinkHref,
        cancelLinkHref: casePath,
        data,
        submitButtonText: 'Continue',
        page: expectedPage,
        errorSummary: [],
        errors: {},
      })
    })
  })

  describe('questionSave', () => {
    it('should redirect to the case page if there is no session data', async () => {
      await controller.questionSave('serious-risk')(request, response, next)

      expect(response.redirect).toHaveBeenCalledWith(startPath)
    })

    it.each(pageNames)('should validate the response from the  %s page and should save the data', async pageName => {
      setFormData({})

      const body = {
        instructions: {},
        'serious-risk': { seriousRisk: 'yes' },
        measures: { controlMeasures: 'no' },
        'higher-supervision': { higherSupervision: 'yes' },
      }[pageName]

      request.body = body

      await controller.questionSave(pageName)(request, response, next)
      const nextPage = pageNames[pageNames.findIndex(name => name === pageName) + 1]
      const nextPath = nextPage
        ? uiPaths.publicProtectionCheck.questions({ crn, page: nextPage })
        : uiPaths.publicProtectionCheck.checkYourAnswers({ crn })

      expect(response.redirect).toHaveBeenCalledWith(nextPath)

      expect(request.session.multiPageFormData.publicProtectionChecker[crn]).toEqual(body)
    })

    it('should skip to the check your answers page if the question response is an exit answer', async () => {
      setFormData({})

      const body = { seriousRisk: 'no' }
      request.body = body

      await controller.questionSave('serious-risk')(request, response, next)

      expect(response.redirect).toHaveBeenCalledWith(uiPaths.publicProtectionCheck.checkYourAnswers({ crn }))

      expect(request.session.multiPageFormData.publicProtectionChecker[crn]).toEqual(body)
    })
  })

  describe('checkYourAnswers', () => {
    it('should redirect back to the case page if there are no form data', async () => {
      await controller.checkYourAnswers()(request, response, next)

      expect(response.redirect).toHaveBeenCalledWith(startPath)
    })

    const testCases: { formData: PublicProtectionFormData; prevPage: PublicProtectionCheckPageName }[] = [
      { formData: { seriousRisk: 'no' }, prevPage: 'serious-risk' },
      { formData: { seriousRisk: 'yes', controlMeasures: 'no' }, prevPage: 'measures' },
      {
        formData: { seriousRisk: 'yes', controlMeasures: 'no', higherSupervision: 'yes' },
        prevPage: 'higher-supervision',
      },
    ]
    it.each(testCases)(
      'should render the check your answers page with a backlink to the last completed page ($prevPage)',
      async ({ formData, prevPage }) => {
        setFormData(formData)

        await controller.checkYourAnswers()(request, response, next)

        expect(auditService.logPageView).toHaveBeenCalledWith('PUBLIC_PROTECTION_CHECK_CHECK_YOUR_ANSWERS', {
          correlationId: 'request-id',
          who: 'user1',
          subjectId: 'C12345',
        })

        expect(response.render).toHaveBeenCalledWith('pages/public-protection-check/question', {
          pageTitle: 'Check your answers',
          tableRows: checkYourAnswersRows(
            publicProtectionQuestionPages(displayName(caseData), formData),
            caseData,
            formData,
          ),
          backLinkHref: uiPaths.publicProtectionCheck.questions({ crn, page: prevPage }),
          cancelLinkHref: casePath,
          submitButtonText: 'Submit',
          errorSummary: [],
          errors: {},
          userInput: {},
        })
      },
    )
  })

  describe('submit', () => {
    it('should redirect back to the case page if there are no form data', async () => {
      await controller.submit()(request, response, next)

      expect(response.redirect).toHaveBeenCalledWith(casePath)
    })

    it('should redirect to the check your answers page if the API errors', async () => {
      setFormData({})
      publicProtectionCheckService.submit.mockImplementation(() => {
        throw new Error('API error')
      })

      await controller.submit()(request, response, next)
      expect(response.redirect).toHaveBeenCalledWith(uiPaths.publicProtectionCheck.checkYourAnswers({ crn }))
      expect(request.flash).toHaveBeenCalledWith(
        'errorSummary',
        '[{"text":"There was a problem saving your information."}]',
      )
    })

    it('should redirect to the result page if there are no errors', async () => {
      setFormData({ seriousRisk: 'yes', controlMeasures: 'no', higherSupervision: 'yes' })

      await controller.submit()(request, response, next)

      expect(publicProtectionCheckService.submit).toHaveBeenCalledWith(token, crn, {
        enhancedSupervisionNeeded: true,
        isImminentRisk: true,
        otherMeasuresReduceRisk: false,
      })
      expect(response.redirect).toHaveBeenCalledWith(uiPaths.publicProtectionCheck.show({ crn }))
    })
  })

  describe('show', () => {
    const cases: Array<{ serviceStatus: ServiceResultV2['serviceStatus']; title: string }> = [
      {
        serviceStatus: 'PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_ENHANCED_SUPERVISION',
        title: 'Enhanced levels of supervision',
      },
      {
        serviceStatus: 'PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_OTHER_MEASURES',
        title: 'Control measures and support',
      },
      { serviceStatus: 'PPC_COMPLETED_PUBLIC_PROTECTION_NOT_REQUIRED', title: 'No imminent risk of serious harm' },
    ]

    it.each(cases)('should render the show page for eligibility of $eligibility', async ({ serviceStatus }) => {
      const eligibility = eligibilityFactory.build({ ppc: { serviceResult: { serviceStatus } } })
      eligibilityService.getEligibility.mockResolvedValue(apiResponseFactory.eligibility(eligibility))

      await controller.show()(request, response, next)

      expect(auditService.logPageView).toHaveBeenCalledWith('PUBLIC_PROTECTION_CHECK_SHOW', {
        correlationId: 'request-id',
        who: 'user1',
        subjectId: 'C12345',
      })

      expect(response.render).toHaveBeenCalledWith('pages/public-protection-check/show', {
        casePageLink: casePath,
        serviceStatus,
        pageTitle: `Risk level and placement needs: test-title`,
        surveyLink: '#',
        content: 'test-content',
      })

      expect(eligibilityService.getEligibility).toHaveBeenCalledWith(token, crn)
    })
  })
})
