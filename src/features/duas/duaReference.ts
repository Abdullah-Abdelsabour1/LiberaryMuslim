const referenceNames: ReadonlyArray<readonly [pattern: RegExp, arabic: string]> = [
  [/\bQuran\b/gi, 'القرآن الكريم'],
  [/\bSahih al-Bukhari\b/gi, 'صحيح البخاري'],
  [/\bSahih Muslim\b/gi, 'صحيح مسلم'],
  [/\bJami at-Tirmidhi\b/gi, 'جامع الترمذي'],
  [/\bSunan Abi Dawud\b/gi, 'سنن أبي داود'],
  [/\bSunan Ibn Majah\b/gi, 'سنن ابن ماجه'],
  [/\bAn-Nasai,\s*Al-Kubra\b/gi, 'السنن الكبرى للنسائي'],
  [/\bAn-Nasai\b/gi, 'النسائي'],
  [/\bAl-Muwatta['’]?/gi, 'الموطأ'],
  [/\bIbn As-Sunni\b/gi, 'ابن السني'],
  [/\bIbn Hibban\b/gi, 'ابن حبان'],
  [/\bAl-Bayhaqi\b/gi, 'البيهقي'],
  [/\bAl-Azraqi\b/gi, 'الأزرقي'],
  [/\bAl-Hakim\b/gi, 'الحاكم'],
  [/\bAhmad\b/gi, 'أحمد'],
  [/\bMalik\b/gi, 'مالك'],
]

export function formatDuaReference(reference: string) {
  return referenceNames
    .reduce((text, [pattern, arabic]) => text.replace(pattern, arabic), reference)
    .replace(/,\s*/g, '، ')
}
