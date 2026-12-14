import { expect, Locator, Page } from '@playwright/test'

type DtrReferralHistoryDetails = {
  referredBy: string
  status: string
  submissionDate: string
  localAuthority: string
  reason?: string
}

export default class CaseDetailsPage {
  constructor(private readonly page: Page) {}

  private serviceCard(heading: string) {
    return this.page.locator('article.sas-card').filter({
      has: this.page.getByRole('heading', {
        name: heading,
        level: 3,
      }),
    })
  }

  dtrCard() {
    return this.serviceCard('Duty to Refer (DTR)')
  }

  async expectDtrStatus(status: string) {
    await expect(this.dtrCard()).toBeVisible()
    await expect(this.dtrCard().locator('.govuk-tag')).toHaveText(status)
  }

  async clickAddDtrReferralDetails() {
    await this.dtrCard()
      .getByRole('link', {
        name: 'Add referral details',
      })
      .click()
  }

  async expectDtrViewReferralLink() {
    await expect(
      this.dtrCard().getByRole('link', {
        name: 'View referral',
      }),
    ).toBeVisible()
  }

  async clickViewDtrReferral() {
    await this.dtrCard()
      .getByRole('link', {
        name: 'View referral',
      })
      .click()
  }

  crsCard() {
    return this.serviceCard('Commissioned Rehabilitative Services (CRS)')
  }

  async expectCrsStatus(status: string) {
    await expect(this.crsCard()).toBeVisible()
    await expect(this.crsCard().locator('.govuk-tag')).toHaveText(status)
  }

  async expectStartCrsReferralLink(crsUrl: string) {
    const startReferralLink = this.crsCard().getByRole('link', {
      name: 'Start referral',
    })

    await expect(startReferralLink).toBeVisible()
    await expect(startReferralLink).toHaveAttribute('href', crsUrl)
  }

  async clickStartCrsReferral() {
    await this.crsCard()
      .getByRole('link', {
        name: 'Start referral',
      })
      .click()
  }

  cas1Card() {
    return this.serviceCard('Approved Premises (CAS1)')
  }

  cas2Card() {
    return this.serviceCard('Short-term accommodation (CAS2)')
  }

  async expectCas2Status(status: string) {
    await this.expectCardStatus(this.cas2Card(), status)
  }

  async expectSubmissionInfo(card: Locator) {
    await expect(card).toContainText(/Submitted|Application started|Started by/)

    await expect(card).toContainText(/Submitted by|Started by/)
    await expect(card).toContainText(/\d{1,2} \w+ \d{4}/)
  }

  async expectDeclineReason(reason: string) {
    await this.expectCardDeclineReason(this.cas2Card(), reason)
  }

  private async expectCardDeclineReason(card: Locator, reason: string, label = 'Reason') {
    await expect(card).toContainText(label)
    await expect(card).toContainText(reason)
  }

  async expectArrivalInformation() {
    await expect(this.cas2Card()).toContainText('Marked as arrived by')
  }

  async expectCas1ArrivalInformation() {
    await expect(this.cas1Card()).toContainText('Arrival date')
    await expect(this.cas1Card()).toContainText('Expected departure')
  }

  async expectCas3ArrivalInformation() {
    await expect(this.cas3Card()).toContainText('Arrival date')
    await expect(this.cas3Card()).toContainText('Expected departure date')
    await expect(this.cas3Card()).toContainText('Referral submitted by')
  }

  async expectCas3CancellationReason(reason: string) {
    await expect(this.cas3Card()).toContainText(reason)
    await expect(this.cas3Card()).toContainText('Booking dates')
    await expect(this.cas3Card()).toContainText('Referral submitted by')
  }

  async expectCas3BookingInformation() {
    await expect(this.cas3Card()).toContainText('Address')
    await expect(this.cas3Card()).toContainText('Booking dates')
    await expect(this.cas3Card()).toContainText('Referral submitted by')
  }

  async clickCas2Link(action: string) {
    await this.cas2Card().getByRole('link', { name: action }).click()
  }

  async expectCas2Hint(hintText: string) {
    await expect(this.cas2Card().locator('.sas-card__hint')).toHaveText(hintText)
  }

  cas2Action() {
    return this.page.waitForEvent('popup')
  }

  private async expectCas2Popup(url: RegExp) {
    const cas2Page = await this.page.waitForEvent('popup')
    await expect(cas2Page).toHaveURL(url)
    return cas2Page
  }

  async expectCas2Redirect() {
    const cas2Page = await this.expectCas2Popup(/\/new-cohorts\/applications\/people\/find-by-crn(\?.*)?$/)
    await expect(cas2Page.getByRole('heading', { name: /^Confirm .+'s details for CAS2 application$/ })).toBeVisible()
  }

  async expectCas2Application() {
    await this.expectCas2Popup(/\/applications\/[0-9a-f-]+(\/overview)?$/)
  }

  cas3Card() {
    return this.serviceCard('Transitional accommodation (CAS3)')
  }

  private async expectCardStatus(card: Locator, status: string) {
    await expect(card).toBeVisible()
    await expect(card.locator('.govuk-tag')).toHaveText(status)
  }

  private async clickCardLink(card: Locator, action: string) {
    await card.getByRole('link', { name: action }).click()
  }

  private async expectIneligibleInformation(card: Locator, reason: string) {
    await expect(card).toContainText(reason)
  }

  private async expectCasPopup(url: RegExp) {
    const newWindow = await this.page.waitForEvent('popup')
    await expect(newWindow).toHaveURL(url)
    return newWindow
  }

  async expectHintText(cardLocator: Locator, hintText: string) {
    await expect(cardLocator.locator('.sas-card__hint')).toHaveText(hintText)
  }

  async expectCas1ExpectedArrivalInformation() {
    await expect(this.cas1Card()).toContainText('Expected arrival')
    await expect(this.cas1Card()).toContainText('Duration')
    await expect(this.cas1Card()).toContainText('Request submitted by')
  }

  async expectCas1NotArrivedInformation() {
    await expect(this.cas1Card()).toContainText('Expected arrival')
    await expect(this.cas1Card()).toContainText('Request submitted by')
    await expect(this.cas1Card()).toContainText('Application expires')
  }

  async expectCas1PlacementRequestSubmittedInformation() {
    await expect(this.cas1Card()).toContainText('Request submitted')
    await expect(this.cas1Card()).toContainText('Request submitted by')
    await expect(this.cas1Card()).toContainText('Application expires')
  }

  async clickCas1Link(action: string) {
    await this.clickCardLink(this.cas1Card(), action)
  }

  async clickCas3Link(action: string) {
    await this.clickCardLink(this.cas3Card(), action)
  }

  async expectCas1Status(status: string) {
    await this.expectCardStatus(this.cas1Card(), status)
  }

  async expectCas3Status(status: string) {
    await this.expectCardStatus(this.cas3Card(), status)
  }

  async expectCas1SubmissionInfo() {
    await this.expectSubmissionInfo(this.cas1Card())
  }

  async expectCas2SubmissionInfo() {
    await this.expectSubmissionInfo(this.cas2Card())
  }

  async expectCas3SubmissionInfo() {
    await this.expectSubmissionInfo(this.cas3Card())
  }

  async expectCas1DeclineReason(reason: string, label = 'Decision') {
    await this.expectCardDeclineReason(this.cas1Card(), reason, label)
  }

  async expectCas2DeclineReason(reason: string) {
    await this.expectCardDeclineReason(this.cas2Card(), reason)
  }

  async expectCas3DeclineReason(reason: string) {
    await this.expectCardDeclineReason(this.cas3Card(), reason, 'Rejection reason')
  }

  async expectCas3IneligibleInformation(reason: string) {
    await this.expectIneligibleInformation(this.cas3Card(), reason)
  }

  async expectCas3OfferInformation() {
    await expect(this.cas3Card()).toContainText('Bedspace details are sent by email')
    await expect(this.cas3Card()).toContainText('Provisional offer sent')
    await expect(this.cas3Card()).toContainText('Referral submitted by')
  }

  async expectCas1Redirect() {
    const cas1Page = await this.expectCasPopup(/\/applications\/start$/)
    await expect(cas1Page.getByRole('heading', { name: 'Apply for an Approved Premises (AP) placement' })).toBeVisible()
  }

  async expectExistingApplication() {
    await this.expectCasPopup(/\/applications(\/|$)/)
  }

  async expectExistingReferral() {
    await this.expectCasPopup(/\/referrals(\/|$)/)
  }

  async expectCas3Redirect() {
    const cas3Page = await this.expectCasPopup(/\/referrals\/start$/)
    await expect(cas3Page.getByRole('heading', { name: 'Make a referral for CAS3' })).toBeVisible()
  }

  proposedAddressesSection() {
    return this.page.locator('section').filter({
      has: this.page.getByRole('heading', {
        name: 'Proposed addresses',
        level: 2,
      }),
    })
  }

  proposedAddressCard(address: string) {
    return this.proposedAddressesSection()
      .locator('article.sas-card')
      .filter({
        has: this.page.getByRole('heading', {
          name: address,
          level: 3,
        }),
      })
      .last()
  }

  currentAccommodationCard() {
    return this.page.locator('.sas-card').filter({
      has: this.page.getByRole('heading', {
        name: 'Current accommodation',
        level: 3,
      }),
    })
  }

  private referralHistoryTable() {
    return this.page.getByRole('table').filter({
      has: this.page.getByRole('columnheader', {
        name: 'Referral type',
      }),
    })
  }

  private dtrReferralHistoryRow(submissionDate: string, localAuthority: string) {
    return this.referralHistoryTable()
      .getByRole('row')
      .filter({
        has: this.page.getByRole('rowheader', {
          name: 'Duty to refer',
          exact: true,
        }),
      })
      .filter({
        hasText: `Submitted on ${submissionDate}`,
      })
      .filter({
        hasText: `Local authority: ${localAuthority}`,
      })
      .first()
  }

  async expectProposedAddressesEmptyState() {
    await expect(this.proposedAddressesSection()).toBeVisible()

    await expect(
      this.proposedAddressesSection().getByRole('heading', {
        name: 'Proposed addresses',
        level: 2,
      }),
    ).toBeVisible()

    await expect(
      this.proposedAddressesSection().getByRole('link', {
        name: 'Add a proposed address',
      }),
    ).toBeVisible()

    await expect(this.proposedAddressesSection().getByText('No proposed addresses have been added.')).toBeVisible()
  }

  async clickAddProposedAddress() {
    await this.proposedAddressesSection()
      .getByRole('link', {
        name: 'Add a proposed address',
      })
      .click()
  }

  async expectProposedAddressStatus(address: string, status: string) {
    const addressCard = this.proposedAddressCard(address)

    await expect(addressCard).toBeVisible()
    await expect(addressCard.locator('.govuk-tag')).toHaveText(status)
  }

  async expectProposedAddressViewDetailsLink(address: string) {
    await expect(
      this.proposedAddressCard(address).getByRole('link', {
        name: 'View details',
      }),
    ).toBeVisible()
  }

  async setProposedAddressAsCurrent(address: string) {
    await this.proposedAddressCard(address)
      .getByRole('link', {
        name: 'Set as current address',
      })
      .click()
  }

  async expectCurrentAccommodation(addressLine: string, townOrCity: string, postcode: string, status: string) {
    const currentAccommodationCard = this.currentAccommodationCard()
    const address = currentAccommodationCard.locator('.govuk-hint')

    await expect(currentAccommodationCard).toBeVisible()
    await expect(currentAccommodationCard.locator('.govuk-tag')).toHaveText(status)

    await expect(address).toContainText(addressLine)
    await expect(address).toContainText(townOrCity)
    await expect(address).toContainText(postcode)
  }

  async expectDtrReferralInHistory({
    referredBy,
    status,
    submissionDate,
    localAuthority,
    reason,
  }: DtrReferralHistoryDetails) {
    const referralRow = this.dtrReferralHistoryRow(submissionDate, localAuthority)

    await expect(referralRow).toBeVisible()

    await expect(
      referralRow.getByRole('rowheader', {
        name: 'Duty to refer',
        exact: true,
      }),
    ).toBeVisible()

    await expect(referralRow).toContainText(referredBy)

    await expect(referralRow.locator('.govuk-tag')).toHaveText(status)

    await expect(
      referralRow.getByText(`Submitted on ${submissionDate}`, {
        exact: true,
      }),
    ).toBeVisible()

    await expect(
      referralRow.getByText(`Local authority: ${localAuthority}`, {
        exact: true,
      }),
    ).toBeVisible()

    if (reason) {
      await expect(
        referralRow.getByText(`Reason: ${reason}`, {
          exact: true,
        }),
      ).toBeVisible()
    }

    await expect(
      referralRow.getByRole('link', {
        name: 'View referral',
      }),
    ).toBeVisible()
  }
}
