import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { load, remove, save } from '@/shared/storage'
import { calculateQibla, type Coordinates } from './calculation'

const storageKey = 'qibla-location-v1'
const locationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timestamp: z.number().min(0).max(8640000000000000),
  accuracy: z.number().nonnegative().optional(),
  source: z.enum(['device', 'manual']),
})
const errors: Record<number, string> = {
  1: 'لم يُسمح بالوصول إلى الموقع. يمكنك تغيير الإذن أو إدخال الإحداثيات يدويًا.',
  2: 'تعذّر الحصول على الموقع. جرّب مرة أخرى أو أدخل الإحداثيات يدويًا.',
  3: 'انتهت مهلة تحديد الموقع. جرّب مرة أخرى أو أدخل الإحداثيات يدويًا.',
}

export function useQiblaLocation() {
  const [saved, setSaved] = useState(() => load(storageKey, locationSchema.nullable(), null))
  const [location, setLocation] = useState(saved)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [storageError, setStorageError] = useState('')
  const request = useRef(0)

  useEffect(
    () => () => {
      request.current += 1
    },
    [],
  )

  function locate() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setError(
        window.isSecureContext
          ? 'هذا المتصفح لا يدعم تحديد الموقع.'
          : 'يتطلب تحديد الموقع اتصالًا آمنًا (HTTPS).',
      )
      return
    }
    const id = ++request.current
    setPending(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      ({ coords, timestamp }) => {
        if (id !== request.current) return
        setPending(false)
        if (!calculateQibla(coords)) {
          setError(errors[2])
          return
        }
        const { latitude, longitude, accuracy } = coords
        setLocation({
          latitude,
          longitude,
          accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : undefined,
          timestamp,
          source: 'device',
        })
      },
      ({ code }) => {
        if (id !== request.current) return
        setPending(false)
        setError(errors[code] ?? errors[2])
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    )
  }

  function choose(coordinates: Coordinates) {
    request.current += 1
    setPending(false)
    setError('')
    setLocation({ ...coordinates, timestamp: Date.now(), source: 'manual' })
  }

  function saveLocation() {
    if (!location) return
    if (save(storageKey, location)) {
      setSaved(location)
      setStorageError('')
    } else setStorageError('تعذّر حفظ الموقع في هذا المتصفح.')
  }

  function forgetLocation() {
    if (remove(storageKey)) {
      setSaved(null)
      setStorageError('')
    } else setStorageError('تعذّر حذف الموقع المحفوظ من هذا المتصفح.')
  }

  return { location, pending, error, locate, choose, saved, saveLocation, forgetLocation, storageError }
}
