// With the app on localhost:5173 and playwright-cli open, run
// playwright-cli run-code --filename=client/test/billing-availability.browser.js
async page => {
  const context = await page.context().browser().newContext()
  try {
    const tab = await context.newPage()
    let billing = false
    let payments = 0
    let status = 'free'
    await tab.addInitScript(() => {
      localStorage.setItem('user', JSON.stringify({ id: 11, role: 'user', username: 'QA' }))
      localStorage.setItem('token', 'test-only')
    })
    await tab.route('**/api/**', async route => {
      const path = new URL(route.request().url()).pathname
      if (path === '/api/services') {
        if (billing === 'offline') return route.abort('failed')
        return route.fulfill({ json: { billing } })
      }
      if (path === '/api/library/saved') return route.fulfill({json:{albums:[],playlists:[]}})
      if (path === '/api/stripe/status') return route.fulfill({ json: { status } })
      if (path === '/api/auth/notifications/wait') return route.fulfill({ status: 401, json: {} })
      if (path.startsWith('/api/stripe/')) payments++
      return route.fulfill({ json: [] })
    })

    const button = name => tab.getByRole('button', { name }).first()
    const upgrade = button(/Upgrade to Elite/)
    const origin = new URL(page.url())
    if (!['127.0.0.1','localhost'].includes(origin.hostname)) throw Error('Use the local test app')
    await tab.goto(new URL('/home',origin).href, { waitUntil: 'domcontentloaded' })
    await button(/My profile/).click()
    await button(/Subscription & billing/).click()
    await button(/Billing unavailable/i).waitFor({ timeout: 3000 })
    billing = true
    await tab.evaluate(() => window.dispatchEvent(new Event('focus')))
    await upgrade.waitFor({ timeout: 3000 })
    if (!await upgrade.isEnabled()) throw Error('Billing stayed disabled after returning to the tab')

    billing = 'offline'
    await tab.reload({ waitUntil: 'domcontentloaded' })
    await button(/My profile/).click()
    await button(/Subscription & billing/).click()
    await button(/Retry billing check/).waitFor({ timeout: 3000 })
    billing = true
    await button(/Retry billing check/).click()
    await upgrade.waitFor({ timeout: 3000 })
    if (!await upgrade.isEnabled() || payments) throw Error('Retry must only refresh billing availability')
    status = 'premium'
    await tab.evaluate(() => window.dispatchEvent(new Event('focus')))
    await button(/Manage \/ Cancel Subscription/).waitFor({ timeout: 3000 })
    status = 'free'
    await tab.evaluate(() => window.dispatchEvent(new Event('focus')))
    await upgrade.waitFor({ timeout: 3000 })
    return 'Billing recovery and subscription refresh passed'
  } finally {
    await context.close()
  }
}
