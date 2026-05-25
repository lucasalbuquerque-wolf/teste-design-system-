'use client';

import { useState, useRef } from 'react';
import { Image, Upload, Loader2, CheckCircle2, XCircle, RefreshCw, Sparkles, Code2, Camera } from 'lucide-react';

interface ImageRequest {
  type: 'featured' | 'diagram' | 'screenshot' | 'infographic';
  prompt: string;
  alt: string;
}

interface ImageResult {
  index: number;
  type: string;
  url: string | null;
  svg: string | null;
  alt: string;
  status: 'done' | 'pending_upload' | 'error';
  error?: string;
}

interface Props {
  articleId: string;
  imageRequests: ImageRequest[];
  images: ImageResult[];
  onImagesUpdated: (images: ImageResult[], newStatus?: string) => void;
  canEdit: boolean;
}

const typeConfig = {
  featured: { label: 'Featured Image', icon: Sparkles, color: 'text-primary', borderColor: 'border-primary/20' },
  diagram: { label: 'Diagrama SVG', icon: Code2, color: 'text-primary-bright', borderColor: 'border-primary-bright/20' },
  screenshot: { label: 'Screenshot', icon: Camera, color: 'text-surface-cream', borderColor: 'border-surface-cream/30' },
  infographic: { label: 'Infográfico', icon: Image, color: 'text-primary-mid', borderColor: 'border-primary-mid/20' },
};

export default function ImagePanel({ articleId, imageRequests, images, onImagesUpdated, canEdit }: Props) {
  const [generating, setGenerating] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetIndex, setUploadTargetIndex] = useState<number>(0);

  async function generateAll() {
    setGenerating(true);
    const requests = imageRequests.map((req, index) => ({ ...req, index }));

    const res = await fetch('/api/generate/images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articleId, imageRequests: requests }),
    });

    const data = await res.json();
    if (data.images) onImagesUpdated(data.images, data.status);
    setGenerating(false);
  }

  async function regenerateSingle(index: number) {
    const req = imageRequests[index];
    if (!req) return;

    setGenerating(true);
    const res = await fetch('/api/generate/images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articleId, imageRequests: [{ ...req, index }] }),
    });

    const data = await res.json();
    if (data.images) onImagesUpdated(data.images, data.status);
    setGenerating(false);
  }

  function openUpload(index: number) {
    setUploadTargetIndex(index);
    fileInputRef.current?.click();
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingIndex(uploadTargetIndex);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('articleId', articleId);
    formData.append('imageIndex', String(uploadTargetIndex));

    const res = await fetch('/api/images/upload', { method: 'POST', body: formData });
    const data = await res.json();

    if (data.url) {
      const updated = [...images];
      const idx = updated.findIndex(img => img.index === uploadTargetIndex);
      const newEntry: ImageResult = {
        index: uploadTargetIndex,
        type: imageRequests[uploadTargetIndex]?.type || 'screenshot',
        url: data.url,
        svg: null,
        alt: imageRequests[uploadTargetIndex]?.alt || file.name,
        status: 'done',
      };
      if (idx >= 0) updated[idx] = newEntry;
      else updated.push(newEntry);
      onImagesUpdated(updated, data.status);
    }

    setUploadingIndex(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const getImage = (index: number) => images.find(img => img.index === index);
  const pendingCount = imageRequests.filter((_, i) => {
    const img = getImage(i);
    return !img || img.status === 'pending_upload';
  }).length;
  const doneCount = imageRequests.filter((_, i) => {
    const img = getImage(i);
    return img?.status === 'done';
  }).length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Image size={13} className="text-primary-mid" />
          <span className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
            Imagens ({doneCount}/{imageRequests.length})
          </span>
        </div>
        {canEdit && pendingCount > 0 && (
          <button onClick={generateAll} disabled={generating}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[10px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep disabled:opacity-50">
            {generating ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
            {generating ? 'Gerando...' : 'Gerar Todas'}
          </button>
        )}
      </div>

      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />

      {/* Image cards */}
      <div className="space-y-2">
        {imageRequests.map((req, index) => {
          const img = getImage(index);
          const cfg = typeConfig[req.type] || typeConfig.screenshot;
          const Icon = cfg.icon;
          const isDone = img?.status === 'done';
          const isError = img?.status === 'error';
          const isPendingUpload = req.type === 'screenshot' && (!img || img.status === 'pending_upload');
          const isUploading = uploadingIndex === index;

          return (
            <div key={index} className={`rounded-[10px] border overflow-hidden transition-all ${
              isDone ? 'border-[rgba(59, 130, 246,0.12)]'
              : isPendingUpload ? 'border-surface-cream/30 bg-surface-cream/[0.03]'
              : isError ? 'border-error/20 bg-error/[0.03]'
              : 'border-[rgba(59, 130, 246,0.08)]'
            }`}>
              {/* Image preview if done */}
              {isDone && img?.url && (
                <div className="relative">
                  <img src={img.url} alt={img.alt} className="w-full h-32 object-cover" />
                  <div className="absolute top-2 right-2 flex gap-1">
                    <span className="px-1.5 py-0.5 rounded text-[8px] font-mono bg-bg-page/80 text-success backdrop-blur-sm flex items-center gap-1">
                      <CheckCircle2 size={8} />done
                    </span>
                  </div>
                </div>
              )}

              {/* SVG preview if done */}
              {isDone && img?.svg && (
                <div className="p-3 bg-bg-page/50 overflow-x-auto" dangerouslySetInnerHTML={{ __html: img.svg }} />
              )}

              {/* Card body */}
              <div className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <Icon size={13} className={`${cfg.color} shrink-0 mt-0.5`} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono text-muted-foreground">{cfg.label}</span>
                        {isDone && <CheckCircle2 size={10} className="text-success" />}
                        {isError && <XCircle size={10} className="text-error" />}
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{req.prompt}</p>
                      {req.alt && <p className="text-[9px] text-white/30 mt-0.5 font-mono">alt: {req.alt}</p>}
                      {isError && img?.error && <p className="text-[9px] text-error mt-1">{img.error}</p>}
                    </div>
                  </div>

                  {/* Actions */}
                  {canEdit && (
                    <div className="flex gap-1 shrink-0">
                      {isPendingUpload && (
                        <button onClick={() => openUpload(index)} disabled={isUploading}
                          className="flex items-center gap-1 px-2 py-1 rounded-[6px] text-[9px] font-medium text-surface-cream bg-surface-cream/10 hover:bg-surface-cream/15 disabled:opacity-50 border border-surface-cream/20">
                          {isUploading ? <Loader2 size={10} className="animate-spin" /> : <Upload size={10} />}
                          {isUploading ? 'Enviando...' : 'Upload'}
                        </button>
                      )}
                      {(isDone || isError) && req.type !== 'screenshot' && (
                        <button onClick={() => regenerateSingle(index)} disabled={generating}
                          className="p-1 rounded-[6px] text-muted-foreground hover:bg-white/[0.04] disabled:opacity-50" title="Regerar">
                          <RefreshCw size={11} />
                        </button>
                      )}
                      {isDone && (
                        <button onClick={() => openUpload(index)}
                          className="p-1 rounded-[6px] text-muted-foreground hover:bg-white/[0.04]" title="Substituir">
                          <Upload size={11} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Screenshot instructions */}
                {isPendingUpload && (
                  <div className="mt-2 p-2 rounded-[6px] bg-surface-cream/[0.05] border border-surface-cream/10">
                    <p className="text-[9px] text-surface-cream/80 font-mono">
                      Screenshot real do Umbler Talk. Mínimo 1200px largura. WebP ou PNG. Destaques com setas vermelhas.
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {imageRequests.length === 0 && (
        <p className="text-center text-[11px] text-white/30 py-4">Nenhuma imagem solicitada.</p>
      )}
    </div>
  );
}
