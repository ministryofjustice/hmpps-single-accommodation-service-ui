import { Factory } from 'fishery'
import { faker } from '@faker-js/faker'
import { Question, QuestionPage } from '../../utils/publicProtectionCheck'

export const questionFactory = Factory.define<Question>(() => ({
  type: faker.helpers.arrayElement(['radio', 'checkBox']),
  name: faker.word.noun(),
  label: faker.word.words(),
  items: [],
}))

export default Factory.define<QuestionPage>(() => ({
  pageTitle: faker.word.noun(),
  content: faker.lorem.paragraph(),
  questions: questionFactory.buildList(2),
}))
