/* eslint-disable no-param-reassign */
import type { Request } from 'express'
import { MultiPageFormData } from '@sas/ui'

export default class MultiPageFormManager<K extends keyof MultiPageFormData> {
  constructor(private sessionKey: K) {}

  get<T extends keyof MultiPageFormData[K]>(itemKey: T, session: Request['session']): MultiPageFormData[K][T] {
    return session.multiPageFormData?.[this.sessionKey]?.[itemKey]
  }

  async update<T extends keyof MultiPageFormData[K]>(
    itemKey: T,
    session: Request['session'],
    updateData: Partial<MultiPageFormData[K][T]>,
    replace = false,
  ): Promise<MultiPageFormData[K][T]> {
    session.multiPageFormData = session.multiPageFormData || {}
    session.multiPageFormData[this.sessionKey] = session.multiPageFormData[this.sessionKey] || {}

    session.multiPageFormData[this.sessionKey][itemKey] = {
      ...(replace ? {} : this.get(itemKey, session)),
      ...updateData,
    }

    return new Promise(resolve => {
      session.save(() => resolve(session.multiPageFormData[this.sessionKey][itemKey]))
    })
  }

  remove<T extends keyof MultiPageFormData[K]>(itemKey: T, session: Request['session']): Promise<void> {
    return new Promise(resolve => {
      delete session.multiPageFormData?.[this.sessionKey]?.[itemKey]

      session.save(() => {
        resolve()
      })
    })
  }
}
