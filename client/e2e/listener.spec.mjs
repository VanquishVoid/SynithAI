import { test, expect } from '@playwright/test'

const artist = { id: 8, username: 'Radiohead' }
const songs = ['High and Dry', 'Fake Plastic Trees', 'Just', 'The Bends', 'My Iron Lung', 'Bones'].map(
  (title, i) => ({ id: i + 1, title, artist, artistId: 8, plays: 40 - i, duration: 63, genre: 'Rock' }),
)
const tracks = songs.map((song) => ({ id: song.id, song, songId: song.id, trackNo: song.id }))
const data = {
  '/api/services': { billing: true },
  '/api/songs/approved': songs,
  '/api/songs/history': songs,
  '/api/playlist/my': [{ id: 1, name: 'Late Night', visibility: 'private', tracks: [] }],
  '/api/albums/published': [{ id: 1, title: 'The Bends', artistId: 8, artist, tracks }],
  '/api/stripe/status': { status: 'free' },
  '/api/library/saved': { albums: [], playlists: [] },
  '/api/songs/my-usage': {
    dailyPlays: 3,
    playsRemaining: 17,
    dailyLimit: 20,
    skipsUsed: 1,
    skipsRemaining: 5,
    skipLimit: 6,
  },
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'user',
      JSON.stringify({ role: 'user', username: 'Mika Reyes', isVerified: false, id: 43 }),
    )
  })
  await page.route('**/api/**', (route) =>
    route.fulfill({ json: data[new URL(route.request().url()).pathname] || [] }),
  )
})
test('an album never opens a same-numbered private playlist', async ({ page }) => {
  await page.goto('/home')
  await page
    .getByRole('button', { name: /Browse|Discover/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Albums', exact: true }).click()
  await page.getByText('The Bends', { exact: true }).first().click()
  await expect(page.getByText(/Edit Details|Empty playlist/).first()).toHaveCount(0)
  await expect(page.getByText('High and Dry', { exact: true }).first()).toBeVisible()
})

test('session expiry prompts sign-in and a temporary failure offers retry', async ({ page }) => {
  let failed = true
  await page.route('**/api/songs/approved', (route) =>
    failed ? route.fulfill({ status: 503, json: {} }) : route.fallback(),
  )
  await page.goto('/home')
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible()
  failed = false
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByText('High and Dry').first()).toBeVisible()
  await page.route('**/api/songs/approved', (route) => route.fulfill({ status: 401, json: {} }))
  await page.reload()
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByText(/session expired/i)).toBeVisible()
})

test('last track selection wins even when authorizations complete out of order', async ({ page }) => {
  const first = Promise.withResolvers()
  await page.route('**/api/songs/*/play', async (route) => {
    if (route.request().url().endsWith('/1/play')) await first.promise
    await route.fulfill({ json: { streamUrl: '/sample.mp3' } })
  })
  await page.route('**/sample.mp3', (r) => r.fulfill({ status: 404 }))
  await page.goto('/home')
  const requested = page.waitForRequest('**/api/songs/1/play')
  await page.getByText('High and Dry', { exact: true }).first().click()
  await requested
  await page.getByText('Fake Plastic Trees', { exact: true }).first().click()
  const player = page.locator('.player-bar')
  await expect(player).toContainText('Fake Plastic Trees')
  const finished = page.waitForResponse('**/api/songs/1/play')
  first.resolve()
  await finished
  await expect(player.getByRole('button', { name: 'Retry playback' })).toBeVisible()
  await expect(player).toContainText('Fake Plastic Trees')
})

test('latest mood wins after an earlier generation finishes', async ({ page }) => {
  await page.route('**/api/stripe/status', (r) => r.fulfill({ json: { status: 'premium' } }))
  const first = Promise.withResolvers()
  await page.route('**/api/ai/mood-queue', async (r) => {
    const { mood } = r.request().postDataJSON()
    if (mood === 'Hype') await first.promise
    await r.fulfill({ json: { songs: [{ ...songs[0], title: mood + ' result' }] } })
  })
  await page.goto('/home')
  await page
    .getByRole('button', { name: /Mood|Voice DJ/ })
    .first()
    .click()
  const requested = page.waitForRequest('**/api/ai/mood-queue')
  await page.getByText('Hype', { exact: true }).click({ timeout: 4000 })
  await requested
  await page.getByText('Focus', { exact: true }).click()
  await expect(page.getByText('Focus result')).toBeVisible()
  const finished = page.waitForResponse('**/api/ai/mood-queue')
  first.resolve()
  await finished
  await page
    .getByText('Hype result')
    .waitFor({ timeout: 450 })
    .catch(() => {})
  await expect(page.getByText('Focus result')).toBeVisible()
})

test('album search by artist returns the same result as title search', async ({ page }) => {
  await page.goto('/home')
  await page
    .getByRole('button', { name: /Browse|Discover/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Albums', exact: true }).click()
  await page.getByPlaceholder('Search albums or artists...').fill('Radiohead')
  await expect(page.getByText('The Bends', { exact: true }).first()).toBeVisible()
})

test('keyboard users can dismiss a locked control and keep their place', async ({ page }) => {
  await page.route('**/api/songs/*/play', (r) => r.fulfill({ json: { streamUrl: '/sample.mp3' } }))
  await page.route('**/sample.mp3', (r) => r.fulfill({ status: 404 }))
  await page.goto('/home')
  await page.getByRole('button', { name: 'Play High and Dry' }).first().click()
  const shuffle = page.getByRole('button', { name: 'Shuffle', exact: true })
  await shuffle.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(shuffle).toBeFocused()
})

test('switching from a playlist to an album resets the selected item and its controls', async ({ page }) => {
  await page.goto('/home')
  await page.getByRole('button', { name: 'Late Night', exact: true }).click()
  await expect(page.getByText('Empty playlist')).toBeVisible()
  await page.getByRole('searchbox').fill('The Bends')
  await page.getByRole('button', { name: 'The Bends Album' }).click({ timeout: 3000 })
  await expect(page.getByText('Empty playlist')).toHaveCount(0)
  await expect(page.getByText('High and Dry').first()).toBeVisible()
})

test('mobile navigation, recovery billing and queue remain reachable with a long name', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.route('**/api/stripe/status', (r) =>
    r.fulfill({ json: { status: 'free', manageBilling: true } }),
  )
  await page.route('**/api/songs/*/play', (r) => r.fulfill({ json: { streamUrl: '/sample.mp3' } }))
  await page.route('**/sample.mp3', (r) => r.fulfill({ status: 404 }))
  await page.route('**/api/songs/my-usage', (r) =>
    r.fulfill({ json: { ...data['/api/songs/my-usage'], skipsRemaining: 0 } }),
  )
  await page.goto('/home')
  await page.evaluate(() =>
    localStorage.setItem(
      'user',
      JSON.stringify({ role: 'user', id: 43, username: 'Alessandra-Maria-Catherine Montgomery' }),
    ),
  )
  await page.goto('/home')
  await page.getByRole('button', { name: 'Play High and Dry' }).first().click()
  await page.getByRole('button', { name: 'Queue', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Fake Plastic Trees', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Close queue' }).click()
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await page.getByRole('button', { name: 'My profile' }).click()
  await page.getByRole('button', { name: /Subscription & billing/ }).click()
  await expect(page.getByRole('button', { name: /Manage .*Cancel/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Upgrade to Elite/ })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('spoken intros start off, respect the listener switch and cancel immediately', async ({ page }) => {
  await page.addInitScript(() => {
    window.djLog = []
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [],
        speak: (utterance) => window.djLog.push(utterance.text),
        cancel: () => window.djLog.push('cancel'),
      },
    })
    localStorage.setItem('dj-intros', 'on')
  })
  await page.route('**/api/stripe/status', (r) => r.fulfill({ json: { status: 'premium' } }))
  await page.route('**/api/songs/*/play', (r) => r.fulfill({ json: { streamUrl: '/silence.wav' } }))
  const wave = Buffer.alloc(80044, 128)
  wave.write('RIFF')
  wave.writeUInt32LE(80036, 4)
  wave.write('WAVEfmt ', 8)
  wave.writeUInt32LE(16, 16)
  wave.writeUInt16LE(1, 20)
  wave.writeUInt16LE(1, 22)
  wave.writeUInt32LE(8000, 24)
  wave.writeUInt32LE(8000, 28)
  wave.writeUInt16LE(1, 32)
  wave.writeUInt16LE(8, 34)
  wave.write('data', 36)
  wave.writeUInt32LE(80000, 40)
  await page.route('**/silence.wav', (r) => r.fulfill({ body: wave, contentType: 'audio/wav' }))
  await page.goto('/home')
  const toggle = page.getByRole('switch', { name: 'Spoken intros' })
  const spoken = () => page.evaluate(() => window.djLog.filter((line) => line !== 'cancel').length)
  await page.getByRole('button', { name: 'Play High and Dry' }).first().click()
  await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.5)
  expect(await spoken()).toBe(0)
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await toggle.click()
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: 'Play Just' }).first().click()
  await expect.poll(spoken).toBe(1)
  await toggle.click()
  await expect.poll(() => page.evaluate(() => window.djLog.at(-1))).toBe('cancel')
  await toggle.click()
  await page.getByRole('button', { name: 'Play The Bends' }).first().click()
  await expect(page.locator('.player-bar')).toContainText('The Bends')
  await toggle.click()
  await page.waitForTimeout(450)
  expect(await spoken()).toBe(1)
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
})
