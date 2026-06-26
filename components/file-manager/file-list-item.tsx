import React, { useState, useEffect } from 'react';
import type { DBManagedFileType } from '@/lib/db/schema';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  ImageIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileCodeIcon,
  Loader2Icon,
  TrashIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
} from 'lucide-react';
import { useInngestSubscription } from '@inngest/realtime/hooks';
import type { Realtime } from '@inngest/realtime';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface FileListItemProps {
  file: DBManagedFileType;
  onClick: () => void;
  onDelete: (fileId: string) => Promise<void>;
  token: Realtime.Subscribe.Token | null;
  extraActions?: React.ReactNode;
}

interface FileStatus {
  managedFileId: string;
  status: 'started' | 'processing' | 'completed' | 'error';
  step: string;
  message: string;
  progress: number;
}

const getFileIcon = (mimeType: string) => {
  if (mimeType.startsWith('image/'))
    return <ImageIcon className="h-5 w-5 text-gray-500" />;
  if (mimeType === 'application/pdf')
    return <FileTextIcon className="h-5 w-5 text-red-500" />;
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel'))
    return <FileSpreadsheetIcon className="h-5 w-5 text-green-500" />;
  if (mimeType.includes('word') || mimeType.includes('document'))
    return <FileTextIcon className="h-5 w-5 text-blue-500" />;
  if (mimeType.startsWith('text/'))
    return <FileCodeIcon className="h-5 w-5 text-yellow-500" />;
  return <FileTextIcon className="h-5 w-5 text-gray-500" />;
};

const FileListItem: React.FC<FileListItemProps> = ({
  file,
  onClick,
  onDelete,
  token,
  extraActions,
}) => {
  const [fileStatus, setFileStatus] = useState<FileStatus | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Inngest realtime subscription (production only — when token is available)
  const { data } = useInngestSubscription({
    token: (token ?? undefined) as Realtime.Subscribe.Token,
    enabled: token !== null,
  } as Parameters<typeof useInngestSubscription>[0]);

  useEffect(() => {
    if (data && data.length > 0 && !file.isEmbedded) {
      const latestStatus = data[data.length - 1].data as FileStatus;
      if (latestStatus.managedFileId === file.id) {
        setFileStatus(latestStatus);
      }
    }
  }, [data, file.id, file.isEmbedded]);

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDeleting(true);
    try {
      await onDelete(file.id);
    } finally {
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  const isProcessing = !file.isEmbedded;
  const hasFailed = fileStatus?.status === 'error';
  const statusMessage = file.isEmbedded
    ? (file.aiSummary || 'Indexed and ready')
    : hasFailed
      ? (fileStatus?.message || 'Indexing failed')
      : (fileStatus?.message || 'Indexing in background…');

  return (
    <div
      className="flex items-center gap-3 border-b px-4 py-3 transition-colors hover:bg-muted/40 cursor-pointer"
      onClick={onClick}
    >
      <div className="shrink-0">{getFileIcon(file.mimeType)}</div>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <p
            className={`min-w-0 truncate text-sm font-medium ${
              isProcessing ? 'text-muted-foreground' : 'text-foreground'
            }`}
            title={file.name}
          >
            {file.name}
          </p>
          {file.isEmbedded && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs text-green-600">
              <CheckCircle2Icon className="h-3 w-3" /> Indexed
            </span>
          )}
          {isProcessing && !hasFailed && (
            <Loader2Icon className="h-3.5 w-3.5 shrink-0 animate-spin text-blue-500" />
          )}
          {hasFailed && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs text-red-500">
              <AlertCircleIcon className="h-3 w-3" /> Failed
            </span>
          )}
        </div>
        <p
          className="mt-0.5 truncate text-xs text-muted-foreground"
          title={statusMessage}
        >
          {statusMessage}
        </p>
      </div>

      <div className="hidden shrink-0 items-center gap-2 sm:flex">
        {file.tags?.slice(0, 2).map((tag: string) => (
          <Badge key={tag} variant="secondary" className="max-w-[80px] truncate text-xs">
            {tag}
          </Badge>
        ))}
        {file.tags && file.tags.length > 2 && (
          <Badge variant="outline" className="text-xs">
            +{file.tags.length - 2}
          </Badge>
        )}
      </div>

      <p className="hidden w-16 shrink-0 text-right text-xs text-muted-foreground sm:block">
        {(file.size / 1024).toFixed(1)} KB
      </p>

      <p className="hidden w-20 shrink-0 text-right text-xs text-muted-foreground lg:block">
        {new Date(file.uploadedAt).toLocaleDateString()}
      </p>

      {file.blobDownloadUrl && (
        <a
          href={file.blobDownloadUrl}
          download
          onClick={(e) => e.stopPropagation()}
          className="shrink-0 rounded p-1 text-xs hover:bg-muted"
          title="Download file"
        >
          ⬇️
        </a>
      )}

      {extraActions}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-red-500"
            onClick={(e) => {
              e.stopPropagation();
              setConfirmDelete(true);
            }}
          >
            <TrashIcon className="h-4 w-4" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the file and all associated data.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={(e) => e.stopPropagation()}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-red-500 hover:bg-red-600"
            >
              {isDeleting ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Deleting
                </>
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default FileListItem;
