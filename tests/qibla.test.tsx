import { StrictMode, type ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  angularDifference,
  calculateQibla,
  kaaba,
  normalizeAngle,
  parseDecimal,
} from '../src/features/qibla/calculation'
import { readHeading, useDeviceHeading } from '../src/features/qibla/useDeviceHeading'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Qibla geometry', () => {
  // Rounded city-center benchmarks from myqiblafinder.com/assets/pages/city-directions.html.
  it.each([
    ['Riyadh', 24.7136, 46.6753, 243.8, 790],
    ['Cairo', 30.0444, 31.2357, 136.1, 1287],
    ['London', 51.5074, -0.1278, 119, 4794],
    ['Jakarta', -6.2088, 106.8456, 295.2, 7920],
    ['New York', 40.7128, -74.006, 58.5, 10306],
  ])('matches the published angle and distance for %s', (_city, latitude, longitude, angle, km) => {
    const result = calculateQibla({ latitude, longitude })
    expect(result?.bearing).toBeCloseTo(angle, 1)
    expect(Math.round(result!.distance)).toBe(km)
  })

  it('handles invalid coordinates, the Kaaba, its antipode and the poles', () => {
    expect(calculateQibla({ latitude: 91, longitude: 30 })).toBeNull()
    expect(calculateQibla({ latitude: 0, longitude: Infinity })).toBeNull()
    expect(calculateQibla({ latitude: 0, longitude: 181 })).toBeNull()
    expect(calculateQibla(kaaba)).toMatchObject({ bearing: null, distance: 0, reason: 'near' })
    expect(calculateQibla({ latitude: -kaaba.latitude, longitude: kaaba.longitude - 180 })).toMatchObject({
      bearing: null,
      reason: 'antipode',
    })
    expect(calculateQibla({ latitude: 90, longitude: 0 })).toMatchObject({ bearing: null, reason: 'pole' })
    expect(calculateQibla({ latitude: 0, longitude: -180 })?.bearing).toBeCloseTo(
      calculateQibla({ latitude: 0, longitude: 180 })!.bearing!,
    )
  })

  it('accepts local decimal input without coercing empty or out-of-range values', () => {
    expect(parseDecimal('−۲۴٫۵', 90)).toBe(-24.5)
    expect(parseDecimal('٠', 90)).toBe(0)
    expect(parseDecimal('90.00', 90)).toBe(90)
    for (const value of ['', ' ', '1e2', '٢٤٫٢٫٥', '90.01']) expect(parseDecimal(value, 90)).toBeNull()
  })
})

describe('device compass', () => {
  const flat = { alpha: 0, beta: 0, gamma: 0, absolute: true }

  it('uses circular turns and adjusts for the current screen orientation', () => {
    expect(angularDifference(1, 359)).toBe(2)
    expect(angularDifference(359, 1)).toBe(-2)
    expect(normalizeAngle(-1)).toBe(359)
    expect(readHeading({ ...flat, alpha: 90 }, 0).reading).toMatchObject({
      angle: 270,
      reference: 'unspecified',
    })
    expect(readHeading({ ...flat, alpha: 90 }, 90).reading?.angle).toBe(0)
    expect(readHeading({ ...flat, alpha: 270 }, 270).reading?.angle).toBe(0)
    expect(readHeading({ ...flat, alpha: 180 }, 180).reading?.angle).toBe(0)
  })

  it('recognizes a magnetic heading, rejects relative data and checks tilt and accuracy', () => {
    expect(readHeading({ ...flat, absolute: false }, 0).reading).toBeNull()
    expect(readHeading({ ...flat, beta: 45 }, 0).status).toBe('tilted')
    expect(readHeading({ ...flat, webkitCompassHeading: 25, webkitCompassAccuracy: -1 }, 0).status).toBe(
      'lowAccuracy',
    )
    expect(readHeading({ ...flat, absolute: false, webkitCompassHeading: 25 }, 90).reading).toEqual({
      angle: 115,
      reference: 'magnetic',
      accuracy: undefined,
    })
  })

  it('registers listeners only after user activation and cleans them up in StrictMode', async () => {
    vi.stubGlobal('isSecureContext', true)
    const requestPermission = vi.fn(async () => 'granted')
    vi.stubGlobal('DeviceOrientationEvent', { requestPermission })
    const add = vi.spyOn(window, 'addEventListener')
    const remove = vi.spyOn(window, 'removeEventListener')
    const wrapper = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>
    const { result, unmount } = renderHook(useDeviceHeading, { wrapper })

    expect(requestPermission).not.toHaveBeenCalled()
    expect(add.mock.calls.filter(([name]) => name.startsWith('deviceorientation'))).toHaveLength(0)
    await act(async () => result.current.enable())
    const handlers = add.mock.calls.filter(([name]) => name.startsWith('deviceorientation'))
    expect(requestPermission).toHaveBeenCalledTimes(1)
    expect(requestPermission).toHaveBeenCalledWith(true)
    expect(handlers.map(([name]) => name)).toEqual(['deviceorientationabsolute', 'deviceorientation'])
    unmount()
    for (const [name, listener] of handlers) expect(remove).toHaveBeenCalledWith(name, listener)
  })
})
