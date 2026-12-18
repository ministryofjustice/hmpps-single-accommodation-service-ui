import { StatusCard, StatusCell, StatusTag } from '@sas/ui'
import { CaseDto as Case } from '@sas/api'
import {
  govukDetails,
  govukDetailsList,
  riskLevelTag,
  statusCard,
  statusCell,
  statusTag,
  sexualOffenceRegistrationTag,
  textBlock,
  textField,
  tierScoreTag,
  bulletList,
} from './macros'
import { sexualOffenceTags } from './sexualOffenceTags'

describe('Macros', () => {
  describe('Status Tag', () => {
    it('renders a status tag with given colour', () => {
      const tag: StatusTag = {
        text: 'Foo',
        colour: 'red',
      }

      expect(statusTag(tag)).toMatchSnapshot()
    })

    it('renders a status tag with the default colour', () => {
      const tag: StatusTag = {
        text: 'Baz',
      }

      expect(statusTag(tag)).toMatchSnapshot()
    })

    it('renders a status tag with classes when classes is provided', () => {
      const tag: StatusTag = {
        text: 'Qux',
        colour: 'blue',
      }

      expect(statusTag(tag, 'govuk-tag--no-wrap')).toMatchSnapshot()
    })
  })

  describe('Status Cell', () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2025-12-10'))
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('renders a status cell without date text', () => {
      const cell: StatusCell = {
        status: { text: 'Foo' },
      }

      expect(statusCell(cell)).toMatchSnapshot()
    })

    it('renders a status cell with date text', () => {
      const cell: StatusCell = {
        status: { text: 'Foo' },
        dateText: 'Submitted 5 days ago',
      }

      expect(statusCell(cell)).toMatchSnapshot()
    })

    it('renders a status cell with date description', () => {
      const cell: StatusCell = {
        status: { text: 'Foo' },
        dateText: 'Submitted 5 days ago',
        dateDescription: '(For 5 days)',
      }

      expect(statusCell(cell)).toMatchSnapshot()
    })

    it('renders a status cell with details', () => {
      const cell: StatusCell = {
        status: { text: 'Foo' },
        details: [{ text: 'Detail 1' }, { html: '<p>Detail 2</p>' }],
      }

      expect(statusCell(cell)).toMatchSnapshot()
    })
  })

  describe('riskLevelTag', () => {
    it.each(['LOW', 'MEDIUM', 'HIGH', 'VERY_HIGH'])(
      'renders a risk level tag for risk level %s',
      (level: Case['riskLevel']) => {
        expect(riskLevelTag(level)).toMatchSnapshot()
      },
    )

    it('renders an unknown risk level tag', () => {
      expect(riskLevelTag(undefined)).toMatchSnapshot()
    })
  })

  describe('tierScoreTag', () => {
    it.each([
      ['known', 'D3S' as const],
      ['empty', '' as const],
      ['undefined', undefined],
    ])('renders tag if tier is %s', (_, tierScore) => {
      expect(tierScoreTag(tierScore)).toMatchSnapshot()
    })
  })

  describe('sexualOffenceRegistrationTag', () => {
    it('renders a tag for each registration code', () => {
      const registrations = Object.keys(sexualOffenceTags) as Case['sexualOffenceRegistrations']

      expect(sexualOffenceRegistrationTag(registrations)).toMatchSnapshot()
    })

    it('renders no tags when there are no registrations', () => {
      expect(sexualOffenceRegistrationTag([])).toMatchSnapshot()
    })
  })

  describe('Status Card', () => {
    it('renders a basic status card', () => {
      const card: StatusCard = {
        heading: 'Foo',
      }

      expect(statusCard(card)).toMatchSnapshot()
    })

    it('renders an inactive status card', () => {
      const card: StatusCard = {
        heading: 'Foo',
        inactive: true,
      }

      expect(statusCard(card)).toMatchSnapshot()
    })

    it('removes the heading bottom margin on an inline status card', () => {
      const card: StatusCard = {
        heading: 'Foo',
        inline: true,
      }

      expect(statusCard(card)).toContain('class="govuk-heading-m govuk-!-margin-bottom-0"')
    })

    it('renders a status card with full information', () => {
      const card: StatusCard = {
        heading: 'Foo',
        status: {
          text: 'Bar',
          colour: 'red',
        },
        hint: 'Some hint text',
        details: [{ key: { text: 'Baz' }, value: { text: 'Qux' } }],
        links: [
          { text: 'Quux', href: '#' },
          { text: 'Foo', href: 'https://example.com', external: true },
        ],
      }

      expect(statusCard(card)).toMatchSnapshot()
    })
  })

  describe('govukDetails', () => {
    it('renders a details component with the given summary and text', () => {
      expect(govukDetails('Reason details', 'Some longer explanation')).toMatchSnapshot()
    })
  })

  describe('govukDetailsList', () => {
    it('renders a details component with escaped list items', () => {
      expect(
        govukDetailsList('Previous placements', ['A normal item', '<script>alert("escaped!")</script>']),
      ).toMatchSnapshot()
    })
  })

  describe('textBlock', () => {
    it('renders a text block', () => {
      expect(textBlock(`Some text\n\nmultiple lines\n\n<script>alert("escaped!")</script>`)).toMatchSnapshot()
    })
  })

  describe('textField', () => {
    it('renders a text field', () => {
      expect(textField('testField', 'Field label', {})).toMatchSnapshot()
    })

    it('renders a pre-populated text field with an error', () => {
      expect(
        textField('testField', 'Field label', {
          testField: 'field value',
          errors: { testField: { text: 'Some terrible error' } },
        }),
      ).toMatchSnapshot()
    })
  })

  describe('bulletList', () => {
    it('renders a bullet list', () => {
      expect(bulletList('summary text', ['item1', 'item2'], { classes: 'govuk-!-margin-bottom-0' })).toMatchSnapshot()
    })
    it('renders an ordered bullet list', () => {
      expect(bulletList('summary text', ['item1', 'item2'], { ordered: true })).toMatchSnapshot()
    })
  })
})
