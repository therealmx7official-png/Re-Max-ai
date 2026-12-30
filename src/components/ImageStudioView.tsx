import {
  AlertCircle,
  Download,
  Image as ImageIcon,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { type ChangeEvent, useEffect, useState } from 'react';
import type { AuthUser, ChatImageData, ImageHistoryItem, PlanConfig } from '../types';

interface ImageStudioViewProps {
  user: AuthUser | null;
  activePlan: PlanConfig | null;
  imagesAvailable: boolean;
  onGenerate: (prompt: string, size: string, quality: string) => Promise<{ dataUrl?: string; error?: string }>;
  onEdit: (
    prompt: string,
    imageDataUrl: string,
    mimeType: string,
    size: string,
    quality: string
  ) => Promise<{ dataUrl?: string; error?: string }>;
  onOpenSubscriptions: () => void;
  onSendImageToChat?: (prompt: string, image: ChatImageData) => void;
}

const MAX_UPLOAD_MB_DEFAULT = 10;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export function ImageStudioView({
  user,
  activePlan,
  imagesAvailable,
  onGenerate,
  onEdit,
  onOpenSubscriptions,
}: ImageStudioViewProps) {
  const [tab, setTab] = useState<'generate' | 'edit'>('generate');
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState('1024x1024');
  const [quality, setQuality] = useState<'low' | 'medium' | 'high'>(
    activePlan?.imageQuality === 'high'
      ? 'high'
      : activePlan?.imageQuality === 'medium'
        ? 'medium'
        : 'low'
  );
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [sourceMime, setSourceMime] = useState('image/png');
  const [busy, setBusy] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [error, setError] = useState('');
  const [latestResult, setLatestResult] = useState<string | null>(null);
  const [history, setHistory] = useState<ImageHistoryItem[]>([]);

  const allowedSizes = activePlan?.allowedImageSizes ?? ['1024x1024'];
  const maxQualityRank =
    activePlan?.imageQuality === 'high' ? 3 : activePlan?.imageQuality === 'medium' ? 2 : 1;

  const loadHistory = async () => {
    try {
      const res = await fetch('/api/images/history', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: ImageHistoryItem[] };
      if (Array.isArray(data.items)) setHistory(data.items);
    } catch {
      // Ignore transient history fetch errors
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [user?.id]);

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Upload a PNG, JPEG, or WebP image.');
      return;
    }
    const maxMb = Math.min(activePlan?.maxUploadMb ?? MAX_UPLOAD_MB_DEFAULT, MAX_UPLOAD_MB_DEFAULT);
    if (file.size > maxMb * 1024 * 1024) {
      setError(`File exceeds the ${maxMb} MB limit for your current tier.`);
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      setSourceImage(String(reader.result || ''));
      setSourceMime(file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleEnhancePrompt = async () => {
    const cleaned = prompt.trim();
    if (!cleaned || enhancing) return;
    setEnhancing(true);
    setError('');
    try {
      const res = await fetch('/api/images/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ prompt: cleaned }),
      });
      const data = (await res.json().catch(() => ({}))) as { enhancedPrompt?: string; message?: string };
      if (!res.ok || !data.enhancedPrompt) {
        setError(data.message || 'Could not enhance prompt right now.');
      } else {
        setPrompt(data.enhancedPrompt);
      }
    } catch {
      setError('Network error while enhancing prompt.');
    } finally {
      setEnhancing(false);
    }
  };

  const handleSubmit = async () => {
    const cleaned = prompt.trim();
    if (!cleaned || busy) return;
    if (tab === 'edit' && !sourceImage) {
      setError('Upload or select a reference image to edit.');
      return;
    }
    setBusy(true);
    setError('');
    const result =
      tab === 'generate'
        ? await onGenerate(cleaned, size, quality)
        : await onEdit(cleaned, sourceImage!, sourceMime, size, quality);
    setBusy(false);
    if (result.error) {
      setError(result.error);
    } else if (result.dataUrl) {
      setLatestResult(result.dataUrl);
      void loadHistory();
    }
  };

  const downloadImage = (url: string, name: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-5xl space-y-7">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#27332B] pb-5">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F7F4] sm:text-3xl">
              REMAXai Image Studio
            </h1>
            <p className="mt-1 text-sm text-[#A1ACA4]">
              Generate, enhance, and edit real images with tier-matched quality and saved history.
            </p>
          </div>
          {activePlan && (
            <button
              type="button"
              onClick={onOpenSubscriptions}
              className="rounded-xl border border-[#27332B] bg-[#101512] px-3.5 py-2 text-left text-xs transition-colors hover:border-[#B7FF45]/45 cursor-pointer"
            >
              <span className="block font-semibold text-[#F5F7F4]">
                {activePlan.name} · {activePlan.imageQuality.toUpperCase()} Quality
              </span>
              <span className="block text-[#A1ACA4] tabular-nums">
                {user?.isOwner
                  ? 'OWNER: All resolutions unlocked'
                  : `${user?.usage.imagesThisMonth ?? 0} / ${activePlan.monthlyImageLimit} images this month`}
              </span>
            </button>
          )}
        </div>

        {!imagesAvailable && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#FFC45B]/35 bg-[#FFC45B]/10 p-4 text-xs text-[#FFE5B0]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FFC45B]" />
            <p>
              Image generation requires a valid <code className="font-mono">OPENAI_API_KEY</code> in{' '}
              <strong>Settings &gt; Secrets</strong>. REMAXai never returns placeholder images when the
              service is unavailable.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-5 rounded-2xl border border-[#27332B] bg-[#101512] p-5 lg:col-span-7">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#27332B] bg-[#090B0A] p-1">
              <button
                type="button"
                onClick={() => setTab('generate')}
                className={`flex h-9 items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  tab === 'generate'
                    ? 'bg-[#B7FF45] text-[#090B0A]'
                    : 'text-[#A1ACA4] hover:text-[#F5F7F4]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Text to Image
              </button>
              <button
                type="button"
                onClick={() => setTab('edit')}
                className={`flex h-9 items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  tab === 'edit'
                    ? 'bg-[#B7FF45] text-[#090B0A]'
                    : 'text-[#A1ACA4] hover:text-[#F5F7F4]'
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit / Reference
              </button>
            </div>

            {tab === 'edit' && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#A1ACA4]">Reference Image</label>
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#27332B] bg-[#171F1A]/60 p-4 text-center transition-colors hover:border-[#B7FF45]/45">
                  {sourceImage ? (
                    <img
                      src={sourceImage}
                      alt="Reference upload preview"
                      className="max-h-40 rounded-lg object-contain"
                    />
                  ) : (
                    <>
                      <Upload className="h-5 w-5 text-[#63E6A2]" />
                      <span className="text-xs text-[#A1ACA4]">
                        Click to upload PNG, JPEG, or WebP
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="studio-prompt" className="text-xs font-medium text-[#A1ACA4]">
                  {tab === 'generate' ? 'Describe your image' : 'Describe your edit'}
                </label>
                <button
                  type="button"
                  onClick={handleEnhancePrompt}
                  disabled={!prompt.trim() || enhancing || !imagesAvailable}
                  className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[#27332B] bg-[#171F1A] px-2.5 text-[11px] font-medium text-[#63E6A2] transition-colors hover:border-[#63E6A2]/50 disabled:opacity-45 cursor-pointer"
                >
                  {enhancing ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Wand2 className="h-3 w-3" />
                  )}
                  <span>Enhance Prompt</span>
                </button>
              </div>
              <textarea
                id="studio-prompt"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  tab === 'generate'
                    ? 'Architectural night shot of a glass pavilion in Dhaka with subtle warm interior lighting…'
                    : 'Replace the background with a misty pine forest at dawn while preserving lighting…'
                }
                className="w-full resize-none rounded-xl border border-[#27332B] bg-[#090B0A] p-3.5 text-sm text-[#F5F7F4] placeholder:text-[#738077] focus:border-[#B7FF45]/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#A1ACA4]">Aspect Ratio</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: '1024x1024', label: '1:1' },
                    { id: '1024x1536', label: '2:3' },
                    { id: '1536x1024', label: '3:2' },
                  ].map((opt) => {
                    const allowed = allowedSizes.includes(opt.id) || Boolean(user?.isOwner);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!allowed}
                        onClick={() => setSize(opt.id)}
                        className={`h-8 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                          size === opt.id
                            ? 'border-[#B7FF45] bg-[#B7FF45]/12 text-[#B7FF45]'
                            : 'border-[#27332B] bg-[#171F1A] text-[#A1ACA4] hover:text-[#F5F7F4]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#A1ACA4]">Quality</span>
                <div className="flex flex-wrap gap-1.5">
                  {(['low', 'medium', 'high'] as const).map((q, idx) => {
                    const unlocked = idx + 1 <= maxQualityRank || Boolean(user?.isOwner);
                    return (
                      <button
                        key={q}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => setQuality(q)}
                        className={`h-8 rounded-lg border px-3 text-xs font-medium capitalize transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                          quality === q
                            ? 'border-[#63E6A2] bg-[#63E6A2]/12 text-[#63E6A2]'
                            : 'border-[#27332B] bg-[#171F1A] text-[#A1ACA4] hover:text-[#F5F7F4]'
                        }`}
                      >
                        {q}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-[#FF626C]/40 bg-[#FF626C]/10 p-3 text-xs text-[#FFACB2]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF626C]" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleSubmit}
              disabled={!prompt.trim() || busy}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#B7FF45] text-sm font-semibold text-[#090B0A] transition-colors hover:bg-[#C8FF6B] disabled:opacity-45 cursor-pointer"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{tab === 'generate' ? 'Generating…' : 'Applying edit…'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{tab === 'generate' ? 'Generate Image' : 'Apply Edit'}</span>
                </>
              )}
            </button>
          </div>

          {/* Live Output Preview */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#27332B] bg-[#101512] p-5 lg:col-span-5">
            {latestResult ? (
              <div className="space-y-4">
                <img
                  src={latestResult}
                  alt={prompt}
                  className="w-full rounded-xl border border-[#27332B] object-contain"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => downloadImage(latestResult, `remaxai-${Date.now()}.png`)}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#171F1A] border border-[#27332B] px-3 text-xs font-medium text-[#F5F7F4] hover:border-[#B7FF45]/45 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceImage(latestResult);
                      setTab('edit');
                    }}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#171F1A] border border-[#27332B] px-3 text-xs font-medium text-[#F5F7F4] hover:border-[#63E6A2]/45 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit This
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={busy}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#171F1A] border border-[#27332B] px-3 text-xs font-medium text-[#B7FF45] hover:border-[#B7FF45]/45 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Regenerate
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#27332B] bg-[#171F1A] text-[#63E6A2]">
                  <ImageIcon className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#F5F7F4]">No output yet</p>
                <p className="mt-1 max-w-xs text-xs text-[#A1ACA4]">
                  Describe what you want to create or upload a reference image to start editing.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Generation History */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F5F7F4]">Generation History</h2>
            <span className="text-xs text-[#A1ACA4] tabular-nums">{history.length} saved</span>
          </div>
          {history.length === 0 ? (
            <div className="rounded-2xl border border-[#27332B] bg-[#101512] p-6 text-center text-xs text-[#A1ACA4]">
              Generated and edited images saved on this server will appear here.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-[#27332B] bg-[#101512]"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.prompt}
                    loading="lazy"
                    className="aspect-square w-full object-cover"
                  />
                  <div className="space-y-2 p-3">
                    <p className="line-clamp-2 text-xs text-[#F5F7F4]">{item.prompt}</p>
                    <div className="flex items-center justify-between text-[11px] text-[#A1ACA4]">
                      <span className="capitalize">
                        {item.edited ? 'Edited' : item.quality} · {item.size}
                      </span>
                      <button
                        type="button"
                        onClick={() => downloadImage(item.imageUrl, `${item.id}.png`)}
                        className="text-[#B7FF45] hover:underline cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
