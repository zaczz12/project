import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import ObservationForm from '../components/ObservationForm'
import { categoryName } from '../data/mockData'
import { emptyObservation } from '../helper/ObservationCheck'

export default function ObservationEnter() {
  const { category } = useParams<'category'>()

  const selectedCategory =
    category === 'unspecified' ? '' : (category ?? '')

  const [form, setForm] = useState(
    () => emptyObservation(selectedCategory)
  )

  return (
    <section>
      <Link to="/new-observation">
        ← Back
      </Link>

      <h1>
        {form.category
          ? categoryName(form.category)
          : 'New Observation'}
      </h1>

      <form
        onSubmit={(event) => event.preventDefault()}
      >
        <ObservationForm
          form={form}
          onChange={setForm}
        />

        <div>
          <button type="button">
            Save Draft
          </button>

          <button type="submit">
            Submit
          </button>
        </div>
      </form>
    </section>
  )
}