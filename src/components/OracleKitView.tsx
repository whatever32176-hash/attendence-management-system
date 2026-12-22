import { useEffect, useState } from 'react';
import { Copy, Check, Download, FileCode2 } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../lib/api';
import type { ExportFileEntry } from '../types';

interface OracleKitViewProps {
  onNotify: (msg: string) => void;
}

const SETUP_STEPS = [
  {
    step: '01. Import ams.sql in phpMyAdmin',
    detail: 'Start Apache and MySQL in the XAMPP Control Panel, open http://localhost/phpmyadmin, and import sql/ams.sql to create the ams database.',
  },
  {
    step: '02. Configure .env & hash passwords',
    detail: 'Copy .env.example to .env (defaults match XAMPP root with empty password), then run php setup_passwords.php once in the VS Code terminal.',
  },
  {
    step: '03. Open in browser',
    detail: 'Place the folder in C:\\xampp\\htdocs\\rollcall and visit http://localhost/rollcall/public/ — or run php -S localhost:8000 -t public public/router.php in VS Code.',
  },
];

export function OracleKitView({ onNotify }: OracleKitViewProps) {
  const [files, setFiles] = useState<ExportFileEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState('README.md');
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    apiRequest<{ files: ExportFileEntry[] }>('/api/export/xampp-mysql/files')
      .then((data) => {
        setFiles(data.files);
        if (data.files.length > 0) {
          setSelectedPath(data.files[0].path);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load source files.'))
      .finally(() => setLoading(false));
  }, []);

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      onNotify(`Copied ${activeFile.path} to clipboard.`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Select the code block and press Ctrl+C to copy.');
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    setError('');
    try {
      await downloadAuthenticatedFile('/api/export/xampp-mysql.zip', 'rollcall-xampp-ams.zip');
      onNotify('Downloaded rollcall-xampp-ams.zip for XAMPP and VS Code.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header summary & primary download CTA */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <h3 className="text-lg font-semibold text-[#0F172A]">
            HTML, JavaScript, PHP &amp; XAMPP MySQL (ams.sql)
          </h3>
          <p className="text-sm text-[#64748B] mt-1 leading-relaxed">
            Ready-to-run localhost package configured for XAMPP (Apache + MySQL/MariaDB + phpMyAdmin) and VS Code, using parameterized PHP <span className="font-mono text-xs text-[#0F172A]">PDO</span> queries, bcrypt hashing, full CRUD, CSV export, auto-excused leaves, bundled <span className="font-mono text-xs text-[#0F172A]">DIAGRAMS/</span> folder, and seeded accounts for <span className="font-mono text-xs text-[#0F172A]">sanjay@gmail.com</span>, <span className="font-mono text-xs text-[#0F172A]">prachi@gmail.com</span>, and <span className="font-mono text-xs text-[#0F172A]">aysuh@gmail.com</span>.
          </p>
        </div>
        <button
          type="button"
          disabled={downloading}
          onClick={handleDownloadZip}
          className="h-11 px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          {downloading ? 'Preparing ZIP...' : 'Download project (.zip)'}
        </button>
      </div>

      {/* 3-Step Localhost Setup Guide */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E4E7EC]">
        {SETUP_STEPS.map((item) => (
          <div key={item.step} className="p-5">
            <div className="text-sm font-semibold text-[#0F172A]">{item.step}</div>
            <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">{item.detail}</p>
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className="px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
          {error}
        </div>
      )}

      {/* VS Code-style Explorer & Code Viewer */}
      {loading ? (
        <div className="bg-white border border-[#E4E7EC] rounded-lg p-8 text-sm text-[#64748B]">
          Loading project source files...
        </div>
      ) : (
        <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
          <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-[#E4E7EC] bg-[#F8FAFC] overflow-y-auto clean-scroll max-h-[300px] lg:max-h-[640px]">
            <div className="px-4 py-3 border-b border-[#E4E7EC] text-xs font-semibold text-[#475569]">
              Project files ({files.length})
            </div>
            <div className="py-1">
              {files.map((file) => {
                const active = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => {
                      setSelectedPath(file.path);
                      setCopied(false);
                    }}
                    className={`w-full px-4 py-2 text-left flex items-center gap-2.5 text-xs transition-colors ${
                      active
                        ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                        : 'text-[#334155] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span className="font-mono truncate">{file.path}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="lg:col-span-8 xl:col-span-9 flex flex-col min-w-0">
            {activeFile && (
              <>
                <div className="px-5 py-3 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-3 bg-white">
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-[#0F172A] truncate">
                      {activeFile.path}
                    </div>
                    <div className="text-xs text-[#64748B] mt-0.5 truncate">{activeFile.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy file'}
                  </button>
                </div>
                <div className="flex-1 bg-[#0F172A] text-[#E2E8F0] overflow-auto clean-scroll max-h-[580px]">
                  <pre className="p-5 text-xs leading-relaxed font-mono">
                    <code>{activeFile.content}</code>
                  </pre>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
