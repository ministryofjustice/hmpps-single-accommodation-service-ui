import { Request, RequestHandler, Response } from 'express'
import { PpcCommand, ServiceResultV2 } from '@sas/api'
import { PublicProtectionFormData } from '@sas/ui'
import MultiPageFormManager from '../utils/multiPageFormManager'
import uiPaths from '../paths/ui'
import AuditService, { Page } from '../services/auditService'
import { addGenericErrorToFlash, fetchErrorsAndUserInput, validateAndFlashErrors } from '../utils/validation'
import CasesService from '../services/casesService'
import PublicProtectionCheckService from '../services/publicProtectionCheckService'
import EligibilityService from '../services/eligibilityService'
import { displayName } from '../utils/cases'
import {
  publicProtectionQuestionPages,
  checkYourAnswersRows,
  validateBody,
  PublicProtectionCheckPageName as PageName,
  publicProtectionCheckPageNames as pageNames,
  isExitAnswer,
  filterToPageQuestions,
} from '../utils/publicProtectionCheck'

export default class PublicProtectionCheckController {
  formData: MultiPageFormManager<'publicProtectionChecker'>

  constructor(
    private readonly auditService: AuditService,
    private readonly casesService: CasesService,
    private readonly publicProtectionCheckService: PublicProtectionCheckService,
    private readonly eligibilityService: EligibilityService,
  ) {
    this.formData = new MultiPageFormManager('publicProtectionChecker')
  }

  start(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn } = req.params
      await this.formData.remove(crn, req.session)
      await this.formData.update(crn, req.session, {})
      return res.redirect(uiPaths.publicProtectionCheck.questions({ crn, page: pageNames[0] }))
    }
  }

  questionShow(pageName: string): RequestHandler {
    return async (req: Request, res: Response) => {
      const { token } = res.locals.user
      const { crn } = req.params

      await this.auditService.logPageView(Page.PUBLIC_PROTECTION_CHECK_QUESTION, {
        who: res.locals.user.username,
        correlationId: req.id,
        subjectId: crn,
        subjectType: pageName,
      })

      const { data: caseData } = await this.casesService.getCase(token, crn)

      const casePageHref = uiPaths.cases.show({ crn })

      const data = this.formData.get(crn, req.session)
      if (!data) {
        addGenericErrorToFlash(req, 'Session expired')
        return res.redirect(uiPaths.publicProtectionCheck.start({ crn }))
      }

      const { errors, errorSummary, userInput } = fetchErrorsAndUserInput(req)

      const page = publicProtectionQuestionPages(displayName(caseData), { ...data, ...userInput })[pageName as PageName]

      const lastPage = pageNames[pageNames.indexOf(pageName as PageName) - 1]

      return res.render('pages/public-protection-check/question', {
        data: { ...data, ...userInput },
        page,
        backLinkHref: lastPage ? uiPaths.publicProtectionCheck.questions({ crn, page: lastPage }) : casePageHref,
        cancelLinkHref: casePageHref,
        submitButtonText: 'Continue',
        errors,
        errorSummary,
      })
    }
  }

  questionSave(pageName: PageName): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn } = req.params

      const thisPath = uiPaths.publicProtectionCheck.questions({ crn, page: pageName })
      let data = this.formData.get(crn, req.session)
      if (!data) {
        addGenericErrorToFlash(req, 'Session expired')
        return res.redirect(uiPaths.publicProtectionCheck.start({ crn }))
      }

      const pages = publicProtectionQuestionPages('', req.body)
      const page = pages[pageName]
      const body = filterToPageQuestions([page], req.body)

      if (!validateAndFlashErrors(req, validateBody(page, body))) return res.redirect(thisPath)
      const exitAnswer = isExitAnswer(page, body)
      if (exitAnswer) {
        const priorPages = pageNames.slice(0, pageNames.indexOf(pageName)).map(name => pages[name])
        data = filterToPageQuestions<PublicProtectionFormData>(priorPages, data)
      }

      await this.formData.update(crn, req.session, { ...data, ...body }, true)
      const nextPage = !exitAnswer && pageNames[pageNames.indexOf(pageName) + 1]

      return res.redirect(
        nextPage
          ? uiPaths.publicProtectionCheck.questions({ crn, page: nextPage })
          : uiPaths.publicProtectionCheck.checkYourAnswers({ crn }),
      )
    }
  }

  checkYourAnswers(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn } = req.params
      const { token } = res.locals.user

      await this.auditService.logPageView(Page.PUBLIC_PROTECTION_CHECK_CHECK_YOUR_ANSWERS, {
        who: res.locals.user.username,
        correlationId: req.id,
        subjectId: crn,
      })

      const data = this.formData.get(crn, req.session)
      if (!data) {
        addGenericErrorToFlash(req, 'Session expired')
        return res.redirect(uiPaths.publicProtectionCheck.start({ crn }))
      }

      const { data: caseData } = await this.casesService.getCase(token, crn)

      const pages = publicProtectionQuestionPages(displayName(caseData), data)
      const tableRows = checkYourAnswersRows(pages, caseData, data)

      return res.render('pages/public-protection-check/question', {
        backLinkHref: tableRows[tableRows.length - 1]?.actions?.items?.[0]?.href,
        cancelLinkHref: uiPaths.cases.show({ crn }),
        pageTitle: 'Check your answers',
        submitButtonText: 'Submit',
        tableRows,
        ...fetchErrorsAndUserInput(req),
      })
    }
  }

  submit(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn } = req.params
      const { token } = res.locals.user

      const data = this.formData.get(crn, req.session)
      if (!data) return res.redirect(uiPaths.cases.show({ crn }))
      const { seriousRisk, controlMeasures, higherSupervision } = data
      const command: PpcCommand = {
        practicalSupportSufficient: seriousRisk === 'no',
        supervisionRequired: higherSupervision === 'yes',
        controlMeasuresSuitable: controlMeasures === 'yes',
      }
      try {
        await this.publicProtectionCheckService.submit(token, crn, command)

        return res.redirect(uiPaths.publicProtectionCheck.show({ crn }))
      } catch {
        addGenericErrorToFlash(req, 'There was a problem saving your information.')
        return res.redirect(uiPaths.publicProtectionCheck.checkYourAnswers({ crn }))
      }
    }
  }

  show(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn } = req.params
      const { token } = res.locals.user

      await this.auditService.logPageView(Page.PUBLIC_PROTECTION_CHECK_SHOW, {
        who: res.locals.user.username,
        correlationId: req.id,
        subjectId: crn,
      })

      const { data: caseData } = await this.casesService.getCase(token, crn)

      const { data: { ppc: { serviceResult: { serviceStatus } = {} } = {} } = {} } =
        await this.eligibilityService.getEligibility(token, crn)

      const pageTitles: Partial<Record<ServiceResultV2['serviceStatus'], string>> = {
        PPC_COMPLETED_PUBLIC_PROTECTION_NOT_REQUIRED: 'No imminent risk of serious harm',
        PPC_NOT_REQUIRED: 'Control measures and support', // TODO: Correct the invalid service status once the API handles three states e.g. PPC_COMPLETED_CONTROL_MEASURES
        PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED: 'Enhanced levels of supervision',
      }

      return res.render('pages/public-protection-check/show', {
        serviceStatus,
        surveyLink: '#', // TODO: Yet to be defined
        casePageLink: uiPaths.cases.show({ crn }),
        personName: displayName(caseData),
        pageTitle: `Risk level and placement needs: ${pageTitles[serviceStatus]}`,
      })
    }
  }
}
