/* eslint-disable no-await-in-loop */
import { test } from '@playwright/test'
import { ServiceResultV2 } from '@sas/api'
import { caseFactory, eligibilityFactory } from '../../../server/testutils/factories'
import { login } from '../../testUtils'
import ProfileTrackerPage from '../../pages/cases/profileTrackerPage'
import { stubProfilePage } from '../../helpers/profilePage'
import userApi from '../../mockApis/user'
import PublicProtectionQuestionPage from '../../pages/cases/publicProtectionQuestionPage'
import { displayName } from '../../../server/utils/cases'
import serviceResultFactory from '../../../server/testutils/factories/serviceResult'
import mockPublicProtectionCheck from '../../mockApis/publicProtectionCheck'
import eligibilityApi from '../../mockApis/eligibility'
import PublicProtectionResultPage from '../../pages/cases/publicProtectionResult'

const crn = 'X123456'
const eligibility = eligibilityFactory.build({
  crn,
  ppc: { serviceResult: serviceResultFactory.ppc().build({ serviceStatus: 'PPC_NOT_STARTED' }) },
})

const setupStubs = async () => {
  const caseData = caseFactory.build({ crn })
  await stubProfilePage({ crn, caseData, eligibility })
  await userApi.stubGetTeams()
  await mockPublicProtectionCheck.mockSubmit(crn)

  return { caseData }
}

test.describe('public protection checker', () => {
  test('should allow user to complete the public protection checks', async ({ page }) => {
    // Given I have stubbed the API responses
    const { caseData } = await setupStubs()

    // And I am logged in
    await login(page)

    // When I visit the person tracker page
    const trackerPage = await ProfileTrackerPage.visit(page, caseData)
    // Then I see public protection check card

    // When I click on the link to complete public protection checks
    await trackerPage.clickPublicProtectionCheckLink()

    // Then I see the intro page
    const introPage = await PublicProtectionQuestionPage.verifyOnPage(page, 'Consider risk and placement needs')

    // When I click continue
    await introPage.clickButton('Continue')

    // Then I see the imminent risk page
    const riskPage = await PublicProtectionQuestionPage.verifyOnPage(page, 'Imminent risk of serious harm')

    // When I click continue on the empty form, I should see validation errors
    await riskPage.clickButton('Continue')
    await riskPage.shouldShowErrorMessagesForFields({
      seriousRisk: 'Select whether they pose an imminent risk of serious harm to others on release',
    })

    // When I select 'no' and continue, I go to the check your answers page
    await riskPage.selectRadioByLabel('No')
    await riskPage.checkExitResponseFlow(displayName(caseData), { riskManagement: 'No' })

    // When I complete the form with the non exit answer and click continue
    await riskPage.selectRadioByLabel('Yes')
    await riskPage.clickButton('Continue')

    // Then I am on the control measures page
    const controlPage = await PublicProtectionQuestionPage.verifyOnPage(page, 'Managing risk and needs')

    // When I click continue on the empty form, I see validation errors
    await controlPage.clickButton('Continue')
    await controlPage.shouldShowErrorMessagesForFields({
      controlMeasures:
        'Select whether licence conditions, stable accommodation and support is enough to manage their risk on release',
    })

    // When I select 'Yes' and continue, I go to the check your answers page
    await controlPage.selectRadioByLabel('Yes')
    await controlPage.checkExitResponseFlow(displayName(caseData), { riskManagement: 'Yes', controlMeasures: 'Yes' })

    // When I complete the form and click continue
    await controlPage.selectRadioByLabel('No')
    await controlPage.clickButton('Continue')

    // Then I am on the support needs page
    const supportPage = await PublicProtectionQuestionPage.verifyOnPage(page, 'Higher levels of supervision')

    // When I click continue on the empty form, I see validation errors
    await supportPage.clickButton('Continue')
    await supportPage.shouldShowErrorMessagesForFields({
      higherSupervision:
        'Select whether enhanced supervision and rehabilitative work are still needed to manage their risk on release',
    })

    // When I complete the form and click continue
    await supportPage.selectRadioByLabel('Yes')
    await supportPage.clickButton('Continue')

    const checkYourAnswersPage = await PublicProtectionQuestionPage.verifyOnPage(page, 'Check your answers')
    await checkYourAnswersPage.verifyCheckYourAnswers(displayName(caseData), {
      riskManagement: 'Yes',
      controlMeasures: 'No',
      supportNeeds: 'Yes',
    })

    // When I submit the form
    await eligibilityApi.stubGetEligibilityByCrn(crn, {
      ...eligibility,
      ppc: {
        ...eligibility.ppc,
        serviceResult: serviceResultFactory
          .ppc()
          .build({ serviceStatus: 'PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_ENHANCED_SUPERVISION' }),
      },
    })
    await checkYourAnswersPage.clickButton('Submit')
    const resultPage = await PublicProtectionResultPage.verifyOnPage(
      page,
      'Risk level and placement needs: Enhanced levels of supervision',
    )
    // TODO: Correct mapping for real API
    await resultPage.checkSubmitApiCalled(crn, {
      enhancedSupervisionNeeded: true,
      isImminentRisk: true,
      otherMeasuresReduceRisk: false,
    })
  })

  test("Shows the correct result for a person who doesn't pose an imminent risk", async ({ page }) => {
    // Given I have stubbed the API responses
    const { caseData } = await setupStubs()

    // And I am logged in
    await login(page)

    const tests: { serviceStatus: ServiceResultV2['serviceStatus']; resultPageTitle: string }[] = [
      {
        serviceStatus: 'PPC_COMPLETED_PUBLIC_PROTECTION_NOT_REQUIRED',
        resultPageTitle: 'Risk level and placement needs: No imminent risk of serious harm',
      },
      {
        serviceStatus: 'PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_OTHER_MEASURES',
        resultPageTitle: 'Risk level and placement needs: Control measures and support',
      },
      {
        serviceStatus: 'PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_ENHANCED_SUPERVISION',
        resultPageTitle: 'Risk level and placement needs: Enhanced levels of supervision',
      },
    ]
    for (const { serviceStatus, resultPageTitle } of tests) {
      // When I stub the eligibility response
      await eligibilityApi.stubGetEligibilityByCrn(crn, {
        ...eligibility,
        ppc: {
          ...eligibility.ppc,
          serviceResult: serviceResultFactory.ppc().build({ serviceStatus }),
        },
      })

      // Then I see the correct results page
      await PublicProtectionResultPage.visit(page, caseData, resultPageTitle)
    }
  })
})
