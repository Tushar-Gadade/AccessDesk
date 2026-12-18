import React, { useState, useEffect, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Layers,
  Inbox,
  History,
  Search,
  Plus,
  ChevronRight,
  RefreshCw,
  Github,
  Figma,
  Cloud,
  Database,
  Slack,
  Kanban,
  HardDrive,
  Notebook,
  ChevronDown,
} from 'lucide-react'
import { Details, Badge, statuses, date, time, duration } from './Details'
import { request } from './api'
import './style.css'

const icons = {
  GitHub: Github,
  Figma,
  'AWS Console': Cloud,
  PostgreSQL: Database,
  Slack,
  Jira: Kanban,
  'Google Drive': HardDrive,
  Notion: Notebook,
}

function Workspace({ user, switchUser }) {
  const [data, setData] = useState()
  const [error, setError] = useState('')
  const [filter, filterBy] = useState('')
  const [search, setSearch] = useState('')
  const [activity, showActivity] = useState(false)
  const [modal, open] = useState(null)
  const [message, notify] = useState('')
  const load = useCallback(async () => {
    try {
      setData(await request(user))
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [user])
  useEffect(() => {
    load()
    const timer = setInterval(load, 30000)
    return () => clearInterval(timer)
  }, [load])
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => notify(''), 3500)
      return () => clearTimeout(timer)
    }
  }, [message])
  if (!data)
    return (
      <main>
        {error || 'Loading requests…'}{' '}
        {error && <button onClick={load}>Retry</button>}
      </main>
    )
  const { people, resources, items } = data
  const me = people[user]
  const reviewer = me.role === 'Reviewer'
  const selected = items.find((row) => row._id === modal)
  const rows = items.filter(
    (row) =>
      (!filter || row.status === filter) &&
      [row.resource, resources[row.resource], people[row.employee].name]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  const events = items
    .flatMap((row) => row.history.map((event) => ({ ...event, row })))
    .sort((a, b) => b.at.localeCompare(a.at))
  const clear = () => {
    filterBy('')
    setSearch('')
  }
  async function save(fields) {
    await request(user, selected ? 'PATCH' : 'POST', fields, selected?._id)
    open(null)
    clear()
    showActivity(false)
    notify(
      selected
        ? 'Request ' + fields.decision.toLowerCase()
        : 'Request submitted',
    )
    await load()
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <strong>
            <span className="logo">
              <Layers />
            </span>
            AccessDesk
          </strong>
          <nav>
            <button
              className={!activity ? 'chosen' : ''}
              aria-pressed={!activity}
              onClick={() => showActivity(false)}
            >
              <Inbox />
              Requests
            </button>
            <button
              className={activity ? 'chosen' : ''}
              aria-pressed={activity}
              onClick={() => showActivity(true)}
            >
              <History />
              Activity
            </button>
          </nav>
          <div className="profile">
            <span className="avatar">
              {me.name.split(' ').map((n) => n[0])}
            </span>
            <div>
              {me.name}
              <small>{me.role} · Demo</small>
            </div>
            <ChevronDown />
            <select
              aria-label="Switch demo profile"
              value={user}
              onChange={(e) => switchUser(e.target.value)}
            >
              {Object.entries(people).map(([id, p]) => (
                <option key={id} value={id}>
                  {p.name} · {p.role}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="flex heading">
          <div>
            <h1>
              {activity
                ? 'Activity log'
                : reviewer
                  ? 'Review requests'
                  : 'My requests'}
            </h1>
            <p>
              {activity
                ? 'A timeline of requests, decisions and expirations.'
                : reviewer
                  ? 'Review employee requests and track access periods.'
                  : 'Request and track temporary access to your tools.'}
            </p>
          </div>
          {!reviewer && !activity && (
            <button className="primary" onClick={() => open('new')}>
              <Plus />
              New request
            </button>
          )}
        </div>
        {error && (
          <p role="alert">
            {error} <button onClick={load}>Retry</button>
          </p>
        )}
        {activity ? (
          <section>
            {events.map(({ row, action, actor, at }) => (
              <button
                className="event"
                key={row._id + action}
                onClick={() => open(row._id)}
              >
                <span>
                  {row.resource} · {action}
                  <small>
                    {people[actor]?.name || 'System'} · Request for{' '}
                    {people[row.employee].name}
                  </small>
                </span>
                {time(at)}
                <ChevronRight />
              </button>
            ))}
            {!events.length && (
              <div className="empty">No activity yet.</div>
            )}
          </section>
        ) : (
          <>
            <div className="stats">
              {Object.entries(statuses).map(([status, Icon]) => (
                <button
                  key={status}
                  aria-pressed={filter === status}
                  onClick={() => filterBy(filter === status ? '' : status)}
                >
                  <span className={'icon ' + status}>
                    <Icon />
                  </span>
                  <div>
                    {status}
                    <b>{items.filter((r) => r.status === status).length}</b>
                  </div>
                </button>
              ))}
            </div>
            <section>
              <div className="tools">
                <h2>
                  {filter || 'All'} requests <em>{rows.length}</em>
                </h2>
                <div className="search">
                  <Search />
                  <input
                    aria-label="Search"
                    placeholder={
                      reviewer
                        ? 'Search resources or people'
                        : 'Search resources'
                    }
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filter by status"
                  value={filter}
                  onChange={(e) => filterBy(e.target.value)}
                >
                  <option value="">All statuses</option>
                  {Object.keys(statuses).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <button
                  aria-label="Refresh"
                  onClick={async () => {
                    await load()
                    notify('Refresh complete')
                  }}
                >
                  <RefreshCw />
                </button>
              </div>
              <div className="row labels">
                <span>Resource</span>
                <span>{reviewer ? 'Employee' : 'Requested'}</span>
                <span>Duration</span>
                <span>Status</span>
                <span>Expires</span>
              </div>
              {rows.map((row) => {
                const Icon = icons[row.resource]
                return (
                  <button
                    className="row"
                    key={row._id}
                    onClick={() => open(row._id)}
                  >
                    <span className="resource">
                      <span className="appIcon" data-name={row.resource}>
                        <Icon />
                      </span>
                      <span>
                        {row.resource}
                        <small>{resources[row.resource]}</small>
                      </span>
                    </span>
                    <span>
                      {reviewer
                        ? people[row.employee].name
                        : date(row.createdAt)}
                    </span>
                    <span>{duration(row.days)}</span>
                    <Badge status={row.status} />
                    <span>{row.expiresAt ? date(row.expiresAt) : '—'}</span>
                    <ChevronRight />
                  </button>
                )
              })}
              {!rows.length && (
                <div className="empty">
                  No matching requests.{' '}
                  <button onClick={clear}>Clear filters</button>
                </div>
              )}
            </section>
          </>
        )}
        <p className="hint">
          Demo workspace · Switch profiles in the top right to try both roles.
          No external permissions are changed.
        </p>
      </main>
      {modal && (
        <Details
          item={selected}
          items={items}
          people={people}
          resources={resources}
          reviewer={reviewer}
          close={() => open(null)}
          save={save}
        />
      )}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  )
}

function App() {
  const [user, setUser] = useState('maya')
  return <Workspace key={user} user={user} switchUser={setUser} />
}
createRoot(document.getElementById('root')).render(<App />)
