import { useEffect, useRef, useState } from 'react'
import { angularDifference, normalizeAngle } from './calculation'

type Orientation = Pick<DeviceOrientationEvent, 'alpha' | 'beta' | 'gamma' | 'absolute'> & {
  webkitCompassHeading?: number
  webkitCompassAccuracy?: number
}
type Reading = { angle: number; reference: 'magnetic' | 'unspecified'; accuracy?: number }
type Status =
  | 'off'
  | 'permission'
  | 'waiting'
  | 'unsupported'
  | 'denied'
  | 'insecure'
  | 'unavailable'
  | 'tilted'
  | 'lowAccuracy'
  | 'reading'
type Snapshot = { status: Status; reading: Reading | null }

const rad = Math.PI / 180
const startTimeout = 4000
const maxCompassAccuracy = 25

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function readHeading(event: Orientation, screenAngle: number): Snapshot {
  const { alpha, beta, gamma, webkitCompassHeading, webkitCompassAccuracy } = event
  // Safari documents webkitCompassHeading as magnetic. Absolute alpha alone does not specify the north reference.
  const magnetic = isNumber(webkitCompassHeading) && webkitCompassHeading >= 0 && webkitCompassHeading <= 360
  const raw = magnetic
    ? webkitCompassHeading
    : event.absolute && isNumber(alpha) && alpha >= 0 && alpha < 360
      ? -alpha
      : null
  if (raw === null) return { status: 'unavailable', reading: null }
  if (
    !isNumber(beta) ||
    !isNumber(gamma) ||
    Math.abs(beta) > 20 ||
    Math.abs(gamma) > 20 ||
    Math.cos(beta * rad) * Math.cos(gamma * rad) < Math.cos(20 * rad)
  ) {
    return { status: 'tilted', reading: null }
  }
  const accuracy = magnetic && isNumber(webkitCompassAccuracy) ? webkitCompassAccuracy : undefined
  if (accuracy !== undefined && (accuracy < 0 || accuracy > maxCompassAccuracy))
    return { status: 'lowAccuracy', reading: null }

  // Project screen-up onto the horizontal plane using the device's Z-X'-Y'' rotation.
  const x = Math.sin(screenAngle * rad)
  const y = Math.cos(screenAngle * rad)
  const east = Math.cos(gamma * rad) * x
  const north = Math.sin(beta * rad) * Math.sin(gamma * rad) * x + Math.cos(beta * rad) * y
  const offset = Math.atan2(east, north) / rad
  return {
    status: 'reading',
    reading: {
      angle: normalizeAngle(raw + offset),
      reference: magnetic ? 'magnetic' : 'unspecified',
      accuracy,
    },
  }
}

export function useDeviceHeading() {
  const [listening, setListening] = useState(false)
  const [detectedReference, setDetectedReference] = useState<Reading['reference'] | null>(null)
  const [snapshot, setSnapshot] = useState<Snapshot>({ status: 'off', reading: null })
  const request = useRef(0)

  useEffect(
    () => () => {
      request.current += 1
    },
    [],
  )

  async function enable() {
    const id = ++request.current
    const orientation = window.DeviceOrientationEvent as
      | (typeof DeviceOrientationEvent & {
          requestPermission?: (absolute?: boolean) => Promise<PermissionState>
        })
      | undefined
    if (!window.isSecureContext || !orientation) {
      setSnapshot({ status: window.isSecureContext ? 'unsupported' : 'insecure', reading: null })
      return
    }
    setSnapshot({ status: 'permission', reading: null })
    try {
      const permission = await orientation.requestPermission?.(true)
      if (request.current !== id) return
      if (permission && permission !== 'granted') {
        setSnapshot({ status: 'denied', reading: null })
        return
      }
    } catch {
      if (request.current === id) setSnapshot({ status: 'denied', reading: null })
      return
    }
    setSnapshot({ status: 'waiting', reading: null })
    setListening(true)
  }

  function disable() {
    request.current += 1
    setListening(false)
    setDetectedReference(null)
    setSnapshot({ status: 'off', reading: null })
  }

  useEffect(() => {
    if (!listening) return
    const orientation = window.screen.orientation
    let timer: number
    let last: Reading | null = null
    let lastTime = -Infinity
    let lastScreen: number | undefined
    let lastStatus: Status = 'waiting'

    function expire() {
      last = null
      lastStatus = 'unavailable'
      setSnapshot({ status: 'unavailable', reading: null })
    }

    function onOrientation(event: DeviceOrientationEvent) {
      if (document.hidden) return
      const isWebKitReading = 'webkitCompassHeading' in event
      if (last?.reference === 'magnetic' && !isWebKitReading) return
      const screenAngle = orientation?.angle ?? window.orientation ?? 0
      const next = readHeading(event, screenAngle)
      // Relative events must not cancel a reading supplied by deviceorientationabsolute.
      if (next.status === 'unavailable' && !event.absolute && !isWebKitReading) return
      // Some browsers fire only when orientation changes, so silence also occurs while held still.
      window.clearTimeout(timer)
      const time = performance.now()
      const reset = last?.reference !== next.reading?.reference || lastScreen !== screenAngle
      if (next.status === lastStatus && (!next.reading || (!reset && time - lastTime < 65))) return
      if (next.reading && last && !reset && time - lastTime < 300) {
        const step = angularDifference(next.reading.angle, last.angle)
        if (Math.abs(step) < 15) next.reading.angle = last.angle + step * 0.42
      }
      last = next.reading
      lastTime = time
      lastScreen = screenAngle
      lastStatus = next.status
      if (next.reading) setDetectedReference(next.reading.reference)
      setSnapshot(next)
    }

    function resetOrientation() {
      window.clearTimeout(timer)
      last = null
      lastScreen = undefined
      lastStatus = 'waiting'
      setSnapshot({ status: 'waiting', reading: null })
      if (!document.hidden) timer = window.setTimeout(expire, startTimeout)
    }

    timer = window.setTimeout(expire, startTimeout)
    window.addEventListener('deviceorientationabsolute', onOrientation)
    window.addEventListener('deviceorientation', onOrientation)
    document.addEventListener('visibilitychange', resetOrientation)
    if (orientation) orientation.addEventListener('change', resetOrientation)
    else window.addEventListener('orientationchange', resetOrientation)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('deviceorientationabsolute', onOrientation)
      window.removeEventListener('deviceorientation', onOrientation)
      document.removeEventListener('visibilitychange', resetOrientation)
      if (orientation) orientation.removeEventListener('change', resetOrientation)
      else window.removeEventListener('orientationchange', resetOrientation)
    }
  }, [listening])

  return { ...snapshot, detectedReference, listening, enable, disable }
}
