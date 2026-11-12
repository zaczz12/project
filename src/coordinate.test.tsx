import { render, screen, fireEvent } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import CoordinateInput from "./components/Coordinate.tsx"
import type { ObservationForm as ObservationFormType } from './types/observation';
import ObservationForm from './components/ObservationForm';

describe("Manual CoordinateInput", () => {
  it("Manual latitude entry", () => {
    const onChange = vi.fn()

    // Render latitude
    render(
      <CoordinateInput
        id="latitude"
        label="Latitude"
        value={undefined}
        min={-90}
        max={90}
        onChange={onChange}
      />
    )

    // Get the input label
    const input = screen.getByLabelText("Latitude")

    // Input the value
    fireEvent.change(input, {
      target: { value: "-30.0000" },
    })

    // Check value change
    expect(onChange).toHaveBeenCalledWith(-30.0000)
  })

  it("Manual longitude entry", () => {
    const onChange = vi.fn()

    // Render longitude
    render(
      <CoordinateInput
        id="longitude"
        label="Longitude"
        value={undefined}
        min={-90}
        max={90}
        onChange={onChange}
      />
    )

    // Get the input label
    const input = screen.getByLabelText("Longitude")

    // Input the value
    fireEvent.change(input, {
      target: { value: "140.0000" },
    })

    // Check value change
    expect(onChange).toHaveBeenCalledWith(140.0000)
  })
})

const mockForm: ObservationFormType = {
  categoryId: null,
  categoryVersionId: null,
  observedAt: '',
  staffIds: [],
  siteId: null,
  locationName: '',
  latitude: undefined,
  longitude: undefined,
  accuracy: undefined,
  source: null,
  notes: '',
  data: {},
}

describe('ObservationForm GPS', () => {
  const onChange = vi.fn()

  beforeEach(() => {
    onChange.mockClear()
  })

  const originalGeolocation = Object.getOwnPropertyDescriptor(
    navigator, 'geolocation'
  )

  afterEach(() => {
    vi.restoreAllMocks()

    if (originalGeolocation) {
      Object.defineProperty(
        navigator,
        'geolocation',
        originalGeolocation
      )
    }
  })

  it('Updates with GPS coordinates', () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((success) => {
          success({
            coords: {
              latitude: -30.0000,
              longitude: 140.0000,
              accuracy: 50,
              source: 'gps'
            },
          })
        }),
      },
    })

    render(
      <ObservationForm
        form={mockForm}
        onChange={onChange}
        categories={[]}
        staff={[]}
        sites={[]}
        species={[]}
      />
    )

    fireEvent.click(
      screen.getAllByRole('button', {
        name: "Get Current Coordinates",
      })[0]
    )

    expect(onChange).toHaveBeenCalledWith({
      ...mockForm,
      latitude: -30.0000,
      longitude: 140.0000,
      accuracy: 50,
      source: 'gps'
    })
  })

  it('Error when GPS is not supported', () => {
    const alertMock = vi
      .spyOn(window, 'alert')
      .mockImplementation(() => {})

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: undefined,
    })

    render(
      <ObservationForm
        form={mockForm}
        onChange={onChange}
        categories={[]}
        staff={[]}
        sites={[]}
        species={[]}
      />
    )

    fireEvent.click(
      screen.getAllByRole('button', {
        name: "Get Current Coordinates",
      })[0]
    )

    expect(alertMock).toHaveBeenCalledWith(
      'GPS Location not supported'
    )

    expect(onChange).not.toHaveBeenCalled()
  })

  it('Error when fetching GPS details fail', () => {
    const alertMock = vi
      .spyOn(window, 'alert')
      .mockImplementation(() => {})

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn(
          (_success, error) => {
            error({
              code: 1,
            })
          }
        ),
      },
    })

    render(
      <ObservationForm
        form={mockForm}
        onChange={onChange}
        categories={[]}
        staff={[]}
        sites={[]}
        species={[]}
      />
    )

    fireEvent.click(
      screen.getAllByRole('button', {
        name: "Get Current Coordinates",
      })[0]
    )

    expect(alertMock).toHaveBeenCalledWith(
      'Unable to retrieve GPS location.'
    )

    expect(onChange).not.toHaveBeenCalled()
  })

  it('Manual coordinate entry', () => {
    const form = { ...mockForm }
    const { rerender } = render(
      <ObservationForm
        form={form}
        onChange={onChange}
        categories={[]}
        staff={[]}
        sites={[]}
        species={[]}
      />
    )

    fireEvent.change(screen.getAllByLabelText("Latitude")[1], {target: { value: "-30.0000" }})
    expect(onChange).toHaveBeenLastCalledWith({
      ...form,
      latitude: -30.0000,
      accuracy: undefined,
      source: 'manual',
    })

    rerender(
      <ObservationForm
        form={{ ...form, latitude: -30.0000, source: 'manual' }}
        onChange={onChange}
        categories={[]}
        staff={[]}
        sites={[]}
        species={[]}
      />
    )

    fireEvent.change(screen.getAllByLabelText("Longitude")[1], {target: { value: "140.0000" }})
    expect(onChange).toHaveBeenLastCalledWith({
      ...form,
      longitude: 140.0000,
      accuracy: undefined,
      source: 'manual',
    })
  })
})
