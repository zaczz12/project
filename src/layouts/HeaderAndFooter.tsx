import { Outlet } from 'react-router-dom'
import Footer from '../components/Footer'
import Header from '../components/Header'
import SyncNotice from '../components/SyncNotice'

export default function HeaderAndFooter() {
  return (
    <div className="min-h-svh bg-white pb-24 font-[Arial,Helvetica,sans-serif] text-[#171c17]">
      <Header />

      <main className="mx-auto max-w-[1200px]">
        <SyncNotice />
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}
