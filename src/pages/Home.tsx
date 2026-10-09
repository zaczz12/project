import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <section>
      <h1>Good morning, Ranger</h1>

      <p>Home page for Rangers App</p>

      <Link to="/records">View Records</Link>
    </section>
  )
}