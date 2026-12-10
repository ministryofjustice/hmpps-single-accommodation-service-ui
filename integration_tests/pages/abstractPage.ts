import { expect, type Locator, type Page } from '@playwright/test'
import { StatusCard, StatusCell, StatusTag } from '@sas/ui'
import { HtmlContent, TimelineEntry } from '@govuk/ui'
import { formatDate } from '../../server/utils/dates'
import { errorDateParts } from '../../server/utils/validation'
import config from '../../server/config'

export default class AbstractPage {
  readonly page: Page

  header: Locator

  /** user name that appear in header */
  readonly usersName: Locator

  /** link to sign out */
  readonly signoutLink: Locator

  /** button to open the account/user menu */
  readonly userMenuToggle: Locator

  protected constructor(page: Page) {
    this.page = page
    this.usersName = page.getByTestId('header-user-name')
    this.signoutLink = page.getByText('Sign out')
  }

  static async verifyOnPage<T extends AbstractPage>(
    this: new (page: Page, ...args: unknown[]) => T,
    page: Page,
    ...args: unknown[]
  ): Promise<T> {
    const abstractPage = new this(page, ...args)
    await expect(abstractPage.header).toBeVisible()
    await abstractPage.shouldShowPhaseBanner()
    await abstractPage.shouldShowReportBanner()
    return abstractPage
  }

  async signOut() {
    await this.signoutLink.first().click()
  }

  async clickButton(buttonText: string) {
    await this.page.getByRole('button', { name: buttonText }).click()
  }

  async shouldShowLink(text: string | RegExp, href: string, role: 'link' | 'button' = 'link') {
    await expect(this.page.getByRole(role, { name: text })).toHaveAttribute('href', href)
  }

  async clickLink(text: string | RegExp, container?: Locator): Promise<void> {
    await (container || this.page).getByRole('link', { name: text }).click()
  }

  async shouldNotShowLink(text: string | RegExp, role: 'link' | 'button' = 'link'): Promise<void> {
    await expect(this.page.getByRole(role, { name: text })).toHaveCount(0)
  }

  async clickChangeLink(key: string) {
    await this.page
      .locator('.govuk-summary-list__row', {
        has: this.page.locator('.govuk-summary-list__key').getByText(key, { exact: true }),
      })
      .getByRole('link', { name: 'Change' })
      .click()
  }

  async completeInputByLabel(label: string, value: string) {
    await this.page.getByRole('textbox', { name: label }).fill(value ?? '')
  }

  async completeDateInputByLabel(label: string, value: string) {
    const [year, month, day] = value.split('T')[0].split('-')
    const fieldset = this.page.getByRole('group', { name: label })
    await fieldset.getByLabel('Day').fill(day)
    await fieldset.getByLabel('Month').fill(month)
    await fieldset.getByLabel('Year').fill(year)
  }

  async clearDateInputByLabel(label: string) {
    const fieldset = this.page.getByRole('group', { name: label })
    await fieldset.getByLabel('Day').fill('')
    await fieldset.getByLabel('Month').fill('')
    await fieldset.getByLabel('Year').fill('')
  }

  async verifyDateInputByLabel(label: string, value: string) {
    const [year, month, day] = value.split('T')[0].split('-')
    const fieldset = this.page.getByRole('group', { name: label })
    await expect(fieldset.getByLabel('Day')).toHaveValue(day)
    await expect(fieldset.getByLabel('Month')).toHaveValue(month)
    await expect(fieldset.getByLabel('Year')).toHaveValue(year)
  }

  async selectAutocompleteByLabel(label: string, value: string) {
    const input = this.page.getByRole('combobox', { name: label })
    await input.fill(value)
    await this.page.getByRole('option', { name: value, exact: true }).click()
  }

  async selectRadioByLabel(label: string) {
    await this.page.getByRole('radio', { name: label, exact: true }).check()
  }

  async selectCheckboxByLabel(label: string) {
    await this.page.getByRole('checkbox', { name: label, exact: true }).check()
  }

  async selectOptionByLabel(label: string, value: string) {
    await this.page.getByRole('combobox', { name: label }).selectOption(value)
  }

  async clearInputByLabel(label: string) {
    await this.completeInputByLabel(label, '')
  }

  async shouldShowTableHeaders(headers: string[], locator?: Locator) {
    for await (const header of headers) {
      await expect((locator || this.page).getByRole('columnheader', { name: header })).toBeVisible()
    }
  }

  async shouldShowSummaryItem(key: string, value: string | string[], container?: Locator) {
    const summaryItem = (container || this.page)
      .locator('.govuk-summary-list__row', {
        has: this.page.locator('.govuk-summary-list__key').getByText(key, { exact: true }),
      })
      .locator('.govuk-summary-list__value')

    const values = (Array.isArray(value) ? value : [value]).filter(Boolean)
    for await (const item of values) {
      await expect(summaryItem).toContainText(item)
    }
  }

  getCard(title: string) {
    return this.page.locator('.sas-card', {
      has: this.page.getByRole('heading', { name: title }),
    })
  }

  getSummaryCard(title: string) {
    return this.page.locator('.govuk-summary-card', {
      has: this.page.getByRole('heading', { name: title }),
    })
  }

  async shouldShowBreadcrumb(url: string, text: string) {
    await expect(this.page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link')).toHaveAttribute(
      'href',
      url,
    )
    await expect(this.page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link')).toHaveText(text)
  }

  async shouldShowSelectedNavigationLink(url: string, text: string) {
    await expect(this.page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: text })).toHaveAttribute(
      'href',
      url,
    )
    await expect(this.page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: text })).toHaveText(text)
    await expect(this.page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: text })).toHaveAttribute(
      'aria-current',
      'true',
    )
  }

  async shouldShowCard(title: string, cardData: StatusCard) {
    const card = this.getCard(title)

    if (cardData.inactive) {
      await expect(card).toHaveClass(/sas-card--inactive/)
    }

    if (cardData.status) {
      const tag = card.locator('.govuk-tag', { hasText: cardData.status.text })
      await expect(tag).toBeVisible()

      if (cardData.status.colour) {
        await expect(tag).toHaveClass(`govuk-tag govuk-tag--${cardData.status.colour} govuk-tag--no-wrap`)
      }
    }

    if (cardData.hint) {
      await expect(card).toContainText(cardData.hint)
    }

    for await (const detail of cardData.details || []) {
      const value = detail.value.text || (detail.value.html && (await this.htmlToText(detail.value.html)))
      await this.shouldShowSummaryItem(detail.key.text, value, card)
    }

    for await (const link of cardData.links || []) {
      await expect(card.getByRole('link', { name: link.text })).toHaveAttribute('href', link.href)
    }
  }

  async shouldShowStatusTag(statusTag: StatusTag, container?: Locator) {
    const tag = (container || this.page).locator('.govuk-tag', { hasText: statusTag.text })
    await expect(tag).toBeVisible()

    if (statusTag.colour) {
      await expect(tag).toContainClass(`govuk-tag--${statusTag.colour}`)
    }
  }

  async shouldShowStatusCell(statusCell: StatusCell, container?: Locator) {
    await this.shouldShowStatusTag(statusCell.status, container)

    if (statusCell.dateText) {
      const date = (container || this.page).locator('span.govuk-hint').first()
      await expect(date).toContainText(statusCell.dateText)
    }
    if (statusCell.dateDescription) {
      const date = (container || this.page).locator('span.govuk-hint').nth(1)
      await expect(date).toContainText(statusCell.dateDescription)
    }

    if (statusCell.details) {
      for await (const detail of statusCell.details) {
        if (detail.text) {
          await expect((container || this.page).locator('p', { hasText: detail.text })).toBeVisible()
        } else if (detail.html) {
          await this.shouldShowDetails(detail as HtmlContent, 'Reason details', container)
        }
      }
    }
  }

  async shouldShowDetails(detail: HtmlContent, summaryText: string, container?: Locator) {
    const text = await this.htmlToText(detail.html)

    await (container || this.page).getByText(summaryText).click()
    await expect((container || this.page).locator('details', { hasText: text })).toBeVisible()
  }

  async shouldShowErrorMessagesForFields(errorMessages: Record<string, string>, dateFields: string[] = []) {
    await expect(this.page.getByText('There is a problem')).toBeVisible()

    const errorSummary = this.page.locator('.govuk-error-summary__body')

    for await (const [field, errorMessage] of Object.entries(errorMessages)) {
      const href = dateFields.includes(field) ? `#${field}-${errorDateParts(errorMessage)[0]}` : `#${field}`
      await expect(errorSummary.getByRole('link', { name: errorMessage })).toHaveAttribute('href', href)
      await expect(this.page.locator(`#${field}-error`)).toContainText(errorMessage)
    }
  }

  async shouldShowGenericErrorMessage(message: string) {
    await expect(this.page.getByText('There is a problem')).toBeVisible()

    await expect(this.page.locator('.govuk-error-summary__body')).toContainText(message)
  }

  async shouldShowBanner(heading: string, body?: string) {
    const alert = this.page.getByRole('alert')

    await expect(alert).toContainText(heading)

    if (body) {
      await expect(alert).toContainText(body)
    }
  }

  async verifyTextInput(label: string, value: string) {
    await expect(this.page.getByRole('textbox', { name: label })).toHaveValue(value)
  }

  async verifyRadioInput(label: string) {
    await expect(this.page.getByRole('radio', { name: label })).toBeChecked()
  }

  async verifySelectInput(label: string, value: string) {
    await expect(this.page.getByRole('combobox', { name: label })).toHaveValue(value)
  }

  async assertEqualHtml(locator: Locator, expected: string) {
    const normalize = (html: string) =>
      this.page.evaluate(h => {
        const doc = new DOMParser().parseFromString(h, 'text/html')
        return doc.body.innerHTML
      }, html)

    expect(await normalize(await locator.innerHTML())).toEqual(await normalize(expected))
  }

  async shouldShowTimelineEntry(entry: TimelineEntry, position = 0) {
    const { label, byline, datetime, html } = entry

    const timelineEntry = this.page.locator('.moj-timeline__item').nth(position)

    await expect(timelineEntry.getByRole('heading', { name: label.text })).toBeVisible()

    if (byline) {
      await expect(timelineEntry.getByText(`by ${byline.text}`)).toBeVisible()
    }
    if (datetime.timestamp) {
      // TODO: This only matches the date portion -- check time also
      await expect(timelineEntry.getByRole('time')).toContainText(formatDate(datetime.timestamp))
    }

    await this.assertEqualHtml(timelineEntry.locator('.moj-timeline__description'), html)
  }

  async shouldShowPhaseBanner() {
    const phaseBanner = this.page.locator('.govuk-phase-banner')
    await expect(phaseBanner).toContainText('Pilot')
    await expect(phaseBanner).toContainText('Help us improve the Accommodation service.')
    await expect(phaseBanner.getByRole('link', { name: 'Complete this survey (opens in new tab)' })).toHaveAttribute(
      'href',
      config.supportLinks.feedbackForm,
    )
  }

  async shouldShowReportBanner() {
    const reportBanner = this.page.locator('.sas-report-banner')
    await expect(reportBanner.getByRole('button', { name: 'Report a problem (opens in Teams)' })).toHaveAttribute(
      'href',
      config.supportLinks.accessRequest,
    )
  }

  async shouldShowPanel(titleText: string, bodyText: string, container?: Locator) {
    await expect((container || this.page).locator('.govuk-panel__title', { hasText: titleText })).toBeVisible()
    await expect((container || this.page).locator('.govuk-panel__body', { hasText: bodyText })).toBeVisible()
  }

  private async htmlToText(html: string): Promise<string> {
    return this.page.evaluate(h => {
      const doc = new DOMParser().parseFromString(h, 'text/html')
      return doc.body.textContent
    }, html)
  }
}
