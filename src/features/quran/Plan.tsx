import { PageHead } from '@/shared/PageHead'
export default function Plan() {
  return (
    <main id="main">
      <PageHead
        label="خطة ختم القرآن"
        title="خطة ختم القرآن الكريم"
        description="عدد الصفحات التي تقرؤها في كل صلاة بحسب عدد الختمات."
        parent={{ href: '/quran', label: 'القرآن الكريم' }}
      />
      <section className="section section--tight container plan">
        <div className="card plan-table-wrap">
          <table className="plan-table">
            <caption className="sr-only">عدد الصفحات المقروءة في كل صلاة بحسب عدد الختمات</caption>
            <thead>
              <tr>
                <th scope="col">عدد الختمات</th>
                <th scope="col">الفجر</th>
                <th scope="col">الظهر</th>
                <th scope="col">العصر</th>
                <th scope="col">المغرب</th>
                <th scope="col">العشاء</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">مرة واحدة</th>
                <td data-label="الفجر">٤ صفحات</td>
                <td data-label="الظهر">٤ صفحات</td>
                <td data-label="العصر">٤ صفحات</td>
                <td data-label="المغرب">٤ صفحات</td>
                <td data-label="العشاء">٤ صفحات</td>
              </tr>
              <tr>
                <th scope="row">مرتين</th>
                <td data-label="الفجر">٨ صفحات</td>
                <td data-label="الظهر">٨ صفحات</td>
                <td data-label="العصر">٨ صفحات</td>
                <td data-label="المغرب">٨ صفحات</td>
                <td data-label="العشاء">٨ صفحات</td>
              </tr>
              <tr>
                <th scope="row">ثلاث مرات</th>
                <td data-label="الفجر">١٢ صفحة</td>
                <td data-label="الظهر">١٢ صفحة</td>
                <td data-label="العصر">١٢ صفحة</td>
                <td data-label="المغرب">١٢ صفحة</td>
                <td data-label="العشاء">١٢ صفحة</td>
              </tr>
              <tr>
                <th scope="row">أربع مرات</th>
                <td data-label="الفجر">١٦ صفحة</td>
                <td data-label="الظهر">١٦ صفحة</td>
                <td data-label="العصر">١٦ صفحة</td>
                <td data-label="المغرب">١٦ صفحة</td>
                <td data-label="العشاء">١٦ صفحة</td>
              </tr>
              <tr>
                <th scope="row">خمس مرات</th>
                <td data-label="الفجر">٢٠ صفحة</td>
                <td data-label="الظهر">٢٠ صفحة</td>
                <td data-label="العصر">٢٠ صفحة</td>
                <td data-label="المغرب">٢٠ صفحة</td>
                <td data-label="العشاء">٢٠ صفحة</td>
              </tr>
              <tr>
                <th scope="row">ست مرات</th>
                <td data-label="الفجر">٢٤ صفحة</td>
                <td data-label="الظهر">٢٤ صفحة</td>
                <td data-label="العصر">٢٤ صفحة</td>
                <td data-label="المغرب">٢٤ صفحة</td>
                <td data-label="العشاء">٢٤ صفحة</td>
              </tr>
              <tr>
                <th scope="row">سبع مرات</th>
                <td data-label="الفجر">٢٨ صفحة</td>
                <td data-label="الظهر">٢٨ صفحة</td>
                <td data-label="العصر">٢٨ صفحة</td>
                <td data-label="المغرب">٢٨ صفحة</td>
                <td data-label="العشاء">٢٨ صفحة</td>
              </tr>
              <tr>
                <th scope="row">ثماني مرات</th>
                <td data-label="الفجر">٣٢ صفحة</td>
                <td data-label="الظهر">٣٢ صفحة</td>
                <td data-label="العصر">٣٢ صفحة</td>
                <td data-label="المغرب">٣٢ صفحة</td>
                <td data-label="العشاء">٣٢ صفحة</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
