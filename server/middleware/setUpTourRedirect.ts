import type { Request, RequestHandler, Response } from 'express'
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { HmppsUser } from '../interfaces/hmppsUser'
import config from '../config'
import paths from '../paths/ui'
import type UserService from '../services/userService'
import logger from '../../logger'

const COOKIE_NAME = 'sas-tour-dismissed'
const COOKIE_MAX_AGE = 180 * 24 * 60 * 60 * 1000

function cookieValue(user: HmppsUser): string {
  return createHmac('sha256', config.session.secret)
    .update(JSON.stringify([COOKIE_NAME, 'v1', user.authSource, user.userUuid ?? user.username]))
    .digest('hex')
}

function hasDismissedTourCookie(req: Request, user: HmppsUser): boolean {
  const prefix = `${COOKIE_NAME}=`
  const entry = req
    .get('cookie')
    ?.split(';')
    .map(cookie => cookie.trim())
    .find(cookie => cookie.startsWith(prefix))

  const supplied = entry?.slice(prefix.length)
  if (!supplied || !/^[0-9a-f]{64}$/.test(supplied)) return false

  return timingSafeEqual(Buffer.from(supplied, 'hex'), Buffer.from(cookieValue(user), 'hex'))
}

export function setTourDismissedCookie(res: Response, user: HmppsUser): void {
  res.cookie(COOKIE_NAME, cookieValue(user), {
    httpOnly: true,
    secure: config.https,
    sameSite: 'lax',
    path: '/',
    maxAge: COOKIE_MAX_AGE,
  })
}

export default function setUpTourRedirect(userService: UserService): RequestHandler {
  const staticPaths = new Set(Object.values(paths.static).map(buildPath => buildPath({})))

  return async (req, res, next) => {
    const { user } = res.locals
    const requestPath = req.path.replace(/\/+$/, '').toLowerCase()

    if (!user?.token || req.method !== 'GET' || staticPaths.has(requestPath) || hasDismissedTourCookie(req, user)) {
      return next()
    }

    let tourDismissed: boolean
    try {
      const preferences = await userService.getPreferences(user.token)
      tourDismissed = preferences.tourDismissed
    } catch (error) {
      logger.warn(error, 'Unable to read tour preference')
      return next()
    }

    res.set('Cache-Control', 'no-store')

    if (tourDismissed) {
      setTourDismissedCookie(res, user)
      return next()
    }

    req.session.returnTo = req.originalUrl
    return res.redirect(302, paths.static.introduction({}))
  }
}
