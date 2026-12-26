import { useState } from 'react'
import { Link } from 'react-router'
import { Search, normalize, fmt } from '@/shared/ui'
import { Shell, HadithCard, base } from '../components/Common'
import { useHadithStorage } from '../hooks/storage'
export default function Favorites() {
  const { favorites } = useHadithStorage()
  const [q, setQ] = useState('')
  const items = favorites.filter((h) =>
    normalize([h.text, h.title, h.reference].join(' ')).includes(normalize(q)),
  )
  return (
    <Shell title="الأحاديث المحفوظة">
      <p>{fmt(favorites.length)} حديث محفوظ على جهازك</p>
      <Search label="ابحث في المحفوظات" value={q} change={setQ} />
      {!items.length ? (
        <div className="card card--pad empty">
          <p>{favorites.length ? 'لا توجد نتائج مطابقة.' : 'لم تحفظ أي حديث بعد.'}</p>
          <Link className="btn" to={base + '/explore'}>
            تصفح الأحاديث
          </Link>
        </div>
      ) : (
        <div className="hd-list">
          {items.map((item) => (
            <HadithCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </Shell>
  )
}
