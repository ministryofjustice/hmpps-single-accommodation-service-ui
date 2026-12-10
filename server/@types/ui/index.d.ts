import {
  AccommodationAddressDetails,
  EligibilityV2Dto,
  ProposedAccommodationDetailCommand,
  ProposedAccommodationDto,
  UpstreamFailureDto,
} from '@sas/api'
import { SummaryListRow, TextOrHtmlContent } from '@govuk/ui'
import { Request } from 'express'

export interface ErrorSummary {
  text: string
  href: string
}

export interface ErrorMessage {
  text: string
}

export interface ErrorMessages {
  [key: string]: ErrorMessage
}

export type ProposedAddressFormPage = 'lookup' | 'details' | 'type' | 'status' | 'nextAccommodation'

export type ProposedAddressFormData = Partial<ProposedAccommodationDetailCommand> & {
  redirect?: string
  id?: string
  nameOrNumber?: string
  postcode?: string
  lookupResults?: AccommodationAddressDetails[] | null
  nameOrNumberMatched?: boolean
}

export type ProposedAddressDisplayStatus = 'CONFIRMED' | ProposedAccommodationDto['verificationStatus']

export type EligibilityService = Uppercase<Exclude<keyof EligibilityV2Dto, 'crn'>>

export interface StatusTag {
  text: string
  colour?: string
}

export interface StatusCell {
  status: StatusTag
  dateText?: string
  dateDescription?: string
  details?: Array<TextOrHtmlContent>
}

export interface StatusCard {
  heading: string
  inactive?: boolean
  blocked?: boolean
  hint?: string
  details?: SummaryListRow[]
  content?: TextOrHtmlContent[]
  status?: StatusTag
  links?: Link[]
  inline?: boolean
}

export type Link = {
  text: string
  href: string
  external?: boolean
}

export type PublicProtectionFormData = {
  seriousRisk?: string
  controlMeasures?: string
  higherSupervision?: string
}

export type MultiPageFormData = {
  proposedAddress?: Record<string, ProposedAddressFormData>
  publicProtectionChecker?: Record<string, PublicProtectionFormData>
}

export type GetCasesApiQuery = {
  searchTerm?: string
  riskLevel?: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH'
  teamCode?: string
  assignedToUsername?: string
  peopleType?: 'NFA_RISK' | 'HOUSED'
}

export type GetCasesFormQuery = {
  searchTerm?: string
  riskLevel?: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH'
  assignedTo?: string
  peopleType?: 'NFA_RISK' | 'HOUSED'
}

export type GetProposedAddressesQuery = {
  excludeVerificationFailed?: boolean
  confirmedOnly?: boolean
}

export interface IndexRequest extends Request {
  query: GetCasesFormQuery
}

export type DividerItem = {
  divider: string
}

export type RadioItem = {
  text?: string
  html?: string
  value: string
  checked?: boolean
  conditional?: {
    html: string
  }
}

export type CheckableItem = {
  text?: string
  html?: string
  value?: string
  checked?: boolean
  behaviour?: string
  divider?: string
  hint?: { text?: string; html?: string }
}

export interface SelectOption {
  text: string
  value: string
  selected?: boolean
}

export type DateFieldValues<K extends string> = { [P in `${K}-${'year' | 'month' | 'day'}`]?: string }

export type DateFieldParts = {
  day?: string
  month?: string
  year?: string
}

export type ApiResponse = {
  data?: unknown
  upstreamFailures?: UpstreamFailureDto[]
}

export type AuditFieldValues = Record<string, string>

export type TimelineValue = { label?: string; value: TextOrHtmlContent }
