import type { NextFunction, Request, Response } from 'express'

import { mock } from 'jest-mock-extended'
import StaticController from './staticController'
import UserService from '../services/userService'

describe('StaticController', () => {
  const userService = mock<UserService>()
  const request = mock<Request>()
  const response = mock<Response>()
  const next = mock<NextFunction>()
  const token = 'test-user-token'
  const destination = '/search?searchTerm=X123456'

  let staticController: StaticController

  beforeEach(() => {
    jest.resetAllMocks()
    request.session = mock<Request['session']>({ returnTo: destination })
    response.locals = {
      user: mock<Response['locals']['user']>({
        token,
        username: 'test-user',
        authSource: 'delius',
      }),
    }
    staticController = new StaticController(userService)
  })

  it('renders the introduction without updating preferences', () => {
    staticController.introduction()(request, response, next)

    expect(response.render).toHaveBeenCalledWith('pages/static/introduction')
    expect(userService.updatePreferences).not.toHaveBeenCalled()
  })

  it('saves dismissal, sets the cookie and redirects to the saved page', async () => {
    userService.updatePreferences.mockResolvedValue(undefined)

    await staticController.dismissIntroduction()(request, response, next)

    expect(userService.updatePreferences).toHaveBeenCalledWith(token, { tourDismissed: true })
    expect(response.cookie).toHaveBeenCalledWith('sas-tour-dismissed', expect.any(String), expect.any(Object))
    expect(response.redirect).toHaveBeenCalledWith(302, destination)
    expect(Object.hasOwn(request.session, 'returnTo')).toBe(false)
  })

  it('leaves the cookie and destination untouched if saving dismissal fails', async () => {
    const error = new Error('API unavailable')
    userService.updatePreferences.mockRejectedValue(error)

    await expect(staticController.dismissIntroduction()(request, response, next)).rejects.toBe(error)

    expect(response.cookie).not.toHaveBeenCalled()
    expect(response.redirect).not.toHaveBeenCalled()
    expect(request.session.returnTo).toBe(destination)
  })

  describe('maintenance', () => {
    it('should render the maintenance page', () => {
      staticController.maintenance()(request, response, next)

      expect(response.render).toHaveBeenCalledWith('pages/static/maintenance')
    })
  })
})
