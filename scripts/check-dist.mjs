import { Buffer } from 'node:buffer'
import { log } from 'node:console'
import { parseEnv } from 'node:util'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { cwd } from 'node:process'
import { loadEnv } from 'vite'

const env = loadEnv('production', cwd(), '')
const db = existsSync('.env.db.local') ? parseEnv(readFileSync('.env.db.local', 'utf8')) : {}
const privateValues = [...Object.entries(env), ...Object.entries(db)].filter(
  ([name, value]) =>
    value &&
    value.length >= 8 &&
    /(?:PASSWORD|SERVICE_ROLE|SECRET|ACCESS_TOKEN|DATABASE_URL|PRIVATE_KEY|VERCEL_TOKEN|GITHUB_TOKEN)/i.test(
      name,
    ),
)
const credentials =
  /sb_secret_[\w-]{10,}|sbp_[\da-f]{32,}|postgres(?:ql)?:\/\/[^\s/:]+:[^\s@]+@|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i

for (const filename of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (!filename.isFile()) continue
  const path = filename.parentPath + '/' + filename.name
  const bytes = readFileSync(path)
  const text = bytes.toString('utf8')
  if (
    /^\.env(?:\.|$)/.test(filename.name) ||
    credentials.test(text) ||
    privateValues.some(([, value]) => bytes.includes(value))
  ) {
    throw Error('Possible private credential in ' + path)
  }
  for (const [, payload] of text.matchAll(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g)) {
    if (
      /["']role["']\s*:\s*["']service_role["']/.test(Buffer.from(payload, 'base64url').toString())
    ) {
      throw Error('Service role token in ' + path)
    }
  }
  if (/\.(js|css)$/.test(path)) {
    log(filename.name, bytes.length, 'bytes,', gzipSync(bytes).length, 'gzip')
  }
}
log('No matching private credentials in dist/')
