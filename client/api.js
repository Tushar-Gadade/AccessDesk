export async function request(user, method = 'GET', body, id) {
  const url = '/api/requests' + (id ? '/' + id : '')
  const response = await fetch(url, {
    method,
    headers: { 'X-Demo-User': user, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Request failed.')
  return data
}
