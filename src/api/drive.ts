import { DriveAccount, DriveFile } from '../types';

export const fetchStorageQuota = async (accessToken: string) => {
  const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=storageQuota,user', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to fetch quota');
  return res.json();
};

export const fetchFiles = async (account: DriveAccount, folderId: string = 'root'): Promise<DriveFile[]> => {
  const query = `'${folderId}' in parents and trashed = false`;
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,parents)&orderBy=folder,name`, {
    headers: { Authorization: `Bearer ${account.accessToken}` },
  });
  if (res.status === 401) throw new Error(`UNAUTHORIZED_SESSION:${account.email}`);
  if (!res.ok) throw new Error(`Failed to fetch files for ${account.email}`);
  const data = await res.json();
  return (data.files || []).map((f: any) => ({ ...f, accountId: account.email }));
};

export const createFolder = async (account: DriveAccount, name: string, parentId: string = 'root') => {
  const res = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentId],
    }),
  });
  if (res.status === 401) throw new Error(`UNAUTHORIZED_SESSION:${account.email}`);
  if (!res.ok) throw new Error('Failed to create folder');
  return res.json();
};

export const deleteFile = async (account: DriveAccount, fileId: string) => {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${account.accessToken}` },
  });
  if (res.status === 401) throw new Error(`UNAUTHORIZED_SESSION:${account.email}`);
  if (!res.ok) throw new Error('Failed to delete file');
};

export const uploadFile = async (account: DriveAccount, file: File, parentId: string = 'root') => {
  const metadata = {
    name: file.name,
    parents: [parentId],
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const res = await fetch('https://upload.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
    },
    body: form,
  });

  if (res.status === 401) throw new Error(`UNAUTHORIZED_SESSION:${account.email}`);
  if (!res.ok) throw new Error('Failed to upload file');
  return res.json();
};
