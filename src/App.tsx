/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { DriveAccount } from '@/types';
import Sidebar from '@/components/Sidebar';
import FileExplorer from '@/components/FileExplorer';
import { addDriveAccount } from '@/firebase';
import { fetchStorageQuota } from '@/api/drive';

export default function App() {
  const [accounts, setAccounts] = useState<DriveAccount[]>(() => {
    try {
      const saved = localStorage.getItem('multidrive_accounts');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Failed to parse saved accounts', e);
      return [];
    }
  });
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Save accounts to localStorage on change
  useEffect(() => {
    localStorage.setItem('multidrive_accounts', JSON.stringify(accounts));
  }, [accounts]);

  const handleAddAccount = async () => {
    try {
      setIsAuthenticating(true);
      const { user, accessToken } = await addDriveAccount();
      const userEmail = user.email || 'unknown';
      
      // Fetch quota
      const quotaData = await fetchStorageQuota(accessToken);
      const limit = parseInt(quotaData.storageQuota.limit || '0', 10);
      const usage = parseInt(quotaData.storageQuota.usage || '0', 10);

      const updatedAccount: DriveAccount = {
        id: userEmail || user.uid,
        email: userEmail,
        name: user.displayName || 'Drive User',
        photoUrl: user.photoURL || '',
        accessToken,
        storageQuota: { limit, usage },
        isExpired: false,
        connectedAt: Date.now()
      };

      setAccounts(prev => {
        if (prev.some(a => a.email === userEmail)) {
          // If already connected (or re-authenticating), overwrite it
          return prev.map(a => a.email === userEmail ? updatedAccount : a);
        } else {
          // Add new account
          return [...prev, updatedAccount];
        }
      });
    } catch (err: any) {
      console.error('Failed to add account', err);
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Check token expirations every 10 seconds and auto-expire accounts after 1 hour (3600 seconds)
  useEffect(() => {
    const checkExpirations = () => {
      const EXPIRY_TIME = 3600 * 1000; // 1 hour in ms
      const now = Date.now();
      let changed = false;

      const checked = accounts.map(account => {
        // If connectedAt is missing, set it to now so it doesn't immediately expire
        const connectedTime = account.connectedAt || now;
        const isExpiredNow = now - connectedTime >= EXPIRY_TIME;

        if (isExpiredNow && !account.isExpired) {
          changed = true;
          return { ...account, isExpired: true };
        }
        return account;
      });

      if (changed) {
        setAccounts(checked);
      }
    };

    checkExpirations();
    const interval = setInterval(checkExpirations, 10000);
    return () => clearInterval(interval);
  }, [accounts]);

  const handleRemoveAccount = (email: string) => {
    setAccounts(prev => prev.filter(a => a.email !== email));
  };

  const handleAccountExpired = (email: string) => {
    setAccounts(prev => prev.map(a => a.email === email ? { ...a, isExpired: true } : a));
  };

  return (
    <div className="flex h-screen w-full bg-white font-sans text-slate-900 overflow-hidden">
      <Sidebar 
        accounts={accounts} 
        onAddAccount={handleAddAccount} 
        onRemoveAccount={handleRemoveAccount} 
      />
      <FileExplorer 
        accounts={accounts} 
        onAccountExpired={handleAccountExpired}
      />
      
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
