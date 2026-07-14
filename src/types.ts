export interface DriveAccount {
  id: string; // User email used as unique ID
  email: string;
  name: string;
  photoUrl: string;
  accessToken: string;
  storageQuota: {
    limit: number;
    usage: number;
  };
  isExpired?: boolean;
  connectedAt?: number;
}

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
  accountId: string; // email of the account this file belongs to
}

export interface FolderNav {
  id: string;
  name: string;
  accountId: string; // If 'all', it's the global root
}
