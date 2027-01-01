import { expect, test } from 'vitest'
import type { TrackerData } from '@/features/applications/data'
import {
  localDate,
  type Application,
  type Column,
  type Option,
} from '@/features/applications/model'
import { csv } from '@/features/settings/exports'
import { prepareImport } from '@/features/settings/imports'
import { fixture } from './tracker'

function tracker(): TrackerData {
  const { applications, dropdown_options } = fixture().api.db
  const types = {
    Source: 'dropdown',
    Deadline: 'date',
    Score: 'number',
    Referred: 'checkbox',
    Posting: 'url',
    '+Details': 'text',
    Archived: 'text',
  } satisfies Record<string, Column['field_type']>
  const columns = Object.entries(types).map(([name, field_type], display_order) => ({
    id: name,
    name,
    field_type,
    display_order,
    user_id: 'owner',
    is_visible: name !== 'Score',
    is_archived: name === 'Archived',
  }))
  function option(
    id: string,
    label: string,
    kind: Option['kind'],
    column_id: string | null = null,
  ) {
    dropdown_options.push({
      ...dropdown_options[0]!,
      id,
      label,
      kind,
      column_id,
      status_key: null,
      is_archived: id.startsWith('archived'),
    })
  }
  option('cv', 'Writer.pdf', 'resume')
  option('source', 'Referral', 'custom', 'Source')
  option('archived-source', 'Old referral', 'custom', 'Source')
  option('archived-status', 'Old status', 'status')
  option('archived-resume', 'Old CV.pdf', 'resume')
  return { rows: applications, options: dropdown_options, columns }
}

function application(values: Partial<Application> = {}): Application {
  return {
    company: 'Fern',
    position: 'Writer',
    date_applied: '2028-02-29',
    salary: null,
    notes: null,
    website: null,
    status_id: 's0',
    resume_id: null,
    custom_fields: {},
    id: 'existing',
    user_id: 'owner',
    created_at: '',
    updated_at: '',
    ...values,
  }
}

test('imports a JOBTRAC export with quotes, multiline text, and typed custom fields', () => {
  const data = tracker()
  const expected = {
    company: 'Fern, "Inc."',
    position: '=1+2',
    date_applied: '2028-02-29',
    status_id: 's1',
    salary: 0,
    website: 'https://example.test/jobs',
    notes: '\tfirst line\r\n"second line"',
    resume_id: 'cv',
    custom_fields: {
      Source: 'source',
      Deadline: '2030-01-04',
      Score: -1.5,
      Referred: false,
      Posting: 'https://example.test/jobs/writer',
      '+Details': "'@name",
    },
  }
  const row = application({
    ...expected,
    custom_fields: { ...expected.custom_fields, Archived: 'old value' },
  })
  expect(prepareImport(csv([row], data), data)).toEqual({
    rows: [expected],
    skipped: 0,
  })
})

test('defaults optional cells and accepts reordered headers and option names with different casing', () => {
  const data = tracker()
  const result = prepareImport(
    'Position, Company ,Source,Interview status,Date applied,Referred,Resume file name\nWriter,Fern,REFERRAL,interview,2028-02-29,TRUE,writer.pdf\nEditor,Oak,,,,,',
    data,
  )
  expect(result.rows).toMatchObject([
    {
      company: 'Fern',
      position: 'Writer',
      date_applied: '2028-02-29',
      status_id: 's1',
      custom_fields: { Source: 'source', Referred: true },
      resume_id: 'cv',
    },
    {
      company: 'Oak',
      position: 'Editor',
      date_applied: localDate(),
      status_id: 's0',
      salary: null,
      custom_fields: {},
      resume_id: null,
    },
  ])
})

test('skips duplicate rows but keeps different dates, statuses, notes, salaries and custom values', () => {
  const data = tracker()
  data.rows.push(application({ custom_fields: { Archived: 'old value', Score: 0 } }))
  const input = [
    'Company,Position,Date applied,Interview status,Notes,Salary,Score',
    'Fern,Writer,29/02/2028,Applied,,,0',
    'Fern,Writer,01/03/2028,Applied,,,0',
    'Fern,Writer,2028-03-01,Applied,,,0',
    'Fern,Writer,29/02/2028,Interview,,,0',
    'Fern,Writer,29/02/2028,Applied,New note,,0',
    'Fern,Writer,29/02/2028,Applied,,0,0',
    'Fern,Writer,29/02/2028,Applied,,,1',
  ].join('\n')
  const result = prepareImport(input, data)
  const baseline = {
    date_applied: '2028-02-29',
    status_id: 's0',
    notes: null,
    salary: null,
    custom_fields: { Score: 0 },
  }
  expect(result.skipped).toBe(2)
  expect(result.rows).toMatchObject([
    { ...baseline, date_applied: '2028-03-01' },
    { ...baseline, status_id: 's1' },
    { ...baseline, notes: 'New note' },
    { ...baseline, salary: 0 },
    { ...baseline, custom_fields: { Score: 1 } },
  ])
})

test.each([
  ['\uFEFF\r\n,,\r\n', /file is empty/],
  ['Company,Position\n,', /no application rows/],
  ['Company,Notes\nFern,Some notes', /Row 1.*Position.*Required column/],
  ['Company,Position,Archived\nFern,Writer,old', /Row 1.*Archived.*Unknown column/],
  ['Company,Position,company\nFern,Writer,Oak', /Row 1.*company.*Duplicate column/],
  ['Company,Position,\nFern,Writer,', /Row 1, column 3.*Unknown column/],
  ['Company,Position\nFern,', /Row 2.*Position.*Enter a position/],
  ['Company,Position\n,Writer', /Row 2.*Company.*Enter a company/],
  ['Company,Position\nFern,Writer,extra', /Row 2, column 3.*Expected 2 cells and found 3/],
  ['Company,Position,Notes\nFern,Writer', /Row 2.*Notes.*Expected 3 cells and found 2/],
  ['Company,Position\n\nFern,"no closing quote', /Row 3, column 2.*Malformed CSV/],
  ['Company,Position\nFern,Writer\0', /Row 2.*Position.*null character/],
  [
    'Company,Position,Interview status\nFern,Writer,Old status',
    /Row 2.*Interview status.*active option/,
  ],
  [
    'Company,Position,Resume file name\nFern,Writer,Unknown.pdf',
    /Row 2.*Resume file name.*active option/,
  ],
  [
    'Company,Position,Resume file name\nFern,Writer,Old CV.pdf',
    /Row 2.*Resume file name.*active option/,
  ],
  ['Company,Position,Source\nFern,Writer,Old referral', /Row 2.*Source.*active option/],
  ['Company,Position,Source\nFern,Writer,Writer.pdf', /Row 2.*Source.*active option/],
  ['Company,Position,Date applied\nFern,Writer,29/02/2027', /Row 2.*Date applied.*valid date/],
  ['Company,Position,Salary\nFern,Writer,-1', /Row 2.*Salary.*non-negative salary/],
  ['Company,Position,Score\nFern,Writer,Infinity', /Row 2.*Score.*Enter a number/],
  ['Company,Position,Deadline\nFern,Writer,2028-04-31', /Row 2.*Deadline.*Choose a date/],
  ['Company,Position,Deadline\nFern,Writer,01/01/0000', /Row 2.*Deadline.*valid date/],
  ['Company,Position,Posting\nFern,Writer,ftp://example.test', /Row 2.*Posting.*HTTP or HTTPS/],
  ['Company,Position,Referred\nFern,Writer,Maybe', /Row 2.*Referred.*Yes or No/],
])('rejects an invalid CSV with a useful error for %j', (input, expected) => {
  expect(() => prepareImport(input, tracker())).toThrow(expected)
})

test('counts nonblank rows toward the import limit, including duplicates', () => {
  const input = 'Company,Position\n' + 'Fern,Writer\n\n,\n'.repeat(500)
  const data = tracker()
  expect(prepareImport(input, data)).toMatchObject({ skipped: 499 })
  expect(() => prepareImport(input + 'Fern,Writer\n', data)).toThrow(/Row 1502.*up to 500/)
})
