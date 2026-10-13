import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ActivityCategory } from '../types/observation'
import CategoryCard from '../components/CategoryCard'
import { errorMessage } from '../helper/api'
import { getCategories } from '../helper/observationsApi'


export default function NewObservation() {
  const [categories, setCategories] = useState<ActivityCategory[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    getCategories()
      .then((cat) => {
        if (active) {
          setCategories(cat)
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(errorMessage(err))
        }
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <section>
      <Link to="/">← Back to Home</Link>

      <h1>New Observation</h1>

      <p>Select the activity that you want to record.</p>

      {error && (<p>{error}</p>)}

      <div>
        {categories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
          />
        ))}
      </div>

      <Link to="/observations/new/unspecified">Click here to start a draft.</Link>
    </section>
  )
}