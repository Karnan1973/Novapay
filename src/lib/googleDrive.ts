export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
}

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please reconnect.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
export const NAVAPAY_FOLDER_NAME = 'NavaPay Statements';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

async function driveFetch(
  token: string,
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    let message = `Google Drive request failed (${res.status}).`;
    try {
      const payload = (await res.json()) as { error?: { message?: string } };
      if (payload?.error?.message) {
        message = payload.error.message;
      }
    } catch {
      // Ignore JSON parse errors and keep default status message.
    }
    throw new Error(message);
  }
  return res;
}

export async function findNavaPayFolderId(token: string): Promise<string | null> {
  const q = `mimeType='${FOLDER_MIME}' and name='${NAVAPAY_FOLDER_NAME}' and trashed=false`;
  const params = new URLSearchParams({
    q,
    pageSize: '1',
    fields: 'files(id,name)',
    spaces: 'drive',
  });
  const res = await driveFetch(token, `${DRIVE_API_BASE}/files?${params.toString()}`);
  const data = (await res.json()) as { files?: { id: string; name: string }[] };
  return data.files?.[0]?.id ?? null;
}

export async function ensureNavaPayFolder(token: string): Promise<string> {
  const existing = await findNavaPayFolderId(token);
  if (existing) return existing;

  const res = await driveFetch(token, `${DRIVE_API_BASE}/files?fields=id,name`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: NAVAPAY_FOLDER_NAME,
      mimeType: FOLDER_MIME,
    }),
  });
  const created = (await res.json()) as { id: string };
  return created.id;
}

export async function listDriveFiles(
  token: string,
  options: { search?: string; folderId?: string | null; pageSize?: number } = {},
): Promise<DriveFileItem[]> {
  const clauses: string[] = ['trashed=false'];
  if (options.folderId) {
    const safeFolderId = options.folderId.replace(/'/g, "\\'");
    clauses.push(`'${safeFolderId}' in parents`);
  }
  const trimmed = options.search?.trim();
  if (trimmed) {
    const escaped = trimmed.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    orderBy: 'modifiedTime desc',
    pageSize: String(options.pageSize ?? 40),
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,parents)',
    spaces: 'drive',
  });
  const res = await driveFetch(token, `${DRIVE_API_BASE}/files?${params.toString()}`);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

export async function uploadTextFileToDrive(
  token: string,
  input: { name: string; mimeType: string; content: string; folderId?: string | null },
): Promise<DriveFileItem> {
  const metadata: { name: string; mimeType: string; parents?: string[] } = {
    name: input.name,
    mimeType: input.mimeType,
  };
  if (input.folderId) {
    metadata.parents = [input.folderId];
  }

  const boundary = `navapay_boundary_${Date.now()}`;
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${input.mimeType}; charset=UTF-8`,
    '',
    input.content,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await driveFetch(
    token,
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );
  return (await res.json()) as DriveFileItem;
}

export async function uploadFileBlobToDrive(
  token: string,
  input: { file: File; folderId?: string | null },
): Promise<DriveFileItem> {
  const metadata: { name: string; parents?: string[] } = {
    name: input.file.name,
  };
  if (input.folderId) {
    metadata.parents = [input.folderId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
  );
  form.append('file', input.file);

  const res = await driveFetch(
    token,
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`,
    {
      method: 'POST',
      body: form,
    },
  );
  return (await res.json()) as DriveFileItem;
}

export async function renameDriveFile(
  token: string,
  fileId: string,
  newName: string,
): Promise<DriveFileItem> {
  const res = await driveFetch(
    token,
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName }),
    },
  );
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  await driveFetch(token, `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  });
}

export async function downloadDriveFile(
  token: string,
  file: DriveFileItem,
): Promise<void> {
  let url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}?alt=media`;
  let filename = file.name;

  if (file.mimeType === 'application/vnd.google-apps.document') {
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=application/pdf`;
    if (!filename.endsWith('.pdf')) filename = `${filename}.pdf`;
  } else if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`;
    if (!filename.endsWith('.csv')) filename = `${filename}.csv`;
  } else if (file.mimeType === 'application/vnd.google-apps.presentation') {
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=application/pdf`;
    if (!filename.endsWith('.pdf')) filename = `${filename}.pdf`;
  } else if (file.mimeType === FOLDER_MIME) {
    throw new Error('Folders cannot be downloaded directly.');
  }

  const res = await driveFetch(token, url);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(objectUrl);
}

export function formatDriveFileSize(size?: string): string {
  const num = Number(size);
  if (!Number.isFinite(num) || num <= 0) return '—';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  if (num < 1024 * 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  return `${(num / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDriveMimeLabel(mimeType: string): string {
  if (mimeType === FOLDER_MIME) return 'Folder';
  if (mimeType === 'application/vnd.google-apps.document') return 'Google Doc';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'Google Sheet';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'Google Slides';
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType === 'text/csv') return 'CSV';
  if (mimeType === 'application/json') return 'JSON';
  if (mimeType.startsWith('image/')) return 'Image';
  if (mimeType.startsWith('text/')) return 'Text';
  return 'File';
}
