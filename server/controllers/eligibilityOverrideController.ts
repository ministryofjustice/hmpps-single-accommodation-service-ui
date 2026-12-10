import { Request, RequestHandler, Response } from 'express'
import config from '../config'
import uiPaths from '../paths/ui'
import { addErrorToFlash, fetchErrorsAndUserInput } from '../utils/validation'
import AuditService, { Page } from '../services/auditService'

export default class EligibilityOverrideController {
  constructor(private readonly auditService: AuditService) {}

  index(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.auditService.logPageView(Page.ELIGIBILITY_OVERRIDE, {
        who: res.locals.user.username,
        correlationId: req.id,
      })
      const { errors, errorSummary } = fetchErrorsAndUserInput(req)
      return res.render('pages/eligibilityOverride', { crn: req.params.crn, errors, errorSummary })
    }
  }

  submit(): RequestHandler {
    return async (req: Request, res: Response) => {
      switch (req.body.casReferral) {
        case 'CAS1':
          return res.redirect(303, config.uis.cas1Url)
        case 'CAS2':
          return res.redirect(303, config.uis.cas2Url)
        case 'CAS3':
          return res.redirect(303, config.uis.cas3Url)
        default:
          addErrorToFlash(req, 'casReferral', 'Select which CAS referral you want to apply for')
          return res.redirect(303, uiPaths.eligibilityOverride.index({ crn: req.params.crn }))
      }
    }
  }
}
