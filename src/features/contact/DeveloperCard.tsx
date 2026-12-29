import { useState } from 'react'
import type { Developer } from './developersData'

export function DeveloperCard({ developer }: { developer: Developer }) {
  const { id, name, role, roleLanguage, photo, description, skills, links } = developer
  const [failedImage, setFailedImage] = useState<string>()

  return (
    <article className="developer-profile card" aria-labelledby={'developer-name-' + id}>
      <div className="developer-profile__portrait">
        {photo && failedImage !== photo.src ? (
          <img
            src={photo.src}
            width={photo.width}
            height={photo.height}
            alt={'صورة المطوّر ' + name}
            decoding="async"
            onError={() => setFailedImage(photo.src)}
          />
        ) : (
          <i className="fa-regular fa-user" aria-hidden="true" />
        )}
      </div>
      <div className="developer-profile__content">
        <header>
          <h2 id={'developer-name-' + id}>{name}</h2>
          <p className="developer-profile__role">
            <span aria-hidden="true" />
            <bdi lang={roleLanguage}>{role}</bdi>
          </p>
        </header>
        {description && <p className="developer-profile__description">{description}</p>}
        {skills && skills.length > 0 && (
          <ul className="developer-profile__skills" role="list" aria-label="المهارات والتقنيات">
            {skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        )}
        {links && links.length > 0 && (
          <ul className="developer-profile__links" role="list" aria-label={'روابط ' + name}>
            {links.map(({ href, label, icon }) => (
              <li key={href}>
                <a className="btn btn--secondary" href={href} target="_blank" rel="noopener noreferrer">
                  <i className={icon} aria-hidden="true" />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  )
}
