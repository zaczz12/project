// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App.tsx'

test('renders the app heading', () => {
  render(<App />)

  expect(
    screen.getByRole('heading', { name: 'Good morning, Ranger' }),
  ).toBeDefined()
})
