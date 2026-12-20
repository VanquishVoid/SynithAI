import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

test('verification links load on IPv4 and localhost at the same dev port', async t => {
  // Don't replace a running developer server's optimized React dependencies.
  const cacheDir = await mkdtemp(join(tmpdir(), 'synith-vite-'))
  const vite = await createServer({
    cacheDir,
    root: fileURLToPath(new URL('../', import.meta.url)),
    server: { port: 0, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    logLevel: 'silent',
  })
  t.after(async () => {
    await vite.close()
    await rm(cacheDir, { recursive: true, force: true })
  })
  await vite.listen()
  const { port } = vite.httpServer.address()
  for (const host of ['127.0.0.1', 'localhost']) {
    const response = await fetch(`http://${host}:${port}/verify-email/example`)
    assert.equal(response.status, 200)
    assert.match(await response.text(), /src\/main\.jsx/)
  }
  assert.equal(vite.config.server.strictPort, true)
})
