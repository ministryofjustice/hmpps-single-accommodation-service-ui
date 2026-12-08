import { Request } from 'express'
import { mock } from 'jest-mock-extended'
import { DtrSubmissionDto, ServiceResultV2 } from '@sas/api'
import {
  detailsForStatus,
  detailsSummaryListRows,
  dutyToReferStatusCard,
  dutyToReferTimelineEntry,
  dutyToReferToDtrServiceResult,
  linksForStatus,
  outcomeDetailsSummaryListRows,
  outcomeSupportText,
  summaryListRows,
  validateOutcome,
  validateSubmission,
} from './dutyToRefer'
import * as validationUtils from './validation'
import {
  assignedUserFactory,
  auditRecordFactory,
  caseFactory,
  dtrServiceResultFactory,
  dtrSubmissionFactory,
  dutyToReferFactory,
} from '../testutils/factories'
import { formatDateAndDaysAgo } from './dates'

describe('duty to refer utils', () => {
  let req: Request

  describe('dutyToReferToDtrServiceResult', () => {
    it.each([
      ['SUBMITTED', 'DTR_SUBMITTED'],
      ['ACCEPTED', 'DTR_ACCEPTED'],
      ['NOT_ACCEPTED', 'DTR_NOT_ACCEPTED'],
      ['WITHDRAWN', 'DTR_NOT_STARTED'],
    ] as const)('maps %s to %s', (status, serviceStatus) => {
      const dtr = dutyToReferFactory.build({ status })
      const result = dutyToReferToDtrServiceResult(dtr)

      expect(result.serviceResult.serviceStatus).toBe(serviceStatus)
      expect(result.actionPosition).toBe(-1)
      expect(result.submission).toEqual(status === 'WITHDRAWN' ? null : dtr.submission)
    })
  })

  describe('dutyToReferStatusCard', () => {
    const submission: DtrSubmissionDto = dtrSubmissionFactory.build({
      id: 'submission-id',
      submissionDate: '2025-12-01',
      referenceNumber: 'REF123',
      localAuthority: { localAuthorityAreaName: 'Some Council' },
      createdBy: 'user1',
      createdAt: '2025-12-01T10:00:00.000Z',
    })

    // See: https://hmpps-single-accommodation-service-prototype-main.apps.live.cloud-platform.service.justice.gov.uk/10-0/_statuses?r=t#dtr
    const testCases: {
      title: string
      result: Partial<ServiceResultV2> & Pick<ServiceResultV2, 'serviceStatus'>
      caseId?: string
      submission?: DtrSubmissionDto
    }[] = [
      { title: 'NOT_REQUIRED', result: { serviceStatus: 'DTR_NOT_REQUIRED' } },
      {
        title: 'UPCOMING',
        result: {
          serviceStatus: 'DTR_UPCOMING',
          actionStartDate: '2026-02-23',
        },
      },
      { title: 'NOT_STARTED', result: { serviceStatus: 'DTR_NOT_STARTED' } },
      { title: 'SUBMITTED', result: { serviceStatus: 'DTR_SUBMITTED' }, submission },
      { title: 'ACCEPTED', result: { serviceStatus: 'DTR_ACCEPTED' }, submission },
      { title: 'NOT_ACCEPTED', result: { serviceStatus: 'DTR_NOT_ACCEPTED' }, submission },
    ]

    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2025-12-10'))
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it.each(testCases)('returns a $title duty to refer status card object', ({ result, submission: dtrSubmission }) => {
      const dutyToRefer = dtrServiceResultFactory.build({
        serviceResult: result,
        submission: dtrSubmission,
      })

      expect(dutyToReferStatusCard('CRN123', dutyToRefer)).toMatchSnapshot()
    })
  })

  describe('detailsForStatus', () => {
    const submission = {
      id: 'submission-id',
      localAuthority: { localAuthorityAreaId: 'la-id', localAuthorityAreaName: 'Some Council' },
      referenceNumber: 'REF123',
      submissionDate: '2024-09-23',
      createdBy: 'user1',
      createdAt: '2024-09-23T00:00:00.000Z',
    }
    const rows = [
      { term: 'Submitted to', description: 'Some Council' },
      { term: 'Reference', description: submission.referenceNumber },
      { term: 'Submitted', description: formatDateAndDaysAgo(submission.submissionDate) },
      { term: 'Submitted by', description: submission.createdBy },
    ]

    it.each([
      ['DTR_NOT_STARTED' as const, []],
      ['DTR_SUBMITTED' as const, rows],
      ['DTR_NOT_ACCEPTED' as const, rows],
      ['DTR_ACCEPTED' as const, rows],
      ['DTR_UPSTREAM_ERROR' as const, []],
      [undefined, []],
    ])('returns details for status %s', (status, expectedDetails) => {
      const dutyToRefer = status
        ? dtrServiceResultFactory.build({ serviceResult: { serviceStatus: status }, submission })
        : undefined

      const details = detailsForStatus(dutyToRefer)

      const expectedRows = expectedDetails.map(detail =>
        expect.objectContaining({
          key: expect.objectContaining({ text: detail.term }),
          value: expect.objectContaining({ text: detail.description }),
        }),
      )

      expect(details).toEqual(expect.arrayContaining(expectedRows))
      expect(details).toHaveLength(expectedDetails.length)
    })
  })

  describe('linksForStatus', () => {
    it.each([
      {
        status: 'not started',
        expectedLinks: ['Add referral details'],
        dtr: dtrServiceResultFactory.notStarted().build(),
      },
      {
        status: 'submitted',
        expectedLinks: ['View referral'],
        dtr: dtrServiceResultFactory.submitted().build(),
      },
      {
        status: 'not accepted',
        expectedLinks: ['View referral'],
        dtr: dtrServiceResultFactory.notAccepted().build(),
      },
      {
        status: 'accepted',
        expectedLinks: ['View referral'],
        dtr: dtrServiceResultFactory.accepted().build(),
      },
      {
        status: 'not required',
        expectedLinks: ['Add referral details'],
        dtr: dtrServiceResultFactory.notRequired().build(),
      },
      { status: 'upcoming', expectedLinks: ['Add referral details'], dtr: dtrServiceResultFactory.upcoming().build() },
      { status: 'undefined', expectedLinks: [], dtr: undefined },
    ])('returns links $links for status $status', ({ expectedLinks, dtr }) => {
      const links = linksForStatus(dtr, 'CRN123').map(link => link.text)

      expect(links).toEqual(expect.arrayContaining(expectedLinks))
      expect(links).toHaveLength(expectedLinks.length)
    })
  })

  describe('summaryListRows', () => {
    const caseData = caseFactory.build({
      crn: 'CRN123',
      forename: 'John',
      surname: 'Smith',
      dateOfBirth: '1990-01-15',
      prisonNumber: 'A1234BC',
    })

    it('formats case data without duty to refer', () => {
      const rows = summaryListRows(caseData)

      expect(rows).toHaveLength(4)
      expect(rows[0].key.text).toBe('Name')
      expect(rows[0].value.text).toBe('John Smith')
      expect(rows[1].key.text).toBe('Date of birth')
      expect(rows[1].value.text).toBe('15 January 1990 (36)')
      expect(rows[2].key.text).toBe('CRN')
      expect(rows[2].value.text).toBe('CRN123')
      expect(rows[3].key.text).toBe('Prison number')
      expect(rows[3].value.text).toBe('A1234BC')
    })

    it('does not include prison number row when there is no prison number', () => {
      const rows = summaryListRows(caseFactory.build({ ...caseData, prisonNumber: undefined }))

      expect(rows).toHaveLength(3)
      expect(rows.map(row => row.key.text)).not.toContain('Prison number')
    })

    it('formats case data with submission date and local authority', () => {
      const dutyToRefer = dutyToReferFactory.submitted().build({
        submission: { submissionDate: '2025-01-10', localAuthority: { localAuthorityAreaName: 'Some Council' } },
      })

      const rows = summaryListRows(caseData, dutyToRefer)

      expect(rows).toHaveLength(6)
      expect(rows[4].key.text).toBe('Local authority')
      expect(rows[4].value.text).toBe('Some Council')
      expect(rows[5].key.text).toBe('Date submitted')
      expect(rows[5].value.text).toBe(formatDateAndDaysAgo('2025-01-10'))
    })
  })

  describe('detailsSummaryListRows', () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2026-01-21'))
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    const submission = {
      id: 'submission-id',
      localAuthority: { localAuthorityAreaId: 'la-id', localAuthorityAreaName: 'Some Council' },
      referenceNumber: 'REF123',
      submissionDate: '2024-09-23',
      createdBy: 'user1',
      createdAt: '2024-09-23T00:00:00.000Z',
      submissionNote: 'This is a submission note',
    }

    it.each(['SUBMITTED', 'ACCEPTED', 'NOT_ACCEPTED'] as const)('returns correct rows for status %s', status => {
      const dtr = dutyToReferFactory.build({ status, submission })

      expect(detailsSummaryListRows(dtr)).toMatchSnapshot()
    })
  })

  describe('outcomeDetailsSummaryListRows', () => {
    const submission = {
      id: 'submission-id',
      localAuthority: { localAuthorityAreaId: 'la-id', localAuthorityAreaName: 'Some Council' },
      referenceNumber: 'REF123',
      submissionDate: '2024-09-23',
      createdBy: 'user1',
      createdAt: '2024-09-23T00:00:00.000Z',
      outcomeReason: 'INTENTIONALLY_HOMELESS' as const,
      outcomeNote: 'This is an outcome note',
    }

    it.each(['SUBMITTED', 'ACCEPTED', 'NOT_ACCEPTED'] as const)('returns correct rows for status %s', status => {
      const dtr = dutyToReferFactory.build({ status, submission })

      expect(outcomeDetailsSummaryListRows(dtr)).toMatchSnapshot()
    })
  })

  describe('outcomeSupportText', () => {
    it.each([
      ['ACCEPTED', 'Some Council agreed to support this person with housing'],
      ['NOT_ACCEPTED', 'Some Council will not support this person with housing'],
    ] as const)('returns %s text for %s status', (status, expectedText) => {
      const dutyToRefer = dutyToReferFactory.build({
        status,
        submission: dtrSubmissionFactory.build({
          localAuthority: { localAuthorityAreaId: '1', localAuthorityAreaName: 'Some Council' },
        }),
      })
      expect(outcomeSupportText(dutyToRefer)).toBe(expectedText)
    })
  })

  describe('validateSubmission', () => {
    beforeEach(() => {
      jest.clearAllMocks()
      req = mock<Request>({
        params: { crn: 'CRN123' },
        body: {},
        session: {},
      })
      jest.spyOn(validationUtils, 'validateAndFlashErrors')
      jest.useFakeTimers().setSystemTime(new Date('2025-03-01'))
    })

    it('sets errors and returns false when submission date and local authority are missing', () => {
      req.body = {}
      const result = validateSubmission(req)

      expect(validationUtils.validateAndFlashErrors).toHaveBeenCalledWith(
        req,
        {
          submissionDate: 'Enter a date',
          localAuthorityAreaId: 'Select a local authority from the list',
        },
        ['submissionDate'],
      )
      expect(result).toEqual(false)
    })

    it.each([
      { title: 'in the future', date: '2025-03-02', error: 'Date must be today or in the past' },
      { title: 'more than 6 months in the past', date: '2024-07-03', error: 'Date must be within the last 6 months' },
    ])('sets a date error if the submission date is $title', ({ date, error }) => {
      const [year, month, day] = date.split('-').map(String)
      req.body = {
        localAuthorityAreaId: 'la-id',
        'submissionDate-day': day,
        'submissionDate-month': month,
        'submissionDate-year': year,
      }

      const result = validateSubmission(req)

      expect(validationUtils.validateAndFlashErrors).toHaveBeenCalledWith(
        req,
        {
          submissionDate: error,
        },
        ['submissionDate'],
      )
      expect(result).toEqual(false)
    })

    it('returns true when submission date, local authority, and reference number are valid', () => {
      req.body = {
        localAuthorityAreaId: 'la-id',
        'submissionDate-day': '1',
        'submissionDate-month': '2',
        'submissionDate-year': '2025',
        referenceNumber: 'REF123',
      }

      const result = validateSubmission(req)

      expect(result).toBe(true)
    })
  })

  describe('validateOutcome', () => {
    beforeEach(() => {
      jest.clearAllMocks()
      req = mock<Request>({
        params: { crn: 'CRN123' },
        body: {},
        session: {},
      })
      jest.spyOn(validationUtils, 'validateAndFlashErrors')
    })

    it('sets errors and returns false when outcome status is missing', () => {
      req.body = {}
      const result = validateOutcome(req)

      expect(validationUtils.validateAndFlashErrors).toHaveBeenCalledWith(req, {
        outcomeReason: 'Select a Duty to Refer (DTR) outcome',
      })
      expect(result).toBe(false)
    })

    it('returns true when outcome reason is valid', () => {
      req.body = {
        outcomeReason: 'INTENTIONALLY_HOMELESS',
      }

      const result = validateOutcome(req)

      expect(result).toBe(true)
    })
  })

  describe('dutyToReferTimelineEntry', () => {
    const authorDetails = assignedUserFactory.build({
      forename: 'Jane',
      surname: 'Doe',
    })

    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2025-12-10'))
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('returns a timeline entry for a note', () => {
      const auditRecord = auditRecordFactory.note('Some note\nline 2').build({
        commitDate: '2025-04-15T14:30:00.000Z',
        authorDetails,
      })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for a submission added record with no reference or note', () => {
      const submission = dtrSubmissionFactory.build({
        submissionDate: '2025-04-12',
        localAuthority: { localAuthorityAreaId: 'la-1', localAuthorityAreaName: 'Cherwell District Council' },
        referenceNumber: undefined,
        submissionNote: undefined,
      })
      const auditRecord = auditRecordFactory.dutyToReferAdded(submission).build({
        commitDate: '2025-04-12T17:07:00.000Z',
        authorDetails,
      })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for a submission added record with reference and note', () => {
      const submission = dtrSubmissionFactory.build({
        submissionDate: '2025-04-12',
        localAuthority: { localAuthorityAreaId: 'la-1', localAuthorityAreaName: 'Cherwell District Council' },
        referenceNumber: 'REF123',
        submissionNote: 'A note\nhere',
      })
      const auditRecord = auditRecordFactory.dutyToReferAdded(submission).build({
        commitDate: '2025-04-12T17:07:00.000Z',
        authorDetails,
      })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for a submission updated record', () => {
      const submission = dtrSubmissionFactory.build({
        submissionDate: '2025-04-14',
        localAuthority: { localAuthorityAreaId: 'la-2', localAuthorityAreaName: 'Oxford City Council' },
        referenceNumber: 'REF456',
      })
      const auditRecord = auditRecordFactory.dutyToReferUpdated(submission).build({
        commitDate: '2025-04-15T10:00:00.000Z',
        authorDetails,
      })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('does not render Invalid Date when submissionDate is not present', () => {
      const submission = dtrSubmissionFactory.build({
        submissionDate: null,
        localAuthority: { localAuthorityAreaId: 'la-2', localAuthorityAreaName: 'Oxford City Council' },
        referenceNumber: 'REF456',
      })
      const auditRecord = auditRecordFactory.dutyToReferUpdated(submission).build({
        commitDate: '2025-04-15T10:00:00.000Z',
        authorDetails,
      })

      const entry = dutyToReferTimelineEntry(auditRecord)

      expect(entry.html).not.toContain('Invalid Date')
    })

    it('shows local authority in submission changes when local authority is changed', () => {
      const auditRecord = auditRecordFactory.build({
        type: 'UPDATE',
        commitDate: '2025-04-16T10:00:00.000Z',
        authorDetails,
        changes: [
          { field: 'localAuthorityAreaId', value: 'la-4' },
          { field: 'submissionDate', value: '2025-04-16' },
          { field: 'referenceNumber', value: 'REF999' },
        ],
        extraInformation: { localAuthorityAreaName: 'South Oxfordshire District Council' },
      })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('shows reference removed when reference is changed to blank', () => {
      const auditRecord = auditRecordFactory.build({
        type: 'UPDATE',
        commitDate: '2025-04-16T11:00:00.000Z',
        authorDetails,
        changes: [{ field: 'referenceNumber', value: '', oldValue: 'REF999' }],
        extraInformation: { localAuthorityAreaName: 'Oxford City Council' },
      })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('does not show local authority when only submission date is changed', () => {
      const auditRecord = auditRecordFactory.build({
        type: 'UPDATE',
        commitDate: '2025-04-17T09:00:00.000Z',
        authorDetails,
        changes: [{ field: 'submissionDate', value: '2025-04-17' }],
        extraInformation: { localAuthorityAreaName: 'Oxford City Council' },
      })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('shows local authority but not reference when only local authority is changed', () => {
      const auditRecord = auditRecordFactory.build({
        type: 'UPDATE',
        commitDate: '2025-04-17T10:00:00.000Z',
        authorDetails,
        changes: [{ field: 'localAuthorityAreaId', value: 'la-5' }],
        extraInformation: { localAuthorityAreaName: 'Vale of White Horse District Council' },
      })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for an outcome added record', () => {
      const auditRecord = auditRecordFactory
        .dutyToReferUpdated(
          dtrSubmissionFactory.build({
            localAuthority: { localAuthorityAreaId: 'la-1', localAuthorityAreaName: 'Cherwell District Council' },
            outcomeReason: 'PREVENTION_AND_RELIEF_DUTY',
          }),
          'ACCEPTED',
          { localAuthorityAreaName: 'Cherwell District Council' },
          'SUBMITTED',
        )
        .build({
          commitDate: '2025-04-15T15:38:00.000Z',
          authorDetails,
        })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for an outcome updated record', () => {
      const auditRecord = auditRecordFactory
        .dutyToReferUpdated(
          dtrSubmissionFactory.build({
            localAuthority: { localAuthorityAreaId: 'la-2', localAuthorityAreaName: 'Oxford City Council' },
            outcomeReason: 'INTENTIONALLY_HOMELESS',
          }),
          'NOT_ACCEPTED',
          { localAuthorityAreaName: 'Oxford City Council' },
        )
        .build({
          commitDate: '2025-04-16T09:00:00.000Z',
          authorDetails,
        })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('does not include outcome support text when only reason is updated', () => {
      const auditRecord = auditRecordFactory
        .dutyToReferUpdated(
          dtrSubmissionFactory.build({
            localAuthority: { localAuthorityAreaId: 'la-2', localAuthorityAreaName: 'Oxford City Council' },
            outcomeReason: 'NO_LOCAL_CONNECTION',
          }),
          'NOT_ACCEPTED',
          { localAuthorityAreaName: 'Oxford City Council' },
        )
        .build({
          commitDate: '2025-04-16T09:00:00.000Z',
          authorDetails,
        })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('includes outcome support text when outcome is updated with a status change', () => {
      const auditRecord = auditRecordFactory
        .dutyToReferUpdated(
          dtrSubmissionFactory.build({
            localAuthority: {
              localAuthorityAreaId: 'la-3',
              localAuthorityAreaName: 'West Oxfordshire District Council',
            },
            outcomeReason: 'PREVENTION_AND_RELIEF_DUTY',
          }),
          'ACCEPTED',
          { localAuthorityAreaName: 'West Oxfordshire District Council' },
          'NOT_ACCEPTED',
        )
        .build({
          commitDate: '2025-04-16T09:00:00.000Z',
          authorDetails,
        })

      expect(dutyToReferTimelineEntry(auditRecord)).toMatchSnapshot()
    })
  })
})
