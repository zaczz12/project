// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App.tsx'

test('renders the app heading', () => {
  render(<App />)

  expect(
    screen.getByRole('heading', { name: 'Ngarrangarra-li Walaaybaa Rangers' }),
  ).toBeDefined()
})
