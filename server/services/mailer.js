const { mailProvider } = require('../environment')
const nodemailer = require('nodemailer')
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env
const port = Number(SMTP_PORT || 587)
const transport = mailProvider === 'smtp' && nodemailer.createTransport({
  host: SMTP_HOST, port, secure: port === 465,
  requireTLS: process.env.NODE_ENV === 'production' && port !== 465,
  auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  connectionTimeout:10000, socketTimeout:15000
})
async function send(to,subject,description,link) {
  const text = [subject, description, link].join('\n\n')
  if (!mailProvider) return false
  try {
    if (mailProvider === 'brevo') {
      const result = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: {'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json'},
        body: JSON.stringify({
          sender: {name: 'Synith AI', email: process.env.BREVO_FROM_EMAIL},
          to: [{email: to}], subject, textContent: text
        })
      })
      if (result.status !== 201) {
        console.error('Brevo delivery failed', result.status)
        await result.body?.cancel()
        return false
      }
      return Boolean((await result.json()).messageId)
    }
    const result = await transport.sendMail({from:MAIL_FROM,to,subject,text})
    return result.accepted.length === 1
  } catch(error) {
    console.error('Email delivery failed', mailProvider, error.name)
    return false
  }
}
exports.sendVerificationEmail = (to,link) => send(to,'Verify your Synith AI email',
  'Confirm your email below. If you did not create this account, ignore this message.',link)
exports.sendPasswordResetEmail = (to,link) => send(to,'Reset your Synith AI password',
  'This link expires in one hour. Ignore this email if you did not request a password reset.',link)
