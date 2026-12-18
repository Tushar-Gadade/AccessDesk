export const people = {
  maya: { name: 'Maya Shah', role: 'Employee' },
  sam: { name: 'Sam Patel', role: 'Employee' },
  alex: { name: 'Alex Chen', role: 'Reviewer' },
}
export const resources = {
  GitHub: 'Source code',
  Figma: 'Design',
  'AWS Console': 'Cloud',
  PostgreSQL: 'Database',
  Slack: 'Communication',
  Jira: 'Project management',
  'Google Drive': 'File storage',
  Notion: 'Documentation',
}
export const day = 86400000
export function problem(status, message) {
  return Object.assign(new Error(message), { status })
}
export function note(value, min, field) {
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.trim().length > 500
  )
    throw problem(400, field + ' must be ' + min + '–500 characters.')
  return value.trim()
}
export function createRequest(employee, body, now) {
  const { resource, days, justification } = body
  if (typeof resource !== 'string' || !Object.hasOwn(resources, resource))
    throw problem(400, 'Choose a listed resource.')
  if (!Number.isInteger(days) || days < 1 || days > 90)
    throw problem(400, 'Choose 1–90 whole days.')
  return {
    employee,
    resource,
    days,
    justification: note(justification, 10, 'Justification'),
    status: 'Pending',
    open: true,
    createdAt: now,
    history: [{ action: 'Requested', actor: employee, at: now }],
  }
}

// Refresh before reads and writes. The event records the real deadline even after downtime.
export async function expire(requests, now) {
  await requests.updateMany({ status: 'Active', expiresAt: { $lte: now } }, [
    {
      $set: {
        status: 'Expired',
        open: false,
        history: {
          $concatArrays: [
            '$history',
            [{ action: 'Expired', actor: 'system', at: '$expiresAt' }],
          ],
        },
      },
    },
  ])
}
