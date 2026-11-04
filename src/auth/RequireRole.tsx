import type { ReactNode } from 'react'
import type { UserRole } from './api'
import { useAuth } from './AuthContext'

// Shows the page only to users with one of the roles. The API checks roles as well.
export default function RequireRole({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
  const { user } = useAuth()

  if (!user || !roles.includes(user.role)) {
    return (
      <section className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-2xl font-bold text-[#304e34]">Not permitted</h1>
        <p className="mt-2 text-[#5f5f63]">You are not permitted to view this page.</p>
      </section>
    )
  }
  return children
}
