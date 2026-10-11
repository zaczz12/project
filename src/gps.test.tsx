import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import type { ObservationForm as ObservationFormType } from './types/observation';
import ObservationForm from './components/ObservationForm';

// Mock initial form data
const mockForm: ObservationFormType = {
  category: '',
  observedAt: '',
  userIds: [],
  locationId: '',
  locationName: '',
  latitude: undefined,
  longitude: undefined,
  notes: '',
};

describe('GPS Location test', () => {
  const mockOnChange = vi.fn<(form: ObservationFormType) => void>();
  it('successfully fetches and updates GPS coordinates when the button is clicked', async () => {
		
    const mockGeolocation = {
      getCurrentPosition: vi.fn().mockImplementation((successCallback) => {
        successCallback({
          coords: {
            latitude: -30.0000,
            longitude: 140.0000,
          },
        });
      }),
    };

    
		Object.defineProperty(navigator, 'geolocation', {
			configurable: true,
			value: mockGeolocation,
		});

    render(<ObservationForm form={mockForm} onChange={mockOnChange} />);

    // 2. Click the GPS button
    const gpsButton = screen.getByRole('button', { name: /Get Current Coordinates/i });
    fireEvent.click(gpsButton);

    // 3. Verify geolocation was requested
    expect(mockGeolocation.getCurrentPosition).toHaveBeenCalledTimes(1);

    // 4. Wait for state change propagation and check if onChange was called with coordinates
    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith(
        expect.objectContaining({
					latitude: -30.0000,
					longitude: 140.0000,
        })
      );
    });
  });
});