import { formatBytes } from '@/lib/utils';
import { DriveAccount } from '@/types';
import { HardDrive, Plus, Trash2, Cloud, User, AlertCircle } from 'lucide-react';

interface SidebarProps {
  accounts: DriveAccount[];
  onAddAccount: () => void;
  onRemoveAccount: (email: string) => void;
}

export default function Sidebar({ accounts, onAddAccount, onRemoveAccount }: SidebarProps) {
  const totalLimit = accounts.reduce((acc, a) => acc + (a.storageQuota.limit || 0), 0);
  const totalUsage = accounts.reduce((acc, a) => acc + (a.storageQuota.usage || 0), 0);
  const usagePercentage = totalLimit > 0 ? (totalUsage / totalLimit) * 100 : 0;

  return (
    <div className="w-64 bg-slate-50 border-r border-slate-200 h-full flex flex-col">
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center gap-2 text-slate-800 font-semibold text-lg">
          <Cloud className="w-6 h-6 text-blue-600" />
          <span>MultiDrive</span>
        </div>
      </div>

      <div className="p-4 flex-1 overflow-y-auto">
        <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
          Storage
        </h3>
        <div className="mb-6">
          <div className="flex items-center justify-between text-sm mb-1">
            <span className="text-slate-600 font-medium">Total Usage</span>
            <span className="text-slate-500 text-xs">
              {formatBytes(totalUsage)} / {formatBytes(totalLimit)}
            </span>
          </div>
          <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
            <div 
              className="h-full bg-blue-500 rounded-full"
              style={{ width: `${Math.min(usagePercentage, 100)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Connected Accounts
          </h3>
          <button 
            onClick={onAddAccount}
            className="text-blue-600 hover:bg-blue-50 p-1 rounded transition-colors"
            title="Add Account"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {accounts.length === 0 ? (
            <div className="text-sm text-slate-400 italic flex items-start gap-2 bg-slate-100 p-2 rounded-lg border border-slate-200 border-dashed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" />
              No accounts connected. Add an account to get started.
            </div>
          ) : (
            accounts.map(account => (
              <div key={account.email} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-100 group transition-colors">
                <div className="flex items-center gap-2 overflow-hidden">
                  {account.photoUrl ? (
                    <img src={account.photoUrl} alt={account.name} className="w-6 h-6 rounded-full" />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center">
                      <User className="w-4 h-4 text-slate-500" />
                    </div>
                  )}
                  <div className="flex flex-col truncate">
                    <span className="text-sm font-medium text-slate-700 truncate">{account.name}</span>
                    <span className="text-[10px] text-slate-500 truncate">{account.email}</span>
                  </div>
                </div>
                <button 
                  onClick={() => onRemoveAccount(account.email)}
                  className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                  title="Remove account"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Helpful Hint Footer */}
      <div className="p-4 border-t border-slate-200 bg-blue-50/50">
        <div className="flex gap-2 text-xs text-blue-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-blue-500" />
          <div className="flex flex-col gap-1">
            <span className="font-semibold">Tips Login Google:</span>
            <p className="leading-relaxed">
              Jika popup login Google tidak muncul atau terblokir di dalam pratinjau ini, silakan klik tombol <strong>"Buka di Tab Baru" (Open in New Tab)</strong> pada ikon <span className="inline-block px-1 bg-slate-200 rounded">↗</span> di sudut kanan atas panel pratinjau ini.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
