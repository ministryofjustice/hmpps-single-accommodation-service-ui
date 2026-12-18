import type { Request, Response, Express } from 'express'
import request from 'supertest'
import { mock } from 'jest-mock-extended'
import { appWithAllRoutes, user } from './testutils/appSetup'
import logger from '../../logger'
import CasesController from '../controllers/casesController'
import ProposedAddressesController from '../controllers/proposedAddressesController'
import CurrentAddressController from '../controllers/currentAddressController'
import DutyToReferController from '../controllers/dutyToReferController'
import StaticController from '../controllers/staticController'
import ExternalReferralsController from '../controllers/externalReferralsController'
import CustomListController from '../controllers/customListController'
import ApplicationsController from '../controllers/applicationsController'
import EligibilityOverrideController from '../controllers/eligibilityOverrideController'
import PublicProtectionCheckController from '../controllers/publicProtectionCheckController'

const mockHandler = jest.fn(() => (req: Request, res: Response) => res.send('ok'))

const casesController = mock<CasesController>({
  index: mockHandler,
  search: mockHandler,
  show: mockHandler,
})

const proposedAddressesController = mock<ProposedAddressesController>({
  show: mockHandler,
  saveNote: mockHandler,
  start: mockHandler,
  edit: mockHandler,
  lookup: mockHandler,
  saveLookup: mockHandler,
  selectAddress: mockHandler,
  saveSelectAddress: mockHandler,
  details: mockHandler,
  saveDetails: mockHandler,
  type: mockHandler,
  saveType: mockHandler,
  status: mockHandler,
  saveStatus: mockHandler,
  nextAccommodation: mockHandler,
  saveNextAccommodation: mockHandler,
  checkYourAnswers: mockHandler,
  submit: mockHandler,
  cancel: mockHandler,
  arrival: mockHandler,
  saveArrival: mockHandler,
})

const currentAddressController = mock<CurrentAddressController>({
  select: mockHandler,
  saveSelect: mockHandler,
  addNew: mockHandler,
})

const dutyToReferController = mock<DutyToReferController>({
  show: mockHandler,
  submission: mockHandler,
  outcome: mockHandler,
  saveSubmission: mockHandler,
  saveOutcome: mockHandler,
  saveNote: mockHandler,
  withdraw: mockHandler,
  saveWithdrawal: mockHandler,
})

const externalReferralsController = mock<ExternalReferralsController>({
  submission: mockHandler,
  saveSubmission: mockHandler,
  show: mockHandler,
  saveNote: mockHandler,
  outcome: mockHandler,
  saveOutcome: mockHandler,
  withdrawal: mockHandler,
  saveWithdrawal: mockHandler,
})

const staticController = mock<StaticController>({
  maintenance: mockHandler,
})

const customListController = mock<CustomListController>({
  index: mockHandler,
  addCrns: mockHandler,
  submitCrnList: mockHandler,
  confirmation: mockHandler,
  setActiveCaseListUrl: (req, res, next) => next(),
})

const applicationsController = mock<ApplicationsController>({
  arrival: mockHandler,
  saveArrival: mockHandler,
})

const eligibilityOverrideController = mock<EligibilityOverrideController>({
  index: mockHandler,
  submit: mockHandler,
})

const publicProtectionCheckController = mock<PublicProtectionCheckController>({
  start: mockHandler,
  questionShow: mockHandler,
  questionSave: mockHandler,
  checkYourAnswers: mockHandler,
  submit: mockHandler,
  show: mockHandler,
})

jest.mock('../controllers', () => ({
  controllers: () => ({
    casesController,
    proposedAddressesController,
    currentAddressController,
    dutyToReferController,
    staticController,
    externalReferralsController,
    customListController,
    applicationsController,
    eligibilityOverrideController,
    publicProtectionCheckController,
  }),
}))

let app: Express

beforeEach(() => {
  app = appWithAllRoutes({
    userSupplier: () => user,
  })
})

afterEach(() => {
  jest.clearAllMocks()
})

describe('Routing', () => {
  it('routes eligibility override GET and POST requests', async () => {
    await request(app).get('/cases/X123456/eligibility-override').expect(200)
    await request(app).post('/cases/X123456/eligibility-override').expect(200)
    expect(eligibilityOverrideController.index).toHaveBeenCalled()
    expect(eligibilityOverrideController.submit).toHaveBeenCalled()
  })

  it('GET / should render index page', async () => {
    await request(app)
      .get('/')
      .expect(200)
      .expect(() => {
        expect(casesController.index).toHaveBeenCalled()
      })
  })

  describe('Custom List', () => {
    it('GET /custom-list should render', async () => {
      await request(app)
        .get('/custom-list')
        .expect(200)
        .expect(() => {
          expect(customListController.index).toHaveBeenCalled()
        })
    })
    it('GET /custom-list/add-crns should render', async () => {
      await request(app)
        .get('/custom-list/add-crns')
        .expect(200)
        .expect(() => {
          expect(customListController.addCrns).toHaveBeenCalled()
        })
    })
    it('POST /custom-list/add-crns should render', async () => {
      await request(app)
        .post('/custom-list/add-crns')
        .expect(200)
        .expect(() => {
          expect(customListController.addCrns).toHaveBeenCalled()
          expect(customListController.submitCrnList).toHaveBeenCalled()
        })
    })
    it('GET /custom-list/confirmation should render', async () => {
      await request(app)
        .get('/custom-list/confirmation')
        .expect(200)
        .expect(() => {
          expect(customListController.confirmation).toHaveBeenCalled()
        })
    })
  })

  describe('Applications', () => {
    it('GET /cases/:crn/applications/:applicationId/arrival should render', async () => {
      await request(app).get('/cases/X123456/applications/application-123/arrival').expect(200)
      expect(applicationsController.arrival).toHaveBeenCalled()
    })

    it('POST /cases/:crn/applications/:applicationId/arrival should submit', async () => {
      await request(app).post('/cases/X123456/applications/application-123/arrival').expect(200)
      expect(applicationsController.saveArrival).toHaveBeenCalled()
    })
  })
})

describe('error handling', () => {
  it('service errors are handled', () => {
    jest.spyOn(logger, 'error').mockImplementation()
    casesController.index.mockReturnValue(() => {
      throw new Error('Some problem calling external api!')
    })

    app = appWithAllRoutes({
      userSupplier: () => user,
    })

    return request(app)
      .get('/')
      .expect('Content-Type', /html/)
      .expect(500)
      .expect(res => {
        expect(res.text).toContain('Some problem calling external api!')
      })
  })
})
