export function greeting(now: Date) {
  const h = now.getHours()
  let g, sub, ic
  if (h >= 4 && h < 12) {
    g = 'صباح الخير'
    sub = 'بارك الله لك في يومك، وابدأه بذكر الله.'
    ic = 'fa-sun'
  } else if (h >= 12 && h < 17) {
    g = 'طاب نهارك'
    sub = 'خذ لحظة بين الأعمال لتذكر الله وتجدد نيتك.'
    ic = 'fa-cloud-sun'
  } else if (h >= 17 && h < 21) {
    g = 'مساء الخير'
    sub = 'وقت أذكار المساء؛ اختم نهارك بالطمأنينة.'
    ic = 'fa-moon'
  } else {
    g = 'ليلة طيبة'
    sub = 'اجعل آخر ما تقوله أذكار النوم، ونم على طهارة.'
    ic = 'fa-star'
  }

  const greg = now.toLocaleDateString('ar', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  let hij = ''
  try {
    hij = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now)
  } catch {
    /* Intl calendar unavailable */
  }
  return { g, sub, ic, greg, hij }
}

/* occasion-aware reminders computed from the real calendar */
export function reminders(now: Date) {
  const list = [],
    wd = now.getDay()
  let hijDay = 0,
    hijMonth = 0
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
    }).formatToParts(now)
    parts.forEach(function (p) {
      if (p.type === 'day') hijDay = +p.value
      if (p.type === 'month') hijMonth = +p.value
    })
  } catch {
    /* Intl calendar unavailable */
  }
  if (hijMonth === 9)
    list.push({
      i: 'fa-moon',
      t: 'رمضان مبارك',
      d: 'أكثر من القرآن والدعاء، وتحرَّ ليلة القدر في العشر الأواخر.',
    })
  if (wd === 5)
    list.push({
      i: 'fa-mosque',
      t: 'اليوم الجمعة',
      d: 'أكثر من الصلاة على النبي ﷺ، واقرأ سورة الكهف، وتحرَّ ساعة الإجابة.',
    })
  if (wd === 1 || wd === 4)
    list.push({
      i: 'fa-utensils',
      t: wd === 1 ? 'اليوم الاثنين' : 'اليوم الخميس',
      d: 'يُستحب صيامه؛ فقد كان النبي ﷺ يتحرّى صيام الاثنين والخميس.',
    })
  if (hijMonth !== 9 && hijDay >= 13 && hijDay <= 15)
    list.push({
      i: 'fa-circle-half-stroke',
      t: 'الأيام البيض',
      d: 'اليوم من الأيام البيض (١٣ و١٤ و١٥ من الشهر الهجري)، ويُستحب صيامها.',
    })
  return list
}
