import { Outlet } from 'react-router-dom'
import Footer from '../components/Footer'
import Header from '../components/Header'
import SyncNotice from '../components/SyncNotice'

export default function HeaderAndFooter() {
  return (
    <div className="mx-auto min-h-svh max-w-[1200px] bg-white pb-24 font-[Arial,Helvetica,sans-serif] text-[#171c17]">
      <Header />
      <SyncNotice />

      <main>
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}
