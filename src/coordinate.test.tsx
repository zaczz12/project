import { render, screen, fireEvent, waitFor } from "@testing-library/react"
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

		// Render latitude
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
  category: '',
  observedAt: '',
  userIds: [],
  locationId: '',
  locationName: '',
  latitude: undefined,
  longitude: undefined,
  notes: '',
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
				navigator, 'geolocation', originalGeolocation
			)
		}
	})

  it('Updates with GPS coordinates', () => {
    // Setup geolocation with mock coordinates
		Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((success) => {
          success({
            coords: {
              latitude: -30.0000,
              longitude: 140.0000,
            },
          })
        }),
      },
    })

		// Render observation form
    render(
      <ObservationForm
        form={mockForm}
        onChange={onChange}
      />
    )

		// Click get coordinates button
		fireEvent.click(
			screen.getAllByRole('button', {
				name: "Get Current Coordinates",
			})[0]
		)

		// Check if the coordinates are correct
    expect(onChange).toHaveBeenCalledWith({
      ...mockForm,
      latitude: -30.0000,
      longitude: 140.0000,
    })
  })

  it('Error when GPS is not supported', () => {
    const alertMock = vi
      .spyOn(window, 'alert')
      .mockImplementation(() => {})

		// Remove geolcation capabilities
		Object.defineProperty(navigator, 'geolocation', {
			configurable: true,
			value: undefined,
  	})

		// Render observation form
    render(
      <ObservationForm
        form={mockForm}
        onChange={onChange}
      />
    )

		// Click get coordinates button
		fireEvent.click(
			screen.getAllByRole('button', {
				name: "Get Current Coordinates",
			})[0]
		)
		
		// Check for the GPS Location not supported alert
    expect(alertMock).toHaveBeenCalledWith(
      'GPS Location not supported'
    )

		// Ensure no changes made
    expect(onChange).not.toHaveBeenCalled()
  })

  it('Error when fetching GPS details fail', () => {
    // Setup mock alert
		const alertMock = vi
      .spyOn(window, 'alert')
      .mockImplementation(() => {})

		// Setup mock retrieval error from geolocation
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

		// Render observation form
    render(
      <ObservationForm
        form={mockForm}
        onChange={onChange}
      />
    )

		// Click get coordinates button
		fireEvent.click(
			screen.getAllByRole('button', {
				name: "Get Current Coordinates",
			})[0]
		)

		// Check for the Unable to retrieve GPS location alert
    expect(alertMock).toHaveBeenCalledWith(
      'Unable to retrieve GPS location.'
    )

		// Ensure no changes made
    expect(onChange).not.toHaveBeenCalled()
  })
})
