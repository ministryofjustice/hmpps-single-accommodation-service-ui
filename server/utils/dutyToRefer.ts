import { Request } from 'express'
import {
  AuditRecordDto,
  CaseDto,
  DtrServiceResultWrapper,
  DtrSubmissionDto,
  DutyToReferDto,
  FieldChange,
  ServiceResultV2,
} from '@sas/api'
import { SummaryListRow, TimelineEntry } from '@govuk/ui'
import { Link, StatusCard, StatusTag, TimelineValue } from '@sas/ui'
import { dateFieldParts, formatDate, formatDateAndDaysAgo, isoDateToDateInput } from './dates'
import uiPaths from '../paths/ui'
import {
  validateAndFlashErrors,
  validateAutocomplete,
  validateDateField,
  validateDateTodayOrPast,
  validateDateWithinLastXMonths,
  validateMandatoryText,
  validateMaxLength,
  validateRadioButton,
} from './validation'
import { renderMacro, statusTag, textBlock } from './macros'
import { noteTimelineEntry, timelineEntry } from './timeline'
import { serviceStatusTag } from './statusTag'
import { summaryListRow } from './summaryListRow'
import { htmlContent, noValueHtml, textContent } from './utils'
import { staffName } from './staff'
import { caseSummaryListRows } from './cases'

const REFERENCE_REMOVED_LABEL = 'Reference removed'
const NOTE_REMOVED_LABEL = 'Note removed'

export const submissionFormValues = (dtr: DutyToReferDto | undefined): Record<string, string> => {
  if (!dtr) return {}

  return {
    ...isoDateToDateInput(dtr.submission?.submissionDate, 'submissionDate'),
    localAuthorityAreaId: dtr.submission?.localAuthority?.localAuthorityAreaId,
    referenceNumber: dtr.submission?.referenceNumber,
    submissionNote: dtr.submission?.submissionNote,
  }
}

const dtrServiceStatuses: Record<DutyToReferDto['status'], ServiceResultV2['serviceStatus']> = {
  SUBMITTED: 'DTR_SUBMITTED',
  ACCEPTED: 'DTR_ACCEPTED',
  NOT_ACCEPTED: 'DTR_NOT_ACCEPTED',
  WITHDRAWN: 'DTR_NOT_STARTED',
}

export const dutyToReferToDtrServiceResult = (dtr: DutyToReferDto): DtrServiceResultWrapper => ({
  caseId: dtr.caseId,
  serviceResult: {
    serviceStatus: dtrServiceStatuses[dtr.status],
    failureReasons: [],
  },
  actionPosition: -1,
  submission: dtr.status === 'WITHDRAWN' ? null : dtr.submission,
})

const hintForDTR = (result: ServiceResultV2) => {
  const { serviceStatus, actionStartDate } = result ?? {}

  if (serviceStatus === 'DTR_UPCOMING' && actionStartDate) {
    return `Start referral from ${formatDate(actionStartDate)} (${formatDate(actionStartDate, 'days ago/in')}).`
  }

  return undefined
}

export const dutyToReferStatusCard = (crn?: string, dutyToRefer?: DtrServiceResultWrapper): StatusCard => {
  const { serviceResult } = dutyToRefer || {}
  const { serviceStatus } = serviceResult || {}
  const isInline = serviceStatus === 'DTR_NOT_REQUIRED'

  return {
    heading: 'Duty to Refer (DTR)',
    inactive: isInline,
    hint: hintForDTR(serviceResult),
    status: isInline ? undefined : serviceStatusTag(serviceStatus),
    details: detailsForStatus(dutyToRefer),
    links: linksForStatus(dutyToRefer, crn),
    inline: isInline,
  }
}

export const linksForStatus = (dtr?: DtrServiceResultWrapper, crn?: string): Link[] => {
  const status = dtr?.serviceResult?.serviceStatus
  const submission = dtr?.submission

  const link = submission?.id && {
    text: 'View referral',
    href: uiPaths.dutyToRefer.show({ crn, id: submission.id }),
  }

  switch (status) {
    case 'DTR_NOT_ACCEPTED':
    case 'DTR_ACCEPTED':
    case 'DTR_SUBMITTED':
      return [link]
    case 'DTR_NOT_REQUIRED':
    case 'DTR_NOT_STARTED':
    case 'DTR_UPCOMING':
      return [{ text: 'Add referral details', href: uiPaths.dutyToRefer.submission({ crn }) }]
    default:
      return []
  }
}

export const summaryListRows = (caseData: CaseDto, dutyToRefer: DutyToReferDto = undefined) => {
  const rows = caseSummaryListRows(caseData)
  if (dutyToRefer) {
    rows.push(summaryListRow('Local authority', dutyToRefer.submission.localAuthority.localAuthorityAreaName))
    rows.push(
      summaryListRow(
        'Date submitted',
        dutyToRefer.submission.submissionDate ? formatDateAndDaysAgo(dutyToRefer.submission.submissionDate) : '',
      ),
    )
  }

  return rows
}

const dutyToReferStatusTag = (status?: DutyToReferDto['status']): StatusTag =>
  ({
    SUBMITTED: { text: 'Submitted', colour: 'yellow' },
    ACCEPTED: { text: 'Accepted', colour: 'green' },
    NOT_ACCEPTED: { text: 'Not accepted', colour: 'grey' },
    WITHDRAWN: { text: 'Withdrawn', colour: 'orange' },
  })[status] || { text: 'Unknown' }

export const detailsSummaryListRows = (dutyToRefer: DutyToReferDto = undefined) => {
  const rows = []

  if (dutyToRefer?.status === 'SUBMITTED' || dutyToRefer?.status === 'WITHDRAWN') {
    rows.push(summaryListRow('Status', statusTag(dutyToReferStatusTag(dutyToRefer.status)), { type: 'html' }))
  }
  rows.push(
    summaryListRow(
      'Date submitted',
      dutyToRefer.submission.submissionDate ? formatDateAndDaysAgo(dutyToRefer.submission.submissionDate) : '',
    ),
  )
  rows.push(summaryListRow('Local authority', dutyToRefer.submission.localAuthority.localAuthorityAreaName))
  rows.push(summaryListRow('Reference', dutyToRefer.submission.referenceNumber, { noValue: 'No reference added' }))
  rows.push(
    summaryListRow('Note', dutyToRefer.submission.submissionNote, { type: 'textBlock', noValue: 'No note added' }),
  )
  return rows
}

export const outcomeDetailsSummaryListRows = (dutyToRefer: DutyToReferDto = undefined) => {
  if (dutyToRefer?.status === 'SUBMITTED' || dutyToRefer?.status === 'WITHDRAWN') {
    return []
  }

  return [
    summaryListRow(
      'Status',
      `${statusTag(dutyToReferStatusTag(dutyToRefer.status))} <p class="govuk-!-margin-top-4">${outcomeSupportText(dutyToRefer)}</p>`,
      { type: 'html' },
    ),
    summaryListRow('Reason', outcomeReasonSummaryLabels[dutyToRefer.submission.outcomeReason]),
    summaryListRow('Note', dutyToRefer.submission.outcomeNote, { type: 'textBlock', noValue: 'No note added' }),
  ]
}

export const outcomeSupportText = (dutyToRefer: DutyToReferDto): string =>
  dutyToRefer.status === 'NOT_ACCEPTED'
    ? `${dutyToRefer.submission?.localAuthority?.localAuthorityAreaName} will not support this person with housing`
    : `${dutyToRefer.submission?.localAuthority?.localAuthorityAreaName} agreed to support this person with housing`

export const detailsForStatus = (dtr?: DtrServiceResultWrapper): SummaryListRow[] => {
  const status = dtr?.serviceResult?.serviceStatus
  const submission = dtr?.submission

  switch (status) {
    case 'DTR_NOT_ACCEPTED':
    case 'DTR_ACCEPTED':
    case 'DTR_SUBMITTED':
      return [
        summaryListRow('Submitted to', submission?.localAuthority?.localAuthorityAreaName),
        summaryListRow('Reference', submission?.referenceNumber, { noValue: 'No reference added' }),
        summaryListRow('Submitted', formatDateAndDaysAgo(submission?.submissionDate)),
        summaryListRow('Submitted by', submission?.createdBy),
      ]
    case 'DTR_NOT_STARTED':
    default:
      return []
  }
}

export const validateSubmission = (req: Request) => {
  const { localAuthorityAreaId, referenceNumber, submissionNote } = req.body
  const submissionDateParts = dateFieldParts(req.body, 'submissionDate')
  const errors: Record<string, string> = {
    submissionDate:
      validateDateField(submissionDateParts, 'Date', 'Year') ||
      validateDateTodayOrPast(submissionDateParts, 'Date') ||
      validateDateWithinLastXMonths(submissionDateParts, 6, 'Date'),
    localAuthorityAreaId: validateAutocomplete(localAuthorityAreaId, 'local authority'),
    referenceNumber: validateMaxLength(referenceNumber, 'Reference number', 255),
    submissionNote: validateMaxLength(submissionNote, 'Notes', 4000),
  }

  return validateAndFlashErrors(req, errors, ['submissionDate'])
}

export const validateOutcome = (req: Request) => {
  const { outcomeReason, outcomeNote } = req.body
  const errors: Record<string, string> = {
    outcomeReason: validateRadioButton(outcomeReason, 'Duty to Refer (DTR) outcome'),
    outcomeNote: validateMaxLength(outcomeNote, 'Notes', 4000),
  }

  return validateAndFlashErrors(req, errors)
}

export const validateWithdraw = (req: Request) => {
  const { withdrawalReason, withdrawalReasonOther } = req.body
  const errors: Record<string, string> = {
    withdrawalReason: validateRadioButton(withdrawalReason, 'withdrawal reason'),
  }

  if (withdrawalReason === 'OTHER') {
    errors.withdrawalReasonOther =
      validateMandatoryText(withdrawalReasonOther, 'other reason for withdrawal', '') ||
      validateMaxLength(withdrawalReasonOther, 'Other reason for withdrawal', 4000)
  }

  return validateAndFlashErrors(req, errors)
}

export const validateNote = (req: Request) => {
  const { note } = req.body
  const errors: Record<string, string> = {
    note: validateMandatoryText(note, 'note') || validateMaxLength(note, 'Notes', 4000),
  }

  return validateAndFlashErrors(req, errors)
}

export const formatDutyToReferStatus = (status: DutyToReferDto['status']): string =>
  ({
    NOT_ACCEPTED: 'Not accepted',
    ACCEPTED: 'Accepted',
    SUBMITTED: 'Submitted',
    WITHDRAWN: 'Withdrawn',
  })[status]

const auditRecordChangesToDutyToRefer = (auditRecord: AuditRecordDto): Partial<DutyToReferDto> => {
  const submissionFields = [
    'submissionDate',
    'referenceNumber',
    'localAuthority',
    'id',
    'createdBy',
    'createdAt',
    'outcomeReason',
    'submissionNote',
    'outcomeNote',
    'withdrawalReason',
    'withdrawalReasonOther',
  ]
  const filterChanges = (predicate: (change: FieldChange) => boolean) =>
    Object.fromEntries(auditRecord.changes.filter(predicate).map(change => [change.field, change.value]))

  const submission = filterChanges(change => submissionFields.includes(change.field)) as Partial<DtrSubmissionDto>
  const { localAuthorityAreaName } = auditRecord.extraInformation || {}

  if (localAuthorityAreaName) {
    submission.localAuthority = { ...submission.localAuthority, localAuthorityAreaName }
  }

  return {
    ...filterChanges(change => !submissionFields.includes(change.field)),
    submission,
  } as DutyToReferDto
}

const submissionValues = (submission: Partial<DtrSubmissionDto>, isChange: boolean): TimelineValue[] =>
  [
    submission.submissionDate && {
      label: 'Date submitted',
      value: textContent(formatDate(submission.submissionDate)),
    },
    submission.localAuthority && {
      label: 'Local authority',
      value: textContent(submission.localAuthority?.localAuthorityAreaName),
    },
    (submission.referenceNumber || !isChange) && {
      label: submission.referenceNumber !== REFERENCE_REMOVED_LABEL ? 'Reference' : undefined,
      value:
        (submission.referenceNumber && textContent(submission.referenceNumber)) ||
        (isChange ? textContent('') : htmlContent(noValueHtml('No reference added'))),
    },
    (submission.submissionNote || !isChange) && {
      label: submission.submissionNote !== NOTE_REMOVED_LABEL ? 'Note' : undefined,
      value:
        (submission.submissionNote && htmlContent(textBlock(submission.submissionNote))) ||
        (isChange ? textContent('') : htmlContent(noValueHtml('No note added'))),
    },
  ].filter(Boolean)

const outcomeValues = (submission: Partial<DtrSubmissionDto>, isChange: boolean): TimelineValue[] =>
  [
    submission.outcomeReason && {
      label: 'Reason',
      value: textContent(outcomeReasonSummaryLabels[submission.outcomeReason]),
    },
    (submission.outcomeNote || !isChange) && {
      label: submission.outcomeNote !== NOTE_REMOVED_LABEL ? 'Note' : undefined,
      value:
        (submission.outcomeNote && htmlContent(textBlock(submission.outcomeNote))) ||
        (isChange ? textContent('') : htmlContent(noValueHtml('No note added'))),
    },
  ].filter(Boolean)

export const dutyToReferTimelineEntry = (auditRecord: AuditRecordDto, currentUsername?: string): TimelineEntry => {
  const { type } = auditRecord

  if (type === 'NOTE') return noteTimelineEntry(auditRecord)

  const dtr = auditRecordChangesToDutyToRefer(auditRecord)
  const { status, submission } = dtr
  const isOutcome = submission.outcomeReason !== undefined || submission.outcomeNote !== undefined
  const statusChange = auditRecord.changes.find(change => change.field === 'status')
  const localAuthorityName = submission.localAuthority?.localAuthorityAreaName
  const outcomeText = isOutcome && localAuthorityName ? outcomeSupportText(dtr as DutyToReferDto) : undefined

  let label: string
  let summary: string
  let values: TimelineValue[]
  let isChange = false

  if (type === 'CREATE') {
    label = 'Referral details added'
    values = submissionValues(submission, false)
  } else if (status === 'WITHDRAWN') {
    label = 'Referral withdrawn'
    values = [{ label: 'Reason', value: textContent(withdrawReasonLabels[submission.withdrawalReason]) }]
  } else if (isOutcome && statusChange?.oldValue === 'SUBMITTED') {
    label = 'Outcome details added'
    summary = outcomeText
    values = outcomeValues(submission, false)
  } else if (isOutcome) {
    label = 'Outcome details changed'
    isChange = true
    const hasStatusChanged = statusChange?.oldValue !== statusChange?.value
    const outcomeNoteChange = auditRecord.changes.find(change => change.field === 'outcomeNote')
    const outcomeNote = outcomeNoteChange && (outcomeNoteChange.value || NOTE_REMOVED_LABEL)
    summary = hasStatusChanged ? outcomeText : ''
    values = outcomeValues({ ...submission, outcomeNote }, true)
  } else {
    label = 'Referral details changed'
    isChange = true
    const localAuthority =
      auditRecord.changes.some(change => change.field === 'localAuthorityAreaId') && submission.localAuthority
    const referenceChange = auditRecord.changes.find(change => change.field === 'referenceNumber')
    const referenceNumber = referenceChange && (referenceChange.value || REFERENCE_REMOVED_LABEL)
    const submissionNoteChange = auditRecord.changes.find(change => change.field === 'submissionNote')
    const submissionNote = submissionNoteChange && (submissionNoteChange.value || NOTE_REMOVED_LABEL)
    values = submissionValues(
      {
        ...submission,
        localAuthority: localAuthority || undefined,
        referenceNumber,
        submissionNote,
      },
      isChange,
    )
  }

  const html = renderMacro('timelineDutyToRefer', {
    type,
    status: status ? dutyToReferStatusTag(status) : undefined,
    summary,
    values,
    isChange,
  })

  return timelineEntry(label, html, auditRecord.commitDate, staffName(auditRecord.authorDetails, currentUsername))
}

export const outcomeReasonToStatus = (outcomeReason: DtrSubmissionDto['outcomeReason']): DutyToReferDto['status'] => {
  switch (outcomeReason) {
    case 'PREVENTION_AND_RELIEF_DUTY':
    case 'PRIORITY_NEED':
      return 'ACCEPTED'
    case 'NO_LOCAL_CONNECTION':
    case 'INTENTIONALLY_HOMELESS':
    case 'REJECTED_FOR_ANOTHER_REASON':
      return 'NOT_ACCEPTED'
    default:
      return 'SUBMITTED'
  }
}

export const outcomeReasonLabels: Record<DtrSubmissionDto['outcomeReason'], string> = {
  PREVENTION_AND_RELIEF_DUTY: 'Yes, it was accepted on prevention and relief duty',
  PRIORITY_NEED: 'Yes, it was accepted on a priority need',
  NO_LOCAL_CONNECTION: 'No, it was rejected as there is no local connection',
  INTENTIONALLY_HOMELESS: 'No, it was rejected as they are considered intentionally homeless',
  REJECTED_FOR_ANOTHER_REASON: 'No, it was rejected for another reason',
}

export const outcomeReasonSummaryLabels: Record<DtrSubmissionDto['outcomeReason'], string> = {
  PREVENTION_AND_RELIEF_DUTY: 'Prevention and relief duty',
  PRIORITY_NEED: 'Priority need',
  NO_LOCAL_CONNECTION: 'No local connection',
  INTENTIONALLY_HOMELESS: 'Intentionally homeless',
  REJECTED_FOR_ANOTHER_REASON: 'Other reason',
}

export const withdrawReasonLabels: Record<DtrSubmissionDto['withdrawalReason'], string> = {
  NEW_REFERRAL: 'Replaced by a new referral',
  INCORRECT_LOCAL_AUTHORITY: 'Incorrect local authority',
  NO_CONSENT: 'Person no longer consents',
  DISENGAGED: 'Person cannot be contacted or has disengaged',
  HOUSING_NEED_RESOLVED: 'Housing need resolved or person already accommodated',
  NOT_ELIGIBLE: 'Not eligible for Duty to Refer (not homeless or at risk)',
  OTHER: 'Other',
}
