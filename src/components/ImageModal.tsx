import { AlertTriangle, ImagePlus, Sparkles, Upload, X } from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';

interface ImageModalProps {
  open: boolean;
  initialEditImage?: { dataUrl: string; mimeType: string } | null;
  imagesAvailable: boolean;
  isBusy: boolean;
  onClose: () => void;
  onGenerate: (prompt: string, size: string) => Promise<string | null>;
  onEdit: (prompt: string, imageDataUrl: string, mimeType: string, size: string) => Promise<string | null>;
}

const IMAGE_SIZES = [
  { id: '1024x1024', label: 'Square (1:1)' },
  { id: '1024x1536', label: 'Portrait (2:3)' },
  { id: '1536x1024', label: 'Landscape (3:2)' },
];

export function ImageModal({
  open,
  initialEditImage,
  imagesAvailable,
  isBusy,
  onClose,
  onGenerate,
  onEdit,
}: ImageModalProps) {
  const [tab, setTab] = useState<'generate' | 'edit'>('generate');
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState('1024x1024');
  const [sourceImage, setSourceImage] = useState<{ dataUrl: string; mimeType: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      if (initialEditImage) {
        setTab('edit');
        setSourceImage(initialEditImage);
      } else {
        setTab('generate');
        setSourceImage(null);
      }
      setPrompt('');
    }
  }, [open, initialEditImage]);

  if (!open) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please select a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('Image must be under 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceImage({ dataUrl: reader.result, mimeType: file.type });
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    const clean = prompt.trim();
    if (!clean) {
      setError('Please describe what you want to create or edit.');
      return;
    }
    setError(null);

    if (tab === 'edit') {
      if (!sourceImage) {
        setError('Upload an image first before editing.');
        return;
      }
      const errMsg = await onEdit(clean, sourceImage.dataUrl, sourceImage.mimeType, size);
      if (errMsg) {
        setError(errMsg);
      } else {
        onClose();
      }
    } else {
      const errMsg = await onGenerate(clean, size);
      if (errMsg) {
        setError(errMsg);
      } else {
        onClose();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Create or edit image"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#27332B] bg-[#111513] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F9F7]">
              Image Studio
            </h2>
            <p className="text-xs text-[#A1ACA4]">
              Generate new visuals or edit uploaded images directly in chat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#A1ACA4] hover:bg-white/8 hover:text-[#F5F7F4] cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="mt-4 flex gap-2 rounded-xl border border-[#27332B] bg-[#0B0E0D] p-1">
          <button
            type="button"
            onClick={() => setTab('generate')}
            className={`flex-1 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
              tab === 'generate'
                ? 'bg-[#B7FF45] text-[#090B0A]'
                : 'text-[#A1ACA4] hover:text-[#F5F7F4]'
            }`}
          >
            Generate Image
          </button>
          <button
            type="button"
            onClick={() => setTab('edit')}
            className={`flex-1 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
              tab === 'edit'
                ? 'bg-[#B7FF45] text-[#090B0A]'
                : 'text-[#A1ACA4] hover:text-[#F5F7F4]'
            }`}
          >
            Edit Image
          </button>
        </div>

        {!imagesAvailable && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Real image generation and editing require <span className="font-mono">OPENAI_API_KEY</span> in Settings &gt; Secrets. No placeholder images will be generated.
            </span>
          </div>
        )}

        {tab === 'edit' && (
          <div className="mt-4 space-y-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            {sourceImage ? (
              <div className="relative overflow-hidden rounded-xl border border-[#27332B] bg-[#0B0E0D]">
                <img
                  src={sourceImage.dataUrl}
                  alt="Source image to edit"
                  className="max-h-48 w-full object-contain"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute right-2 bottom-2 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/75 px-3 py-1.5 text-xs font-medium text-[#F5F7F4] hover:bg-black/90 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Change</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-32 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-[#0B0E0D] text-xs text-[#A1ACA4] hover:border-[#B7FF45]/50 hover:text-[#F5F7F4] cursor-pointer"
              >
                <ImagePlus className="h-6 w-6 text-[#B7FF45]" />
                <span>Upload PNG, JPEG, or WebP (max 6 MB)</span>
              </button>
            )}
          </div>
        )}

        <div className="mt-4 space-y-2">
          <label className="text-xs font-medium text-[#C8D4CE]">
            {tab === 'edit' ? 'Describe your edit' : 'Describe the image'}
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder={
              tab === 'edit'
                ? 'e.g., Replace the background with a calm dusk mountain skyline'
                : 'e.g., Minimal architectural product photo of dark headphones on matte obsidian stone'
            }
            className="w-full resize-none rounded-xl border border-[#27332B] bg-[#0B0E0D] p-3 text-sm text-[#F5F7F4] placeholder:text-[#738077] focus:border-[#B7FF45]/60 focus:outline-none"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {IMAGE_SIZES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSize(s.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                size === s.id
                  ? 'border-[#B7FF45]/60 bg-[#B7FF45]/12 text-[#C8FF6B]'
                  : 'border-[#27332B] bg-[#0B0E0D] text-[#A1ACA4] hover:border-white/18'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-100"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-[#27332B] px-4 text-xs font-medium text-[#C6D1CB] hover:bg-white/6 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleSubmit()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#B7FF45] px-5 text-xs font-semibold text-[#090B0A] hover:bg-[#C8FF6B] disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isBusy ? 'Working…' : tab === 'edit' ? 'Apply Edit' : 'Generate'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
