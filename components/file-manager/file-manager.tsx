'use client';

import React, {
  useMemo,
  useState,
  useCallback,
  useEffect,
} from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Link from 'next/link';
import {
  PlusIcon,
  FileTextIcon,
  Loader2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FolderIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  FilesIcon,
  UploadCloudIcon,
  MoreHorizontalIcon,
  PencilIcon,
  Trash2Icon,
  CheckIcon,
  XIcon,
  MoveIcon,
  ArrowLeftIcon,
} from 'lucide-react';
import type { DBManagedFileType, DBFileFolder } from '@/lib/db/schema';
import { FileUploadModal } from '@/components/file-manager/file-upload-modal';
import { fetcher, cn } from '@/lib/utils';
import FileListItem from '@/components/file-manager/file-list-item';
import type { Realtime } from '@inngest/realtime';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const FOLDER_COLORS = [
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
];

const ALL_FILES = '__ALL__';
const NO_FOLDER = '__NONE__';

interface FileManagerProps {
  token: Realtime.Subscribe.Token | null;
}

export default function FileManager({ token }: FileManagerProps) {
  const router = useRouter();

  // ── Selected folder filter ─────────────────────────────────────────────────
  const [selectedFolder, setSelectedFolder] = useState<string>(ALL_FILES);

  // ── Upload ─────────────────────────────────────────────────────────────────
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [droppedFiles, setDroppedFiles] = useState<File[]>([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [dragCounter, setDragCounter] = useState(0);

  // ── Pagination ─────────────────────────────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // ── Sort ───────────────────────────────────────────────────────────────────
  const [sortBy, setSortBy] = useState('newest');

  // ── Folder drag state ──────────────────────────────────────────────────────
  const [draggingFileId, setDraggingFileId] = useState<string | null>(null);
  const [dropTargetFolder, setDropTargetFolder] = useState<string | null>(null);

  // ── New / Edit folder dialog ───────────────────────────────────────────────
  const [folderDialog, setFolderDialog] = useState<{
    open: boolean;
    mode: 'create' | 'rename';
    folderId?: string;
    name: string;
    color: string;
  }>({ open: false, mode: 'create', name: '', color: FOLDER_COLORS[0] });

  // ── Move file dialog ───────────────────────────────────────────────────────
  const [moveDialog, setMoveDialog] = useState<{
    open: boolean;
    fileId: string;
    fileName: string;
    currentFolderId: string | null;
  } | null>(null);

  // ── Data fetching ──────────────────────────────────────────────────────────
  const {
    data: files,
    error: filesError,
    mutate: mutateFiles,
  } = useSWR<DBManagedFileType[]>('/api/files', fetcher, {
    // Auto-refresh every 5s while any file is still being processed
    refreshInterval: (data) => (data?.some((f) => !f.isEmbedded) ? 5000 : 0),
  });

  const {
    data: folders,
    error: foldersError,
    mutate: mutateFolders,
  } = useSWR<DBFileFolder[]>('/api/folders', fetcher);

  const isLoading = (!files && !filesError) || (!folders && !foldersError);

  // ── File counts per folder ─────────────────────────────────────────────────
  const folderCounts = useMemo(() => {
    if (!files) return {} as Record<string, number>;
    const counts: Record<string, number> = { [NO_FOLDER]: 0 };
    for (const f of files) {
      if (f.folderId) {
        counts[f.folderId] = (counts[f.folderId] ?? 0) + 1;
      } else {
        counts[NO_FOLDER]++;
      }
    }
    return counts;
  }, [files]);

  // ── Filtered + sorted files ────────────────────────────────────────────────
  const visibleFiles = useMemo(() => {
    if (!files) return [];
    let list = [...files];

    if (selectedFolder === NO_FOLDER) {
      list = list.filter((f) => !f.folderId);
    } else if (selectedFolder !== ALL_FILES) {
      list = list.filter((f) => f.folderId === selectedFolder);
    }

    switch (sortBy) {
      case 'newest':
        list.sort(
          (a, b) =>
            new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
        );
        break;
      case 'oldest':
        list.sort(
          (a, b) =>
            new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime(),
        );
        break;
      case 'name-asc':
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'name-desc':
        list.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case 'size-desc':
        list.sort((a, b) => b.size - a.size);
        break;
      case 'size-asc':
        list.sort((a, b) => a.size - b.size);
        break;
    }
    return list;
  }, [files, selectedFolder, sortBy]);

  const totalPages = Math.max(1, Math.ceil(visibleFiles.length / itemsPerPage));
  const paginatedFiles = visibleFiles.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  const pendingCount = useMemo(
    () => files?.filter((f) => !f.isEmbedded).length ?? 0,
    [files],
  );

  // Reset page when folder or sort changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedFolder, sortBy]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleUploadSuccess = useCallback(
    (_fileId: string) => {
      setIsUploadModalOpen(false);
      mutateFiles();
    },
    [mutateFiles],
  );

  const handleDeleteFile = useCallback(
    async (fileId: string) => {
      await fetch('/api/files', {
        method: 'DELETE',
        body: JSON.stringify({ id: fileId }),
      });
      mutateFiles();
    },
    [mutateFiles],
  );

  // ── Folder CRUD ────────────────────────────────────────────────────────────
  const handleFolderSave = async () => {
    if (!folderDialog.name.trim()) return;
    if (folderDialog.mode === 'create') {
      await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: folderDialog.name.trim(),
          color: folderDialog.color,
        }),
      });
    } else {
      await fetch('/api/folders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: folderDialog.folderId,
          name: folderDialog.name.trim(),
        }),
      });
    }
    mutateFolders();
    setFolderDialog({ open: false, mode: 'create', name: '', color: FOLDER_COLORS[0] });
  };

  const handleFolderDelete = async (folderId: string) => {
    await fetch('/api/folders', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: folderId }),
    });
    mutateFolders();
    mutateFiles();
    if (selectedFolder === folderId) setSelectedFolder(ALL_FILES);
  };

  // ── Move file (drag-and-drop or dialog) ───────────────────────────────────
  const moveFile = useCallback(
    async (fileId: string, targetFolderId: string | null) => {
      await fetch('/api/files/move', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileId, folderId: targetFolderId }),
      });
      mutateFiles();
    },
    [mutateFiles],
  );

  // ── Drag-and-drop file upload (from OS) ───────────────────────────────────
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      setDragCounter((c) => c + 1);
      setIsDraggingOver(true);
    }
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragCounter((c) => {
      const next = c - 1;
      if (next <= 0) setIsDraggingOver(false);
      return Math.max(0, next);
    });
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    setDragCounter(0);
    if (e.dataTransfer.files.length > 0) {
      setDroppedFiles(Array.from(e.dataTransfer.files));
      setIsUploadModalOpen(true);
    }
  };

  // ── Drag file row to folder sidebar ───────────────────────────────────────
  const onFileDragStart = (fileId: string) => setDraggingFileId(fileId);
  const onFileDragEnd = () => {
    setDraggingFileId(null);
    setDropTargetFolder(null);
  };

  const onFolderDragOver = (e: React.DragEvent, folderId: string) => {
    if (!draggingFileId) return;
    e.preventDefault();
    setDropTargetFolder(folderId);
  };
  const onFolderDragLeave = () => setDropTargetFolder(null);
  const onFolderDrop = (e: React.DragEvent, folderId: string | null) => {
    e.preventDefault();
    if (draggingFileId) moveFile(draggingFileId, folderId);
    setDropTargetFolder(null);
    setDraggingFileId(null);
  };

  const selectedFolderObj = folders?.find((f) => f.id === selectedFolder);

  return (
    <div className="flex flex-col h-full w-full overflow-hidden">
      {/* ── Top nav bar ─────────────────────────────────────────────────── */}
      <div className="shrink-0 flex items-center gap-3 px-4 py-2.5 border-b border-border bg-background/80 backdrop-blur-sm">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Dashboard
        </Link>
        <span className="text-muted-foreground/40 select-none">/</span>
        <span className="text-sm font-medium">My Files</span>
      </div>

      <div className="flex flex-1 overflow-hidden">
      {/* ── Folder Sidebar ────────────────────────────────────────────────── */}
      <aside className="w-56 shrink-0 border-r border-border bg-muted/30 flex flex-col py-4 overflow-y-auto">
        <div className="px-3 mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Folders
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            title="New folder"
            onClick={() =>
              setFolderDialog({
                open: true,
                mode: 'create',
                name: '',
                color: FOLDER_COLORS[0],
              })
            }
          >
            <FolderPlusIcon className="h-4 w-4" />
          </Button>
        </div>

        {/* All Files */}
        <FolderSidebarItem
          label="All Files"
          count={files?.length ?? 0}
          icon={<FilesIcon className="h-4 w-4" />}
          active={selectedFolder === ALL_FILES}
          onClick={() => setSelectedFolder(ALL_FILES)}
          onDragOver={(e) => onFolderDragOver(e, ALL_FILES)}
          onDragLeave={onFolderDragLeave}
          onDrop={(e) => onFolderDrop(e, null)}
          isDropTarget={dropTargetFolder === ALL_FILES}
        />

        {/* Unsorted */}
        <FolderSidebarItem
          label="Unsorted"
          count={folderCounts[NO_FOLDER] ?? 0}
          icon={<FolderIcon className="h-4 w-4 text-muted-foreground" />}
          active={selectedFolder === NO_FOLDER}
          onClick={() => setSelectedFolder(NO_FOLDER)}
          onDragOver={(e) => onFolderDragOver(e, NO_FOLDER)}
          onDragLeave={onFolderDragLeave}
          onDrop={(e) => onFolderDrop(e, null)}
          isDropTarget={dropTargetFolder === NO_FOLDER}
        />

        {folders && folders.length > 0 && (
          <div className="mt-2 px-3 mb-1">
            <div className="h-px bg-border" />
          </div>
        )}

        {/* User folders */}
        {folders?.map((folder) => (
          <div key={folder.id} className="group relative">
            <FolderSidebarItem
              label={folder.name}
              count={folderCounts[folder.id] ?? 0}
              icon={
                <FolderIcon
                  className="h-4 w-4 shrink-0"
                  style={{ color: folder.color }}
                />
              }
              active={selectedFolder === folder.id}
              onClick={() => setSelectedFolder(folder.id)}
              onDragOver={(e) => onFolderDragOver(e, folder.id)}
              onDragLeave={onFolderDragLeave}
              onDrop={(e) => onFolderDrop(e, folder.id)}
              isDropTarget={dropTargetFolder === folder.id}
              actions={
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 opacity-0 group-hover:opacity-100 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MoreHorizontalIcon className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent side="right" align="start">
                    <DropdownMenuItem
                      onClick={() =>
                        setFolderDialog({
                          open: true,
                          mode: 'rename',
                          folderId: folder.id,
                          name: folder.name,
                          color: folder.color,
                        })
                      }
                    >
                      <PencilIcon className="mr-2 h-4 w-4" /> Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => handleFolderDelete(folder.id)}
                    >
                      <Trash2Icon className="mr-2 h-4 w-4" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              }
            />
          </div>
        ))}

        <div className="mt-auto px-3 pt-4">
          <Button
            variant="outline"
            size="sm"
            className="w-full text-xs"
            onClick={() =>
              setFolderDialog({
                open: true,
                mode: 'create',
                name: '',
                color: FOLDER_COLORS[0],
              })
            }
          >
            <FolderPlusIcon className="mr-1.5 h-3.5 w-3.5" /> New Folder
          </Button>
        </div>
      </aside>

      {/* ── Main content area ─────────────────────────────────────────────── */}
      <div
        className={cn(
          'flex-1 flex flex-col overflow-hidden relative transition-colors',
          isDraggingOver && 'bg-primary/5',
        )}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {/* Drop overlay */}
        {isDraggingOver && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center border-2 border-dashed border-primary rounded-lg bg-primary/10 pointer-events-none">
            <UploadCloudIcon className="h-12 w-12 text-primary mb-3" />
            <p className="text-lg font-semibold text-primary">
              Drop files to upload
            </p>
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            {selectedFolderObj ? (
              <FolderOpenIcon
                className="h-5 w-5"
                style={{ color: selectedFolderObj.color }}
              />
            ) : (
              <FilesIcon className="h-5 w-5 text-muted-foreground" />
            )}
            <h1 className="text-lg font-semibold">
              {selectedFolder === ALL_FILES
                ? 'All Files'
                : selectedFolder === NO_FOLDER
                  ? 'Unsorted Files'
                  : selectedFolderObj?.name ?? 'Files'}
            </h1>
            <span className="text-sm text-muted-foreground">
              ({visibleFiles.length})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="h-8 w-44 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
                <SelectItem value="name-asc">Name A → Z</SelectItem>
                <SelectItem value="name-desc">Name Z → A</SelectItem>
                <SelectItem value="size-desc">Largest first</SelectItem>
                <SelectItem value="size-asc">Smallest first</SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="sm"
              onClick={() => setIsUploadModalOpen(true)}
              className="h-8"
            >
              <PlusIcon className="mr-1.5 h-4 w-4" /> Add File
            </Button>
          </div>
        </div>

        {/* Drag hint */}
        {!isDraggingOver && (
          <p className="px-6 py-1.5 text-xs text-muted-foreground bg-muted/20 border-b border-border shrink-0">
            Drag files here to upload · Drag a file row onto a folder to move it
          </p>
        )}

        {/* Indexing notice — shown while files are still being embedded */}
        {pendingCount > 0 && (
          <div className="mx-6 mt-3 shrink-0 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 dark:border-blue-900/40 dark:bg-blue-950/30 dark:text-blue-200">
            <p className="font-medium">
              {pendingCount} file{pendingCount > 1 ? 's' : ''} indexing in background…
            </p>
            <p className="mt-1 text-xs opacity-90">
              Indexing runs in the background via Inngest — each file is processed in
              small steps so it works on the free Vercel plan.
            </p>
          </div>
        )}

        {/* File list */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
              <Loader2Icon className="h-8 w-8 animate-spin mb-3" />
              <p>Loading files…</p>
            </div>
          ) : filesError ? (
            <div className="flex flex-col items-center justify-center h-48 text-destructive">
              <p className="font-semibold">Failed to load files</p>
              <p className="text-sm">Please refresh the page</p>
            </div>
          ) : visibleFiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
              <FileTextIcon className="h-12 w-12 mb-3 opacity-40" />
              <p className="font-medium">
                {selectedFolder === ALL_FILES
                  ? 'No files yet. Click "Add File" or drag files here.'
                  : 'No files in this folder.'}
              </p>
            </div>
          ) : (
            <ul className="rounded-lg border border-border overflow-hidden bg-card divide-y divide-border">
              {paginatedFiles.map((file) => (
                <li
                  key={file.id}
                  draggable
                  onDragStart={() => onFileDragStart(file.id)}
                  onDragEnd={onFileDragEnd}
                  className={cn(
                    'cursor-grab active:cursor-grabbing list-none',
                    draggingFileId === file.id && 'opacity-50',
                  )}
                >
                  <FileListItem
                    token={token}
                    file={file}
                    onClick={() => router.push(`/files/${file.id}`)}
                    onDelete={handleDeleteFile}
                    extraActions={
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title="Move to folder"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMoveDialog({
                            open: true,
                            fileId: file.id,
                            fileName: file.name,
                            currentFolderId: file.folderId ?? null,
                          });
                        }}
                      >
                        <MoveIcon className="h-3.5 w-3.5" />
                      </Button>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-border shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeftIcon className="h-4 w-4 mr-1" /> Prev
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setCurrentPage((p) => Math.min(totalPages, p + 1))
              }
              disabled={currentPage === totalPages}
            >
              Next <ChevronRightIcon className="h-4 w-4 ml-1" />
            </Button>
          </div>
        )}
      </div>

      {/* ── Upload modal ──────────────────────────────────────────────────── */}
      <FileUploadModal
        isOpen={isUploadModalOpen}
        onOpenChange={(open) => {
          setIsUploadModalOpen(open);
          if (!open) setDroppedFiles([]);
        }}
        onUploadSuccess={handleUploadSuccess}
        initialFiles={droppedFiles}
        targetFolderId={
          selectedFolder !== ALL_FILES && selectedFolder !== NO_FOLDER
            ? selectedFolder
            : null
        }
      />

      {/* ── New / Rename folder dialog ────────────────────────────────────── */}
      <Dialog
        open={folderDialog.open}
        onOpenChange={(o) => !o && setFolderDialog((d) => ({ ...d, open: false }))}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {folderDialog.mode === 'create' ? 'New Folder' : 'Rename Folder'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Input
              placeholder="Folder name"
              value={folderDialog.name}
              onChange={(e) =>
                setFolderDialog((d) => ({ ...d, name: e.target.value }))
              }
              onKeyDown={(e) => e.key === 'Enter' && handleFolderSave()}
              autoFocus
            />
            {folderDialog.mode === 'create' && (
              <div>
                <p className="text-xs text-muted-foreground mb-2">Color</p>
                <div className="flex gap-2">
                  {FOLDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={cn(
                        'h-6 w-6 rounded-full transition-transform',
                        folderDialog.color === c &&
                          'ring-2 ring-offset-2 ring-primary scale-110',
                      )}
                      style={{ backgroundColor: c }}
                      onClick={() => setFolderDialog((d) => ({ ...d, color: c }))}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setFolderDialog((d) => ({ ...d, open: false }))}
            >
              <XIcon className="mr-1.5 h-4 w-4" /> Cancel
            </Button>
            <Button onClick={handleFolderSave} disabled={!folderDialog.name.trim()}>
              <CheckIcon className="mr-1.5 h-4 w-4" />
              {folderDialog.mode === 'create' ? 'Create' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Move file dialog ──────────────────────────────────────────────── */}
      {moveDialog && (
        <Dialog
          open={moveDialog.open}
          onOpenChange={(o) => !o && setMoveDialog(null)}
        >
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Move File</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground truncate">
              {moveDialog.fileName}
            </p>
            <div className="space-y-2 py-2">
              {/* No folder */}
              <button
                type="button"
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm hover:bg-accent transition-colors',
                  !moveDialog.currentFolderId && 'bg-accent font-medium',
                )}
                onClick={async () => {
                  await moveFile(moveDialog.fileId, null);
                  setMoveDialog(null);
                }}
              >
                <FolderIcon className="h-4 w-4 text-muted-foreground" />
                Unsorted (no folder)
              </button>
              {folders?.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm hover:bg-accent transition-colors',
                    moveDialog.currentFolderId === folder.id &&
                      'bg-accent font-medium',
                  )}
                  onClick={async () => {
                    await moveFile(moveDialog.fileId, folder.id);
                    setMoveDialog(null);
                  }}
                >
                  <FolderIcon
                    className="h-4 w-4 shrink-0"
                    style={{ color: folder.color }}
                  />
                  {folder.name}
                </button>
              ))}
              {(!folders || folders.length === 0) && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No folders yet. Create one from the sidebar.
                </p>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
      </div>
    </div>
  );
}

// ── Folder sidebar item ────────────────────────────────────────────────────────
interface FolderSidebarItemProps {
  label: string;
  count: number;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  isDropTarget: boolean;
  actions?: React.ReactNode;
}

function FolderSidebarItem({
  label,
  count,
  icon,
  active,
  onClick,
  onDragOver,
  onDragLeave,
  onDrop,
  isDropTarget,
  actions,
}: FolderSidebarItemProps) {
  return (
    <button
      type="button"
      className={cn(
        'mx-2 my-0.5 flex items-center gap-2 px-2 py-1.5 rounded-md text-sm cursor-pointer select-none transition-colors w-[calc(100%-1rem)] text-left',
        active
          ? 'bg-primary/15 text-primary font-medium'
          : 'hover:bg-accent text-foreground',
        isDropTarget && 'bg-primary/20 ring-1 ring-primary',
      )}
      onClick={onClick}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {icon}
      <span className="flex-1 truncate">{label}</span>
      <span className="text-xs text-muted-foreground">{count}</span>
      {actions}
    </button>
  );
}
