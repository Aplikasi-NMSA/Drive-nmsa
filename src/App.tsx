/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { DriveAccount } from '@/types';
import Sidebar from '@/components/Sidebar';
import FileExplorer from '@/components/FileExplorer';
import { addDriveAccount } from '@/firebase';
import { fetchStorageQuota } from '@/api/drive';

export default function App() {
  const [accounts, setAccounts] = useState<DriveAccount[]>([]);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const handleAddAccount = async () => {
    try {
      setIsAuthenticating(true);
      const { user, accessToken } = await addDriveAccount();
      
      // Check if account is already added
      if (accounts.some(a => a.email === user.email)) {
        alert('This account is already connected.');
        return;
      }

      // Fetch quota
      const quotaData = await fetchStorageQuota(accessToken);
      const limit = parseInt(quotaData.storageQuota.limit || '0', 10);
      const usage = parseInt(quotaData.storageQuota.usage || '0', 10);

      const newAccount: DriveAccount = {
        id: user.email || user.uid,
        email: user.email || 'unknown',
        name: user.displayName || 'Drive User',
        photoUrl: user.photoURL || '',
        accessToken,
        storageQuota: { limit, usage }
      };

      setAccounts(prev => [...prev, newAccount]);
    } catch (err: any) {
      console.error('Failed to add account', err);
      // alert('Failed to connect Google Drive account.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleRemoveAccount = (email: string) => {
    setAccounts(prev => prev.filter(a => a.email !== email));
  };

  return (
    <div className="flex h-screen w-full bg-white font-sans text-slate-900 overflow-hidden">
      <Sidebar 
        accounts={accounts} 
        onAddAccount={handleAddAccount} 
        onRemoveAccount={handleRemoveAccount} 
      />
      <FileExplorer accounts={accounts} />
      
      {isAuthenticating && (
        <div className="fixed inset-0 bg-white/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded-xl shadow-xl border border-slate-100 flex flex-col items-center">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mb-4"></div>
            <p className="text-slate-600 font-medium">Connecting to Google Drive...</p>
          </div>
        </div>
      )}
    </div>
  );
}
