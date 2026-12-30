import { PageHead } from '@/shared/PageHead'
import { useState, type FormEvent } from 'react'
import { toast } from '@/shared/ui'

export default function Contact() {
  const [errors, setErrors] = useState<Record<string, boolean>>({}),
    [sending, setSending] = useState(false)
  function validate(field: HTMLInputElement | HTMLTextAreaElement) {
    const invalid = !field.checkValidity() || !field.value.trim()
    setErrors((last) => ({ ...last, [field.id]: invalid }))
    return !invalid
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Array.from(form.elements).filter(
      (x) => x instanceof HTMLInputElement || x instanceof HTMLTextAreaElement,
    )
    const invalid = fields.filter((f) => !validate(f))
    if (invalid.length) {
      invalid[0].focus()
      return
    }
    if (sending) return
    setSending(true)
    try {
      const email = await import('@emailjs/browser').catch(() => null)
      if (!email) {
        toast('تعذّر تحميل خدمة البريد. تحقق من اتصالك بالإنترنت', true)
        return
      }
      await email.send(
        'service_una6syr',
        'template_rclnlzd',
        { from_name: fields[0].value, email: fields[1].value, message: fields[2].value },
        { publicKey: '_EoP7BOhdmdY-HSjw' },
      )
      toast('تم ارسال الرساله بنجاح')
      form.reset()
    } catch {
      toast('حدث خطأ أثناء إرسال الرسالة', true)
    } finally {
      setSending(false)
    }
  }
  return (
    <main id="main">
      <PageHead label="تواصل معنا" title="تواصل معنا" description="يسعدنا استقبال اقتراحاتك وملاحظاتك." />
      <section className="section section--tight container container--narrow contact">
        <div className="card contact-card">
          <form className="contact-form" id="form" noValidate onSubmit={submit}>
            <div className={errors.name ? 'field has-error' : 'field'}>
              <label className="label" htmlFor="name">
                الاسم
              </label>
              <input
                type="text"
                id="name"
                className="input"
                autoComplete="name"
                required
                aria-describedby="name-err"
                onBlur={(e) => validate(e.currentTarget)}
                onChange={(e) => {
                  if (errors.name) validate(e.currentTarget)
                }}
                aria-invalid={errors.name}
              />
              <span className="field__error" id="name-err">
                من فضلك أدخل اسمك.
              </span>
            </div>
            <div className={errors.email ? 'field has-error' : 'field'}>
              <label className="label" htmlFor="email">
                البريد الإلكتروني
              </label>
              <input
                type="email"
                id="email"
                className="input"
                autoComplete="email"
                inputMode="email"
                dir="ltr"
                style={{ textAlign: 'right' }}
                required
                aria-describedby="email-err"
                onBlur={(e) => validate(e.currentTarget)}
                onChange={(e) => {
                  if (errors.email) validate(e.currentTarget)
                }}
                aria-invalid={errors.email}
              />
              <span className="field__error" id="email-err">
                من فضلك أدخل بريداً إلكترونياً صحيحاً.
              </span>
            </div>
            <div className={errors.message ? 'field has-error' : 'field'}>
              <label className="label" htmlFor="message">
                الرسالة
              </label>
              <textarea
                id="message"
                className="textarea"
                required
                aria-describedby="message-err"
                onBlur={(e) => validate(e.currentTarget)}
                onChange={(e) => {
                  if (errors.message) validate(e.currentTarget)
                }}
                aria-invalid={errors.message}
              ></textarea>
              <span className="field__error" id="message-err">
                من فضلك اكتب رسالتك.
              </span>
            </div>
            <button
              type="submit"
              disabled={sending}
              className={'btn btn--lg submit' + (sending ? ' is-loading' : '')}
            >
              <i className="fa-solid fa-paper-plane" aria-hidden="true"></i> إرسال
            </button>
          </form>
          <div className="contact-art" aria-hidden="true">
            <img src="/images/contact-library.webp" alt="" width="900" height="900" decoding="async" />
          </div>
        </div>
      </section>
    </main>
  )
}
