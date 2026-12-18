import { createRequest, day } from './domain.js'

export async function seed(requests) {
  if (await requests.findOne({})) return
  const examples = [
    [
      'GitHub',
      'Pending',
      'Review pull requests for the new checkout flow.',
      14,
    ],
    [
      'Figma',
      'Active',
      'Inspect design specifications for the mobile redesign.',
      30,
    ],
    [
      'AWS Console',
      'Pending',
      'Check staging deployment logs for the release team.',
      7,
    ],
    [
      'PostgreSQL',
      'Rejected',
      'Review reporting tables for the quarterly revenue report.',
      7,
    ],
    [
      'Slack',
      'Active',
      'Coordinate onboarding with the partner support team.',
      30,
    ],
    ['Jira', 'Expired', 'Track issues during the previous sprint review.', 2],
    [
      'Google Drive',
      'Active',
      'Prepare slides for the customer research session.',
      30,
    ],
    [
      'Notion',
      'Pending',
      'Update the internal onboarding guide for new engineers.',
      14,
      'sam',
    ],
  ]
  for (const [
    index,
    [resource, status, justification, days, employee = 'maya'],
  ] of examples.entries()) {
    const created = new Date(Date.now() - (index * day + 3600000))
    const record = createRequest(
      employee,
      { resource, justification, days },
      created,
    )
    if (status !== 'Pending') {
      const at = new Date(+created + 1800000)
      record.status = status === 'Rejected' ? 'Rejected' : 'Active'
      record.open = status !== 'Rejected'
      if (record.open) record.expiresAt = new Date(+at + days * day)
      else
        record.reason = 'Please request a read-only reporting account instead.'
      record.history.push({
        actor: 'alex',
        action: record.open ? 'Approved' : 'Rejected',
        at,
      })
    }
    await requests.insertOne(record)
  }
}
