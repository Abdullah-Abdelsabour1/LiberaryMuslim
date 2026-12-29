import { afterEach, it, expect, vi } from 'vitest'
import { render, renderHook, fireEvent, screen, cleanup, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { z } from 'zod'
import { normalize, Search } from '@/shared/ui'
import { request } from '@/shared/api'
import { calculate } from '@/features/prayer/clock'
import { restore } from '@/features/tasbih/counter'
import { time } from '@/features/audio/player'
import { useDaily, keyOf } from '@/features/home/daily'
import Questions from '@/features/quiz/Questions'
import timings from './fixtures/timings.json'
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})
it('normalizes only search keys', () => expect(normalize(' سُورَةُ ٱلْفَاتِحَةِ ')).toBe('سوره الفاتحه'))
it('keeps the original Arabic text after filtering', () => {
  render(
    <MemoryRouter>
      <Questions />
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'الاسلام' } })
  expect(screen.getByText('ما هو أول مسجد بني في الإسلام؟').closest('details')?.hidden).toBe(false)
  expect(screen.getByText('ما هي أطول سورة في القرآن الكريم؟').closest('details')?.hidden).toBe(true)
})
it('clears a query and restores focus', () => {
  const change = vi.fn()
  render(<Search label="بحث" value="x" change={change} />)
  fireEvent.click(screen.getByRole('button'))
  expect(change).toHaveBeenCalledWith('')
  expect(document.activeElement).toBe(screen.getByRole('searchbox'))
})
it('skips sunrise and wraps to Fajr after Isha', () => {
  const get = (hour: number) => calculate(timings.data.timings, new Date(Date.UTC(2026, 8, 8, hour)), 'UTC')
  expect(get(6).next).toBe('Dhuhr')
  expect(get(23).next).toBe('Fajr')
  expect(get(23).countdown).toBe('٠٦:١٥:٠٠')
})
it('uses tomorrow’s Fajr time after Isha even when the UTC offset changes', () => {
  const result = calculate(timings.data.timings, new Date('2026-04-23T21:00:00Z'), 'Africa/Cairo', {
    instant: '2026-04-24T04:58:00+03:00',
    printed: '04:58',
  })
  expect(result.next).toBe('Fajr')
  expect(result.nextTime).toBe('04:58')
  expect(result.countdown).toBe('٠٤:٥٨:٠٠')
})
it('formats native audio duration and unavailable data', () => {
  expect(time(3601)).toBe('1:00:01')
  expect(time(NaN)).toBe('0:00')
})
it('restores legacy counters without writing on load', () => {
  const old = {
    custom: [{ id: 'c0', text: 'سبحان الله' }],
    goal: 100,
    selected: 'c0',
    counts: { c0: 65, p1: 9 },
  }
  localStorage.setItem('tasbih-v1', JSON.stringify(old))
  expect(restore()).toEqual(old)
  localStorage.setItem('tasbih-v1', '{')
  expect(restore().selected).toBe('p1')
  expect(localStorage.getItem('tasbih-v1')).toBe('{')
})
it('retains daily history, prayers and quiz scores on a habit update', () => {
  const date = keyOf(new Date())
  localStorage.setItem(
    'daily-v1',
    JSON.stringify({
      days: { [date]: { p: [1, 0, 0, 0, 0], v: 1 }, '2025-01-01': { ch: 1 } },
      quiz: { c: 4, t: 5 },
    }),
  )
  const { result } = renderHook(useDaily)
  act(() => result.current.commit({ h: { am: 1 } }))
  expect(result.current.done).toBe(3)
  expect(JSON.parse(localStorage.getItem('daily-v1') ?? '{}')).toMatchObject({
    days: { '2025-01-01': { ch: 1 }, [date]: { v: 1, h: { am: 1 } } },
    quiz: { c: 4, t: 5 },
  })
})
it('validates HTTP status, payload and cancellation', async () => {
  const schema = z.object({ count: z.number() })
  const run = () => request('/test', schema, new AbortController().signal)
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ count: 2 }))
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(new Response(null, { status: 503 })),
  )
  expect(await run()).toEqual({ count: 2 })
  await expect(run()).rejects.toThrow()
  await expect(run()).rejects.toThrow('503')
  vi.stubGlobal('fetch', (_url: string, options: RequestInit) => options.signal?.throwIfAborted())
  await expect(request('/test', schema, AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' })
})
