import { run, CheckFailure } from '../tests/integration/real.mjs'

try {
  const [base, ...extra] = process.argv.slice(2)
  let origin
  if (base !== undefined) {
    const url = URL.canParse(base) ? new URL(base) : null
    if (extra.length || !url || !['https:', 'http:'].includes(url.protocol) ||
        url.username || url.password || url.search || url.hash)
      throw new CheckFailure('Usage: node scripts/check-import.mjs [URL]')
    origin = url.origin
  }
  await run(origin)
} catch (error) {
  // Driver and fetch errors can include connection details or request data.
  console.error('ÉCHEC', error instanceof CheckFailure ? error.message : 'Vérification interrompue')
  process.exitCode = 1
}
