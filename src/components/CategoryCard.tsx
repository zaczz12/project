import { Bird, ChevronRight, ClipboardList, Egg, Eye, Pencil, Turtle } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ActivityCategory } from '../types/observation'
import { seesEveryone } from '../helper/sync'
import { useAuth } from '../auth/AuthContext'

type Props = {
  category: ActivityCategory
}

const iconProps = { className: 'size-8 sm:size-9', strokeWidth: 1.8, 'aria-hidden': true } as const

// Picks an icon from the category name, so custom categories get one too
function CategoryIcon({ name }: { name: string }) {
  const lower = name.toLowerCase()
  if (lower.includes('bird')) return <Bird {...iconProps} />
  if (lower.includes('nest')) return <Egg {...iconProps} />
  if (lower.includes('sighting')) return <Eye {...iconProps} />
  if (lower.includes('turtle')) return <Turtle {...iconProps} />
  return <ClipboardList {...iconProps} />
}

export default function CategoryCard({ category }: Props) {
  const { user } = useAuth();
  const roundedHighlight = seesEveryone(user) ? 'rounded-l-2xl' : 'rounded-2xl'
  return (
    <div className="flex h-full items-center rounded-2xl bg-[#d7ddd6] text-[#304e34]">
    <Link
      to={`/observations/new/${category.id}`}
      className={`group flex min-h-24 min-w-0 flex-1 self-stretch items-center gap-3 ${roundedHighlight} p-4 transition hover:bg-[#c3cfc2] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#55735a] sm:gap-5 sm:p-5`}
    >
      <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-[#304e34] text-white sm:size-16">
        <CategoryIcon name={category.name} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold sm:text-xl">{category.name}</span>
        {category.description && (
          <span className="mt-0.5 block text-sm text-[#52634f] sm:text-base">{category.description}</span>
        )}
      </span>
      <ChevronRight
        className="size-7 shrink-0 transition group-hover:translate-x-1"
        strokeWidth={2}
        aria-hidden="true"
      />
    </Link>
      {/* Only allow admins and supervisors to see the edit field */}
      {seesEveryone(user) && (
      <div className="shrink-0 border-l border-[#304e34]/15 px-2 sm:px-3">
        <Link
          to={`/categories/${category.id}/edit`}
          aria-label={`Edit ${category.name}`}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition hover:bg-[#c3cfc2] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#55735a] sm:px-3"
        >
          <Pencil size={16} strokeWidth={1.8} aria-hidden="true" />
          Edit
        </Link>
      </div>)
    }
    </div>
  )
}
