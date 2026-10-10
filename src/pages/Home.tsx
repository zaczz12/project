import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <section>
      <h1>Good morning, Ranger</h1>

      <p>Home page for Rangers App</p>

      <Link to="/new-observation">
        + New Observation<br />
        <span>
          Record a new field observation
        </span>
      </Link>

      <section>
        <h2>Quick actions</h2>

        <Link to="/records">View Records</Link>
        <Link to="/maps">Maps & Locations</Link>
        <Link to="/report">Reports</Link>
      </section>

      <section>
        <div className="recent-header">
          <h2>Recent Observations</h2>

          <Link to="/records">See all →</Link>
        </div>
      </section>
    </section>
  )
}