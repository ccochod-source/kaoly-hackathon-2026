import { run } from '../tests/integration/journey.mjs'

try {
  const [base, flag, ...rest] = process.argv.slice(2)
  if (!base || (flag && flag !== '--core') || rest.length)
    throw Error('Usage: node scripts/bo-check.mjs URL [--core]')
  const url = new URL(base)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
    throw Error('Origine HTTP attendue')
  await run(url.origin, flag === '--core')
} catch (error) {
  console.error('ÉCHEC', error.message)
  process.exitCode = 1
}
