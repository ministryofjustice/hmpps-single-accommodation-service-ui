import { CheckableItem, Link, PublicProtectionFormData, RadioItem, StatusCard } from '@sas/ui'
import { SummaryListRow } from '@govuk/ui'
import { CaseDto, PpcServiceResultWrapper, ServiceResultV2 } from '@sas/api'
import uiPaths from '../paths/ui'
import { summaryListRow } from './summaryListRow'
import { checkableItems, radioItems, textContent } from './utils'
import { serviceStatusTag } from './statusTag'
import { displayName } from './cases'

type PpcStatus = ServiceResultV2['serviceStatus']

export const ppcLinksForStatus = (crn: string, status: PpcStatus): Link[] => {
  return ['PPC_NOT_STARTED'].includes(status)
    ? [{ text: 'Start checks', href: uiPaths.publicProtectionCheck.start({ crn }) }]
    : []
}

export const publicProtectionCheckStatusCard = (
  crn: string,
  { serviceResult: { serviceStatus } }: PpcServiceResultWrapper,
): StatusCard => {
  const contentMap: Partial<Record<PpcStatus, { heading: string; content: string }>> = {
    PPC_NOT_STARTED: {
      heading: 'CAS applications',
      content: 'Consider risk and placement needs before you start a CAS application.',
    },
    PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_ENHANCED_SUPERVISION: {
      heading: 'Risk on release requires enhanced levels of supervision',
      content: 'This informs suitability for CAS services.',
    },
    PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_OTHER_MEASURES: {
      heading: 'Risk on release can be managed with control measures and support',
      content: 'This informs suitability for CAS services.',
    },
    PPC_COMPLETED_PUBLIC_PROTECTION_NOT_REQUIRED: {
      heading: 'No imminent risk of serious harm on release',
      content: 'This informs suitability for CAS services.',
    },
  }

  return serviceStatus && contentMap[serviceStatus]
    ? {
        heading: contentMap[serviceStatus]?.heading,
        content: [{ text: contentMap[serviceStatus]?.content }],
        status: serviceStatusTag(serviceStatus),
        links: ppcLinksForStatus(crn, serviceStatus),
      }
    : undefined
}

type QuestionType = 'radio' | 'checkBox' | 'textInput' | 'textArea'

export type Question<T = Record<string, string>> = {
  type: QuestionType
  name: keyof T
  label: string
  hint?: { text?: string; html?: string }
  items?: (RadioItem | CheckableItem)[]
  required?: string
  changeHiddenText?: string
  exitAnswers?: string[]
}

export type QuestionPage<T = Record<string, string>> = {
  pageTitle: string
  content?: string
  guidance?: string
  questions?: Question<T>[]
}

export const publicProtectionCheckPageNames = [
  'instructions',
  'serious-risk',
  'measures',
  'higher-supervision',
] as const

export type PublicProtectionCheckPageName = (typeof publicProtectionCheckPageNames)[number]

export const publicProtectionQuestionPages = (
  personName: string,
  data: PublicProtectionFormData,
): Record<PublicProtectionCheckPageName, QuestionPage> => ({
  instructions: {
    pageTitle: 'Consider risk and placement needs',
    content:
      `<p class="govuk-body">Before starting any CAS referral, consider the risk this person poses and how these could be managed in a placement.</p>` +
      '<p class="govuk-body">Your input should be based on:</p>' +
      '<ul class="govuk-list govuk-list--bullet">' +
      '<li>imminent risk to others and the public on release</li>' +
      '<li>level of supervision and interventions needed</li>' +
      '<li>how risks and needs can be managed in the community</li>' +
      '</ul>' +
      '<p class="govuk-body">Based on your answers, available CAS application routes will be shown.</p>',
    guidance: `<p class="govuk-body">CAS applications should only be made by the probation practitioner responsible for the case.</p>`,
  },
  'serious-risk': {
    pageTitle: 'Imminent risk of serious harm on release',
    content: '<p class="govuk-body">Some people pose an imminent risk of serious harm to others on release.</p>',
    guidance:
      '<p class="govuk-body">Contributing factors can include:</p>' +
      '<ul class="govuk-list govuk-list--bullet govuk-list--spaced">' +
      '<li>a history of serious offending</li>' +
      '<li>patterns of targeting a specific person</li>' +
      '<li>patterns of indiscriminate violence towards the public</li>' +
      '<li>substance misuse, mental health needs or a chaotic lifestyle where these increase the risk of harm to others</li>' +
      '<li>a likelihood of harmful behaviour shortly after release</li>' +
      '</ul>',
    questions: [
      {
        type: 'radio',
        name: 'seriousRisk',
        label: `Does ${personName} pose an imminent risk of serious harm to others on release?`,
        hint: textContent('Speak to your SPO if you need help answering this question.'),
        items: radioItems({ yes: 'Yes', no: 'No' }, data.seriousRisk),
        required: 'Select whether they pose an imminent risk of serious harm to others on release',
        changeHiddenText: 'whether they pose an imminent risk of serious harm to others on release',
        exitAnswers: ['no'],
      },
    ],
  },
  measures: {
    pageTitle: 'Managing risk and needs',
    content: `<p class="govuk-body">Consider whether stable accommodation, along with appropriate controls and support, will be enough to manage ${personName}'s risks and needs on release.</p>`,
    guidance:
      '<p>This can be things like:</p>' +
      '<h2  class="govuk-heading-m">Control measures</h2>' +
      '<ul class="govuk-list govuk-list--bullet">' +
      '<li>external CCTV coverage and monitoring arrangements</li>' +
      '<li>drug or alcohol testing as part of their licence agreement</li>' +
      '<li>electronic monitoring or curfews</li>' +
      '<li>licence conditions restricting behaviour, contact or movement</li>' +
      '<li>regular probation oversight and multi-agency support</li>' +
      '</ul>' +
      '<h2 class="govuk-heading-m">Support</h2>' +
      '<ul class="govuk-list govuk-list--bullet">' +
      '<li>help accessing services and benefits</li>' +
      '<li>planning for long-term accommodation</li>' +
      '<li>practical resettlement support</li>' +
      '<li>regular property visits</li>' +
      '<li>regular support worker contact</li>' +
      '<li>support developing independent living skills</li>' +
      '</ul>',
    questions: [
      {
        type: 'radio',
        name: 'controlMeasures',
        label: `Could licence conditions, along with stable accommodation and support be enough to manage ${personName}'s risk on release?`,
        hint: textContent('Speak to your SPO if you need help answering this question.'),
        items: checkableItems(
          {
            yes: 'Yes',
            no: { text: 'No', hint: { text: 'The person needs an enhanced level of supervision and risk management' } },
          },
          data.controlMeasures,
        ),
        required:
          'Select whether licence conditions, stable accommodation and support is enough to manage their risk on release',
        changeHiddenText:
          'whether licence conditions, stable accommodation and support is enough to manage their risk on release',
        exitAnswers: ['yes'],
      },
    ],
  },
  'higher-supervision': {
    pageTitle: 'Higher levels of supervision',
    content: `<p class="govuk-body">Some people need more intensive supervision and rehabilitation support to manage public protection risk and needs.</p>`,
    guidance:
      '<p>This are things like:</p>' +
      '<ul class="govuk-list govuk-list--bullet govuk-list--spaced">' +
      '<li>active management in a closely supervised and controlled environment to manage imminent risk of harm</li>' +
      '<li>additional curfews and sign-in conditions</li>' +
      '<li>being subject to an emergency recall evenings and weekends if licence conditions are breached</li>' +
      '<li>purposeful rehabilitation work and attending relevant treatment or intervention programmes</li>' +
      '</ul>',
    questions: [
      {
        type: 'radio',
        name: 'higherSupervision',
        label: `Do you still think enhanced supervision and engagement in rehabilitative work is needed to manage ${personName}'s risk on release?`,
        hint: textContent('Speak to your SPO if you need help answering this question.'),
        items: checkableItems(
          {
            yes: 'Yes',
            no: { text: 'No', hint: { text: 'Risks can be appropriately managed through other control measures' } },
          },
          data.higherSupervision,
        ),
        required:
          'Select whether enhanced supervision and rehabilitative work are still needed to manage their risk on release',
        changeHiddenText:
          'whether enhanced supervision and rehabilitative work are still needed to manage their risk on release',
      },
    ],
  },
})

export const validateBody = (page: QuestionPage, body: PublicProtectionFormData) => {
  const errors: Record<string, string> = {}
  ;(page.questions || []).forEach((question: Question<PublicProtectionFormData>) => {
    if (question.required && !body[question.name]) {
      errors[question.name] = question.required
    }
  })
  return errors
}

export const isExitAnswer = (page: QuestionPage, body: Record<string, string>): boolean =>
  !!(page.questions || []).find(
    (question: Question) =>
      question.exitAnswers && question.exitAnswers.includes(body[question.name as keyof typeof body]),
  )

export const filterToPageQuestions = <T>(pages: QuestionPage[], data: T): T => {
  const out = {} as T
  type Key = keyof T
  pages.forEach(page => {
    ;(page.questions || []).forEach(({ name }) => {
      if (data[name as Key] !== undefined) out[name as Key] = data[name as Key]
    })
  })
  return out
}

export const checkYourAnswersRows = (
  pages: Record<string, QuestionPage>,
  caseData: CaseDto,
  formData: PublicProtectionFormData,
): SummaryListRow[] =>
  Object.entries(pages)
    .map(([name, page]: [string, QuestionPage]) => {
      return (page.questions || []).map(question => {
        const rawValue = formData[question.name as keyof PublicProtectionFormData]
        const textVal = (Array.isArray(rawValue) ? rawValue : [rawValue])
          .map(val => {
            const item = question.items?.find(({ value: itemValue }) => val === itemValue)
            return item?.text || item?.html || val
          })
          .join('\n')
        return (
          rawValue &&
          summaryListRow(question.label, textVal || 'No answer given', {
            type: textVal && ['textArea', 'checkBox'].includes(question.type) ? 'textBlock' : 'text',
            actions: [
              {
                text: 'Change',
                href: uiPaths.publicProtectionCheck.questions({ crn: caseData.crn, page: name }),
                visuallyHiddenText: question.changeHiddenText,
              },
            ],
          })
        )
      })
    })
    .flat()
    .filter(Boolean)

export const getResultPageContent = (
  caseData: CaseDto,
  serviceStatus: ServiceResultV2['serviceStatus'],
): { title: string; content: string } => {
  const personName = displayName(caseData)

  const pageContent: Partial<Record<ServiceResultV2['serviceStatus'], { title: string; content: string }>> = {
    PPC_COMPLETED_PUBLIC_PROTECTION_NOT_REQUIRED: {
      title: 'No imminent risk of serious harm',
      content: `<p>Based on your answers, ${personName} does not pose an imminent risk of serious harm. Their risks and needs could be met through stable accommodation (such as CAS2 or CAS3) combined with control measures and practical support</p>
            <p>This means an Approved Premises application is not considered appropriate for this person.</p>
            <h2 class="govuk-heading-m">What happens next</h2>
            <p>You can return to the accommodation options and see the CAS applications available for them.</p>`,
    },
    PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_OTHER_MEASURES: {
      title: 'Control measures and support',
      content: `<p>Based on your answers, ${personName}'s risks and needs may be met through stable accommodation (such as CAS2 or CAS3) combined with control measures and practical support.</p>
            <p>This means an Approved Premises application is not considered appropriate for this person.</p>
            <h2 class="govuk-heading-m">What happens next</h2>
            <p>You can return to the accommodation options and see the CAS applications available for them.</p>`,
    },
    PPC_COMPLETED_PUBLIC_PROTECTION_REQUIRED_ENHANCED_SUPERVISION: {
      title: 'Enhanced levels of supervision',
      content: `<p>Based on your answers, ${personName}'s risks and needs require the on-site supervision and risk management provided through an Approved Premises (CAS1) placement.</p>
            <h2 class="govuk-heading-m">What happens next</h2>
            <p>You can return to the accommodation options and begin an Approved Premises (CAS1) application.</p>`,
    },
  }
  return pageContent[serviceStatus]
}
