const nodemailer = require('nodemailer')
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env
const port = Number(SMTP_PORT || 587)
const transport = nodemailer.createTransport({
  host: SMTP_HOST, port, secure: port === 465,
  requireTLS: process.env.NODE_ENV === 'production' && port !== 465,
  auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  connectionTimeout:10000, socketTimeout:15000
})
async function send(to,subject,link) {
  try {
    const result = await transport.sendMail({from:MAIL_FROM,to,subject,text:subject+'\n'+link})
    return result.accepted.length === 1
  } catch(error) {
    console.error('SMTP delivery failed',error.code)
    return false
  }
}
exports.sendVerificationEmail = (to,link) => send(to,'Verify your Synith AI email',link)
exports.sendPasswordResetEmail = (to,link) => send(to,'Reset your Synith AI password',link)
