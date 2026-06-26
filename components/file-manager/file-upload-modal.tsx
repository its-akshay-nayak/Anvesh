'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, UploadCloudIcon, AlertCircle, AlertTriangle, X } from 'lucide-react';
import { Badge } from '../ui/badge';
import { uploadManagedFiles } from '@/lib/files/upload-client';

const MAX_FILE_SIZE_MB = 200;
const LARGE_FILE_WARNING_MB = 50;

interface FileUploadModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onUploadSuccess: (uploadedFileId: string) => void;
  targetFolderId?: string | null;
  initialFiles?: File[];
}

export function FileUploadModal({
  isOpen,
  onOpenChange,
  onUploadSuccess,
  targetFolderId,
  initialFiles = [],
}: FileUploadModalProps) {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadLabel, setUploadLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tagInputRef = useRef<HTMLInputElement>(null);

  const validateFiles = (files: File[]): File[] => {
    const valid: File[] = [];
    for (const file of files) {
      const sizeMB = file.size / 1024 / 1024;
      if (sizeMB <= MAX_FILE_SIZE_MB) valid.push(file);
    }
    return valid;
  };

  useEffect(() => {
    if (isOpen && initialFiles.length > 0) {
      setSelectedFiles(validateFiles(initialFiles));
    }
  }, [isOpen, initialFiles]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const list = event.target.files;
    if (!list?.length) {
      setSelectedFiles([]);
      return;
    }
    const files = validateFiles(Array.from(list));
    if (files.length < list.length) {
      setError(`Some files exceed ${MAX_FILE_SIZE_MB} MB and were skipped.`);
    } else {
      setError(null);
    }
    setSelectedFiles(files);
  };

  const handleRemoveFile = (name: string) => {
    setSelectedFiles((prev) => prev.filter((f) => f.name !== name));
  };

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      if (!tags.includes(tagInput.trim())) {
        setTags([...tags, tagInput.trim()]);
      }
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((tag) => tag !== tagToRemove));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selectedFiles.length === 0) {
      setError('Please select at least one file to upload.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setUploadLabel('');
    setError(null);

    try {
      await uploadManagedFiles(selectedFiles, {
        folderId: targetFolderId,
        tags,
        onFileProgress: (index, total, percent) => {
          const overall = Math.round(((index + percent / 100) / total) * 100);
          setUploadProgress(overall);
          setUploadLabel(
            total > 1
              ? `Uploading file ${index + 1} of ${total}…`
              : 'Uploading…',
          );
        },
        onFileComplete: (_index, fileId) => {
          onUploadSuccess(fileId);
        },
      });
      handleClose();
    } catch (err: unknown) {
      console.error('Upload error:', err);
      setError(
        err instanceof Error ? err.message : 'An unexpected error occurred during upload.',
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      setUploadLabel('');
    }
  };

  const handleClose = () => {
    setSelectedFiles([]);
    setIsUploading(false);
    setUploadProgress(0);
    setUploadLabel('');
    setError(null);
    setTags([]);
    setTagInput('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    onOpenChange(false);
  };

  const totalSize = selectedFiles.reduce((sum, f) => sum + f.size, 0);
  const hasLargeFile = selectedFiles.some(
    (f) => f.size / 1024 / 1024 > LARGE_FILE_WARNING_MB,
  );

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
        else onOpenChange(true);
      }}
    >
      <DialogContent className="w-[calc(100vw-2rem)] max-w-[480px] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UploadCloudIcon className="h-5 w-5 shrink-0" />
            Upload Files
          </DialogTitle>
          <DialogDescription className="text-left">
            PDF, DOCX, PPTX, CSV, JSON, TXT, MD — up to 200 MB each. Select multiple
            files; indexing runs in parallel in the background.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2 min-w-0">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="file-upload">Files</Label>
            <div className="flex min-w-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading}
                className="shrink-0"
                onClick={() => fileInputRef.current?.click()}
              >
                Choose files
              </Button>
              <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                {selectedFiles.length > 0
                  ? `${selectedFiles.length} file${selectedFiles.length > 1 ? 's' : ''} selected`
                  : 'No files selected'}
              </span>
            </div>
            <input
              id="file-upload"
              type="file"
              multiple
              ref={fileInputRef}
              onChange={handleFileChange}
              disabled={isUploading}
              className="sr-only"
              accept=".pdf,.docx,.pptx,.csv,.json,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/csv,application/json,text/plain,text/markdown"
            />
            {selectedFiles.length > 0 && (
              <ul className="max-h-32 space-y-1 overflow-y-auto rounded-md border p-2 text-xs">
                {selectedFiles.map((file) => (
                  <li key={file.name} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate" title={file.name}>
                      {file.name}
                    </span>
                    {!isUploading && (
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(file.name)}
                        className="shrink-0 text-muted-foreground hover:text-foreground"
                        aria-label={`Remove ${file.name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {hasLargeFile && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Large file included</p>
                <p className="mt-0.5 text-xs opacity-80">
                  Files over 4 MB upload directly to storage. Indexing uses batched
                  steps and may take several minutes — no Pro plan required.
                </p>
              </div>
            </div>
          )}

          <div className="min-w-0 space-y-2">
            <Label htmlFor="tags">Tags (optional, applied to all files)</Label>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1 px-2 py-0.5">
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="rounded-full"
                      aria-label={`Remove tag ${tag}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            <Input
              id="tags"
              type="text"
              placeholder="Add tags and press Enter"
              ref={tagInputRef}
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleAddTag}
              disabled={isUploading}
              className="w-full min-w-0"
            />
          </div>
          {selectedFiles.length > 0 && (
            <p className="truncate text-sm text-muted-foreground">
              Total size:{' '}
              {totalSize >= 1024 * 1024
                ? `${(totalSize / 1024 / 1024).toFixed(1)} MB`
                : `${(totalSize / 1024).toFixed(1)} KB`}
            </p>
          )}

          {isUploading && uploadProgress > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{uploadLabel || 'Uploading…'}</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              {uploadProgress === 100 && (
                <p className="text-xs text-muted-foreground">
                  Upload complete — queuing for indexing…
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-center text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 p-3 rounded-md">
              <AlertCircle className="mr-2 h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isUploading}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={isUploading || selectedFiles.length === 0}
              className="w-full sm:w-auto"
            >
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading...
                </>
              ) : (
                `Upload ${selectedFiles.length > 1 ? `${selectedFiles.length} Files` : 'File'}`
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
