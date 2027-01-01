import { expect, test } from 'vitest'
import { cliEnv, commands, confirmDevPlan, targets } from '../scripts/database'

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

test('noninteractive approval is limited to the reviewed dev migration', () => {
  const file = '20261213151000_tracker.sql'
  const args = ['dev', 'apply', '--confirm', file]
  expect(commands(args, refs)).toEqual([['db', 'push', `--remote=${dev}`, '--skip-vault']])
  for (const invalid of [
    ['dev', 'apply', '--yes'],
    ['dev', 'apply', '--confirm'],
    ['dev', 'apply', '--confirm', '--yes'],
    ['dev', 'plan', '--confirm', file],
    ['prod', 'apply', '--confirm', file],
    [...args, '--yes'],
  ]) {
    expect(() => commands(invalid, refs)).toThrow()
  }

  const plan = { dryRun: true, target: { project_ref: dev }, migrations: [file] }
  expect(() => confirmDevPlan(plan, dev, file)).not.toThrow()
  for (const invalid of [
    {},
    { ...plan, dryRun: false },
    { ...plan, target: { project_ref: prod } },
    { ...plan, seeds: ['seed.sql'] },
    { ...plan, roles: ['roles.sql'] },
    { ...plan, migrations: [] },
    { ...plan, migrations: ['20261213151001_other.sql'] },
    { ...plan, migrations: [file, '20261213151001_other.sql'] },
  ]) {
    expect(() => confirmDevPlan(invalid, dev, file)).toThrow()
  }
})
