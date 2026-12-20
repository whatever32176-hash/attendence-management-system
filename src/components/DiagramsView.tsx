import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile, getAuthToken } from '../lib/api';
import type { DiagramEntry } from '../types';

interface DiagramsViewProps {
  onNotify: (msg: string) => void;
}

export function DiagramsView({ onNotify }: DiagramsViewProps) {
  const [diagrams, setDiagrams] = useState<DiagramEntry[]>([]);
  const [activeId, setActiveId] = useState('er');
  const [svgBlobUrl, setSvgBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSvg, setLoadingSvg] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    apiRequest<{ diagrams: DiagramEntry[] }>('/api/diagrams')
      .then((data) => {
        setDiagrams(data.diagrams);
        if (data.diagrams.length > 0) setActiveId(data.diagrams[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load diagrams.'))
      .finally(() => setLoading(false));
  }, []);

  const active = diagrams.find((d) => d.id === activeId) || diagrams[0];

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    setLoadingSvg(true);
    setError('');

    const token = getAuthToken();
    fetch(active.svgUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load diagram image.');
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setSvgBlobUrl(objectUrl);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to render diagram.');
      })
      .finally(() => {
        if (!cancelled) setLoadingSvg(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [active]);

  const handleDownload = async (url: string, filename: string) => {
    try {
      await downloadAuthenticatedFile(`${url}?download=1`, filename);
      onNotify(`Downloaded ${filename}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-8 text-sm text-[#64748B]">
        Loading project diagrams...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Selector & Downloads */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
          {diagrams.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setActiveId(d.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                active?.id === d.id
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {d.title}
            </button>
          ))}
        </div>

        {active && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownload(active.mdUrl, active.mdFile)}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Mermaid (.md)
            </button>
            <button
              type="button"
              onClick={() => handleDownload(active.svgUrl, active.svgFile)}
              className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download SVG
            </button>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
          {error}
        </div>
      )}

      {active && (
        <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">{active.title}</h3>
              <p className="text-xs text-[#64748B] mt-0.5">{active.description}</p>
            </div>
            <span className="text-xs font-mono text-[#64748B]">DIAGRAMS/{active.svgFile}</span>
          </div>
          <div className="p-4 bg-[#F6F7F9] overflow-x-auto clean-scroll flex justify-center min-h-[380px] items-center">
            {loadingSvg || !svgBlobUrl ? (
              <p className="text-sm text-[#64748B]">Rendering diagram...</p>
            ) : (
              <img
                src={svgBlobUrl}
                alt={`${active.title} for RollCall Attendance Management System`}
                className="w-full max-w-[1120px] h-auto rounded"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
