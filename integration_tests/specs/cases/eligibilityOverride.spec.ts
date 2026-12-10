import { expect, Page, test } from '@playwright/test'
import { caseFactory } from '../../../server/testutils/factories'
import config from '../../../server/config'
import paths from '../../../server/paths/ui'
import { stubCaseListPage } from '../../helpers/caseListPage'
import { stubProfilePage } from '../../helpers/profilePage'
import { login } from '../../testUtils'

const crn = 'X123456'
const caseData = caseFactory.build({ crn })
const overridePath = paths.eligibilityOverride.index({ crn })
const casePath = paths.cases.show({ crn })

const openOverridePage = async (page: Page) => {
  await stubCaseListPage([caseData])
  await stubProfilePage({ crn, caseData })
  await login(page)
  await page.goto(casePath)
  const link = page.getByRole('link', { name: 'start a CAS application' })
  await expect(link).toHaveAttribute('href', overridePath)
  await link.click()
  await expect(page).toHaveURL(new RegExp(`${overridePath}$`))
  await expect(
    page.getByRole('heading', { name: 'CAS applications outside standard eligibility criteria' }),
  ).toBeVisible()
}

test.describe('Applying outside standard eligibility criteria', () => {
  test('shows an error when no referral is selected', async ({ page }) => {
    await openOverridePage(page)

    await expect(page.getByRole('group', { name: 'Which CAS referral do you want to apply for?' })).toBeVisible()
    await expect(page.locator('.govuk-error-summary')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Back' })).toHaveAttribute('href', casePath)
    await expect(page.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', casePath)
    await page.getByRole('button', { name: 'Continue' }).click()

    const error = 'Select which CAS referral you want to apply for'
    await expect(page).toHaveURL(new RegExp(`${overridePath}$`))
    await expect(page.locator('.govuk-error-summary')).toContainText(error)
    await expect(page.locator('#casReferral-error')).toContainText(error)
    await expect(page.getByRole('group', { name: 'Which CAS referral do you want to apply for?' })).toHaveAttribute(
      'aria-describedby',
      'casReferral-error',
    )
  })

  for (const [label, url] of [
    ['Approved Premises (CAS1)', config.uis.cas1Url],
    ['Short-term accommodation (CAS2)', config.uis.cas2Url],
    ['Transitional accommodation (CAS3)', config.uis.cas3Url],
  ]) {
    test(`redirects to the configured URL for ${label}`, async ({ page }) => {
      await openOverridePage(page)
      const redirects: { status: number; location: string }[] = []
      await page.route(`**${overridePath}`, async route => {
        if (route.request().method() !== 'POST') {
          await route.continue()
          return
        }

        const response = await route.fetch({ maxRedirects: 0 })
        redirects.push({ status: response.status(), location: response.headers().location })
        await route.fulfill({
          status: 200,
          contentType: 'text/html',
          body: '<h1>Submission received</h1>',
        })
      })
      await page.getByRole('radio', { name: label, exact: true }).check()
      await page.getByRole('button', { name: 'Continue' }).click()

      await expect(page.getByRole('heading', { name: 'Submission received' })).toBeVisible()
      expect(redirects).toEqual([{ status: 303, location: url }])
    })
  }
})
