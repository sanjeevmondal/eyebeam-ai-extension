export async function fetchBackendJson<T>(
  backendUrl: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${backendUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })

  if (!response.ok) {
    const contentType = response.headers.get('content-type') ?? ''
    let message = `Backend request failed with ${response.status}`

    if (contentType.includes('application/json')) {
      const body = (await response.json()) as { detail?: string }
      if (body.detail) {
        message = body.detail
      }
    } else {
      const text = (await response.text()).trim()
      if (text) {
        message = text
      }
    }

    throw new Error(message)
  }

  return (await response.json()) as T
}

