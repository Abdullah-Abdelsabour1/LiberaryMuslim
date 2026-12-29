import { useEffect, useState } from 'react'
import { z } from 'zod'
import { load, save } from '@/shared/storage'
import { toast } from '@/shared/ui'
import { duaSchema, type Dua } from './useDuas'

const key = 'dua-favorites-v1'
const favoritesSchema = z.array(duaSchema)
const restore = () => load(key, favoritesSchema, [])

export function useFavoriteDuas() {
  const [favorites, setFavorites] = useState(restore)

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) setFavorites(restore())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function toggle(dua: Dua) {
    const saved = favorites.some(({ id }) => id === dua.id)
    const next = saved ? favorites.filter(({ id }) => id !== dua.id) : [dua, ...favorites]
    if (!save(key, next)) {
      toast('تعذّر تحديث المفضلة على هذا الجهاز.', true)
      return false
    }
    setFavorites(next)
    toast(saved ? 'تمت إزالة الدعاء من المفضلة' : 'تم حفظ الدعاء في المفضلة')
    return true
  }

  return { favorites, toggle }
}
