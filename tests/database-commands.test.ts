import { expect, test } from 'vitest'
import { cliEnv, commands, targets } from '../scripts/database'

const dev = 'a'.repeat(20)
const prod = 'b'.repeat(20)
const devUrl = `https://${dev}.supabase.co`
const prodUrl = `https://${prod}.supabase.co`
const db = { DEV_PROJECT_REF: dev, PROD_PROJECT_REF: prod }
const refs = targets(db, devUrl, prodUrl)

test('requires explicit, distinct project refs matching both mode files', () => {
  expect(() => targets({}, devUrl, prodUrl)).toThrow()
  expect(() => targets(db, prodUrl, devUrl)).toThrow()
  expect(() => targets(db, devUrl, prodUrl + '.invalid')).toThrow()
  expect(() => targets({ ...db, DEV_PROJECT_REF: prod }, prodUrl, prodUrl)).toThrow('different')
  expect(() =>
    targets({ ...db, DEV_PROJECT_REF: 'branch' }, 'https://branch.supabase.co', prodUrl),
  ).toThrow()
})

test.each(['dev', 'prod'] as const)('plans only list and dry-run against explicit %s', (target) => {
  const remote = `--remote=${refs[target]}`
  expect(commands([target, 'plan'], refs)).toEqual([
    ['migration', 'list', remote],
    ['db', 'push', remote, '--skip-vault', '--dry-run'],
  ])
})

test('blocks overrides and requires a matching production confirmation', () => {
  for (const args of [
    [],
    ['dev', 'apply', '--remote'],
    ['prod', 'apply'],
    ['prod', 'apply', dev],
    ['prod', 'apply', prod, '--yes'],
  ]) {
    expect(() => commands(args, refs)).toThrow()
  }
  expect(commands(['dev', 'apply'], refs)).toEqual([
    ['db', 'push', `--remote=${dev}`, '--skip-vault'],
  ])
  expect(commands(['prod', 'apply', prod], refs)).toEqual([
    ['db', 'push', `--remote=${prod}`, '--skip-vault'],
  ])
})

test('isolates passwords and prevents inherited auto-approval', () => {
  const shared = { SUPABASE_DB_PASSWORD: 'wrong', SUPABASE_YES: 'true', PATH: '/bin' }
  expect(cliEnv(shared)).toEqual({ PATH: '/bin' })
  expect(cliEnv(shared, 'selected')).toEqual({ PATH: '/bin', SUPABASE_DB_PASSWORD: 'selected' })
})
