import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { coverScene, useSceneCovered } from './cover'

describe('the scene covered', () => {
  it('is covered while any view over it is open', () => {
    const { result } = renderHook(() => useSceneCovered())
    expect(result.current).toBe(false)
    let notes = () => {}
    let board = () => {}
    act(() => void (notes = coverScene()))
    expect(result.current).toBe(true)
    act(() => void (board = coverScene()))
    act(() => notes())
    expect(result.current).toBe(true)
    act(() => board())
    expect(result.current).toBe(false)
  })

  it('uncovering twice counts once (an effect cleaned up again)', () => {
    const { result } = renderHook(() => useSceneCovered())
    let first = () => {}
    let second = () => {}
    act(() => void (first = coverScene()))
    act(() => void (second = coverScene()))
    act(() => {
      first()
      first()
    })
    expect(result.current).toBe(true)
    act(() => second())
    expect(result.current).toBe(false)
  })
})
