import { Link } from 'react-router-dom'
import type { ActivityCategory } from '../types/observation'

type Props = {
  category: ActivityCategory
}

export default function CategoryCard({ category }: Props) {
  return (
    <Link
      className="category-card"
      to={`/observations/new/${category.id}`}
    >
      <strong>
        {category.name}
      </strong>

      <span>
        {category.description}
      </span>

      <span>
        →
      </span>
    </Link>
  )
}