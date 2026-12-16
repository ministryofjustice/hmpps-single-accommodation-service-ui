import { expect, Page } from '@playwright/test'
import { CaseDto as Case } from '@sas/api'
import AbstractPage from '../abstractPage'
import { verifyPost } from '../../mockApis/wiremock'
import apiPaths from '../../../server/paths/api'
import paths from '../../../server/paths/ui'

export default class PublicProtectionResultPage extends AbstractPage {
  constructor(page: Page, title: string) {
    super(page)
    this.header = page.locator('h1', { hasText: title })
  }

  static async visit(page: Page, caseData: Case, title: string): Promise<PublicProtectionResultPage> {
    await page.goto(paths.publicProtectionCheck.show({ crn: caseData.crn }))
    return PublicProtectionResultPage.verifyOnPage(page, title)
  }

  async checkSubmitApiCalled(crn, expectedPostBody: Record<string, boolean>) {
    const postBody = await verifyPost(apiPaths.publicProtectionChecker({ crn }))
    expect(postBody).toEqual(expectedPostBody)
  }
}
