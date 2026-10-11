import { Link } from 'react-router-dom'
import CategoryCard from '../components/CategoryCard'
import { activityCategories } from '../data/mockData'

export default function NewObservation() {
  return (
    <section>
      <Link to="/">
        ← Back to Home
      </Link>

      <h1>New Observation</h1>

      <p>Select the activity that you want to record.</p>

      <div>
        {activityCategories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
          />
        ))}
      </div>

      <Link to="/observations/new/unspecified"
      >
        Click here to start a draft.
      </Link>
    </section>
  )
}