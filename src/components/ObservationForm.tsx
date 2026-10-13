import {activityCategories, locations, allUsers} from '../data/mockData'
import type {ObservationForm} from '../types/observation'
import CoordinateInput from './Coordinate'
import './ObservationForm.css'

type Props = {
  form: ObservationForm
  onChange: (form: ObservationForm) => void
}

export default function ObservationForm({
  form,
  onChange
}: Props) {

  function updateField<Key extends keyof ObservationForm>(
    field: Key,
    value: ObservationForm[Key]
  ) {
    onChange({
      ...form,
      [field]: value
    })
  }

  function toggleStaff(id: string) {
    const updatedStaff = form.userIds.includes(id)
      ? form.userIds.filter((staffId) => staffId !== id)
      : [...form.userIds, id]

    updateField('userIds', updatedStaff)
  }

  function gpsLocation() {
    if (!navigator.geolocation) {
      alert("GPS Location not supported");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (coordinates) => {
        const latitude = coordinates.coords.latitude;
        const longitude = coordinates.coords.longitude;
        console.log("Got GPS coordinates:", latitude, longitude);
        onChange({
          ...form,
          latitude: latitude,
          longitude: longitude,
        });
      },
      (error) => {
        console.error("Error retrieving location:", error);
        alert("Unable to retrieve GPS location.");
      }
    );
  }

  return (
    <section>
      <h2>
        Observation details
      </h2>
      
      {/* Activity category */}
      <div>
        <label> 
          Activity category 
        </label>

        <select
          id="activity-category"
          value={form.category}
          onChange={(event) =>
            updateField('category', event.target.value)
          }
        >
          <option value="">Select an activity</option>

          {activityCategories.map((category) => (
            <option
              key={category.id}
              value={category.id}
            >
              {category.name}
            </option>
          ))}
        </select>
      </div>

      {/* Date and time */}
      <div>
        <label htmlFor="observation-date">
          Date and time 
        </label>

        <input
          id="observation-date"
          type="datetime-local"
          value={form.observedAt}
          onChange={(event) =>
            updateField('observedAt', event.target.value)
          }
        />
      </div>

      {/* Staff selection */}
      <fieldset>
        <legend>Staff present </legend>

        <div className="staff-scrolling">
        {allUsers.map((user) => (
          <label className="staff-1" key={user.id}>
            <input
              type="checkbox"
              checked={form.userIds.includes(user.id)}
              onChange={() => toggleStaff(user.id)}
            />
            {user.name}
          </label>
        ))}
        </div>
      </fieldset>

      {/* Location */}
      <div>
        <label>
          Location
        </label>

        <select
          id="location"
          value={form.locationId}
          onChange={(event) =>
            updateField('locationId', event.target.value)
          }
        >
          <option value="">
            Choose a location (or type a location below)
          </option>

          {locations.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {loc.name}
            </option>
          ))}
        </select>
      </div>

      {/* Manual location entry */}
      <div>
        <label htmlFor="location-name">
          Enter a location name: 
        </label>

        <input
          id="location-name"
          type="text"
          placeholder="Enter a location name"
          value={form.locationName}
          onChange={(event) =>
            updateField('locationName', event.target.value)
          }
        />

      </div>

      {/* Coordinates */}
      <div className="gps-section">
        <CoordinateInput
          id="latitude-value"
          label="latitude: "
          value={form.latitude}
          min={-90}
          max={90}
          onChange={(value) => updateField("latitude", value)}
        />

        <CoordinateInput
          id="longitude-value"
          label="longitude: "
          value={form.longitude}
          min={-180}
          max={180}
          onChange={(value) => updateField("longitude", value)}
        />    

        <button 
          type="button" 
          onClick={gpsLocation}
        >Get Current Coordinates</button>
      </div>

      {/* Notes */}
      <div>
        <label>
          Notes (optional)
        </label>

        <textarea
          id="observation-notes"
          rows={4}
          value={form.notes}
          onChange={(event) =>
            updateField('notes', event.target.value)
          }
          placeholder="Enter additional notes"
        />
      </div>
    </section>
  )
}