// Run with playwright-cli run-code after signing in as an Elite test listener.
// Only the lyrics response is simulated. The player uses real local audio.
async page => {
  const origin = new URL(page.url())
  if (!['127.0.0.1', 'localhost'].includes(origin.hostname)) throw new Error('Use the local test app')
  await page.goto(new URL('/home', origin).href)
  await page.getByRole('button', {name: 'Discover',exact:true}).click()
  await page.locator('.song-card').nth(1).waitFor()

  const pattern = '**/api/songs/lyrics?*'
  let release
  const delayed = new Promise(resolve => { release = resolve })
  let firstUrl
  const lyrics = Array.from({length: 40}, (_, i) => '[00:' + (10 + i) + '.00]Test line ' + i).join('\n') + '\n[01:29.04]Fractional timestamp'
  const handler = async route => {
    firstUrl ??= route.request().url()
    if (route.request().url() === firstUrl) {
      await delayed
      await route.fulfill({json: {lyrics: 'Previous track'}}).catch(() => {}) // May already be aborted.
    } else {
      await route.fulfill({json: {lyrics, source: 'artist'}})
    }
  }
  await page.route(pattern, handler)
  try {
    await page.locator('.song-card .song-title').first().click()
    await Promise.all([
      page.waitForRequest(pattern, {timeout: 5000}),
      page.getByTitle('Open full screen').click()
    ])
    await page.getByTitle('Next', {exact: true}).click()
    const panel = page.getByRole('region', {name: 'Song lyrics'})
    await panel.getByText('Test line 0', {exact: true}).waitFor()
    release()
    await page.waitForTimeout(300)
    if (await panel.getByText('Previous track').count()) throw new Error('Stale lyrics after Next')

    await page.waitForFunction(() => document.querySelector('audio').duration > 90, null, {timeout: 4000})
    const target = panel.getByRole('button', {name: 'Test line 15', exact: true})
    await target.click({timeout: 3000})
    await page.waitForFunction(() => {
      const audio = document.querySelector('audio')
      return audio.currentTime >= 25 && audio.currentTime < 26 &&
        document.querySelector('.lyric-line-active')?.textContent === 'Test line 15'
    }, null, {timeout: 2000})
    // A paused seek can settle a couple of microseconds before the LRC time.
    await page.locator('.fs-play').click()
    if (!await page.locator('audio').evaluate(audio => audio.paused)) throw new Error('Expected paused audio')
    const precise = panel.getByRole('button', {name: 'Fractional timestamp', exact: true})
    await precise.click()
    await page.waitForFunction(() => document.querySelector('.lyric-line-active')?.textContent === 'Fractional timestamp', null, {timeout: 1800})
    const slider = page.getByRole('slider', {name: 'Playback position'})
    await slider.click({position: {x: Math.round((await slider.boundingBox()).width * 0.8), y: 3}})
    await page.waitForFunction(() => document.querySelector('.fs-lyrics-scroll').scrollTop > 100)
    await slider.press('Home')
    await page.waitForFunction(() => document.querySelector('.fs-lyrics-scroll').scrollTop === 0 &&
      !document.querySelector('.lyric-line-active'))
    return 'Track switch and rewind passed'
  } finally {
    release()
    await page.unroute(pattern, handler)
    await page.keyboard.press('Escape')
  }
}
