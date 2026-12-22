import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { loadBoard, saveBoard, type Board } from '@/features/board/boardStore'
import { readOutbox, setChange } from '@/features/tasks/data/outbox'
import { forgetAccount } from './forgetAccount'

const drawn: Board = { elements: [{ id: 'r', type: 'rectangle' }], files: {} }

it("takes the account's things and nobody else's, nor those of tasks that never got into it", async () => {
  await saveBoard('hers', drawn, 'ana')
  await saveBoard('his', drawn, 'leo')
  await saveBoard('only-here', drawn, null)
  for (const user of ['ana', 'leo']) setChange(user, 't', { n: '1', removed: true })
  await forgetAccount('ana')
  expect(await loadBoard('hers')).toBeNull()
  expect(await loadBoard('his')).toEqual(drawn)
  expect(await loadBoard('only-here')).toEqual(drawn)
  expect(readOutbox('ana')).toEqual({})
  expect(Object.keys(readOutbox('leo'))).toEqual(['t'])
})
