import { HtmlContent, TextContent } from '@govuk/ui'
import { CheckableItem, ErrorMessages, RadioItem, SelectOption } from '@sas/ui'
import { errorDateParts } from './validation'

const properCase = (word: string): string =>
  word.length >= 1 ? word[0].toUpperCase() + word.toLowerCase().slice(1) : word

const isBlank = (str: string): boolean => !str || /^\s*$/.test(str)

/**
 * Converts a name (first name, last name, middle name, etc.) to proper case equivalent, handling double-barreled names
 * correctly (i.e. each part in a double-barreled is converted to proper case).
 * @param name name to be converted.
 * @returns name converted to proper case.
 */
const properCaseName = (name: string): string => (isBlank(name) ? '' : name.split('-').map(properCase).join('-'))

export const convertToTitleCase = (sentence: string): string =>
  isBlank(sentence) ? '' : sentence.split(' ').map(properCaseName).join(' ')

export const initialiseName = (fullName?: string): string | null => {
  // this check is for the authError page
  if (!fullName) return null

  const array = fullName.split(' ')
  return `${array[0][0]}. ${array.reverse()[0]}`
}

export const textContent = (text?: string): TextContent => ({ text: text || '' })

export const htmlContent = (html?: string): HtmlContent => ({ html: html || '' })

export const toParagraphs = (lines: string[], classes?: string): string =>
  lines
    .filter(Boolean)
    .map(line => `<p${classes ? ` class="${classes}"` : ''}>${line}</p>`)
    .join('')

export const convertObjectsToSelectOptions = (
  items: Array<Record<string, string>>,
  prompt: string,
  textKey: string,
  valueKey: string,
  selectedValue?: string,
): Array<SelectOption> => {
  const options = [
    {
      value: '',
      text: prompt,
      selected: !selectedValue,
    },
  ]

  items.forEach(item => {
    options.push({
      text: item[textKey],
      value: item[valueKey],
      selected: selectedValue === item[valueKey],
    })
  })

  return options
}

export const noValueHtml = (text: string, classes: string = 'sas-colour--dark-grey'): string =>
  `<span class="${classes}">${text}</span>`

export const radioItems = (labels: Record<string, string>, selectedValue?: string): RadioItem[] =>
  Object.entries(labels).map(([value, text]) => ({
    value,
    text,
    checked: selectedValue === value,
  }))

export const checkableItems = (
  labels: Record<string, string | CheckableItem>,
  selectedValue?: string | string[],
  options: { divider?: string } = {},
): CheckableItem[] => {
  const items: CheckableItem[] = Object.entries(labels).map(([value, optLabel]) => ({
    value,
    ...(typeof optLabel === 'string' ? { text: optLabel } : optLabel),
    checked: (Array.isArray(selectedValue) ? selectedValue : [selectedValue]).includes(value),
  }))
  if (items.length && options.divider) {
    items.splice(-1, 0, options.divider ? { divider: options.divider } : undefined)
    items[items.length - 1].behaviour = 'exclusive'
  }
  return items
}

export const dateFieldValues = (
  fieldName: string,
  context: Record<string, unknown>,
  errors: ErrorMessages = {},
  defaultToToday = false,
) => {
  let day = context[`${fieldName}-day`]
  let month = context[`${fieldName}-month`]
  let year = context[`${fieldName}-year`]

  if (defaultToToday && !day && !month && !year) {
    const today = new Date()
    day = today.getDate()
    month = today.getMonth() + 1
    year = today.getFullYear()
  }

  const errorMessage = errors[fieldName]?.text
  const erroredParts = errorMessage ? errorDateParts(errorMessage) : []

  const parts = [
    { name: 'day', width: 2, value: day },
    { name: 'month', width: 2, value: month },
    { name: 'year', width: 4, value: year },
  ]

  return parts.map(({ name, width, value }) => ({
    name,
    classes: `govuk-input--width-${width}${erroredParts.includes(name) ? ' govuk-input--error' : ''}`,
    value,
  }))
}
