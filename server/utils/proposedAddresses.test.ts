import { Request } from 'express'
import { ProposedAddressFormData } from '@sas/ui'
import { mock } from 'jest-mock-extended'
import { ProposedAccommodationDto, ReferenceDataDto } from '@sas/api'
import {
  proposedAddressStatusCard,
  checkYourAnswersRows,
  updateAddressFromRequest,
  updateTypeFromRequest,
  updateStatusFromRequest,
  accommodationTypeItems,
  validateUpToNextAccommodation,
  validateUpToStatus,
  validateUpToType,
  validateUpToAddress,
  updateNextAccommodationFromRequest,
  validateLookupFromSession,
  formDataToRequestBody,
  lookupResultsItems,
  addressDetailRows,
  addressTimelineEntry,
  addressTimeline,
  nextActionButton,
} from './proposedAddresses'
import {
  addressFactory,
  assignedUserFactory,
  auditRecordFactory,
  proposedAccommodationFactory,
  proposedAddressFormFactory,
} from '../testutils/factories'
import * as validationUtils from './validation'
import MultiPageFormManager from './multiPageFormManager'
import uiPaths from '../paths/ui'
import { formatAddress } from './addresses'

const crn = 'CRN123'
const formDataManager = mock<MultiPageFormManager<'proposedAddress'>>()
let req: Request

const accommodationTypesReferenceData: ReferenceDataDto[] = [
  { id: '', code: 'A333', name: 'Some type' },
  { id: '', code: 'A444', name: 'Other accommodation type' },
]

describe('Proposed addresses utilities', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    req = mock<Request>({
      params: { crn },
      body: {},
      session: {},
    })
  })

  describe('proposedAddressStatusCard', () => {
    const baseAccommodationDetails = proposedAccommodationFactory.build({
      id: 'some-id',
      crn: 'CRN123',
      verificationStatus: 'PASSED',
      nextAccommodationStatus: 'YES',
      createdAt: '2026-01-20T11:00:00.000Z',
      createdBy: 'John Smith',
      accommodationType: {
        code: 'A444',
        description: 'Other accommodation type',
      },
      address: addressFactory.minimal().build({
        buildingNumber: '345',
        thoroughfareName: 'Foo Drive',
        dependentLocality: 'Barville',
        county: 'The North',
        postTown: 'Winklechester',
        postcode: 'ZZ1 1ZZ',
      }),
    })

    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2026-01-21'))
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('returns a "checks failed" proposed address status card object', () => {
      const proposedAddress = proposedAccommodationFactory.build({
        ...baseAccommodationDetails,
        verificationStatus: 'FAILED',
        nextAccommodationStatus: undefined,
        createdAt: '2026-01-05T10:45:00.000Z',
      })

      expect(proposedAddressStatusCard(proposedAddress)).toMatchSnapshot()
    })

    it('returns a "not checked yet" proposed address status card object', () => {
      const proposedAddress = proposedAccommodationFactory.build({
        ...baseAccommodationDetails,
        verificationStatus: 'NOT_CHECKED_YET',
        nextAccommodationStatus: undefined,
        createdAt: '2026-01-20T09:30:00.000Z',
      })

      expect(proposedAddressStatusCard(proposedAddress)).toMatchSnapshot()
    })

    it.each(['NO', 'TO_BE_DECIDED', undefined])(
      'returns a "checks passed" proposed address status card object if the nextAccommodationStatus is %s',
      (nextAccommodationStatus: ProposedAccommodationDto['nextAccommodationStatus']) => {
        const proposedAddress = proposedAccommodationFactory.build({
          ...baseAccommodationDetails,
          verificationStatus: 'PASSED',
          nextAccommodationStatus,
          createdAt: '2026-01-20T09:30:00.000Z',
        })
        expect(proposedAddressStatusCard(proposedAddress)).toMatchSnapshot()
      },
    )

    it('returns a "confirmed" proposed address status card object', () => {
      const proposedAddress = proposedAccommodationFactory.build({
        ...baseAccommodationDetails,
        verificationStatus: 'PASSED',
        nextAccommodationStatus: 'YES',
        createdAt: '2026-01-20T09:30:00.000Z',
      })

      expect(proposedAddressStatusCard(proposedAddress)).toMatchSnapshot()
    })

    it('returns a status card for an address with no accommodation type', () => {
      const proposedAddress = proposedAccommodationFactory.build({
        ...baseAccommodationDetails,
        accommodationType: null,
      })

      expect(proposedAddressStatusCard(proposedAddress)).toMatchSnapshot()
    })
  })

  describe('summaryListRows', () => {
    const baseSessionData = proposedAddressFormFactory.build({
      nameOrNumber: '123',
      postcode: 'AB1 2CD',
      lookupResults: addressFactory.buildList(2),
      address: addressFactory.minimal().build({
        buildingName: '10 Moonlight Road',
        subBuildingName: '',
        postTown: 'London',
        county: 'Greater London',
        postcode: 'NW1 6XE',
        country: 'UK',
      }),
      accommodationTypeCode: 'A444',
    })

    it('formats address, arrangement and status', () => {
      const rows = checkYourAnswersRows(baseSessionData, 'CRN123', accommodationTypesReferenceData)

      const addressHtml = rows.address[0].value.html
      const arrangementHtml = rows.supportingInfo[0].value.html

      expect(addressHtml).toBe('10 Moonlight Road<br />London<br />Greater London<br />NW1 6XE<br />UK')
      expect(arrangementHtml).toBe('Other accommodation type')
      expect(rows.address[0].actions?.items[0].href).toBe('/cases/CRN123/proposed-addresses/lookup')
      expect(rows.supportingInfo[0].actions?.items[0].href).toBe('/cases/CRN123/proposed-addresses/type')
      expect(rows.supportingInfo[1].actions?.items[0].href).toBe('/cases/CRN123/proposed-addresses/status')
    })

    it.each([
      ['FAILED', 'Not suitable'],
      ['PASSED', 'Suitable'],
    ] as const)('formats status when checks %s with reason', (verificationStatus, verificationReason) => {
      const sessionData = proposedAddressFormFactory.build({
        ...baseSessionData,
        verificationStatus,
        verificationReason,
      })
      const rows = checkYourAnswersRows(sessionData, 'CRN123', accommodationTypesReferenceData)

      expect(rows.supportingInfo[1].value.html).toMatchSnapshot()
    })

    it('links the address change link to the details if the address was entered manually', () => {
      const fullSessionDataManualAddressEntry = proposedAddressFormFactory.build({
        ...baseSessionData,
        nameOrNumber: undefined,
        postcode: undefined,
        lookupResults: null,
      })

      const rows = checkYourAnswersRows(fullSessionDataManualAddressEntry, 'CRN123', accommodationTypesReferenceData)

      expect(rows.address[0].actions?.items[0].href).toBe('/cases/CRN123/proposed-addresses/details')
    })
  })

  describe('updateAddressFromRequest', () => {
    it('updates form data when address exists', async () => {
      req.body = {
        addressLine1: 'Line 1',
        addressTown: 'Town',
        addressPostcode: 'PC1 1PC',
        addressCountry: 'UK',
      }

      await updateAddressFromRequest(req, formDataManager)

      expect(formDataManager.update).toHaveBeenCalledWith('CRN123', req.session, {
        address: {
          buildingName: 'Line 1',
          subBuildingName: undefined,
          postTown: 'Town',
          county: undefined,
          postcode: 'PC1 1PC',
          country: 'UK',
        },
      })
    })

    it('updates address with empty default values for missing fields', async () => {
      req.body = {
        addressLine2: 'Line 2',
      }
      await updateAddressFromRequest(req, formDataManager)

      expect(formDataManager.update).toHaveBeenCalledWith('CRN123', req.session, {
        address: {
          buildingName: '',
          subBuildingName: 'Line 2',
          postTown: '',
          county: undefined,
          postcode: '',
          country: '',
        },
      })
    })
  })

  describe('updateTypeFromRequest', () => {
    it('updates form data when type exists', async () => {
      req.body = {
        accommodationTypeCode: 'A333',
      }

      await updateTypeFromRequest(req, formDataManager)

      expect(formDataManager.update).toHaveBeenCalledWith('CRN123', req.session, {
        accommodationTypeCode: 'A333',
      })
    })

    it('updates arrangement with empty default values for missing fields', async () => {
      req.body = {
        accommodationTypeCode: '',
      }
      await updateTypeFromRequest(req, formDataManager)
      expect(formDataManager.update).toHaveBeenCalledWith('CRN123', req.session, {
        accommodationTypeCode: '',
      })
    })
  })

  describe('updateStatusFromRequest', () => {
    it('updates form data when verificationStatus provided', async () => {
      req.body = { verificationStatus: 'FAILED' }

      await updateStatusFromRequest(req, formDataManager)

      expect(formDataManager.update).toHaveBeenCalledWith('CRN123', req.session, { verificationStatus: 'FAILED' })
    })

    it.each([
      ['PASSED', 'Suitable'],
      ['FAILED', 'Not suitable'],
      ['NOT_CHECKED_YET', undefined],
    ])('updates form data with the reason for the selected status %s', async (verificationStatus, expected) => {
      req.body = {
        verificationStatus,
        verificationReasonPassed: 'Suitable',
        verificationReasonFailed: 'Not suitable',
      }

      await updateStatusFromRequest(req, formDataManager)

      expect(formDataManager.update).toHaveBeenCalledWith('CRN123', req.session, {
        verificationStatus,
        verificationReason: expected,
        nextAccommodationStatus: undefined,
      })
    })
  })

  describe('updateNextAccommodationFromRequest', () => {
    it('updates form data when nextAccommodationStatus provided', async () => {
      req.body = { nextAccommodationStatus: 'YES' }

      await updateNextAccommodationFromRequest(req, formDataManager)

      expect(formDataManager.update).toHaveBeenCalledWith('CRN123', req.session, { nextAccommodationStatus: 'YES' })
    })
  })

  describe('accommodationTypeItems', () => {
    it('marks the selected accommodation type as checked', () => {
      const items = accommodationTypeItems(accommodationTypesReferenceData, 'A333')

      expect(items).toEqual([
        { text: 'Some type', value: 'A333', checked: true },
        { text: 'Other accommodation type', value: 'A444', checked: false },
      ])
    })

    it('marks none as checked when no selection provided', () => {
      const items = accommodationTypeItems(accommodationTypesReferenceData)

      expect(items.every(item => item.checked === false)).toBe(true)
    })
  })

  describe('validateUpTo*', () => {
    const validAddress = {
      buildingName: '1 Street',
      subBuildingName: '3 Lane',
      postTown: 'Town',
      county: 'Some County',
      postcode: 'AB1 2CD',
      country: 'UK',
    }

    const validUpToAddress = (): ProposedAddressFormData => ({
      address: validAddress,
    })

    const validUpToType = (): ProposedAddressFormData => ({
      ...validUpToAddress(),
      accommodationTypeCode: 'A333',
    })

    const validUpToStatusNotPassed = (): ProposedAddressFormData => ({
      ...validUpToType(),
      verificationStatus: 'NOT_CHECKED_YET',
    })

    const validUpToStatusPassed = (): ProposedAddressFormData => ({
      ...validUpToType(),
      verificationStatus: 'PASSED',
    })

    beforeEach(() => {
      jest.restoreAllMocks()
      jest.spyOn(validationUtils, 'validateAndFlashErrors')
    })

    describe('validateLookupFromSession', () => {
      it('sets errors and returns a redirect link to lookup when data is invalid', () => {
        const invalidLookup: ProposedAddressFormData = {
          postcode: '',
        }
        expect(validateLookupFromSession(req, invalidLookup)).toEqual(uiPaths.proposedAddresses.lookup({ crn }))
        expect(validationUtils.validateAndFlashErrors).toHaveBeenCalledWith(req, {
          postcode: 'Enter a UK postcode',
          nameOrNumber: 'Enter a property name or number',
        })
      })

      it('only sets a postcode error when the postcode is blank but a property name or number isthere', () => {
        const invalidLookup: ProposedAddressFormData = {
          nameOrNumber: '123',
          postcode: '',
        }

        expect(validateLookupFromSession(req, invalidLookup)).toEqual(uiPaths.proposedAddresses.lookup({ crn }))
        expect(validationUtils.validateAndFlashErrors).toHaveBeenCalledWith(req, {
          postcode: 'Enter a UK postcode',
        })
      })

      it.each(['N', 'NOPE', 'TH457UYTY', '   '])('sets error for invalid format postcode "%s"', postcode => {
        const invalidLookup: ProposedAddressFormData = {
          nameOrNumber: '123',
          postcode,
        }

        expect(validateLookupFromSession(req, invalidLookup)).toEqual(uiPaths.proposedAddresses.lookup({ crn }))
        expect(validationUtils.validateAndFlashErrors).toHaveBeenCalledWith(req, {
          postcode: 'Enter a valid UK postcode',
        })
      })

      it('sets error when the property name or number is too long', () => {
        const invalidLookup: ProposedAddressFormData = {
          nameOrNumber: 'a'.repeat(256),
          postcode: 'AB1 2CD',
        }

        expect(validateLookupFromSession(req, invalidLookup)).toEqual(uiPaths.proposedAddresses.lookup({ crn }))
        expect(validationUtils.validateAndFlashErrors).toHaveBeenCalledWith(req, {
          nameOrNumber: 'Property name or number must be 255 characters or less',
          postcode: undefined,
        })
      })

      it('returns undefined when the property name or number is at the maximum length', () => {
        const validLookup: ProposedAddressFormData = {
          nameOrNumber: 'a'.repeat(255),
          postcode: 'AB1 2CD',
        }

        expect(validateLookupFromSession(req, validLookup)).toBeUndefined()
      })

      it('returns undefined when data is valid', () => {
        const validLookup: ProposedAddressFormData = {
          nameOrNumber: '123',
          postcode: 'AB1 2CD',
        }

        expect(validateLookupFromSession(req, validLookup)).toBeUndefined()
      })
    })

    describe('validateUpToAddress', () => {
      it.each([
        {
          name: 'redirects to case details when there is no session data',
          data: undefined,
          expected: uiPaths.cases.show({ crn }),
        },
        {
          name: 'redirects to details when address invalid',
          data: { address: { ...validAddress, postcode: '' } },
          expected: uiPaths.proposedAddresses.details({ crn }),
        },
        {
          name: 'returns undefined when address valid',
          data: validUpToAddress(),
          expected: undefined,
        },
      ])('$name', ({ data, expected }) => {
        expect(validateUpToAddress(req, data as ProposedAddressFormData)).toBe(expected)
      })

      it('flashes errors when address invalid', () => {
        const validateAndFlashErrorsSpy = jest.spyOn(validationUtils, 'validateAndFlashErrors')

        validateUpToAddress(req, {
          address: { postcode: '' },
        } as ProposedAddressFormData)

        expect(validateAndFlashErrorsSpy).toHaveBeenCalledWith(req, {
          addressPostcode: 'Enter a UK postcode',
        })
      })
    })

    describe('validateUpToType', () => {
      it.each([
        {
          name: 'redirects to case details when there is no session data',
          data: undefined,
          expected: uiPaths.cases.show({ crn }),
        },
        {
          name: 'redirects to details when address invalid',
          data: { address: { ...validAddress, postcode: '' } } as ProposedAddressFormData,
          expected: uiPaths.proposedAddresses.details({ crn }),
        },
        {
          name: 'redirects to type when type missing',
          data: validUpToAddress(),
          expected: uiPaths.proposedAddresses.type({ crn }),
        },
        {
          name: 'returns undefined when address + type valid',
          data: validUpToType(),
          expected: undefined,
        },
      ])('$name', ({ data, expected }) => {
        expect(validateUpToType(req, data)).toBe(expected)
      })

      it('flashes errors when accommodation type is missing', () => {
        const validateAndFlashErrorsSpy = jest.spyOn(validationUtils, 'validateAndFlashErrors')

        validateUpToType(req, { ...validUpToAddress(), accommodationTypeCode: undefined })

        expect(validateAndFlashErrorsSpy).toHaveBeenCalledWith(
          req,
          expect.objectContaining({
            accommodationTypeCode: 'Select a living arrangement',
          }),
        )
      })
    })

    describe('validateUpToStatus', () => {
      it.each([
        {
          name: 'redirects to case details when there is no session data',
          data: undefined,
          expected: uiPaths.cases.show({ crn }),
        },
        {
          name: 'redirects to details when address invalid',
          data: { address: { ...validAddress, postcode: '' } } as ProposedAddressFormData,
          expected: uiPaths.proposedAddresses.details({ crn }),
        },
        {
          name: 'redirects to type when type invalid',
          data: validUpToAddress(),
          expected: uiPaths.proposedAddresses.type({ crn }),
        },
        {
          name: 'redirects to status when verification status missing',
          data: validUpToType(),
          expected: uiPaths.proposedAddresses.status({ crn }),
        },
        {
          name: 'returns undefined when address + type + status valid',
          data: validUpToStatusNotPassed(),
          expected: undefined,
        },
      ])('$name', ({ data, expected }) => {
        expect(validateUpToStatus(req, data)).toBe(expected)
      })

      it.each([
        ['PASSED', 'verificationReasonPassed', 'Enter reason address is suitable'],
        ['FAILED', 'verificationReasonFailed', 'Enter reason address is not suitable'],
      ] as const)('flashes errors when status is %s and reason missing', (verificationStatus, field, error) => {
        const validateAndFlashErrorsSpy = jest.spyOn(validationUtils, 'validateAndFlashErrors')

        validateUpToStatus(req, { ...validUpToType(), verificationStatus }, { requireReason: true })

        expect(validateAndFlashErrorsSpy).toHaveBeenCalledWith(req, expect.objectContaining({ [field]: error }))
      })

      it('does not require a reason for existing addresses saved without one', () => {
        expect(validateUpToStatus(req, { ...validUpToType(), verificationStatus: 'PASSED' })).toBeUndefined()
      })

      it('flashes errors when verification status missing', () => {
        const validateAndFlashErrorsSpy = jest.spyOn(validationUtils, 'validateAndFlashErrors')
        validateUpToStatus(req, validUpToType())

        expect(validateAndFlashErrorsSpy).toHaveBeenCalledWith(
          req,
          expect.objectContaining({
            verificationStatus: 'Select a status',
          }),
        )
      })
    })

    describe('validateUpToNextAccommodation', () => {
      it.each([
        {
          name: 'redirects to case details when there is no session data',
          data: undefined,
          expected: uiPaths.cases.show({ crn }),
        },
        {
          name: 'redirects to details when address invalid',
          data: { address: { ...validAddress, postcode: '' } } as ProposedAddressFormData,
          expected: uiPaths.proposedAddresses.details({ crn }),
        },
        {
          name: 'redirects to type when type invalid',
          data: validUpToAddress(),
          expected: uiPaths.proposedAddresses.type({ crn }),
        },
        {
          name: 'redirects to status when status invalid',
          data: validUpToType(),
          expected: uiPaths.proposedAddresses.status({ crn }),
        },
        {
          name: 'redirects to next accommodation when status PASSED but next accommodation missing',
          data: validUpToStatusPassed(),
          expected: uiPaths.proposedAddresses.nextAccommodation({ crn }),
        },
        {
          name: 'returns undefined when status NOT_CHECKED_YET',
          data: validUpToStatusNotPassed(),
          expected: undefined,
        },
        {
          name: 'returns undefined when status PASSED and next accommodation provided',
          data: { ...validUpToStatusPassed(), nextAccommodationStatus: 'YES' } as ProposedAddressFormData,
          expected: undefined,
        },
      ])('$name', ({ data, expected }) => {
        expect(validateUpToNextAccommodation(req, data)).toBe(expected)
      })

      it('flashes errors when status is PASSED but next accommodation status missing', () => {
        const validateAndFlashErrorsSpy = jest.spyOn(validationUtils, 'validateAndFlashErrors')

        validateUpToNextAccommodation(req, { ...validUpToStatusPassed(), nextAccommodationStatus: undefined })

        expect(validateAndFlashErrorsSpy).toHaveBeenCalledWith(
          req,
          expect.objectContaining({
            nextAccommodationStatus: 'Select whether address is confirmed',
          }),
        )
      })
    })
  })

  describe('proposedAddressFormDataToRequestBody', () => {
    it.each([
      ['YES', 'YES'],
      ['TO_BE_DECIDED', 'TO_BE_DECIDED'],
      ['TO_BE_DECIDED', undefined],
    ] as const)(
      'returns a request body with nextAccommodationStatus set to %s when form value is %s',
      (expected, formValue) => {
        const proposedAddressFormData = proposedAddressFormFactory.build({
          nextAccommodationStatus: formValue,
        })

        const requestBody = formDataToRequestBody(proposedAddressFormData)

        expect(requestBody).toEqual({
          address: proposedAddressFormData.address,
          accommodationTypeCode: proposedAddressFormData.accommodationTypeCode,
          verificationStatus: proposedAddressFormData.verificationStatus,
          verificationReason: proposedAddressFormData.verificationReason ?? null,
          nextAccommodationStatus: expected,
        })
      },
    )
  })

  describe('lookupResultsItems', () => {
    it('returns radio buttons for the lookup results', () => {
      const lookupResults = addressFactory.buildList(2)

      expect(lookupResultsItems(lookupResults)).toEqual([
        {
          value: lookupResults[0].uprn,
          text: formatAddress(lookupResults[0]),
          checked: false,
        },
        {
          value: lookupResults[1].uprn,
          text: formatAddress(lookupResults[1]),
          checked: false,
        },
      ])
    })

    it('marks the selected UPRN as checked', () => {
      const lookupResults = addressFactory.buildList(2)
      const selectedUprn = lookupResults[1].uprn

      expect(lookupResultsItems(lookupResults, selectedUprn)).toEqual([
        {
          value: lookupResults[0].uprn,
          text: formatAddress(lookupResults[0]),
          checked: false,
        },
        {
          value: lookupResults[1].uprn,
          text: formatAddress(lookupResults[1]),
          checked: true,
        },
      ])
    })
  })

  describe('addressDetailRows', () => {
    const baseProposedAddress = proposedAccommodationFactory.build({
      id: 'address-id',
      crn: 'X651925',
      verificationStatus: 'NOT_CHECKED_YET' as const,
      nextAccommodationStatus: undefined,
      accommodationType: {
        code: 'A444',
        description: 'Other accommodation type',
      },
      address: addressFactory.minimal().build({
        buildingNumber: '1',
        thoroughfareName: 'Street',
        postTown: 'Town',
        postcode: 'P0 5TC',
      }),
    })

    it.each([
      {
        title: 'that failed checks',
        params: { verificationStatus: 'FAILED' as const, verificationReason: 'Not suitable' },
      },
      { title: 'that has not been checked', params: { verificationStatus: 'NOT_CHECKED_YET' as const } },
      {
        title: 'that passed checks',
        params: {
          verificationStatus: 'PASSED' as const,
          verificationReason: 'Suitable',
          nextAccommodationStatus: 'TO_BE_DECIDED' as const,
        },
      },
      {
        title: 'that is confirmed',
        params: {
          verificationStatus: 'PASSED' as const,
          verificationReason: 'Suitable',
          nextAccommodationStatus: 'YES' as const,
        },
      },
    ])(
      'returns the correct rows for an address $title',
      ({ params }: { params: Partial<ProposedAccommodationDto> }) => {
        const proposedAddress = proposedAccommodationFactory.build({
          ...baseProposedAddress,
          ...params,
        })

        expect(addressDetailRows(proposedAddress)).toMatchSnapshot()
      },
    )

    it('returns a change link to the address lookup if the address has a UPRN', () => {
      const proposedAddress = proposedAccommodationFactory.build({
        ...baseProposedAddress,
        address: { ...baseProposedAddress.address, uprn: 'some-uprn' },
      })
      const detailRows = addressDetailRows(proposedAddress)

      expect(detailRows[1]?.actions.items[0].href).toBe(
        uiPaths.proposedAddresses.edit({
          crn: baseProposedAddress.crn,
          id: proposedAddress.id,
          page: 'lookup',
        }),
      )
    })
  })

  describe('nextActionButton', () => {
    const proposedAddress = proposedAccommodationFactory.build({
      crn,
      verificationStatus: 'NOT_CHECKED_YET',
      nextAccommodationStatus: undefined,
    })
    const { id } = proposedAddress

    it('returns a button to add checks', () => {
      expect(nextActionButton(proposedAddress)).toEqual({
        text: 'Add checks',
        href: uiPaths.proposedAddresses.edit({ crn, id, page: 'status' }),
      })
    })

    it('returns a button to confirm as next address when checks have passed', () => {
      const checksPassedAddress = proposedAccommodationFactory.build({
        ...proposedAddress,
        verificationStatus: 'PASSED',
      })

      expect(nextActionButton(checksPassedAddress)).toEqual({
        text: 'Confirm as next address',
        href: uiPaths.proposedAddresses.edit({ crn, id, page: 'nextAccommodation' }),
      })
    })

    it('returns a button to set as current address if the address is confirmed', () => {
      const checksPassedAddress = proposedAccommodationFactory.build({
        ...proposedAddress,
        verificationStatus: 'PASSED',
        nextAccommodationStatus: 'YES',
      })

      expect(nextActionButton(checksPassedAddress)).toEqual({
        text: 'Set as current address',
        href: uiPaths.proposedAddresses.arrival({ crn, id }),
      })
    })

    it('returns nothing when the proposed address has failed checks', () => {
      const noButtonAddress = proposedAccommodationFactory.build({ ...proposedAddress, verificationStatus: 'FAILED' })

      expect(nextActionButton(noButtonAddress)).toBeUndefined()
    })
  })

  describe('addressTimelineEntry', () => {
    const authorDetails = assignedUserFactory.build({
      forename: 'Florence',
      surname: 'Collins',
    })

    it('returns a timeline entry for a note', () => {
      const auditRecord = auditRecordFactory.note('Some note\nline 2').build({
        commitDate: '2025-07-18T17:53:24.426Z',
        authorDetails: assignedUserFactory.build({
          forename: 'Candace',
          surname: 'Schumm',
        }),
      })

      expect(addressTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for an address created record', () => {
      const proposedAddress = proposedAccommodationFactory.build({
        address: addressFactory.minimal().build({
          buildingNumber: '1',
          thoroughfareName: 'Street',
          postTown: 'Town',
          postcode: 'P0 5TC',
        }),
        accommodationType: {
          code: 'A444',
          description: 'Other accommodation type',
        },
        verificationStatus: 'PASSED',
        nextAccommodationStatus: 'YES',
        createdBy: 'Florence Collins',
        createdAt: '2026-03-06T21:37:21.666Z',
      })
      const auditRecord = auditRecordFactory.proposedAddressCreated(proposedAddress).build({
        authorDetails,
      })

      expect(addressTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for an address checks changed record', () => {
      const auditRecord = auditRecordFactory
        .proposedAddressUpdated([
          {
            field: 'verificationStatus',
            value: 'PASSED',
          },
        ])
        .build({
          authorDetails,
          commitDate: '2025-06-15T07:15:13.764Z',
        })

      expect(addressTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for a status reason changed record', () => {
      const auditRecord = auditRecordFactory
        .proposedAddressUpdated([
          {
            field: 'verificationReason',
            value: 'Suitable',
          },
        ])
        .build({
          authorDetails,
          commitDate: '2025-06-15T07:15:13.764Z',
        })

      expect(addressTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for an address checks and status reason changed record', () => {
      const auditRecord = auditRecordFactory
        .proposedAddressUpdated([
          {
            field: 'verificationStatus',
            value: 'FAILED',
          },
          {
            field: 'verificationReason',
            value: 'Not suitable',
          },
        ])
        .build({
          authorDetails,
          commitDate: '2025-06-15T07:15:13.764Z',
        })

      expect(addressTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for a confirmed next address record', () => {
      const auditRecord = auditRecordFactory
        .proposedAddressUpdated([
          {
            field: 'nextAccommodationStatus',
            value: 'YES',
          },
        ])
        .build({
          authorDetails,
          commitDate: '2025-06-15T07:15:13.764Z',
        })

      expect(addressTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for a living arrangement changed record', () => {
      const auditRecord = auditRecordFactory
        .proposedAddressUpdated([
          {
            field: 'accommodationTypeDescription',
            value: 'Other accommodation type',
          },
        ])
        .build({
          authorDetails,
          commitDate: '2025-06-15T07:15:13.764Z',
        })

      expect(addressTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('returns a timeline entry for an address changed record', () => {
      const auditRecord = auditRecordFactory
        .proposedAddressUpdated([
          { field: 'buildingNumber', value: '1' },
          { field: 'thoroughfareName', value: 'Street' },
          { field: 'postTown', value: 'Town' },
          { field: 'postcode', value: 'P0 5TC' },
        ])
        .build({
          authorDetails,
          commitDate: '2025-06-15T07:15:13.764Z',
        })

      expect(addressTimelineEntry(auditRecord)).toMatchSnapshot()
    })

    it('ignores previous address values when the current record has no address changes', () => {
      const auditRecord = auditRecordFactory
        .proposedAddressUpdated([{ field: 'verificationStatus', value: 'PASSED' }])
        .build({
          authorDetails,
          commitDate: '2025-06-15T07:15:13.764Z',
        })
      const previousFieldValues = {
        buildingNumber: '1',
        thoroughfareName: 'Street',
        postTown: 'Town',
        postcode: 'P0 5TC',
      }

      const { html } = addressTimelineEntry(auditRecord, previousFieldValues)

      expect(html).not.toContain('Street')
      expect(html).not.toContain('Changed to')
    })
  })

  describe('addressTimeline', () => {
    it('builds each entry with previous field values carried forward', () => {
      const proposedAddress = proposedAccommodationFactory.build({
        address: addressFactory.minimal().build({
          buildingNumber: '1',
          thoroughfareName: 'Street',
          postTown: 'Town',
          postcode: 'P0 5TC',
        }),
        accommodationType: {
          code: 'A444',
          description: 'Other accommodation type',
        },
        verificationStatus: 'NOT_CHECKED_YET',
        nextAccommodationStatus: undefined,
        createdBy: 'Kay Towne',
        createdAt: '2026-03-06T21:37:21.666Z',
      })
      const createdRecord = auditRecordFactory.proposedAddressCreated(proposedAddress).build({
        authorDetails: assignedUserFactory.build({
          forename: 'Kay',
          surname: 'Towne',
        }),
      })
      const postcodeChangedRecord = auditRecordFactory
        .proposedAddressUpdated([{ field: 'postcode', value: 'N3 5TC' }])
        .build({
          authorDetails: assignedUserFactory.build({
            forename: 'Florence',
            surname: 'Collins',
          }),
          commitDate: '2026-04-01T09:00:00.000Z',
        })

      expect(addressTimeline([postcodeChangedRecord, createdRecord])).toMatchSnapshot()
    })

    it('adds an entry for an update that only changes the reason', () => {
      const createdRecord = auditRecordFactory.proposedAddressCreated().build()
      const reasonChangedRecord = auditRecordFactory
        .proposedAddressUpdated([{ field: 'verificationReason', value: 'Suitable' }])
        .build()

      expect(addressTimeline([reasonChangedRecord, createdRecord])).toHaveLength(2)
    })

    it('does not add an entry for an update that only clears the reason', () => {
      const createdRecord = auditRecordFactory.proposedAddressCreated().build()
      const reasonClearedRecord = auditRecordFactory
        .proposedAddressUpdated([{ field: 'verificationReason', value: null }])
        .build()

      expect(addressTimeline([reasonClearedRecord, createdRecord])).toHaveLength(1)
    })
  })
})
