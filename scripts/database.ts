import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { z } from 'zod'

function settings(file: string) {
  if (!existsSync(file)) throw new Error(`Missing ${file}. See docs/DATABASE_MIGRATIONS.md.`)
  return parseEnv(readFileSync(file, 'utf8'))
}

export function targets(db: NodeJS.ProcessEnv, devUrl?: string, prodUrl?: string) {
  function checkedRef(name: string, ref?: string, url?: string) {
    if (
      !ref ||
      !/^[a-z]{20}$/.test(ref) ||
      url?.replace(/\/$/, '') !== `https://${ref}.supabase.co`
    ) {
      throw new Error(`Check ${name}_PROJECT_REF against the ${name} browser URL.`)
    }
    return ref
  }
  const dev = checkedRef('DEV', db.DEV_PROJECT_REF, devUrl)
  const prod = checkedRef('PROD', db.PROD_PROJECT_REF, prodUrl)
  if (dev === prod) throw new Error('Dev and prod must be different projects.')
  return { dev, prod }
}

export function commands(args: string[], refs: ReturnType<typeof targets>) {
  const [target, action, confirmation] = args
  if ((target !== 'dev' && target !== 'prod') || (action !== 'plan' && action !== 'apply')) {
    throw new Error('Choose a named db:<dev|prod>:<plan|apply> script.')
  }
  const ref = refs[target]
  if (target === 'prod' && action === 'apply') {
    if (args.length !== 3 || confirmation !== ref) {
      throw new Error('Production apply requires the exact production project ref as confirmation.')
    }
  } else if (target === 'dev' && action === 'apply' && confirmation === '--confirm') {
    if (args.length !== 4 || !/^\d{14}_[a-z0-9_]+\.sql$/.test(args[3] ?? '')) {
      throw new Error('Confirm one reviewed development migration by filename.')
    }
  } else if (args.length !== 2) {
    throw new Error('Unexpected arguments. Target overrides are disabled.')
  }
  const remote = `--remote=${ref}`
  const push = ['db', 'push', remote, '--skip-vault']
  return action === 'plan'
    ? [
        ['migration', 'list', remote],
        [...push, '--dry-run'],
      ]
    : [push]
}

export function confirmDevPlan(plan: unknown, devRef: string, filename: string) {
  const expected = z.object({
    dryRun: z.literal(true),
    target: z.object({ project_ref: z.literal(devRef) }),
    migrations: z.tuple([z.literal(filename)]),
    seeds: z.tuple([]).optional(),
    roles: z.tuple([]).optional(),
  })
  if (!expected.safeParse(plan).success) {
    throw new Error('The development plan differs from the approval. Review pnpm db:dev:plan.')
  }
}

export function cliEnv(env: NodeJS.ProcessEnv, password?: string) {
  const child = { ...env }
  delete child.SUPABASE_YES
  delete child.SUPABASE_DB_PASSWORD
  if (password) child.SUPABASE_DB_PASSWORD = password
  return child
}

export function databaseSettings() {
  const db = settings('.env.db.local')
  const refs = targets(
    db,
    settings('.env.development.local').VITE_SUPABASE_URL,
    settings('.env.production.local').VITE_SUPABASE_URL,
  )
  return { db, refs }
}

function main(args: string[]) {
  const { db, refs } = databaseSettings()
  if (args.length === 1 && args[0] === 'targets') {
    console.log(`Hosted dev: ${refs.dev}\nHosted prod: ${refs.prod}`)
    return
  }

  const steps = commands(args, refs)
  const target = args[0] === 'dev' ? 'dev' : 'prod'
  console.log(`Hosted ${target}: ${refs[target]} (${args[1]})`)
  const dir = 'supabase/migrations'
  for (const file of readdirSync(dir)) {
    if (file.endsWith('.sql') && !readFileSync(`${dir}/${file}`, 'utf8').trim()) {
      const message = `Empty migration: ${file}. Review before applying.`
      if (args[1] === 'apply') throw new Error(message)
      console.warn(message)
    }
  }
  const env = cliEnv(process.env, target === 'dev' ? db.DEV_DB_PASSWORD : db.PROD_DB_PASSWORD)
  for (const step of steps) {
    if (target === 'dev' && args[1] === 'apply' && args[2] === '--confirm') {
      const preview = spawnSync('supabase', [...step, '--dry-run', '--output-format', 'json'], {
        env,
        encoding: 'utf8',
        stdio: ['inherit', 'pipe', 'inherit'],
      })
      if (preview.error) throw preview.error
      if (preview.status !== 0) return preview.status ?? 1
      confirmDevPlan(JSON.parse(preview.stdout), refs.dev, args[3]!)
      step.push('--yes')
    }
    const result = spawnSync('supabase', step, { env, stdio: 'inherit' })
    if (result.error) throw result.error
    if (result.status !== 0) return result.status ?? 1
  }
}

if (import.meta.main) {
  try {
    process.exitCode = main(process.argv.slice(2)) ?? 0
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Migration command failed.')
    process.exitCode = 1
  }
}
