// In-memory session token holder (never stored in localStorage or sessionStorage)
let sessionToken: string | null = null;

export function setAdminSessionToken(token: string | null): void {
  sessionToken = token;
}

export function getAdminSessionToken(): string | null {
  return sessionToken;
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}

export interface UploadedFileResponse {
  url: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
}

export async function uploadServerFile(
  endpoint: '/api/admin/upload/image' | '/api/admin/upload/document',
  file: File,
): Promise<UploadedFileResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await authFetch(endpoint, {
    method: 'POST',
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Gagal mengunggah berkas ke server.');
  }
  return data as UploadedFileResponse;
}

