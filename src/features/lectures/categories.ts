export const lectureCategories = {
  tafsir: { label: 'التفسير', query: 'تفسير القرآن|مجالس القرآن|تدبر القرآن' },
  hadith: { label: 'الحديث', query: 'شرح الحديث|الأربعين النووية|صحيح مسلم|صحيح البخاري' },
  seerah: { label: 'السيرة', query: 'السيرة النبوية|غزوات الرسول|الهجرة النبوية' },
  creed: { label: 'العقيدة', query: 'العقيدة الإسلامية|التوحيد|أركان الإيمان' },
  fiqh: { label: 'الفقه', query: 'الفقه الإسلامي|أحكام الفقه|شرح كتاب الفقه' },
  manners: { label: 'الأخلاق والمواعظ', query: 'الأخلاق الإسلامية|المواعظ|الصدق|الصبر' },
  purification: { label: 'التزكية', query: 'تزكية النفس|أمراض القلوب|الإخلاص|التوبة' },
  family: { label: 'الأسرة', query: 'الأسرة المسلمة|الزواج|تربية الأبناء' },
  history: { label: 'التاريخ', query: 'التاريخ الإسلامي|الخلافة|الفتوحات' },
  prophets: { label: 'قصص الأنبياء', query: 'قصص الأنبياء|قصة موسى|قصة إبراهيم|قصة يوسف' },
  worship: { label: 'العبادات', query: 'الصلاة|الصيام|الزكاة|الحج' },
}

export type LectureCategory = keyof typeof lectureCategories

export function isLectureCategory(value: string): value is LectureCategory {
  return Object.hasOwn(lectureCategories, value)
}
