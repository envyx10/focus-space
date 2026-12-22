import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Stepper } from './SettingsControls'

it('emptying the field and leaving it keeps the value instead of dropping to the minimum', () => {
  const onCommit = vi.fn()
  render(<Stepper label="Foco" value={25} limits={[1, 180]} onCommit={onCommit} />)
  const field = screen.getByRole('spinbutton') as HTMLInputElement
  fireEvent.change(field, { target: { value: '' } })
  fireEvent.blur(field)
  expect(onCommit).not.toHaveBeenCalled()
  expect(field.value).toBe('25')
})
