import React, { useState, useEffect, useRef } from 'react';
import { DriveAccount, DriveFile, FolderNav } from '@/types';
import { fetchFiles, createFolder, deleteFile, uploadFile } from '@/api/drive';
import { formatBytes, getFileIcon } from '@/lib/utils';
import { 
  Folder, File as FileIcon, Image, FileText, FileSpreadsheet, 
  ChevronRight, Upload, FolderPlus, Trash2, ExternalLink,
  MoreVertical, RefreshCw, AlertCircle
} from 'lucide-react';

interface FileExplorerProps {
  accounts: DriveAccount[];
  onAccountExpired?: (email: string) => void;
}

export default function FileExplorer({ accounts, onAccountExpired }: FileExplorerProps) {
  const [currentFolder, setCurrentFolder] = useState<FolderNav>({ id: 'root', name: 'My Drive', accountId: 'all' });
  const [navHistory, setNavHistory] = useState<FolderNav[]>([{ id: 'root', name: 'My Drive', accountId: 'all' }]);
  
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedAccountForAction, setSelectedAccountForAction] = useState<string>('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isSilentSyncing, setIsSilentSyncing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>(() => new Date().toLocaleTimeString());

  useEffect(() => {
    if (accounts.length > 0 && !selectedAccountForAction) {
      setSelectedAccountForAction(accounts[0].email);
    }
  }, [accounts, selectedAccountForAction]);

  const loadFiles = async (isSilent = false) => {
    if (accounts.length === 0) {
      setFiles([]);
      return;
    }
    
    if (isSilent) {
      setIsSilentSyncing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      if (currentFolder.id === 'root') {
        // Fetch from all accounts
        const allFilesPromises = accounts.map(async account => {
          if (account.isExpired) return [];
          try {
            return await fetchFiles(account, 'root');
          } catch (err: any) {
            if (err.message && err.message.startsWith('UNAUTHORIZED_SESSION:')) {
              const email = err.message.split(':')[1];
              if (onAccountExpired) onAccountExpired(email);
            }
            throw err;
          }
        });
        const results = await Promise.allSettled(allFilesPromises);
        
        let allFiles: DriveFile[] = [];
        let hasError = false;
        results.forEach(result => {
          if (result.status === 'fulfilled') {
            allFiles = [...allFiles, ...result.value];
          } else {
            hasError = true;
          }
        });
        // Sort folders first, then files
        allFiles.sort((a, b) => {
          const aIsFolder = a.mimeType === 'application/vnd.google-apps.folder';
          const bIsFolder = b.mimeType === 'application/vnd.google-apps.folder';
          if (aIsFolder && !bIsFolder) return -1;
          if (!aIsFolder && bIsFolder) return 1;
          return a.name.localeCompare(b.name);
        });
        setFiles(allFiles);
        setLastUpdated(new Date().toLocaleTimeString());

        if (accounts.every(a => a.isExpired)) {
          setError('Semua sesi Google Drive telah habis. Silakan hubungkan ulang akun di sidebar.');
        } else if (hasError) {
          setError('Sesi salah satu akun Anda telah habis. Silakan hubungkan ulang akun tersebut di sidebar.');
        }
      } else {
        // Fetch from specific account
        const targetAccount = accounts.find(a => a.email === currentFolder.accountId);
        if (targetAccount) {
          if (targetAccount.isExpired) {
            setError(`Sesi akun ${targetAccount.email} telah habis. Silakan hubungkan ulang di sidebar.`);
            setFiles([]);
            return;
          }
          try {
            const accountFiles = await fetchFiles(targetAccount, currentFolder.id);
            accountFiles.sort((a, b) => {
              const aIsFolder = a.mimeType === 'application/vnd.google-apps.folder';
              const bIsFolder = b.mimeType === 'application/vnd.google-apps.folder';
              if (aIsFolder && !bIsFolder) return -1;
              if (!aIsFolder && bIsFolder) return 1;
              return a.name.localeCompare(b.name);
            });
            setFiles(accountFiles);
            setLastUpdated(new Date().toLocaleTimeString());
          } catch (err: any) {
            if (err.message && err.message.startsWith('UNAUTHORIZED_SESSION:')) {
              const email = err.message.split(':')[1];
              if (onAccountExpired) onAccountExpired(email);
              setError(`Sesi akun ${email} telah habis. Silakan hubungkan ulang di sidebar.`);
              setFiles([]);
            } else {
              throw err;
            }
          }
        } else {
          setError('Account for this folder is no longer connected.');
        }
      }
    } catch (err: any) {
      if (err.message && err.message.startsWith('UNAUTHORIZED_SESSION:')) {
        const email = err.message.split(':')[1];
        if (onAccountExpired) onAccountExpired(email);
        setError(`Sesi akun ${email} telah habis. Silakan hubungkan ulang di sidebar.`);
      } else {
        setError(err.message || 'An error occurred while loading files.');
      }
    } finally {
      setLoading(false);
      setIsSilentSyncing(false);
    }
  };

  useEffect(() => {
    loadFiles();
  }, [currentFolder, accounts]);

  // Periodic silent auto-sync every 30 seconds
  useEffect(() => {
    if (accounts.length === 0) return;

    const interval = setInterval(() => {
      // Only auto-sync if we aren't already actively loading or syncing
      if (!loading && !isSilentSyncing) {
        loadFiles(true);
      }
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [accounts, currentFolder, loading, isSilentSyncing]);

  const navigateToFolder = (folder: DriveFile) => {
    const newNav = { id: folder.id, name: folder.name, accountId: folder.accountId };
    setCurrentFolder(newNav);
    
    // Check if it's already in history to handle breadcrumb clicking
    const existingIndex = navHistory.findIndex(n => n.id === folder.id);
    if (existingIndex >= 0) {
      setNavHistory(navHistory.slice(0, existingIndex + 1));
    } else {
      setNavHistory([...navHistory, newNav]);
    }
  };

  const navigateToBreadcrumb = (index: number) => {
    const target = navHistory[index];
    setCurrentFolder(target);
    setNavHistory(navHistory.slice(0, index + 1));
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    
    let targetAccount = accounts.find(a => a.email === currentFolder.accountId);
    if (currentFolder.id === 'root') {
      targetAccount = accounts.find(a => a.email === selectedAccountForAction);
    }
    
    if (!targetAccount) {
      setError('Please select a valid account.');
      return;
    }

    try {
      setLoading(true);
      await createFolder(targetAccount, newFolderName, currentFolder.id);
      setIsCreatingFolder(false);
      setNewFolderName('');
      loadFiles();
    } catch (err: any) {
      if (err.message && err.message.startsWith('UNAUTHORIZED_SESSION:')) {
        const email = err.message.split(':')[1];
        if (onAccountExpired) onAccountExpired(email);
        setError(`Sesi akun ${email} telah habis. Silakan hubungkan ulang di sidebar.`);
      } else {
        setError(err.message || 'Failed to create folder');
      }
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let targetAccount = accounts.find(a => a.email === currentFolder.accountId);
    if (currentFolder.id === 'root') {
      targetAccount = accounts.find(a => a.email === selectedAccountForAction);
    }
    
    if (!targetAccount) {
      setError('Please select a valid account before uploading to root.');
      return;
    }

    try {
      setLoading(true);
      await uploadFile(targetAccount, file, currentFolder.id);
      loadFiles();
    } catch (err: any) {
      if (err.message && err.message.startsWith('UNAUTHORIZED_SESSION:')) {
        const email = err.message.split(':')[1];
        if (onAccountExpired) onAccountExpired(email);
        setError(`Sesi akun ${email} telah habis. Silakan hubungkan ulang di sidebar.`);
      } else {
        setError(err.message || 'Failed to upload file');
      }
      setLoading(false);
    }
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (file: DriveFile) => {
    const targetAccount = accounts.find(a => a.email === file.accountId);
    if (!targetAccount) return;
    
    if (confirm(`Are you sure you want to delete ${file.name}?`)) {
      try {
        setLoading(true);
        await deleteFile(targetAccount, file.id);
        loadFiles();
      } catch (err: any) {
        if (err.message && err.message.startsWith('UNAUTHORIZED_SESSION:')) {
          const email = err.message.split(':')[1];
          if (onAccountExpired) onAccountExpired(email);
          setError(`Sesi akun ${email} telah habis. Silakan hubungkan ulang di sidebar.`);
        } else {
          setError(err.message || 'Failed to delete file');
        }
        setLoading(false);
      }
    }
  };

  const renderIcon = (file: DriveFile) => {
    const type = getFileIcon(file.mimeType);
    switch (type) {
      case 'folder': return <Folder className="w-5 h-5 text-blue-500 fill-blue-100" />;
      case 'image': return <Image className="w-5 h-5 text-red-500" />;
      case 'document': return <FileText className="w-5 h-5 text-blue-600" />;
      case 'spreadsheet': return <FileSpreadsheet className="w-5 h-5 text-emerald-600" />;
      default: return <FileIcon className="w-5 h-5 text-slate-400" />;
    }
  };

  if (accounts.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-white">
        <Folder className="w-16 h-16 text-slate-200 mb-4" />
        <h2 className="text-xl font-semibold text-slate-700">No Storage Connected</h2>
        <p className="text-slate-500 max-w-md text-center mt-2">
          Add one or more Google Drive accounts from the sidebar to start managing your files in a single unified interface.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white h-full overflow-hidden">
      {/* Header / Breadcrumb */}
      <div className="h-16 border-b border-slate-200 flex items-center justify-between px-6 bg-white shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto text-sm">
          {navHistory.map((nav, index) => (
            <div key={nav.id} className="flex items-center whitespace-nowrap">
              <button 
                onClick={() => navigateToBreadcrumb(index)}
                className={`hover:bg-slate-100 px-2 py-1 rounded transition-colors ${
                  index === navHistory.length - 1 ? 'font-semibold text-slate-800' : 'text-slate-500'
                }`}
              >
                {nav.name}
              </button>
              {index < navHistory.length - 1 && (
                <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
              )}
            </div>
          ))}
        </div>
        
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 font-semibold select-none bg-slate-50 px-2.5 py-1 rounded-full border border-slate-100">
            <span className={`h-1.5 w-1.5 rounded-full ${isSilentSyncing ? 'bg-blue-500 animate-pulse' : 'bg-emerald-500'}`} />
            <span>
              {isSilentSyncing ? 'Menyinkronkan...' : `Terakhir Sinkron: ${lastUpdated}`}
            </span>
          </div>

          <button 
            onClick={() => loadFiles(false)}
            className="p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          
          <button 
            onClick={() => setIsCreatingFolder(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors"
          >
            <FolderPlus className="w-4 h-4" />
            New Folder
          </button>
          
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors shadow-sm"
          >
            <Upload className="w-4 h-4" />
            Upload
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            onChange={handleFileUpload}
          />
        </div>
      </div>

      {/* Account Selection for Action at Root */}
      {currentFolder.id === 'root' && (isCreatingFolder || false) && (
        <div className="px-6 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-3 text-sm">
          <span className="text-slate-600 font-medium">Target Account:</span>
          <select 
            value={selectedAccountForAction}
            onChange={(e) => setSelectedAccountForAction(e.target.value)}
            className="border border-slate-200 rounded px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {accounts.map(acc => (
              <option key={acc.email} value={acc.email}>{acc.name} ({acc.email})</option>
            ))}
          </select>
        </div>
      )}

      {/* Create Folder Form */}
      {isCreatingFolder && (
        <div className="px-6 py-4 border-b border-slate-100 bg-blue-50/50 flex items-center gap-3">
          <Folder className="w-5 h-5 text-blue-500" />
          <input 
            type="text" 
            autoFocus
            placeholder="Folder name" 
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateFolder();
              if (e.key === 'Escape') setIsCreatingFolder(false);
            }}
            className="flex-1 border border-blue-200 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button 
            onClick={handleCreateFolder}
            disabled={!newFolderName.trim() || loading}
            className="px-4 py-1.5 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700 disabled:opacity-50"
          >
            Create
          </button>
          <button 
            onClick={() => setIsCreatingFolder(false)}
            className="px-4 py-1.5 text-slate-600 text-sm font-medium rounded hover:bg-slate-200"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="px-6 py-3 bg-red-50 text-red-600 text-sm flex items-center gap-2 border-b border-red-100">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      {/* File List */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading && files.length === 0 ? (
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : files.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-400">
            <Folder className="w-12 h-12 mb-3 opacity-20" />
            <p>This folder is empty</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="pb-3 pl-4 font-medium">Name</th>
                <th className="pb-3 font-medium w-32 hidden md:table-cell">Account</th>
                <th className="pb-3 font-medium w-24 hidden sm:table-cell">Size</th>
                <th className="pb-3 font-medium w-32 hidden lg:table-cell">Last Modified</th>
                <th className="pb-3 font-medium w-16 text-right pr-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {files.map((file) => (
                <tr 
                  key={file.id} 
                  className="border-b border-slate-100 hover:bg-slate-50 group cursor-pointer"
                  onClick={() => {
                    if (file.mimeType === 'application/vnd.google-apps.folder') {
                      navigateToFolder(file);
                    }
                  }}
                >
                  <td className="py-3 pl-4">
                    <div className="flex items-center gap-3">
                      {renderIcon(file)}
                      <span className="font-medium text-slate-700 truncate max-w-[200px] sm:max-w-xs md:max-w-md">
                        {file.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 text-sm text-slate-500 hidden md:table-cell truncate max-w-[120px]" title={file.accountId}>
                    {file.accountId}
                  </td>
                  <td className="py-3 text-sm text-slate-500 hidden sm:table-cell">
                    {file.size ? formatBytes(parseInt(file.size)) : '-'}
                  </td>
                  <td className="py-3 text-sm text-slate-500 hidden lg:table-cell">
                    {new Date(file.modifiedTime).toLocaleDateString()}
                  </td>
                  <td className="py-3 pr-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      {file.webViewLink && (
                        <a 
                          href={file.webViewLink} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title="Open in Drive"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(file);
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
