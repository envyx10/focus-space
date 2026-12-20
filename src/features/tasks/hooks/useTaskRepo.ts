import { useEffect, useState } from 'react'
import { localRepo } from '@/features/tasks/data/localRepo'
import { serverRepo } from '@/features/tasks/data/serverRepo'
import { moveLocalIntoRemote } from '@/features/tasks/data/sync'
import type { TaskRepo } from '@/features/tasks/types'
import { readJSON, writeJSON } from '@/shared/lib/storage'

/** Set once an account's tasks have been on screen in this browser: its pasted images may be named only there. */
export const ACCOUNT_USED_KEY = 'focus-space:account-used'
export const accountUsedHere = (): boolean => readJSON(ACCOUNT_USED_KEY) === true

/** Local repo while signed out; on sign-in, folds the browser's tasks into the account and switches to the server. */
export function useTaskRepo(user: { id: string } | null, makeRemote: (userId: string) => TaskRepo = serverRepo): { repo: TaskRepo; synced: boolean } {
  // The account's repo once the browser's tasks are safely in it, for the user it was made for.
  const [remote, setRemote] = useState<{ userId: string; repo: TaskRepo } | null>(null)
  const userId = user?.id ?? null

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    const repo = makeRemote(userId)
    moveLocalIntoRemote(localRepo, repo, userId).then(
      () => {
        if (cancelled) return
        writeJSON(ACCOUNT_USED_KEY, true)
        setRemote({ userId, repo })
      },
      // Network failure: stay on local tasks rather than lose them; the next sign-in or load tries again.
      () => !cancelled && setRemote(null),
    )
    return () => {
      cancelled = true
      // Signed out (or another user): the next sign-in folds the browser's tasks in again before syncing.
      setRemote(null)
    }
  }, [userId, makeRemote])

  return userId && remote?.userId === userId ? { repo: remote.repo, synced: true } : { repo: localRepo, synced: false }
}
