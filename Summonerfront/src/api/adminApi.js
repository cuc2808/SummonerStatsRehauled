export async function adminRequest(token, path, options = {}) {
  const response = await fetch(`/api/admin${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!response.ok) {
    let message =
      response.status === 401
        ? "Please log in again."
        : response.status === 403
          ? "Administrator access is required."
          : "Could not complete the admin request.";
    try {
      const body = await response.json();
      if (body.message) message = body.message;
    } catch {
      /* Proxy response. */
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}
