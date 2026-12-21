// Requires an isolated local copy of the 45-song catalog and a signed-in
// Elite test account. This starts playback and increments the local play counts.
async page => {
  const origin = new URL(page.url())
  if (!['127.0.0.1', 'localhost'].includes(origin.hostname)) throw new Error('Use the local test app')
  await page.goto(new URL('/home', origin).href)
  await page.getByRole('button', {name: 'Discover',exact:true}).click()
  await page.locator('.song-card').nth(44).waitFor({timeout: 6000})
  const titles = await page.locator('.song-title').allTextContents()
  if (titles.length !== 45) throw new Error('Expected 45 recordings')
  const ids = new Set()
  const audio = page.locator('audio')
  const lines = page.getByRole('region', {name: 'Song lyrics'}).getByRole('button')
  const next = page.getByTitle('Next', {exact: true})

  for (const [index, title] of titles.entries()) {
    const response = page.waitForResponse(r => r.url().includes('/api/songs/lyrics?'), {timeout: 21000})
    if (!index) {
      await page.locator('.song-title').first().click()
      await page.getByTitle('Open full screen').click()
    } else {
      await next.click()
    }
    const result = await response
    const id = new URL(result.url()).searchParams.get('songId')
    if (!id || ids.has(id) || !result.ok()) throw new Error('Missing or duplicate lyrics for ' + title)
    ids.add(id)
    const {lyrics} = await result.json()
    await lines.first().waitFor({timeout: 4000})
    if (await page.locator('.fs-song-title').textContent() !== title) throw new Error('Unexpected track')
    const duration = await audio.evaluate(element => element.duration)
    const times = lyrics.split('\n').map(line => line.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*\S/))
      .filter(Boolean).map(m => Number(m[1]) * 60 + Number(m[2])).filter(t => t < duration)
    if (times.length < 5 || times.length !== await lines.count()) throw new Error('Missing cues for ' + title)

    const cue = times.findIndex((time, i) => time > 1 && (!i || time - times[i - 1] > 1.2))
    await audio.evaluate((element, time) => { element.currentTime = time - 0.32 }, times[cue])
    await page.waitForFunction(({cue, time}) => {
      const audio = document.querySelector('audio')
      return !audio.paused && audio.currentTime >= time && audio.currentTime < time + 0.5 &&
        document.querySelectorAll('.fs-lyrics-scroll button')[cue]?.getAttribute('aria-current') === 'true'
    }, {cue, time: times[cue]}, {timeout: 3000})

    await page.locator('.fs-play').click()
    for (const fraction of [0.78, 0.22]) {
      const i = Math.floor(fraction * times.length)
      await lines.nth(i).click()
      await page.waitForFunction(({i, time}) => {
        const audio = document.querySelector('audio')
        return audio.paused && !audio.seeking && !audio.error && Math.abs(audio.currentTime - time) < 0.12 &&
          document.querySelectorAll('.fs-lyrics-scroll button')[i]?.getAttribute('aria-current') === 'true'
      }, {i, time: times[i]}, {timeout: 3000})
    }
  }
  return {recordings: ids.size, transitions: ids.size, seeks: ids.size * 2}
}
