import type { NextFunction, Request, Response } from 'express'
import { mock } from 'jest-mock-extended'
import paths from '../paths/ui'
import type UserService from '../services/userService'
import setUpTourRedirect, { setTourDismissedCookie } from './setUpTourRedirect'

describe('setUpTourRedirect', () => {
  const user = mock<Response['locals']['user']>({
    token: 'test-user-token',
    username: 'test-user',
    authSource: 'delius',
    userUuid: undefined,
  })
  const originalUrl = '/search?searchTerm=X123456'

  function setup() {
    const userService = mock<UserService>()
    const req = mock<Request>({
      method: 'GET',
      path: '/search',
      originalUrl,
      session: mock<Request['session']>(),
    })
    const res = mock<Response>({ locals: { user } })
    const next = jest.fn() satisfies NextFunction

    return { userService, req, res, next, run: () => setUpTourRedirect(userService)(req, res, next) }
  }

  it('redirects a first-time user and saves their destination including the query', async () => {
    const { userService, req, res, next, run } = setup()
    userService.getPreferences.mockResolvedValue({ tourDismissed: false })

    await run()

    expect(userService.getPreferences).toHaveBeenCalledWith(user.token)
    expect(req.session.returnTo).toBe(originalUrl)
    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'no-store')
    expect(res.redirect).toHaveBeenCalledWith(302, paths.static.introduction({}))
    expect(res.cookie).not.toHaveBeenCalled()
    expect(next).not.toHaveBeenCalled()
  })

  it('restores a missing cookie for a user who already dismissed the tour', async () => {
    const { userService, res, next, run } = setup()
    userService.getPreferences.mockResolvedValue({ tourDismissed: true })

    await run()

    expect(userService.getPreferences).toHaveBeenCalledWith(user.token)
    expect(res.cookie).toHaveBeenCalledWith(
      'sas-tour-dismissed',
      expect.stringMatching(/^[a-f0-9]{64}$/),
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/' }),
    )
    expect(res.redirect).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledTimes(1)
  })

  it.each([true, false])('uses a cookie without an API call only for its owner: %s', async sameUser => {
    const { userService, req, res, next, run } = setup()
    const issued = mock<Response>()
    const cookieOwner = sameUser ? user : { ...user, username: 'another-user' }
    setTourDismissedCookie(issued, cookieOwner)
    const [name, value] = issued.cookie.mock.calls[0]
    req.get.mockReturnValue(`${name}=${value}`)
    userService.getPreferences.mockResolvedValue({ tourDismissed: false })

    await run()

    if (sameUser) {
      expect(userService.getPreferences).not.toHaveBeenCalled()
      expect(next).toHaveBeenCalledTimes(1)
      expect(res.redirect).not.toHaveBeenCalled()
    } else {
      expect(userService.getPreferences).toHaveBeenCalledWith(user.token)
      expect(res.redirect).toHaveBeenCalledWith(302, paths.static.introduction({}))
    }
  })

  it('falls back to the API for a malformed cookie', async () => {
    const { userService, req, next, run } = setup()
    req.get.mockReturnValue('sas-tour-dismissed=bad')
    userService.getPreferences.mockResolvedValue({ tourDismissed: true })

    await run()

    expect(userService.getPreferences).toHaveBeenCalledWith(user.token)
    expect(next).toHaveBeenCalledTimes(1)
  })

  it.each([['POST', '/search'], ...Object.values(paths.static).map(buildPath => ['GET', buildPath({})])])(
    'does not check preferences for %s %s',
    async (method, path) => {
      const { userService, req, next, run } = setup()
      Object.assign(req, { method, path })

      await run()

      expect(userService.getPreferences).not.toHaveBeenCalled()
      expect(next).toHaveBeenCalledTimes(1)
    },
  )

  it('allows the request through when the preferences API fails', async () => {
    const { userService, res, next, run } = setup()
    userService.getPreferences.mockRejectedValue(new Error('API unavailable'))

    await run()

    expect(res.cookie).not.toHaveBeenCalled()
    expect(res.redirect).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledTimes(1)
  })
})
