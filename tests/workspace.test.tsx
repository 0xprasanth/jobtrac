// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import Workspace from '@/components/layout/Workspace'

function openWorkspace() {
  return render(<Workspace email="owner@example.test" onSignOut={vi.fn()} />)
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.classList.remove('dark')
  delete document.documentElement.dataset.spacing
  history.replaceState({}, '', '/')
})

test('navigates between the two views and supports direct analytics links', async () => {
  history.replaceState({}, '', '#analytics')
  openWorkspace()
  screen.getByRole('heading', { name: 'Analytics' })
  fireEvent.click(screen.getByRole('link', { name: 'Applications' }))
  await screen.findByRole('heading', { name: 'Applications' })
  expect(screen.getByRole('link', { name: 'Applications' }).getAttribute('aria-current')).toBe(
    'page',
  )
  expect(screen.getByRole('button', { name: 'Add application' }).hasAttribute('disabled')).toBe(
    true,
  )
})

test('theme choice persists on this browser and settings have an accessible title', async () => {
  const view = openWorkspace()
  fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
  expect(document.documentElement.classList.contains('dark')).toBe(true)
  view.unmount()
  openWorkspace()
  screen.getByRole('button', { name: 'Switch to light theme' })
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
  await screen.findByRole('dialog', { name: 'Settings' })
  fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
  expect(document.documentElement.classList.contains('dark')).toBe(false)
  fireEvent.click(screen.getByRole('radio', { name: 'Compact' }))
  expect(document.documentElement.dataset.spacing).toBe('Compact')
  fireEvent.click(screen.getByRole('button', { name: 'Close settings' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('keyboard menus filter sample rows and toggle table columns', async () => {
  openWorkspace()
  fireEvent.click(screen.getByRole('button', { name: 'Preview sample data' }))
  fireEvent.keyDown(screen.getByRole('button', { name: 'Filter' }), { key: 'Enter' })
  fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Interview' }))
  screen.getByText('Fieldwork')
  expect(screen.queryByText('Northstar')).toBeNull()
  fireEvent.keyDown(screen.getByRole('button', { name: 'Columns' }), { key: 'Enter' })
  fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Salary' }))
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
  expect(screen.queryByRole('columnheader', { name: 'Salary' })).toBeNull()
  screen.getByRole('columnheader', { name: 'Company' })
})

test('sample rows are opt-in and searching them does not save them', () => {
  const view = openWorkspace()
  expect(screen.queryByText('Northstar')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Preview sample data' }))
  screen.getByText('Northstar')
  const search = screen.getByRole('searchbox')
  fireEvent.change(search, { target: { value: 'nothing matches' } })
  screen.getByText('No matching applications')
  fireEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }))
  screen.getByText('Northstar')
  fireEvent.click(screen.getByRole('button', { name: 'Exit preview' }))
  expect(screen.queryByText('Northstar')).toBeNull()
  view.unmount()
  openWorkspace()
  screen.getByText('No applications yet')
})
