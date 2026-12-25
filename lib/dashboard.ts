/** Shared dashboard transport: failed requests must never look like empty data. */
export async function dashboardFetcher(url: string) {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new Error("The request timed out. Please try again.");
    }
    throw error;
  }
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

export function usagePercent(used: number, limit: number) {
  return limit > 0 ? Math.max(0, Math.min((used / limit) * 100, 100)) : 0;
}
