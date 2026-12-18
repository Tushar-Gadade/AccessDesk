import React, { useRef, useEffect, useState } from 'react'
import { X, Check, Clock3, CircleCheck, CircleX, TimerOff } from 'lucide-react'

export const statuses = {
  Pending: Clock3,
  Active: CircleCheck,
  Rejected: CircleX,
  Expired: TimerOff,
}
export const date = (value) =>
  new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
export const time = (value) =>
  date(value) +
  ' · ' +
  new Date(value).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })
export const duration = (n) => n + (n === 1 ? ' day' : ' days')
export function Badge({ status }) {
  return (
    <span className={'badge ' + status}>
      <i />
      {status}
    </span>
  )
}

export function Details({
  item,
  items,
  people,
  resources,
  reviewer,
  close,
  save,
}) {
  const dialog = useRef()
  const [reject, setReject] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    dialog.current.showModal()
  }, [])
  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    if (item) fields.decision = reject ? 'Rejected' : 'Approved'
    else fields.days = Number(fields.days)
    setBusy(true)
    try {
      await save(fields)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      aria-labelledby="title"
    >
      <form onSubmit={submit}>
        <div className="flex">
          <h2 id="title">{item ? item.resource : 'New access request'}</h2>
          <button
            type="button"
            className="plain"
            aria-label="Close"
            disabled={busy}
            onClick={close}
          >
            <X />
          </button>
        </div>
        {!item ? (
          <>
            <label>
              Resource
              <select name="resource" required defaultValue="">
                <option value="" disabled>
                  Select a resource
                </option>
                {Object.entries(resources).map(([name, type]) => (
                  <option key={name} value={name}>
                    {name} · {type}
                    {items?.some((row) => row.open && row.resource === name)
                      ? ' · request open'
                      : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Duration in days (1–90)
              <input
                name="days"
                type="number"
                min="1"
                max="90"
                required
                defaultValue="7"
              />
            </label>
            <label>
              Business justification
              <textarea
                required
                minLength="10"
                maxLength="500"
                name="justification"
                placeholder="What do you need access for? (10–500 characters)"
              />
            </label>
            <p>
              Access duration starts when the reviewer approves your request.
            </p>
          </>
        ) : (
          <>
            <div className="flex">
              <span>
                {people[item.employee].name} · {duration(item.days)}
              </span>
              <Badge status={item.status} />
            </div>
            <h3>Business justification</h3>
            <p>{item.justification}</p>
            {item.reason && (
              <>
                <h3>Rejection reason</h3>
                <p>{item.reason}</p>
              </>
            )}
            {item.status === 'Active' && <p>Expires {time(item.expiresAt)}</p>}
            <h3>Request history</h3>
            {item.history.map((event) => (
              <p key={event.action}>
                {event.action} · {people[event.actor]?.name || 'System'}
                <small>{time(event.at)}</small>
              </p>
            ))}
            {reject && (
              <label>
                Rejection reason
                <textarea
                  required
                  autoFocus
                  name="reason"
                  maxLength="500"
                  placeholder="Explain your decision"
                />
              </label>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {(!item || (reviewer && item.status === 'Pending')) && (
          <footer>
            {item && !reject ? (
              <button
                type="button"
                className="danger"
                onClick={(e) => {
                  e.preventDefault()
                  setReject(true)
                }}
                disabled={busy}
              >
                Reject
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => (reject ? setReject(false) : close())}
              >
                Cancel
              </button>
            )}
            <button className={reject ? 'danger' : 'primary'} disabled={busy}>
              {!item ? (
                'Submit request'
              ) : reject ? (
                'Confirm rejection'
              ) : (
                <>
                  <Check /> Approve
                </>
              )}
            </button>
          </footer>
        )}
      </form>
    </dialog>
  )
}
