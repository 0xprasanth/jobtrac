import { prepareImport } from '@/features/settings/imports'
import type { Option } from '@/features/applications/model'
import { seedRequest } from '../scripts/seed'
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'

const alice = '00000000-0000-4000-8000-000000000001'
const bob = '00000000-0000-4000-8000-000000000002'
const db = new PGlite()

async function login(id: string) {
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
}

beforeAll(async () => {
  await db.exec(readFileSync('tests/auth.sql', 'utf8'))
  const dir = 'supabase/migrations'
  for (const name of readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    await db.exec(readFileSync(`${dir}/${name}`, 'utf8'))
  }
}, 15000)

beforeEach(async () => {
  await db.exec('reset role; truncate auth.users cascade')
  await db.query('insert into auth.users (id) values ($1), ($2)', [alice, bob])
  for (const user of [alice, bob]) {
    await login(user)
    await db.exec('select public.ensure_default_statuses()')
  }
  await login(alice)
})

afterAll(() => db.close())

test('only Auth can run the signup hook, which checks the exact email domain', async () => {
  const check = (email: string | null) =>
    db.query('select public.restrict_signup_domains($1::jsonb) as result', [
      JSON.stringify({ user: { email } }),
    ])
  for (const role of ['authenticated', 'anon']) {
    await db.exec('set role ' + role)
    await expect(check('user@gmail.com')).rejects.toMatchObject({ code: '42501' })
  }
  await db.exec('set role supabase_auth_admin')
  for (const email of ['user+jobs@Gmail.com', 'user@yahoo.com', 'user@hotmail.com']) {
    expect((await check(email)).rows).toEqual([{ result: {} }])
  }
  for (const email of [
    null,
    '',
    'user@example.org',
    'user@sub.gmail.com',
    'user@yahoo.com.evil',
    'a@b@hotmail.com',
  ]) {
    expect((await check(email)).rows).toMatchObject([
      {
        result: {
          error: {
            http_code: 403,
            message: 'Please use a different email address, such as Gmail, to sign up.',
          },
        },
      },
    ])
  }
})

test('seeds all eight statuses once and preserves renamed labels', async () => {
  await db.exec(`
    update dropdown_options set label = 'Sent' where status_key = 'applied';
    select ensure_default_statuses();
  `)
  const { rows } = await db.query<{ label: string }>(
    'select label from dropdown_options order by display_order',
  )
  expect(rows.map((row) => row.label)).toEqual([
    'Sent',
    'Screening',
    'Assessment',
    'Interview',
    'Offer',
    'Rejected',
    'Ghosted',
    'Withdrawn',
  ])
})

test('records the initial status and real transitions in order, even at the same timestamp', async () => {
  await db.exec(`
    begin;
    insert into applications (company, position, status_id)
      select 'Test Co', 'Engineer', id from dropdown_options where status_key = 'applied';
    update applications set status_id = (select id from dropdown_options where status_key = 'interview');
    update applications set status_id = (select id from dropdown_options where status_key = 'applied');
    update applications set notes = 'Reopened', status_id = status_id;
    commit;
  `)
  const { rows } = await db.query(`
    select sequence, status_key from status_history h
    join dropdown_options o on h.status_id = o.id order by sequence
  `)
  expect(rows).toEqual([
    { sequence: 1, status_key: 'applied' },
    { sequence: 2, status_key: 'interview' },
    { sequence: 3, status_key: 'applied' },
  ])
  expect((await db.query('select notes from applications')).rows).toEqual([{ notes: 'Reopened' }])
  for (const sql of [
    'delete from status_history',
    'update status_history set sequence = 8',
    'insert into status_history default values',
  ]) {
    await expect(db.exec(sql)).rejects.toMatchObject({ code: '42501' })
  }
})

const tables = ['applications', 'column_definitions', 'dropdown_options', 'status_history']

test('denies anonymous reads, writes and provisioning even with default API grants', async () => {
  await db.exec("set role anon; set request.jwt.claim.sub = ''")
  for (const table of tables) {
    await expect(db.exec(`select * from ${table}`)).rejects.toMatchObject({ code: '42501' })
    await expect(db.exec(`insert into ${table} default values`)).rejects.toMatchObject({
      code: '42501',
    })
  }
  await expect(db.exec('select ensure_default_statuses()')).rejects.toMatchObject({ code: '42501' })
})

async function createApplication() {
  const {
    rows: [application],
  } = await db.query<{ id: string; status_id: string }>(`
    insert into applications (company, position, status_id)
    select 'Example', 'Engineer', id from dropdown_options where status_key = 'applied'
    returning id, status_id
  `)
  if (!application) throw new Error('Missing application')
  return application
}

test('isolates owner records and rejects forged owners', async () => {
  const application = await createApplication()
  await db.exec("insert into column_definitions (name, field_type) values ('Source','text')")
  await login(bob)
  for (const table of tables) {
    expect((await db.query(`select * from ${table} where user_id = $1`, [alice])).rows).toEqual([])
  }
  for (const sql of [
    "update applications set company = 'Changed'",
    "update column_definitions set name = 'Changed'",
    "update dropdown_options set label = 'Changed'",
    'delete from applications',
  ]) {
    const result = await db.query(`${sql} where user_id = $1 returning id`, [alice])
    expect(result.rows).toEqual([])
  }
  await expect(
    db.query(
      "insert into column_definitions (user_id, name, field_type) values ($1, 'Test', 'text')",
      [alice],
    ),
  ).rejects.toMatchObject({ code: '42501' })
  await expect(
    db.query(
      "insert into dropdown_options (user_id, kind, label) values ($1, 'resume', 'cv.pdf')",
      [alice],
    ),
  ).rejects.toMatchObject({ code: '42501' })
  const ownApplication = await createApplication()
  await expect(db.query('update applications set user_id = $1', [alice])).rejects.toMatchObject({
    code: '42501',
  })
  await expect(
    db.query(
      "insert into applications (user_id, company, position, status_id) values ($1, 'Test', 'Role', $2)",
      [alice, ownApplication.status_id],
    ),
  ).rejects.toMatchObject({ code: '23503' })
  await login(alice)
  expect((await db.query('select id from applications')).rows).toEqual([{ id: application.id }])
  await db.exec('delete from applications')
  expect((await db.query('select * from status_history')).rows).toEqual([])
  await login(bob)
  expect((await db.query('select application_id, sequence from status_history')).rows).toEqual([
    { application_id: ownApplication.id, sequence: 1 },
  ])
})

async function insertId(sql: string, params: string[] = []) {
  const {
    rows: [row],
  } = await db.query<{ id: string }>(sql + ' returning id', params)
  if (!row) throw new Error('Expected an inserted row')
  return row.id
}

test('rejects cross-owner references and mismatched dropdown kinds', async () => {
  const { status_id } = await createApplication()
  const resume = await insertId(
    "insert into dropdown_options (kind, label) values ('resume','cv.pdf')",
  )
  const column = await insertId(
    "insert into column_definitions (name, field_type) values ('Source','dropdown')",
  )
  await db.query('update applications set resume_id = $1', [resume])
  await expect(db.query('update applications set status_id = $1', [resume])).rejects.toMatchObject({
    code: '23503',
  })
  await expect(
    db.query('update applications set resume_id = $1', [status_id]),
  ).rejects.toMatchObject({ code: '23503' })
  await login(bob)
  await createApplication()
  await expect(
    db.query('update applications set status_id = $1', [status_id]),
  ).rejects.toMatchObject({ code: '23503' })
  await expect(db.query('update applications set resume_id = $1', [resume])).rejects.toMatchObject({
    code: '23503',
  })
  await expect(
    db.query('update applications set custom_fields = $1', [{ [column]: null }]),
  ).rejects.toMatchObject({ code: '23503' })
  await expect(
    db.query(
      "insert into dropdown_options (kind, column_id, label) values ('custom',$1,'Referral')",
      [column],
    ),
  ).rejects.toMatchObject({ code: '23503' })
})

test('validates custom field types and keeps archived option references intact', async () => {
  const { status_id } = await createApplication()
  const source = await insertId(
    "insert into column_definitions (name, field_type) values ('Source','dropdown')",
  )
  const date = await insertId(
    "insert into column_definitions (name, field_type) values ('Follow up','date')",
  )
  const referral = await insertId(
    "insert into dropdown_options (kind, column_id, label) values ('custom',$1,'Referral')",
    [source],
  )
  const values = { [source]: referral, [date]: '2028-02-29' }
  await db.query('update applications set custom_fields = $1', [values])
  await db.query('update dropdown_options set is_archived = true where id = $1', [referral])
  await db.exec("update applications set notes = 'Still valid'")
  await expect(
    db.query('update applications set custom_fields = $1', [{ [date]: '2027-02-29' }]),
  ).rejects.toMatchObject({ code: '23514' })
  await expect(
    db.query('update applications set custom_fields = $1', [{ [source]: status_id }]),
  ).rejects.toMatchObject({ code: '23503' })
  expect((await db.query('select custom_fields from applications')).rows).toEqual([
    { custom_fields: values },
  ])
})

test('a rejected status change adds no event and a second owner cannot mutate the history', async () => {
  const original = await createApplication()
  await login(bob)
  const other = await createApplication()
  await login(alice)
  await expect(
    db.query('update applications set status_id = $1 where id = $2', [
      other.status_id,
      original.id,
    ]),
  ).rejects.toMatchObject({ code: '23503' })
  await db.exec(
    "update applications set status_id = (select id from dropdown_options where status_key='offer')",
  )
  await login(bob)
  await expect(
    db.query('delete from status_history where application_id = $1', [original.id]),
  ).rejects.toMatchObject({ code: '42501' })
  await login(alice)
  const history = await db.query(
    'select h.sequence, o.status_key from status_history h join dropdown_options o on o.id=h.status_id order by h.sequence',
  )
  expect(history.rows).toEqual([
    { sequence: 1, status_key: 'applied' },
    { sequence: 2, status_key: 'offer' },
  ])
})

test('dev seed requires a single valid selector, bounded count and no target overrides', () => {
  for (const args of [
    [],
    ['--user-id', 'abc'],
    ['--email', 'invalid'],
    ['--user-id', alice, '--email', 'a@example.com'],
    ['--user-id', alice, '--user-id', bob],
    ['--user-id', alice, '--remote=prod'],
    ...['0', '-1', '26', '1.5', '1; delete'].map((n) => ['--user-id', alice, '--count', n]),
  ]) {
    expect(() => seedRequest(args)).toThrow()
  }
})

test('preview, seed by email, extend by ID and repeat without changing existing rows or history', async () => {
  await db.exec('reset role; delete from dropdown_options')
  await db.query("update auth.users set email = 'test+dev@example.com' where id = $1", [bob])
  const email = ['--email', 'Test+Dev@example.com', '--count', '5']
  const preview = seedRequest(email)
  expect(preview.apply).toBe(false)
  expect((await db.query(preview.sql)).rows).toEqual([
    { matching_users: 1, requested: 5, would_insert: 5 },
  ])
  expect((await db.query('select * from applications')).rows).toHaveLength(0)
  await db.exec(seedRequest([...email, '--apply']).sql)
  expect((await db.query(preview.sql)).rows[0]).toMatchObject({ would_insert: 0 })
  const history = await db.query<{ status_key: string }>(`select status_key from status_history h
    join applications a on a.id = h.application_id join dropdown_options d on h.status_id = d.id
    where company = '[Sample] Fern Robotics' order by sequence`)
  expect(history.rows.map((r) => r.status_key)).toEqual([
    'applied',
    'screening',
    'interview',
    'offer',
  ])
  await db.exec(
    "update applications set company = 'User edit' where company = '[Sample] Fern Robotics'",
  )
  const full = seedRequest(['--user-id', bob, '--apply'])
  await db.exec(full.sql)
  const snapshot = await db.query('select * from status_history order by id')
  await db.exec(full.sql)
  expect((await db.query('select * from status_history order by id')).rows).toEqual(snapshot.rows)
  expect(
    (
      await db.query(
        "select count(*) as total, count(*) filter (where company='User edit') as edits from applications where user_id=$1",
        [bob],
      )
    ).rows,
  ).toEqual([{ total: 25, edits: 1 }])
  await login(alice)
  expect((await db.query('select * from applications')).rows).toHaveLength(0)
  expect((await db.query('select * from dropdown_options')).rows).toHaveLength(0)
})

test('missing, ambiguous and deleted users never receive samples', async () => {
  await db.exec('reset role')
  const { sql } = seedRequest(['--email', 'test@example.com', '--apply'])
  await expect(db.exec(sql)).rejects.toThrow('No matching')
  await db.exec("update auth.users set email = 'test@example.com'")
  await expect(db.exec(sql)).rejects.toThrow('Ambiguous')
  await db.exec('update auth.users set deleted_at = now()')
  await expect(db.exec(sql)).rejects.toThrow('No matching')
  expect((await db.query('select * from applications')).rows).toHaveLength(0)
})

test('a bulk insert creates private applications and history together or rolls back the batch', async () => {
  const { rows: options } = await db.query<Option>('select * from dropdown_options')
  const jobs = Array.from({ length: 500 }, (_, i) => 'Company ' + i + ',Writer')
  const { rows } = prepareImport(['Company,Position', ...jobs].join('\n'), {
    options,
    rows: [],
    columns: [],
  })
  const insert = () =>
    db.query(
      `
    insert into applications (company, position, status_id, date_applied, salary, website, notes, resume_id, custom_fields)
    select company, position, status_id, date_applied, salary, website, notes, resume_id, custom_fields
    from jsonb_populate_recordset(null::applications, $1)
  `,
      [JSON.stringify(rows)],
    )
  const counts = async () =>
    (
      await db.query(`
    select (select count(*)::int from applications) as jobs,
           (select count(*)::int from status_history) as events
  `)
    ).rows[0]
  rows[499]!.company = ''
  await expect(insert()).rejects.toMatchObject({ code: '23514' })
  expect(await counts()).toEqual({ jobs: 0, events: 0 })
  rows[499]!.company = 'Last company'
  await insert()
  expect(await counts()).toEqual({ jobs: 500, events: 500 })
  await login(bob)
  expect(await counts()).toEqual({ jobs: 0, events: 0 })
})
