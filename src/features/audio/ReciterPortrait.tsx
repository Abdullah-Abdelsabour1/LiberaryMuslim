import { useState } from 'react'
import photos from './reciterPortraits.json'

const portraits: Readonly<Record<string, string>> = photos

export function ReciterPortrait({ id, name }: { id?: number; name?: string }) {
  const [unavailable, setUnavailable] = useState(false)
  const path = portraits[String(id)]
  return (
    <span className="audio-portrait" aria-hidden="true">
      <span>{name?.trim().charAt(0) || <i className="fa-solid fa-headphones" />}</span>
      {path && !unavailable && (
        <img
          src={'https://bayanquran.com' + path}
          alt=""
          width="128"
          height="128"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setUnavailable(true)}
        />
      )}
    </span>
  )
}
