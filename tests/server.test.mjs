import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { request } from 'node:http'
import { createServer } from 'node:net'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

test(
  'Loopback, trust boundaries, conditional state and opt-in messages',
  { timeout: 40000 },
  async (t) => {
    const host = '127.0.0.1'
    const probe = createServer()
    probe.listen(0, host)
    await once(probe, 'listening')
    const port = probe.address().port
    await new Promise((resolve) => probe.close(resolve))
    const root = await mkdtemp(join(tmpdir(), 'nightglass-loopback-'))
    const cx = join(root, 'cx'),
      cc = join(root, 'cc')
    await mkdir(join(cx, 'sessions'), { recursive: true })
    await mkdir(join(cc, 'projects'), { recursive: true })
    const now = new Date(Date.now() - 1000).toISOString()
    const input = [
      { type: 'session_meta', payload: { id: 'fixture-server', cwd: '/test/Test' } },
      {
        type: 'response_item',
        timestamp: now,
        payload: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text: 'USER_FIXTURE' }],
        },
      },
    ]
    await writeFile(
      join(cx, 'sessions', 'x.jsonl'),
      input.map((x) => JSON.stringify(x)).join('\n') + '\n'
    )
    const child = spawn(process.execPath, [join(import.meta.dirname, '..', 'server', 'server.mjs')], {
      env: { ...process.env, NIGHTGLASS_PORT: String(port), CODEX_HOME: cx, CLAUDE_CONFIG_DIR: cc },
      windowsHide: true,
      stdio: 'pipe',
    })
    const done = once(child, 'exit')
    t.after(async () => {
      if (child.exitCode === null) {
        child.kill()
        await done
      }
      await rm(root, { recursive: true, force: true, maxRetries: 6 })
    })
    await Promise.race([
      once(child.stdout, 'data'),
      done.then(() => assert.fail('Test server did not start. Build the browser first.')),
    ])
    const h = { 'X-Nightglass': '1' }
    const get = (path, headers = h, method = 'GET') =>
      new Promise((resolve, reject) => {
        const req = request({ hostname: host, port, path, headers, method, timeout: 12000 }, (res) => {
          const bytes = []
          res.on('data', (b) => bytes.push(b))
          res.on('end', () =>
            resolve({
              code: res.statusCode,
              headers: res.headers,
              body: Buffer.concat(bytes).toString('utf8'),
            })
          )
        })
        req.on('timeout', () => req.destroy(Error('loopback timeout')))
        req.on('error', reject)
        req.end()
      })
    const rootPage = await get('/')
    assert.equal(rootPage.code, 200)
    assert.match(rootPage.headers['content-security-policy'], /frame-ancestors 'none'/)
    for (const name of [
      '/server/server.mjs',
      '/README.md',
      '/scenes/../README.md',
      '/assets/%2e%2e/server.mjs',
      '/api/conversation/unknown',
    ]) {
      assert.equal((await get(name)).code, 404)
    }
    for (const fmt of ['mp4', 'webm']) {
      const movie = '/scenes/solar.' + fmt
      const first = await get(movie, { Range: 'bytes=0-1' })
      assert.equal(first.code, 206)
      assert.equal(first.headers['content-type'], 'video/' + fmt)
      assert.equal(first.headers['content-length'], '2')
      assert.match(first.headers['content-range'], /^bytes 0-1\/\d+$/)
      assert.equal((await get(movie, { Range: 'bytes=-128' })).headers['content-length'], '128')
      assert.equal((await get(movie, { Range: 'bytes=9988888888-' })).code, 416)
    }
    assert.equal((await get('/favicon.svg?v=11')).code, 200)
    assert.equal((await get('/apple-touch-icon.png')).code, 200)
    assert.equal((await get('/api/state', {})).code, 403)
    assert.equal((await get('/api/state', { ...h, Origin: 'https://example.org' })).code, 403)
    assert.equal((await get('/api/state', { ...h, 'Sec-Fetch-Site': 'cross-site' })).code, 403)
    assert.equal((await get('/api/state', { ...h, Host: 'example.org' })).code, 403)
    assert.equal((await get('/api/state', h, 'POST')).code, 405)
    assert.equal((await get('/api/stop', {}, 'POST')).code, 403)
    let state, json
    for (let i = 0; i < 100; i++) {
      state = await get('/api/state')
      assert.equal(state.code, 200)
      json = JSON.parse(state.body)
      if (json.ready) break
      await delay(40)
    }
    assert.equal(json.sessions.length, 1)
    assert.equal(state.headers['cache-control'], 'no-store')
    assert.doesNotMatch(state.body, /USER_FIXTURE|fixture-server|x\.jsonl/)
    const path = '/api/conversation/' + json.sessions[0].id
    assert.equal((await get(path, {})).code, 403)
    assert.equal((await get('/api/state', { ...h, 'If-None-Match': state.headers.etag })).code, 304)
    const message = await get(path)
    assert.equal(message.code, 200)
    assert.equal(JSON.parse(message.body).messages[0].text, 'USER_FIXTURE')
    assert.equal((await get('/api/stop', h, 'POST')).code, 200)
    assert.deepEqual(await done, [0, null])
  }
)
