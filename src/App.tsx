import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AuthProvider from './auth/AuthProvider'
import RequireAuth from './auth/RequireAuth'
import SyncProvider from './sync/SyncProvider'
import ChangePassword from './pages/ChangePassword'
import HeaderAndFooter from './layouts/HeaderAndFooter'
import Home from './pages/Home'
import Login from './pages/Login'
import Maps from './pages/Maps'
import Records from './pages/Records'
import Report from './pages/Report'
import NewObservation from './pages/NewObservation'
import ObservationEnter from './pages/ObservationEnter'
import CategoryEditor from './pages/CategoryEditor'
import ManageSpecies from './pages/ManageSpecies'
import SpeciesDirectory from './pages/SpeciesDirectory'
import ManageSites from './pages/ManageSites'
import ManageUsers from './pages/ManageUsers'
import RequireRole from './auth/RequireRole'
import ReviewFlags from './pages/ReviewFlags'
import ReviewFlag from './pages/ReviewFlag'

export default function App() {
  return (
    <AuthProvider>
      <SyncProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<RequireAuth />}>
              <Route path="/change-password" element={<ChangePassword />} />
              <Route element={<HeaderAndFooter />}>
                <Route path="/" element={<Home />} />
                <Route path="/records" element={<Records />} />
                <Route path="/maps" element={<Maps />} />
                <Route path="/report" element={<Report />} />
                <Route path="*" element={<Home />} />
                <Route path="/new-observation" element={<NewObservation />} />
                <Route path="/categories/new" element={<CategoryEditor />} />
                <Route path="/categories/:id/edit" element={<CategoryEditor />} />
                <Route path="/observations/new/:category" element={<ObservationEnter />} />
                <Route path="/observations/:id/edit" element={<ObservationEnter />} />
                <Route
                  path="/species"
                  element={<RequireRole roles={['administrator']}><ManageSpecies /></RequireRole>}
                />
                <Route
                  path="/species/directory"
                  element={<RequireRole roles={['supervisor', 'administrator']}><SpeciesDirectory /></RequireRole>}
                />
                <Route
                  path="/sites"
                  element={<RequireRole roles={['administrator']}><ManageSites /></RequireRole>}
                />
                <Route
                  path="/users"
                  element={<RequireRole roles={['administrator']}><ManageUsers /></RequireRole>}
                />
                <Route
                  path="/reviews"
                  element={<RequireRole roles={['supervisor', 'administrator']}><ReviewFlags /></RequireRole>}
                />
                <Route
                  path="/reviews/:id"
                  element={<RequireRole roles={['supervisor', 'administrator']}><ReviewFlag /></RequireRole>}
                />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </SyncProvider>
    </AuthProvider>
  )
}
