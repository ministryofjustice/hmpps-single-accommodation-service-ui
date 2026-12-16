import { Page, expect } from '@playwright/test'
import AbstractPage from '../abstractPage'
import { publicProtectionQuestionPages, Question } from '../../../server/utils/publicProtectionCheck'

export default class PublicProtectionQuestionPage extends AbstractPage {
  constructor(page: Page, title: string) {
    super(page)
    this.header = page.locator('h1', { hasText: title })
    this.title = title
  }

  title: string

  async checkExitResponseFlow(personName: string, expectedAnswers: Record<string, string>) {
    // When I submit the form with an 'exit' answer
    await this.clickButton('Continue')
    // Then I am on the check-your-answers page
    await PublicProtectionQuestionPage.verifyOnPage(this.page, 'Check your answers')
    // And I see the answers to the answered questions
    await this.verifyCheckYourAnswers(personName, expectedAnswers)
    // When I click the back link on the check your answers page
    await this.clickLink('Back')
    // Then I am back on the original question page
    await PublicProtectionQuestionPage.verifyOnPage(this.page, this.title)
  }

  async verifyCheckYourAnswers(personName: string, expectedStrings: Record<string, string>) {
    const pages = publicProtectionQuestionPages(personName, {})
    // The number of summary rows should match the answered questions as no unanswered question should be shown
    await expect(this.page.locator('.govuk-summary-list__row')).toHaveCount(Object.keys(expectedStrings).length)
    for (const page of Object.values(pages)) {
      const questions = (page.questions || []) as Question[]
      for (const question of questions) {
        if (expectedStrings[question.name]) {
          // eslint-disable-next-line no-await-in-loop
          await this.shouldShowSummaryItem(question.label, expectedStrings[question.name])
        }
      }
    }
  }
}
