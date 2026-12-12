export interface User {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
}

export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  totalSeats: number;
  availableSeats: number;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  event: EventRecord;
  tickets: number;
  totalPrice: string;
  status: "CONFIRMED" | "CANCELLED";
  bookedAt: string;
  cancelledAt: string | null;
}

const apiRoot = (import.meta.env.VITE_API_URL ?? "http://localhost:3000/api").replace(/\/$/, "");
export const sessionExpired = "ticketbooking:session-expired";

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  options: { token?: string | null; method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const { token, method = "GET", body, signal } = options;
  let response: Response;
  try {
    response = await fetch(apiRoot + path, {
      method,
      signal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("Connection failed. Check that the API is running and try again.", { cause: error });
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token && !signal?.aborted) window.dispatchEvent(new Event(sessionExpired));
    throw new ApiError(response.status, payload?.error ?? "Something went wrong. Try again.");
  }
  return payload as T;
}

export const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Something went wrong.";
