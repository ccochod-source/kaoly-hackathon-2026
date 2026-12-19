import { randomUUID } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { extname } from 'node:path'

class SmokeError extends Error {}
function check(ok, message) {
  if (!ok) throw new SmokeError(message)
}

let stage = 'URL validation'
try {
  const [url, file, expected, ...extra] = process.argv.slice(2)
  check(url && file && !extra.length && (expected === undefined || expected.trim()),
    'Usage: node scripts/check-audio.mjs https://host clip.webm|clip.mp4 [expected-substring]')
  const base = new URL(url)
  check(base.protocol === 'https:' && !base.username && !base.password && base.href === base.origin + '/',
    'Supply the HTTPS deployment origin only')

  stage = 'audio file read'
  const format = extname(file).slice(1).toLowerCase()
  check(['webm', 'mp4'].includes(format), 'Expected .webm or .mp4')
  const info = await stat(file)
  const prefix = `data:audio/${format};base64,`
  check(info.isFile() && info.size && prefix.length + 4 * Math.ceil(info.size / 3) <= 250000,
    'Expected a nonempty file fitting the 250000-character audioId limit')
  const audioId = prefix + await readFile(file, 'base64')

  async function post(route, body, cookie) {
    stage = route
    const response = await fetch(new URL('/api/v1/' + route, base), {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(35000),
      headers: {
        'Content-Type': 'application/json', 'Idempotency-Key': randomUUID(),
        ...(cookie && { Cookie: cookie })
      },
      body: JSON.stringify(body)
    })
    check(response.ok, `${route} returned HTTP ${response.status}`)
    return response
  }

  const session = await post('sessions', { role: 'dispatcher', locale: 'fr' })
  const cookie = session.headers.get('set-cookie')?.match(/(?:^|,\s*)(bo_session=[a-f0-9]{64});/)?.[1]
  await session.json()
  check(cookie, 'Missing dispatcher session cookie')
  const response = await post('voice/transcribe', { audioId }, cookie)
  const result = await response.json()
  check(typeof result?.text === 'string' && result.text.trim(), 'Empty or invalid transcription')
  const normalize = value => value.trim().normalize('NFC').toLocaleLowerCase('fr')
  check(!expected || normalize(result.text).includes(normalize(expected)), 'Expected substring missing')
  console.log('Audio smoke test passed')
} catch (error) {
  console.error(error instanceof SmokeError ? error.message : `Audio smoke test failed during ${stage}`)
  process.exitCode = 1
}
