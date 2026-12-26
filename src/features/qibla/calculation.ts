export const kaaba = { latitude: 21.4225, longitude: 39.82617 }
export const alignmentTolerance = 5
const earthRadiusKm = 6371
const radians = Math.PI / 180

export type Coordinates = { latitude: number; longitude: number }

export function normalizeAngle(angle: number) {
  return ((angle % 360) + 360) % 360
}

export function angularDifference(target: number, current: number) {
  return normalizeAngle(target - current + 180) - 180
}

export function cardinalDirection(bearing: number) {
  const directions = ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب']
  return directions[Math.round(normalizeAngle(bearing) / 45) % directions.length]
}

export function parseDecimal(input: string, limit: number) {
  const value = input
    .trim()
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) % 16))
    .replace(/[٫,،]/g, '.')
    .replace(/^−/, '-')
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return null
  const number = Number(value)
  return Math.abs(number) <= limit ? number : null
}

export function calculateQibla({ latitude, longitude }: Coordinates) {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  )
    return null

  const from = latitude * radians
  const to = kaaba.latitude * radians
  const delta = (kaaba.longitude - longitude) * radians
  const haversine = Math.sin((to - from) / 2) ** 2 + Math.cos(from) * Math.cos(to) * Math.sin(delta / 2) ** 2
  const arc = 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, haversine))))
  const distance = arc * earthRadiusKm

  // Within 100 m of either singularity, small location errors can dominate the bearing.
  if (distance < 0.1 || Math.PI * earthRadiusKm - distance < 0.1) {
    return { distance, bearing: null, reason: distance < 0.1 ? 'near' : 'antipode' } as const
  }
  if (Math.abs(latitude) === 90) return { distance, bearing: null, reason: 'pole' } as const

  const y = Math.sin(delta) * Math.cos(to)
  const x = Math.cos(from) * Math.sin(to) - Math.sin(from) * Math.cos(to) * Math.cos(delta)
  return { distance, bearing: normalizeAngle(Math.atan2(y, x) / radians), reason: null }
}
