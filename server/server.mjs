// Local, read-only log observer. No model keys, user accounts, or third-party requests.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import { createReader } from './reader.mjs'
const host = '127.0.0.1'
const port = Number(process.env.NIGHTGLASS_PORT || process.env.GODMODE_PORT || 47832)
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid local port')
const address = host + ':' + port
const origin = 'http://' + address
const dist = join(import.meta.dirname, '..', 'dist')
const open = process.argv.includes('--open')
const compress = promisify(gzip)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
}
const csp = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "worker-src 'none'",
  "media-src 'self'",
].join('; ')
let reader,
  cache,
  seq = 0,
  stopping = false
const session = Date.now().toString(36)
let reading = false
function payload() {
  const { now, ...state } = reader.snapshot()
  if (!cache || cache.data.sessions !== state.sessions || state.ready !== cache.data.ready) {
    const body = JSON.stringify({ ...state, now })
    const same = cache?.json === JSON.stringify(state)
    if (!same)
      cache = {
        data: state,
        body,
        json: JSON.stringify(state),
        tag: '"gm' + session + '-' + ++seq + '"',
        zip: null,
      }
    else cache.data = state
  }
  return cache
}
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Security-Policy', csp)
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()')
  const fail = (code) => res.writeHead(code).end()
  const h = req.headers
  if (h.host !== address || (h.origin !== undefined && h.origin !== origin)) return fail(403)
  const path = req.url.split('?')[0]
  const api = path.startsWith('/api/')
  if (
    api &&
    ((h['x-nightglass'] !== '1' && h['x-godmode'] !== '1') ||
      (h['sec-fetch-site'] && h['sec-fetch-site'] !== 'same-origin'))
  )
    return fail(403)
  if (req.method === 'POST' && path === '/api/stop') {
    res.end('stopped', stop)
    return
  }
  if (req.method !== 'GET') return fail(405)
  try {
    if (path === '/health') return res.end('nightglass-ok')
    if (path === '/api/state') {
      const s = payload()
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('ETag', s.tag)
      res.setHeader('X-Nightglass-Time', Date.now())
      res.setHeader('Vary', 'Accept-Encoding')
      if (h['if-none-match'] === s.tag) return fail(304)
      if (s.body.length > 8192 && /(?:^|,)\s*gzip\s*(?:$|,)/i.test(h['accept-encoding'])) {
        s.zip ??= compress(s.body, { level: 3 })
        const zip = await s.zip
        res.setHeader('Content-Encoding', 'gzip')
        return res.end(zip)
      }
      return res.end(s.body)
    }
    if (/^\/api\/conversation\/(co|cl)-[a-f0-9]{16}$/.test(path)) {
      if (reading) return fail(429)
      reading = true
      try {
        const v = await reader.conversation(path.split('/').at(-1))
        if (!v) return fail(404)
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        return res.end(JSON.stringify(v))
      } finally {
        reading = false
      }
    }
    const file = path === '/' ? '/index.html' : path
    const asset = /^\/(assets|scenes)\/[a-zA-Z0-9_-][\w.-]*$/.test(file)
    if (!asset && !['/index.html', '/favicon.svg', '/apple-touch-icon.png'].includes(file))
      return fail(404)
    const type = types[extname(file)]
    if (!type) return fail(404)
    const bytes = await readFile(join(dist, file))
    if (file.startsWith('/assets/'))
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
    if (file.startsWith('/scenes/')) res.setHeader('Cache-Control', 'private, max-age=300')
    res.setHeader('Content-Type', type)
    if (type.startsWith('video/')) {
      res.setHeader('Accept-Ranges', 'bytes')
      const range = h.range?.match(/^bytes=(\d*)-(\d*)$/)
      if (range && (range[1] || range[2])) {
        const start = range[1] ? Number(range[1]) : Math.max(0, bytes.length - Number(range[2]))
        const end =
          range[1] && range[2] ? Math.min(bytes.length - 1, Number(range[2])) : bytes.length - 1
        if (!Number.isSafeInteger(start) || start > end) {
          res.setHeader('Content-Range', 'bytes */' + bytes.length)
          return fail(416)
        }
        res.statusCode = 206
        res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + bytes.length)
        res.setHeader('Content-Length', end - start + 1)
        return res.end(bytes.subarray(start, end + 1))
      }
    }
    res.setHeader('Content-Length', bytes.length)
    res.end(bytes)
  } catch (err) {
    if (!res.headersSent) fail(err.code === 'ENOENT' ? 404 : 500)
    else res.end()
  }
})
function openBrowser() {
  const [cmd, ...args] =
    process.platform === 'win32'
      ? ['cmd.exe', '/d', '/c', 'start', origin + '/']
      : process.platform === 'darwin'
        ? ['/usr/bin/open', origin + '/']
        : ['xdg-open', origin + '/']
  spawn(cmd, args, { windowsHide: true, stdio: 'ignore' }).on('error', () =>
    console.log('Open ' + origin + ' in your browser.')
  )
}
async function running() {
  try {
    const res = await fetch(origin + '/health', { redirect: 'error', signal: AbortSignal.timeout(2000) })
    return res.ok && (await res.text()) === 'nightglass-ok'
  } catch {
    return false
  }
}
server.on('error', async (err) => {
  if (open && err.code === 'EADDRINUSE' && (await running())) return openBrowser()
  console.error('Unable to start Nightglass on', origin, err.code)
  process.exitCode = 1
})
if (process.argv.includes('--stop')) {
  if (await running())
    await fetch(origin + '/api/stop', {
      method: 'POST',
      headers: { 'X-Nightglass': '1' },
      redirect: 'error',
      signal: AbortSignal.timeout(2000),
    })
} else if (!existsSync(join(dist, 'index.html'))) {
  console.error('Missing Nightglass browser build. Run npm run build in the project folder.')
  process.exitCode = 1
} else {
  server.listen(port, host, () => {
    reader = createReader()
    console.log('Nightglass is running at ' + origin + '/')
    console.log('Use Settings → Stop server in Nightglass to quit, or press Ctrl+C here.')
    if (open) openBrowser()
  })
}
function stop() {
  if (stopping) return
  stopping = true
  reader?.close()
  server.close()
  server.closeAllConnections()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
