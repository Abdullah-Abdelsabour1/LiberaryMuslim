// Channel provenance is documented in LECTURES.md. A channel name is never treated as a speaker credit.
const amer = { id: 'ahmed-amer', name: 'أحمد عامر' }
const othman = { id: 'othman-alkhamees', name: 'عثمان الخميس' }
export const sources = [
  {
    id: 'UCah56qawts736uNxZA3inLQ',
    playlists: [
      { title: 'مجالس القرآن - تدبر سورة إبراهيم - أحمد عامر', categories: ['tafsir'], speaker: amer },
      { title: 'مجالس القرآن - تدبر الجزء ٢٧ و٢٨ و٢٩ - أحمد عامر', categories: ['tafsir'], speaker: amer },
      { title: 'قصص السنة - أحمد عامر', categories: ['hadith'], speaker: amer },
    ],
  },
  {
    handle: '@othmanalkamees',
    playlists: [
      { title: 'شرح كتاب التوحيد', categories: ['creed'], speaker: othman },
      { title: 'مجالس صحيح مسلم', categories: ['hadith'], speaker: othman },
    ],
  },
  { id: 'UC87hmYpPnVdgmv4bvs0V-eg', playlists: [] },
]

// Reviewed against the Arabic audio catalog. IDs refer to materials, not individual MP3 files.
export const audioSources = [
  { id: 2843354, categories: [] }, // دورة تأسيسية في الدعوة
  { id: 2842940, categories: ['fiqh', 'worship'] }, // شروط الصلاة وأركانها وواجباتها
  { id: 2837959, categories: ['creed'] }, // شرح أصول السنة للحميدي
  { id: 2837907, categories: ['creed'] }, // شرح فصول من حادي الأرواح
  { id: 2837906, categories: ['seerah'] }, // شرح فصول في معرفة نبينا ﷺ
  { id: 2837905, categories: ['fiqh', 'worship'] }, // شرح فضل صيام رمضان وقيامه
  { id: 2837904, categories: ['creed'] }, // شرح أبواب في حقيقة الإيمان
  { id: 2837901, categories: ['fiqh', 'worship'] }, // شرح مسند المناسك
  { id: 2837894, categories: ['seerah'] }, // شرح الأرجوزة الميئية
  { id: 2837893, categories: ['tafsir'] }, // شرح تفسير السعدي
  { id: 2837892, categories: ['creed'] }, // التقريرات على العقيدة الطحاوية
  { id: 2837883, categories: [] }, // إرشادات نافعة في حفظ العلم
  { id: 2837880, categories: ['tafsir'] }, // شرح الواضحة في بيان الفاتحة
  { id: 2837879, categories: ['tafsir'] }, // شرح المفسر من القرآن الميسر
  { id: 2837868, categories: ['seerah'] }, // شرح المنيرة في مهم علم السيرة
]
