import { PublicProtectionFormData } from '@sas/ui'
import { ServiceResultV2 } from '@sas/api'
import {
  checkYourAnswersRows,
  filterToPageQuestions,
  getResultPageContent,
  isExitAnswer,
  publicProtectionQuestionPages,
  QuestionPage,
  validateBody,
} from './publicProtectionCheck'
import { caseFactory, questionPageFactory } from '../testutils/factories'
import { checkableItems, textContent } from './utils'
import { questionFactory } from '../testutils/factories/questionPage'

const testPage = (data: Record<string, string>): QuestionPage => ({
  pageTitle: 'Page title',
  content: 'content',
  questions: [
    {
      type: 'radio',
      name: 'radioQuestion' as keyof PublicProtectionFormData,
      label: `Radio question`,
      items: checkableItems(
        {
          option1: 'Option 1',
          option2: 'Option 2',
        },
        data.radioQuestion,
      ),
      required: 'Required error',
    },
    {
      type: 'checkBox',
      name: 'cbQuestion' as keyof PublicProtectionFormData,
      label: `Checkbox question`,
      hint: textContent('Question hint'),
      items: checkableItems(
        {
          option1: 'Option 1',
          option2: 'Option 2',
          none: 'Neither',
        },
        data.cbQuestion,
        { divider: 'Or' },
      ),
      required: 'Required error',
    },
  ],
})

describe('publicProtectionCheck', () => {
  describe('publicProtectionQuestionPages', () => {
    it('page data should match snapshot', () => {
      const personName = 'personName'
      expect(publicProtectionQuestionPages(personName, {})).toMatchSnapshot()
    })
  })

  describe('checkYourAnswersRows', () => {
    const caseData = caseFactory.build({ forename: 'Giles', surname: 'Wembley-Hogg', crn: 'C12345' })

    it('should look-up the labels for the selected checkboxes', () => {
      const row1 = checkYourAnswersRows({ testPage: testPage({}) }, caseData, {
        radioQuestion: 'option1',
        cbQuestion: ['option1', 'option2'],
      } as PublicProtectionFormData)[1]
      expect(row1.key.text).toEqual('Checkbox question')
      expect(row1.value.html).toEqual('<div class="sas-text-block">Option 1\nOption 2</div>')
    })

    it('should look-up the labels for the selected radios', () => {
      const row0 = checkYourAnswersRows({ testPage: testPage({}) }, caseData, {
        radioQuestion: 'option2',
      } as PublicProtectionFormData)[0]
      expect(row0.key.text).toEqual('Radio question')
      expect(row0.value.text).toEqual('Option 2')
    })

    it('should not render unanswered questions', () => {
      const rows = checkYourAnswersRows({ testPage: testPage({}) }, caseData, {} as PublicProtectionFormData)
      expect(rows).toHaveLength(0)
    })
  })

  describe('filterToPageQuestions', () => {
    it('removes data for questions not included in the page list', () => {
      const page = questionPageFactory.build({ questions: [questionFactory.build({ name: 'q1' })] })

      const data = { q1: 'answer1', q2: 'answer2' }
      expect(filterToPageQuestions([page], data)).toEqual({ q1: 'answer1' })
    })
  })

  describe('isExitAnswer', () => {
    it('returns true if the answer to a question is marked as an exit answer', () => {
      const page = questionPageFactory.build({
        questions: [questionFactory.build({ name: 'q1', exitAnswers: ['no'] })],
      })

      expect(isExitAnswer(page, { q1: 'yes' })).toEqual(false)
      expect(isExitAnswer(page, {})).toEqual(false)
      expect(isExitAnswer(page, { q1: 'no' })).toEqual(true)
    })
  })

  describe('validateBody', () => {
    it('should validate data for mandatory fields', () => {
      const page: Partial<QuestionPage> = {
        questions: [
          {
            type: 'radio',
            label: 'label',
            name: 'question' as keyof PublicProtectionFormData,
            required: 'Enter this information',
            items: [],
          },
        ],
      }

      expect(validateBody(page as QuestionPage, {})).toEqual({ question: 'Enter this information' })
      expect(validateBody(page as QuestionPage, { question: 'value' } as PublicProtectionFormData)).toEqual({})
    })
  })

  describe('getResultPageContent', () => {
    const forename = 'Firstname'
    const surname = 'Lastname'
    const caseData = caseFactory.build({ forename, middleNames: '', surname })
    const pageNames: ServiceResultV2['serviceStatus'][] = [
      'PPC_COMPLETED_PUBLIC_PROTECTION_NOT_REQUIRED',
      'PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_OTHER_MEASURES',
      'PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_ENHANCED_SUPERVISION',
      'PPC_HIDE', // to test the default case
    ]

    it.each(pageNames)('content for %s', pageName => {
      expect(getResultPageContent(caseData, pageName)).toMatchSnapshot(pageName)
    })
  })
})
