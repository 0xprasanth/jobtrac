import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { cliEnv, databaseSettings } from './database.ts'

export function seedRequest(args: string[]) {
  const { values, tokens } = parseArgs({
    args,
    tokens: true,
    options: {
      'user-id': { type: 'string' },
      email: { type: 'string' },
      count: { type: 'string', default: '25' },
      apply: { type: 'boolean', default: false },
    },
  })
  const flags = tokens.filter((t) => t.kind === 'option').map((t) => t.name)
  if (new Set(flags).size !== flags.length) throw new Error('Use each seed flag once.')
  const id = values['user-id']
  const email = values.email
  if (
    (id === undefined) === (email === undefined) ||
    (id !== undefined && !z.guid().safeParse(id).success) ||
    (email !== undefined && !z.email().safeParse(email).success)
  ) {
    throw new Error('Specify exactly one valid --user-id UUID or --email address.')
  }
  if (!/^(?:[1-9]|1\d|2[0-5])$/.test(values.count)) throw new Error('--count must be 1 through 25.')

  // The CLI accepts SQL files without bind parameters. Encode the email as data.
  const match = id
    ? `id = '${id}'::uuid`
    : `lower(email) = lower(convert_from(decode('${Buffer.from(email!).toString('hex')}', 'hex'), 'UTF8'))`
  const ownerQuery = `select id from auth.users where deleted_at is null and ${match}`
  const sampleId = "md5('jobtrac:sample:v1:' || owner_id::text || ':' || slot::text)::uuid"
  const count = Number(values.count)
  if (!values.apply) {
    return {
      apply: false,
      sql: `
      with owners(owner_id) as (${ownerQuery})
      select count(*) as matching_users, ${count} as requested,
        case when count(*) = 1 then (
          select count(*) from owners cross join generate_series(1, ${count}) slot
          where not exists (
            select from public.applications a where a.user_id = owner_id and a.id = ${sampleId}
          )
        ) end as would_insert
      from owners;`,
    }
  }

  // A single statement keeps owner selection, provisioning and all transitions atomic.
  return {
    apply: true,
    sql: `
    do $seed$
    declare
      owner_id uuid;
      sample uuid;
      stage text;
      stage_id uuid;
      companies text[] := array[
        'Cedar Maps','Harbor Tools','Lumen Books','Northwind Solar','Fern Robotics',
        'Mint Railway','Amber Studio','Quartz Grove','Orbit Works','Birch Finance',
        'Kite Labs','Tidal Foods','Greenway Health','Onyx Audio','Redwood Systems',
        'Slate Cloud','Arc Transit','Signal Orchard','Peak Data','Brightwave Games',
        'Copper Pixel','Elm Exchange','Moonlit Media','Summit Freight','Juniper Grid'
      ];
      roles text[] := array['Frontend Engineer','Backend Engineer','Product Designer',
                             'Full Stack Engineer','Platform Engineer'];
      paths text[] := array['applied', 'applied,screening', 'applied,screening,assessment',
        'applied,screening,interview', 'applied,screening,interview,offer',
        'applied,screening,rejected', 'applied,ghosted', 'applied,withdrawn',
        'applied,screening,assessment,interview', 'applied,screening,interview,rejected'];
    begin
      select id into strict owner_id from (${ownerQuery}) as matches;
      perform set_config('request.jwt.claim.sub', owner_id::text, true);
      set local role authenticated;
      perform public.ensure_default_statuses();
      for slot in 1..${count} loop
        sample := ${sampleId};
        insert into public.applications (id, company, position, date_applied, salary, website, notes, status_id)
        values (sample, '[Sample] ' || companies[slot], roles[1 + (slot - 1) % 5],
          current_date - (slot - 1) * 3, 900000 + slot * 75000,
          'https://jobs.example.com/roles/' || slot, 'Fictional application for JOBTRAC development.',
          (select id from public.dropdown_options where user_id = owner_id and status_key = 'applied'))
        on conflict (id) do nothing;
        if not found then continue; end if;

        foreach stage in array string_to_array(paths[1 + (slot - 1) % 10], ',') loop
          if stage = 'applied' then continue; end if;
          select id into strict stage_id from public.dropdown_options
            where user_id = owner_id and status_key = stage::public.status_key;
          update public.applications set status_id = stage_id where id = sample and user_id = owner_id;
        end loop;
      end loop;
    exception
      when no_data_found then raise exception 'No matching active user or required status in dev.';
      when too_many_rows then raise exception 'Ambiguous user. Specify --user-id.';
    end $seed$;`,
  }
}

function main(args: string[]) {
  const { apply, sql } = seedRequest(args)
  const { db, refs } = databaseSettings()
  console.log(`Hosted dev: ${refs.dev} (${apply ? 'insert missing samples' : 'read-only preview'})`)
  const dir = mkdtempSync(join(tmpdir(), 'jobtrac-seed-'))
  try {
    const file = join(dir, 'seed.sql')
    writeFileSync(file, sql, { mode: 0o600 })
    const command = ['db', 'query', `--remote=${refs.dev}`, '--file', file]
    if (!apply) command.push('--read-only')
    const result = spawnSync('supabase', command, {
      env: cliEnv(process.env, db.DEV_DB_PASSWORD),
      stdio: 'inherit',
    })
    if (result.error) throw result.error
    process.exitCode = result.status ?? 1
  } finally {
    rmSync(dir, { recursive: true })
  }
}

if (import.meta.main) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Dev seed failed.')
    process.exitCode = 1
  }
}
