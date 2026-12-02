import { NextFunction, Request, RequestHandler, Response } from 'express'
import { SanitisedError } from '@ministryofjustice/hmpps-rest-client'
import { ProposedAddressFormPage } from '@sas/ui'
import { ProposedAccommodationArrivalCommand } from '@sas/api'
import createError from 'http-errors'
import AuditService, { Page } from '../services/auditService'
import uiPaths from '../paths/ui'
import MultiPageFormManager from '../utils/multiPageFormManager'
import {
  checkYourAnswersRows,
  updateAddressFromRequest,
  updateTypeFromRequest,
  updateStatusFromRequest,
  updateNextAccommodationFromRequest,
  accommodationTypeItems,
  validateUpToAddress,
  validateUpToType,
  validateUpToStatus,
  validateUpToNextAccommodation,
  flowRedirects,
  validateLookupFromSession,
  lookupResultsItems,
  addressDetailRows,
  addressTimeline,
  nextActionButton,
  verificationStatusLabels,
  nextAccommodationStatusLabels,
  validateNote,
} from '../utils/proposedAddresses'
import {
  fetchErrorsAndUserInput,
  addErrorToFlash,
  validateAndFlashErrors,
  validateRadioButton,
  addGenericErrorToFlash,
  addUserInputToFlash,
} from '../utils/validation'
import ProposedAddressesService from '../services/proposedAddressesService'
import CasesService from '../services/casesService'
import OsDataHubService from '../services/osDataHubService'
import getPageBackLink from '../utils/backlinks'
import { addressLines, formatAddress } from '../utils/addresses'
import { caseAssignedTo, displayName } from '../utils/cases'
import ReferenceDataService from '../services/referenceDataService'
import config from '../config'
import { radioItems } from '../utils/utils'
import { collectApiResponses } from '../utils/apiResponses'
import { getTodayLocal } from '../utils/dates'
import breadcrumbs from '../utils/breadcrumbs'

interface EditRequest extends Request {
  params: {
    crn: string
    id: string
    page: ProposedAddressFormPage
  }
}

export default class ProposedAddressesController {
  formData: MultiPageFormManager<'proposedAddress'>

  constructor(
    private readonly auditService: AuditService,
    private readonly proposedAddressesService: ProposedAddressesService,
    private readonly casesService: CasesService,
    private readonly osDataHubService: OsDataHubService,
    private readonly referenceDataService: ReferenceDataService,
  ) {
    this.formData = new MultiPageFormManager('proposedAddress')
  }

  show(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn, id } = req.params
      const { username, token } = res.locals.user

      await this.auditService.logPageView(Page.PROPOSED_ADDRESS_DETAILS, {
        who: res.locals.user.username,
        correlationId: req.id,
      })

      const [{ data: caseData }, { data: proposedAddress }, { data: auditRecords }] = await Promise.all([
        this.casesService.getCase(token, crn),
        this.proposedAddressesService.getProposedAddress(token, crn, id),
        this.proposedAddressesService.getTimeline(token, crn, id),
      ])

      const { errors, errorSummary, userInput } = fetchErrorsAndUserInput(req)
      return res.render('pages/proposed-address/show', {
        breadcrumbs: breadcrumbs(req, caseData),
        displayName: displayName(caseData),
        caseData,
        assignedTo: caseAssignedTo(caseData, username),
        address: formatAddress(proposedAddress.address),
        addressDetailRows: addressDetailRows(proposedAddress),
        timeline: addressTimeline(auditRecords, username),
        nextAction: nextActionButton(proposedAddress),
        ...userInput,
        errors,
        errorSummary,
      })
    }
  }

  saveNote(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.auditService.logPageView(Page.PROPOSED_ADDRESS_DETAILS_ADD_NOTE, {
        who: res.locals.user.username,
        correlationId: req.id,
      })

      const { crn, id } = req.params
      const { token } = res.locals.user
      const { note } = req.body

      if (!validateNote(req)) {
        return res.redirect(uiPaths.proposedAddresses.show({ crn, id }))
      }

      try {
        await this.proposedAddressesService.submitTimelineNote(token, crn, id, { note })
        req.flash('success', 'Note added')
      } catch (error) {
        addGenericErrorToFlash(req, error.message)
        addUserInputToFlash(req)
      }

      return res.redirect(uiPaths.proposedAddresses.show({ crn, id }))
    }
  }

  start(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.formData.remove(req.params.crn, req.session)
      await this.formData.update(req.params.crn, req.session, {})

      return res.redirect(uiPaths.proposedAddresses.lookup({ crn: req.params.crn }))
    }
  }

  edit(): RequestHandler {
    return async (req: EditRequest, res: Response, next: NextFunction) => {
      const redirect = req.headers.referer
      const { crn, id, page } = req.params
      const { token } = res.locals.user

      const redirectToPage = flowRedirects.get(page)
      if (!redirectToPage) {
        return next(createError(404, 'Not found'))
      }

      await this.formData.remove(crn, req.session)

      const {
        data: { accommodationType, ...proposedAddress },
      } = await this.proposedAddressesService.getProposedAddress(token, crn, id)
      await this.formData.update(crn, req.session, {
        ...proposedAddress,
        accommodationTypeCode: accommodationType?.code,
        redirect,
      })

      return res.redirect(redirectToPage({ crn }))
    }
  }

  lookup(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.auditService.logPageView(Page.ADD_PROPOSED_ADDRESS_LOOKUP, {
        who: res.locals.user.username,
        correlationId: req.id,
      })

      const { crn } = req.params

      const proposedAddressFormSessionData = this.formData.get(crn, req.session)
      if (!proposedAddressFormSessionData) return res.redirect(uiPaths.cases.show({ crn }))

      const { nameOrNumber, postcode } = proposedAddressFormSessionData
      const { errors, errorSummary } = fetchErrorsAndUserInput(req)

      return res.render('pages/proposed-address/lookup', {
        crn,
        nameOrNumber,
        postcode,
        errors,
        errorSummary,
      })
    }
  }

  saveLookup(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn } = req.params
      const { session } = req
      const { nameOrNumber, postcode } = req.body

      const proposedAddressFormSessionData = await this.formData.update(crn, session, {
        nameOrNumber: req.body?.nameOrNumber,
        postcode: req.body?.postcode,
        lookupResults: null,
      })

      const errorRedirect = validateLookupFromSession(req, proposedAddressFormSessionData)
      if (errorRedirect) return res.redirect(errorRedirect)

      let lookupResult
      try {
        lookupResult = await this.osDataHubService.getByNameOrNumberAndPostcode(nameOrNumber, postcode)
      } catch (error) {
        if ((error as SanitisedError).responseStatus === 400) {
          validateAndFlashErrors(req, { postcode: 'Enter a valid UK postcode' })
          return res.redirect(uiPaths.proposedAddresses.lookup({ crn }))
        }

        throw error
      }

      const { addresses: lookupResults, nameOrNumberMatched } = lookupResult

      if (!lookupResults.length) {
        validateAndFlashErrors(req, { postcode: 'Enter a valid UK postcode' })
        return res.redirect(uiPaths.proposedAddresses.lookup({ crn }))
      }

      await this.formData.update(crn, session, { lookupResults, nameOrNumberMatched })
      return res.redirect(uiPaths.proposedAddresses.selectAddress({ crn: req.params.crn }))
    }
  }

  selectAddress(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.auditService.logPageView(Page.ADD_PROPOSED_ADDRESS_SELECT_ADDRESS, {
        who: res.locals.user.username,
        correlationId: req.id,
      })

      const { crn } = req.params

      const proposedAddressFormSessionData = this.formData.get(crn, req.session)
      if (!proposedAddressFormSessionData) return res.redirect(uiPaths.cases.show({ crn }))

      const { nameOrNumber, postcode, lookupResults, address, nameOrNumberMatched } = proposedAddressFormSessionData
      if (!lookupResults) return res.redirect(uiPaths.proposedAddresses.lookup({ crn }))

      const { errors, errorSummary } = fetchErrorsAndUserInput(req)

      if (lookupResults.length === 1) {
        return res.render('pages/proposed-address/confirm-address', {
          crn,
          addressLines: addressLines(lookupResults[0]),
          addressUprn: lookupResults[0].uprn,
        })
      }

      return res.render('pages/proposed-address/select-address', {
        crn,
        nameOrNumber,
        postcode,
        nameOrNumberMatched,
        addresses: lookupResultsItems(lookupResults, address?.uprn),
        errors,
        errorSummary,
      })
    }
  }

  saveSelectAddress(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn } = req.params
      const { session } = req
      const { addressUprn } = req.body

      const { lookupResults } = this.formData.get(crn, session)

      if (!lookupResults) {
        return res.redirect(uiPaths.proposedAddresses.lookup({ crn }))
      }

      const address = lookupResults.find(result => result.uprn === addressUprn)

      const error = validateRadioButton(addressUprn, 'address')
      if (error || !address) {
        validateAndFlashErrors(req, {
          addressUprn: error || 'Select an address',
        })
        return res.redirect(uiPaths.proposedAddresses.selectAddress({ crn }))
      }

      await this.formData.update(crn, session, {
        address,
      })

      return this.continue(req, res, uiPaths.proposedAddresses.type({ crn }))
    }
  }

  details(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.auditService.logPageView(Page.ADD_PROPOSED_ADDRESS_DETAILS, {
        who: res.locals.user.username,
        correlationId: req.id,
      })

      const { crn } = req.params

      const proposedAddressFormSessionData = this.formData.get(crn, req.session)
      if (!proposedAddressFormSessionData) return res.redirect(uiPaths.cases.show({ crn }))

      const { errors, errorSummary } = fetchErrorsAndUserInput(req)

      return res.render('pages/proposed-address/details', {
        crn,
        backLinkHref: uiPaths.proposedAddresses.lookup({ crn }),
        address: proposedAddressFormSessionData?.address || {},
        errors,
        errorSummary,
      })
    }
  }

  saveDetails(): RequestHandler {
    return async (req: Request, res: Response) => {
      const proposedAddressFormSessionData = await updateAddressFromRequest(req, this.formData)
      const errorRedirect = validateUpToAddress(req, proposedAddressFormSessionData)
      if (errorRedirect) return res.redirect(errorRedirect)

      return this.continue(req, res, uiPaths.proposedAddresses.type({ crn: req.params.crn }))
    }
  }

  type(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.auditService.logPageView(Page.ADD_PROPOSED_ADDRESS_TYPE, {
        who: res.locals.user.username,
        correlationId: req.id,
      })

      const { token } = res.locals.user
      const { crn } = req.params

      const proposedAddressFormSessionData = this.formData.get(crn, req.session)
      const redirect = validateUpToAddress(req, proposedAddressFormSessionData)
      if (redirect) return res.redirect(redirect)

      const { accommodationTypeCode } = proposedAddressFormSessionData
      const { errors, errorSummary } = fetchErrorsAndUserInput(req)
      const [{ data: caseData }, { data: accommodationTypes }] = await Promise.all([
        this.casesService.getCase(token, crn),
        this.referenceDataService.getAccommodationTypes(token),
      ])

      return res.render('pages/proposed-address/type', {
        crn,
        backLinkHref:
          proposedAddressFormSessionData.lookupResults?.length || config.flags.hideManualAddressEntry
            ? uiPaths.proposedAddresses.selectAddress({ crn })
            : uiPaths.proposedAddresses.details({ crn }),
        address: formatAddress(proposedAddressFormSessionData.address),
        name: displayName(caseData),
        accommodationTypeItems: accommodationTypeItems(accommodationTypes, accommodationTypeCode),
        errors,
        errorSummary,
      })
    }
  }

  saveType(): RequestHandler {
    return async (req: Request, res: Response) => {
      const proposedAddressFormSessionData = await updateTypeFromRequest(req, this.formData)
      const redirect = validateUpToType(req, proposedAddressFormSessionData)
      if (redirect) return res.redirect(redirect)

      return this.continue(req, res, uiPaths.proposedAddresses.status({ crn: req.params.crn }))
    }
  }

  status(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.auditService.logPageView(Page.ADD_PROPOSED_ADDRESS_STATUS, {
        who: res.locals.user.username,
        correlationId: req.id,
      })
      const { crn } = req.params
      const proposedAddressFormSessionData = this.formData.get(crn, req.session)
      const redirect = validateUpToType(req, proposedAddressFormSessionData)
      if (redirect) return res.redirect(redirect)

      const { errors, errorSummary } = fetchErrorsAndUserInput(req)
      const { verificationStatus, verificationReason } = proposedAddressFormSessionData

      const backLinkHref = getPageBackLink(uiPaths.proposedAddresses.status.pattern, req, [
        uiPaths.proposedAddresses.type.pattern,
        uiPaths.cases.show.pattern,
      ])

      return res.render('pages/proposed-address/status', {
        crn,
        verificationStatusItems: radioItems(verificationStatusLabels, verificationStatus),
        verificationReasonPassed: verificationStatus === 'PASSED' ? verificationReason : undefined,
        verificationReasonFailed: verificationStatus === 'FAILED' ? verificationReason : undefined,
        backLinkHref,
        address: formatAddress(proposedAddressFormSessionData.address),
        errors,
        errorSummary,
      })
    }
  }

  saveStatus(): RequestHandler {
    return async (req: Request, res: Response) => {
      const proposedAddressFormSessionData = await updateStatusFromRequest(req, this.formData)
      const redirect = validateUpToStatus(req, proposedAddressFormSessionData, { requireReason: true })
      if (redirect) return res.redirect(redirect)

      if (proposedAddressFormSessionData?.verificationStatus === 'PASSED') {
        return res.redirect(uiPaths.proposedAddresses.nextAccommodation({ crn: req.params.crn }))
      }

      return this.continue(req, res, uiPaths.proposedAddresses.checkYourAnswers({ crn: req.params.crn }))
    }
  }

  nextAccommodation(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.auditService.logPageView(Page.ADD_PROPOSED_ADDRESS_NEXT_ACCOMMODATION, {
        who: res.locals.user.username,
        correlationId: req.id,
      })

      const { token } = res.locals.user
      const { crn } = req.params
      const proposedAddressFormSessionData = this.formData.get(crn, req.session)
      const redirect = validateUpToStatus(req, proposedAddressFormSessionData)
      if (redirect) return res.redirect(redirect)

      const { errors, errorSummary } = fetchErrorsAndUserInput(req)
      const { data: caseData } = await this.casesService.getCase(token, crn)

      const backLinkHref = getPageBackLink(uiPaths.proposedAddresses.nextAccommodation.pattern, req, [
        uiPaths.cases.show.pattern,
        uiPaths.proposedAddresses.status.pattern,
      ])

      return res.render('pages/proposed-address/next-accommodation', {
        crn,
        nextAccommodationStatusItems: radioItems(
          nextAccommodationStatusLabels,
          proposedAddressFormSessionData?.nextAccommodationStatus,
        ),
        name: displayName(caseData),
        backLinkHref,
        address: formatAddress(proposedAddressFormSessionData.address),
        errors,
        errorSummary,
      })
    }
  }

  saveNextAccommodation(): RequestHandler {
    return async (req: Request, res: Response) => {
      const proposedAddressFormSessionData = await updateNextAccommodationFromRequest(req, this.formData)
      const redirect = validateUpToNextAccommodation(req, proposedAddressFormSessionData)
      if (redirect) return res.redirect(redirect)

      return this.continue(req, res, uiPaths.proposedAddresses.checkYourAnswers({ crn: req.params.crn }))
    }
  }

  checkYourAnswers(): RequestHandler {
    return async (req: Request, res: Response) => {
      await this.auditService.logPageView(Page.ADD_PROPOSED_ADDRESS_CHECK_YOUR_ANSWERS, {
        who: res.locals.user.username,
        correlationId: req.id,
      })

      const { token } = res.locals.user
      const { crn } = req.params

      const proposedAddressFormSessionData = this.formData.get(crn, req.session)
      const redirect = validateUpToNextAccommodation(req, proposedAddressFormSessionData)
      if (redirect) return res.redirect(redirect)

      await this.formData.update(crn, req.session, {
        redirect: uiPaths.proposedAddresses.checkYourAnswers({ crn }),
      })

      const { errors, errorSummary } = fetchErrorsAndUserInput(req)
      const { data: accommodationTypes } = await this.referenceDataService.getAccommodationTypes(token)

      const tableRows = checkYourAnswersRows(proposedAddressFormSessionData, crn, accommodationTypes)
      const backLinkHref = getPageBackLink(uiPaths.proposedAddresses.checkYourAnswers.pattern, req, [
        uiPaths.proposedAddresses.status.pattern,
        uiPaths.proposedAddresses.nextAccommodation.pattern,
      ])

      return res.render('pages/proposed-address/check-your-answers', {
        crn,
        tableRows,
        backLinkHref,
        errors,
        errorSummary,
      })
    }
  }

  submit(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { token } = res.locals.user
      const proposedAddressFormSessionData = this.formData.get(req.params.crn, req.session)
      const redirect = validateUpToNextAccommodation(req, proposedAddressFormSessionData)
      if (redirect) return res.redirect(redirect)

      try {
        await this.proposedAddressesService.submit(token, req.params.crn, proposedAddressFormSessionData)

        await this.formData.remove(req.params.crn, req.session)
        req.flash('success', 'Private address added')
        return res.redirect(uiPaths.cases.show({ crn: req.params.crn }))
      } catch {
        addErrorToFlash(req, 'checkYourAnswers', 'There was an error saving the address')
        return res.redirect(uiPaths.proposedAddresses.checkYourAnswers({ crn: req.params.crn }))
      }
    }
  }

  cancel(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn } = req.params
      const { redirect } = this.formData.get(crn, req.session)

      await this.formData.remove(crn, req.session)

      return res.redirect(
        redirect && redirect !== uiPaths.proposedAddresses.checkYourAnswers({ crn })
          ? redirect
          : uiPaths.cases.show({ crn }),
      )
    }
  }

  private async continue(req: Request, res: Response, nextPagePath: string) {
    const { token } = res.locals.user
    const { crn } = req.params
    const proposedAddressFormSessionData = this.formData.get(crn, req.session)
    const { redirect, id } = proposedAddressFormSessionData

    if (redirect && id) {
      await this.proposedAddressesService.update(token, crn, proposedAddressFormSessionData)
      await this.formData.remove(crn, req.session)
      req.flash('success', 'Address updated')
      return res.redirect(redirect)
    }

    return res.redirect(redirect || nextPagePath)
  }

  arrival(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn, id } = req.params
      const { token } = res.locals.user
      await this.auditService.logPageView(Page.PROPOSED_ADDRESS_ARRIVAL, {
        who: res.locals.user.username,
        correlationId: req.id,
      })

      const {
        data: { caseData, proposedAddress },
      } = await collectApiResponses({
        caseData: this.casesService.getCase(token, crn),
        proposedAddress: this.proposedAddressesService.getProposedAddress(token, crn, id),
      })

      const backLinkHref = getPageBackLink(uiPaths.proposedAddresses.arrival.pattern, req, [
        uiPaths.proposedAddresses.show.pattern,
        uiPaths.cases.show.pattern,
      ])

      return res.render('pages/proposed-address/arrival', {
        backLinkHref,
        pageHeading: `Confirm that ${displayName(caseData)} has moved into this address`,
        addressLines: addressLines(proposedAddress.address),
        cancelLinkHref: backLinkHref,
      })
    }
  }

  saveArrival(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { crn, id } = req.params
      const { token } = res.locals.user

      try {
        const arrival: ProposedAccommodationArrivalCommand = {
          arrivalDate: getTodayLocal(),
          arrivalMethod: 'STANDARD',
        }
        await this.proposedAddressesService.submitArrival(token, crn, id, arrival)
        req.flash('success', 'Current address updated')
        return res.redirect(uiPaths.cases.show({ crn }))
      } catch {
        addGenericErrorToFlash(req, 'There was a problem saving the current address. Please try again.')
        return res.redirect(uiPaths.proposedAddresses.arrival({ crn, id }))
      }
    }
  }
}
