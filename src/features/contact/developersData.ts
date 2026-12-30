export type Developer = {
  id: string
  name: string
  role: string
  roleLanguage?: string
  photo?: { src: string; width: number; height: number }
  description?: string
  skills?: readonly string[]
  links?: readonly { label: string; href: string; icon: string }[]
}

export const developers: readonly Developer[] = [
  {
    id: 'abdullah-abdelsabour-ali',
    name: 'عبدالله عبدالصبور علي',
    role: 'Full stack developer',
    roleLanguage: 'en',
    photo: { src: '/images/developerName  .PNG', width: 1080, height: 1080 },
    links: [
      {
        label: 'فيسبوك',
        href: 'https://www.facebook.com/profile.php?id=100014188038801&mibextid=ZbWKwL',
        icon: 'fa-brands fa-facebook',
      },
      {
        label: 'واتساب',
        href: 'https://wa.me/201129207984',
        icon: 'fa-brands fa-whatsapp',
      },
      {
        label: 'لينكدإن',
        href: 'https://www.linkedin.com/in/abdullahabdelsaboor/',
        icon: 'fa-brands fa-linkedin',
      },
    ],
  },
]
