import { useEffect } from 'react'
import { useParams } from 'react-router'
import { Shell, Feedback, HadithCard } from '../components/Common'
import { useDetails } from '../hooks/queries'
import { useHadithStorage, update } from '../hooks/storage'
export default function Details() {
  const { hadithId = '' } = useParams()
  const result = useDetails(hadithId)
  const { font } = useHadithStorage()
  const item = result.data
  useEffect(() => {
    if (item)
      update((s) => ({ ...s, recent: [item, ...s.recent.filter((h) => h.id !== item.id)].slice(0, 8) }))
  }, [item])
  return (
    <Shell title="تفاصيل الحديث">
      <label className="hd-font">
        حجم الخط{' '}
        <input
          type="range"
          min="18"
          max="32"
          value={font}
          onChange={(e) => update((s) => ({ ...s, font: Number(e.target.value) }))}
        />
      </label>
      <Feedback pending={result.isPending} error={result.error} retry={() => void result.refetch()} />
      {item && <HadithCard item={item} details />}
    </Shell>
  )
}
