import type { Request, RequestHandler, Response } from 'express'
import UserService from '../services/userService'
import { setTourDismissedCookie } from '../middleware/setUpTourRedirect'

export default class StaticController {
  constructor(private readonly userService: UserService) {}

  maintenance(): RequestHandler {
    return (_req: Request, res: Response) => {
      res.render('pages/static/maintenance')
    }
  }

  introduction(): RequestHandler {
    return (_req, res) => {
      res.render('pages/static/introduction')
    }
  }

  dismissIntroduction(): RequestHandler {
    return async (req, res) => {
      const { user } = res.locals
      await this.userService.updatePreferences(user.token, { tourDismissed: true })

      const { returnTo } = req.session
      delete req.session.returnTo

      setTourDismissedCookie(res, user)
      res.set('Cache-Control', 'no-store')
      res.redirect(302, returnTo)
    }
  }
}
