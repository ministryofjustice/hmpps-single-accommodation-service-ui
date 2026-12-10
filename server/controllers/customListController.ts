import { NextFunction, Request, RequestHandler, Response } from 'express'
import { IndexRequest } from '@sas/ui'
import { SanitisedError } from '@ministryofjustice/hmpps-rest-client'
import { ErrorResponse } from '@sas/api'
import AuditService, { Page } from '../services/auditService'
import uiPaths from '../paths/ui'
import { queryToFilters, setupCaseList } from '../utils/cases'
import { addErrorToFlash, addUserInputToFlash, fetchErrorsAndUserInput, validateCrn } from '../utils/validation'
import CustomListService from '../services/customListService'
import { setActiveCaseListTab, setCaseListFilters } from '../utils/navigation'

export default class CustomListController {
  constructor(
    private readonly auditService: AuditService,
    private readonly customListService: CustomListService,
  ) {}

  setActiveCaseListUrl(req: IndexRequest, res: Response, next: NextFunction): void {
    setActiveCaseListTab(req, res, 'custom-list')
    next()
  }

  index(): RequestHandler {
    return async (req: IndexRequest, res: Response) => {
      const { token, username } = res.locals.user
      const eventDetails = { who: username, correlationId: req.id }
      const { userInput } = fetchErrorsAndUserInput(req)
      const crnList = userInput?.crnList ?? (await this.customListService.getCustomListCrns(token)).data
      setCaseListFilters(req) // todo test this?
      if (crnList.length === 0) {
        await this.auditService.logPageView(Page.CUSTOM_LIST_INDEX, eventDetails)
        return res.render('pages/customList/index', {
          addCrnsHref: uiPaths.customList.addCrns.pattern,
        })
      }

      req.body = { crnList }
      addUserInputToFlash(req)
      const { data: cases } = await this.customListService.getCustomListCases(token, {
        peopleType: 'NFA_RISK',
        ...req.query,
      })
      const filters = queryToFilters(req.query, req.originalUrl, null, null)

      await this.auditService.logPageView(Page.CUSTOM_LIST_SHOW, eventDetails)
      return res.render('pages/customList/show', {
        changeListHref: uiPaths.customList.addCrns.pattern,
        caseListSettings: setupCaseList(req, username, cases, null, filters),
      })
    }
  }

  addCrns(): RequestHandler {
    return async (req: IndexRequest, res: Response) => {
      const { token, username } = res.locals.user
      await this.auditService.logPageView(Page.CUSTOM_LIST_ADD_CRNS, {
        who: username,
        correlationId: req.id,
      })
      const { errors, errorSummary, userInput } = fetchErrorsAndUserInput(req)
      const crnList = userInput?.crnList ?? (await this.customListService.getCustomListCrns(token)).data
      return res.render('pages/customList/addCrns', {
        crnList: Array.isArray(crnList) ? crnList.join('\n') : crnList,
        backLinkHref: uiPaths.customList.index.pattern,
        errors,
        errorSummary,
      })
    }
  }

  submitCrnList(): RequestHandler {
    return async (req: IndexRequest, res: Response) => {
      const { token } = res.locals.user
      const crnList = req.body?.crnList?.length
        ? req.body.crnList
            .split(/[\s,]+/)
            .map((crn: string) => crn.trim())
            .filter(Boolean)
        : []
      const crnTotal = crnList.length
      try {
        if (this.isValidSubmission(req, crnList)) {
          req.body = { crnList }
          addUserInputToFlash(req)
          await this.customListService.addCustomList(token, crnList)
          return res.redirect(`${uiPaths.customList.confirmation.pattern}?t=${crnTotal}`)
        }
      } catch (error) {
        const errorMessage = this.formatErrorMessage(error)
        addErrorToFlash(req, 'crnList', errorMessage)
      }
      return res.redirect(uiPaths.customList.addCrns.pattern)
    }
  }

  isValidSubmission(req: IndexRequest, crnList: string[]): boolean {
    if (crnList.length === 0 || crnList.length > 500) {
      addErrorToFlash(req, 'crnList', 'Enter 500 CRNs or fewer')
      return false
    }
    const invalidCrns = []
    for (const crn of crnList) {
      if (validateCrn(crn)) {
        invalidCrns.push(crn)
      }
    }
    if (invalidCrns.length > 0) {
      const messageSuffix = invalidCrns.length > 1 ? 'are not valid CRN formats' : 'is not a valid CRN format'

      addErrorToFlash(
        req,
        'crnList',
        `Enter a valid format for all CRNs. For example, D016821.  ${invalidCrns.join(', ')} ${messageSuffix}`,
      )
      return false
    }
    return true
  }

  private pluraliseCrnList(crns: string[]): string {
    if (crns.length === 0) return ' '
    if (crns.length === 1) return crns[0]
    return `${crns
      .slice(0, -1)
      .map(crn => crn.trim())
      .join(', ')} and ${crns[crns.length - 1].trim()}`
  }

  formatErrorMessage(error: SanitisedError<ErrorResponse>): string {
    const { data } = error
    const containsInvalidCrns = data?.errorCode === 'invalidCrns'
    const invalidCrns: string[] = data?.userMessage?.split(',') || []
    if (!containsInvalidCrns || invalidCrns.length === 0) {
      return error.message
    }

    const listText = this.pluraliseCrnList(invalidCrns)

    const invalidMessage = invalidCrns.length > 1 ? 'are not recognised CRNs' : 'is not a recognised CRN'

    return `${listText} ${invalidMessage}`.trim()
  }

  confirmation(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.auditService.logPageView(Page.CUSTOM_LIST_CONFIRMATION, {
        who: res.locals.user.username,
        correlationId: req.id,
      })
      const crnTotalText = Number(req.query.t)
      if (!crnTotalText) {
        return res.redirect(uiPaths.customList.index.pattern)
      }
      const crnAddedText = crnTotalText > 1 ? 'CRNs added' : 'CRN added'
      return res.render('pages/customList/confirmation', {
        crnTotalText,
        crnAddedText,
        showHref: uiPaths.customList.index.pattern,
      })
    }
  }
}
