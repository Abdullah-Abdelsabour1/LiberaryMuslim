import { PageHead } from '@/shared/PageHead'
import { Search, useFilter } from '@/shared/ui'

const questions = [
  { question: 'ما هو أول مسجد بني في الإسلام؟', answer: 'مسجد قباء' },
  { question: 'من هو النبي الذي ابتلعه الحوت؟', answer: 'النبي يونس عليه السلام' },
  { question: 'كم عدد سور القرآن الكريم؟', answer: '١١٤ سورة' },
  { question: 'ما هي السورة التي تعادل ثلث القرآن؟', answer: 'سورة الإخلاص' },
  { question: 'من هو الصحابي الملقب بالفاروق؟', answer: 'عمر بن الخطاب رضي الله عنه' },
  { question: 'ما هو الركن الأول من أركان الإسلام؟', answer: 'الشهادتان' },
  { question: 'في أي شهر أنزل القرآن الكريم؟', answer: 'شهر رمضان' },
  { question: 'كم عدد أركان الإسلام؟', answer: 'خمسة أركان' },
  { question: 'من هو خاتم الأنبياء؟', answer: 'النبي محمد صلى الله عليه وسلم' },
  { question: 'ما هو الاسم الآخر لسورة الفاتحة؟', answer: 'أم الكتاب' },
  { question: 'كم عدد الصلوات المفروضة في اليوم والليلة؟', answer: 'خمس صلوات' },
  { question: 'من هو أول خليفة في الإسلام؟', answer: 'أبو بكر الصديق رضي الله عنه' },
  { question: 'ما هو أول بيت وضع للناس؟', answer: 'الكعبة المشرفة' },
  { question: 'من هو الصحابي الذي لقب بأسد الله؟', answer: 'حمزة بن عبد المطلب رضي الله عنه' },
  { question: 'ما هي أطول سورة في القرآن الكريم؟', answer: 'سورة البقرة' },
  { question: 'من هو أول نبي كتب بيده؟', answer: 'نبي الله إدريس عليه السلام' },
  { question: 'ما هي أقصر سورة في القرآن؟', answer: 'سورة الكوثر' },
  { question: 'كم عدد كلمات شهادة التوحيد؟', answer: 'سبع كلمات' },
  { question: 'ما هو اسم والدة النبي محمد صلى الله عليه وسلم؟', answer: 'آمنة بنت وهب' },
]

export default function Questions() {
  const filter = useFilter(questions, (x) => x.question + ' ' + x.answer)
  return (
    <main id="main">
      <PageHead label="سؤال وجواب" title="سؤال وجواب" description="أسئلة وأجوبة إسلامية سريعة." />
      <section className="section section--tight container container--narrow QaA">
        <div className="toolbar">
          <Search
            label="ابحث في الأسئلة"
            accessibleName="ابحث في الأسئلة"
            value={filter.value}
            change={filter.change}
          />
          <p className="toolbar__count" id="faqCount" aria-live="polite" hidden={!filter.count}>
            {filter.count}
          </p>
        </div>
        <div className="faq" id="accordionExample">
          {questions.map(({ question, answer }, i) => (
            <details
              className="faq__item"
              name="faq"
              key={question}
              open={i === 0}
              hidden={!filter.items.includes(questions[i])}
            >
              <summary id={'heading' + i}>
                <span>{question}</span>
                <i className="fa-solid fa-chevron-down" aria-hidden="true" />
              </summary>
              <div className="faq__answer">
                <div className="faq__answer-inner">{answer}</div>
              </div>
            </details>
          ))}
        </div>
        <div className="empty" id="faqEmpty" hidden={!filter.empty}>
          <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <h2>لا توجد أسئلة مطابقة</h2>
          <p>جرّب كلمة أخرى.</p>
        </div>
      </section>
    </main>
  )
}
