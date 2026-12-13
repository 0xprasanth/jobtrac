import { useState } from 'react'
import { ArrowDownUp, Columns3, Eye, ListFilter, Plus, Search, X } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, Input } from '@/components/ui/controls'
import { Dropdown, ChoiceList, MenuChoice } from '@/components/ui/overlays'
import { EmptyState } from '@/components/ui/states'
import { ApplicationArt } from './ApplicationArt'
import { columns, examples, type Column } from './preview'
import { cn } from '@/lib/utils'

const statuses = ['All statuses', ...new Set(examples.map((row) => row['Interview status']))]
const sortOptions = ['Newest first', 'Oldest first', 'Company A–Z']

export function Applications() {
  const [preview, setPreview] = useState(false)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [sort, setSort] = useState('Newest first')
  const [visible, setVisible] = useState<readonly Column[]>(columns)
  const rows = preview
    ? examples.filter(
        (row) =>
          (status === 'All statuses' || row['Interview status'] === status) &&
          visible.some((name) => row[name].toLowerCase().includes(query.trim().toLowerCase())),
      )
    : []
  if (sort === 'Oldest first') rows.reverse()
  if (sort === 'Company A–Z') rows.sort((a, b) => a.Company.localeCompare(b.Company))

  function clear() {
    setQuery('')
    setStatus('All statuses')
  }

  return (
    <>
      <PageHeader title="Applications">
        {preview ? (
          <Button
            onClick={() => {
              setPreview(false)
              clear()
            }}
          >
            <X aria-hidden />
            Exit preview
          </Button>
        ) : (
          <Button
            variant="primary"
            disabled
            title="Application entry will be available in the next update"
            aria-label="Add application"
          >
            <Plus aria-hidden />
            <span>
              Add <span className="hidden sm:inline">application</span>
            </span>
          </Button>
        )}
      </PageHeader>
      {preview && (
        <p role="status" className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Eye size={16} aria-hidden />
          Sample data only. Nothing here is saved.
        </p>
      )}
      <div
        className={cn(
          'mb-4 flex flex-wrap items-center gap-2 max-sm:[&_button]:px-2',
          !preview && 'max-lg:hidden',
        )}
      >
        <div className="relative mr-auto w-full sm:w-64 lg:w-80">
          <Search
            size={17}
            aria-hidden
            className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            className="pl-10"
            aria-label="Search applications"
            placeholder="Search applications…"
            disabled={!preview}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Dropdown
          title="Interview status"
          trigger={
            <Button
              disabled={!preview}
              className="max-sm:flex-1"
              aria-label={status === 'All statuses' ? 'Filter' : `Filter (1) · ${status}`}
            >
              <ListFilter aria-hidden />
              {status === 'All statuses' ? (
                'Filter'
              ) : (
                <>
                  <span className="hidden sm:inline">{status}</span>
                  <span className="text-primary sm:hidden">Filter (1)</span>
                </>
              )}
            </Button>
          }
        >
          <ChoiceList options={statuses} value={status} onChange={setStatus} />
        </Dropdown>
        <Dropdown
          title="Sort by"
          trigger={
            <Button disabled={!preview} className="max-sm:flex-1">
              <ArrowDownUp aria-hidden /> Sort
            </Button>
          }
        >
          <ChoiceList options={sortOptions} value={sort} onChange={setSort} />
        </Dropdown>
        <Dropdown
          title="Visible columns"
          trigger={
            <Button className="max-sm:flex-1">
              <Columns3 aria-hidden />
              Columns
            </Button>
          }
        >
          {columns.map((column) => (
            <MenuChoice
              key={column}
              checked={visible.includes(column)}
              disabled={column === 'Company'}
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={(checked) =>
                setVisible(
                  checked
                    ? columns.filter((name) => visible.includes(name) || name === column)
                    : visible.filter((name) => name !== column),
                )
              }
            >
              {column}
            </MenuChoice>
          ))}
        </Dropdown>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <div
          className={cn(
            'overflow-x-auto focus-visible:outline-offset-[-3px]',
            !preview && 'max-lg:hidden',
          )}
          role="region"
          aria-label="Application table"
          tabIndex={0}
        >
          <table
            aria-label={preview ? 'Sample applications' : 'Applications'}
            className="application-table"
          >
            <thead>
              <tr>
                {visible.map((name) => (
                  <th key={name} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.Company}>
                  {visible.map((column) => (
                    <td key={column}>
                      {column === 'Interview status' ? (
                        <span className="status-badge" data-status={row[column]}>
                          {row[column]}
                        </span>
                      ) : (
                        row[column]
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!preview ? (
          <EmptyState
            title="No applications yet"
            art={<ApplicationArt />}
            action={
              <Button onClick={() => setPreview(true)} variant="primary" className="px-4">
                <Eye aria-hidden />
                Preview sample data
              </Button>
            }
          >
            Application entry is coming in the next update. Explore the table with sample
            applications.
          </EmptyState>
        ) : (
          !rows.length && (
            <EmptyState
              title="No matching applications"
              art={<Search aria-hidden size={32} />}
              action={<Button onClick={clear}>Clear search and filters</Button>}
            >
              Try a different search or interview status.
            </EmptyState>
          )
        )}
      </div>
    </>
  )
}
