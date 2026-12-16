'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { m } from '@/components/motion/m';
import WipeDataButton from '@/components/history/toolbar/WipeDataButton';
import FileSummary from '@/components/fileupload/FileSummary';
import TrackProgress from '@/components/fileupload/TrackProgress';
import { GettingStartedLink } from '@/components/guide';
import SampleMenu, { type SampleChoice } from '@/components/fileupload/SampleMenu';
import ProfileChooser from '@/components/fileupload/ProfileChooser';
import { liveProfiles } from '@/lib/profiles';
import type { ImportItem } from '@/hooks/useHistoryWorker';
import InvestigationDialogs from '@/components/history/toolbar/InvestigationDialogs';
import { Button } from '@/components/ui/button';
import useHasStoredHistory from '@/hooks/useHasStoredHistory';
import { useHistoryWorker } from '@/hooks/useHistoryWorker';
import db from '@/lib/db';
import { isJsonHeader, isSqliteHeader } from '@/lib/sqlite';
import { describeOpened, openLightInvestigation, restoreSession } from '@/lib/investigation-io';
import { looksLikeInvestigation } from '@/lib/investigation';
import { isGzipHeader } from '@/lib/session-file';
import { pickQuip } from '@/lib/start-over-quips';
import { getUploadStatus } from '@/lib/upload-status';
import { cn } from '@/lib/utils';
import { formatFileSize, guessBrowserLabel, stageLabel } from '@/lib/upload-summary';
import {
  type DetectedProfile,
  type ProfileEntry,
  canPickDirectory,
  detectProfiles,
  entriesFromFileList,
  entriesFromFiles,
  entriesFromZip,
  filesFromDrop,
  isPickAborted,
  isZipHeader,
  loadSampleProfile,
  pickDirectory,
  pickWithInput,
  profileLabel,
  describeProfile,
} from '@/lib/profile';
import { useDropzone } from 'react-dropzone';
import { ArrowRight, FilePlus2, FileWarning, FolderOpen, FolderSearch, Upload, UserRoundPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RecentSessions } from '@/components/sessions';
import { getSavedBlob, type SavedSessionInfo } from '@/lib/saved-sessions';
import { type ChangeEvent, memo, useCallback, useEffect, useRef, useState } from 'react';

function stagePercent(progress: { stage: string; percent?: number } | null) {
  const floors: Record<string, number> = {
    reading: 8,
    init: 18,
    counting: 28,
    collecting: 40,
    stats: 62,
    streaming: 70,
    processing: 70,
    complete: 100,
  };
  return Math.max(progress?.percent || 0, floors[progress?.stage ?? ''] || 0);
}

function useDisplayedPercent(target: number, active: boolean) {
  const shownRef = useRef(0);
  const [shown, setShown] = useState(0);
  const reduce =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!active) {
      shownRef.current = 0;
      return undefined;
    }

    if (reduce) {
      shownRef.current = target;
      const frame = requestAnimationFrame(() => setShown(target));
      return () => cancelAnimationFrame(frame);
    }

    let frame = 0;
    const tick = () => {
      const goal = Math.max(target, shownRef.current);
      const delta = goal - shownRef.current;
      const next = Math.abs(delta) < 0.4 ? goal : shownRef.current + delta * 0.18;
      shownRef.current = next;
      setShown(next);
      if (next !== goal) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active, reduce]);

  if (!active) return 0;
  return reduce ? target : shown;
}

const FileUpload = memo(function FileUpload() {
  const {
    parseHistory,
    parseProfile,
    parseImports,
    progress,
    error,
    summary,
    isProcessing,
    reset,
    save,
    summaryStored,
    cancelSave,
  } = useHistoryWorker();
  const { hasData, isLoading } = useHasStoredHistory();
  const savedSummary = useLiveQuery(async () => {
    const row = await db.summary.get('current');
    return row ?? null;
  });
  const viewRef = useRef<HTMLAnchorElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const droppedFolder = useRef(false);
  const [choices, setChoices] = useState<DetectedProfile[] | null>(null);
  const addingRef = useRef(false);
  // True while the next import is another profile joining the open ones, not a replacement.
  const profileModeRef = useRef(false);
  const addProfileInputRef = useRef<HTMLInputElement>(null);
  const takeProfileMode = () => {
    const mode = profileModeRef.current;
    profileModeRef.current = false;
    return mode;
  };
  const [fileMeta, setFileMeta] = useState<{ name: string; size: number; browser: string | null } | null>(null);
  const [localError, setLocalError] = useState<{ title: string; detail: string } | null>(null);
  const [restore, setRestore] = useState<{ name: string; percent: number } | null>(null);
  const [notice, setNotice] = useState('');
  const [noticeFading, setNoticeFading] = useState(false);
  const lastQuip = useRef<string>(undefined);
  const fromRecents = useRef(false);

  const restoring = restore !== null;
  const parsing = isProcessing || restoring;
  const shownProgress = restore ? { stage: 'restoring', percent: restore.percent } : progress;
  const succeeded = !parsing && !error && !localError && (summary?.total ?? 0) > 0;
  const empty = !parsing && !error && !localError && summary?.total === 0;
  const failed = !parsing && (localError || error);
  const shownPercent = useDisplayedPercent(stagePercent(shownProgress), parsing);

  useEffect(() => {
    if (!notice) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hold = window.setTimeout(() => {
      if (reduce) {
        setNotice('');
        setNoticeFading(false);
        return;
      }
      setNoticeFading(true);
    }, 2500);
    return () => window.clearTimeout(hold);
  }, [notice]);

  useEffect(() => {
    if (!noticeFading) return undefined;
    const hide = window.setTimeout(() => {
      setNotice('');
      setNoticeFading(false);
    }, 800);
    return () => window.clearTimeout(hide);
  }, [noticeFading]);

  const router = useRouter();
  const openSaved = useCallback(async (file: Blob & { name?: string }, session: boolean) => {
    setFileMeta(null);
    const fileName = file.name ?? 'Saved session';
    if (session) setRestore({ name: fileName, percent: 2 });
    const result = session
      ? await restoreSession(file, (rows, total) =>
          setRestore({ name: fileName, percent: Math.min(98, 2 + (rows / Math.max(total, 1)) * 96) }),
        )
      : await openLightInvestigation(file);
    setRestore(null);
    if (!result.ok) {
      setLocalError({ title: 'This investigation could not be opened', detail: result.error });
      return;
    }
    if (result.restored && fromRecents.current) {
      fromRecents.current = false;
      router.push('/viewer');
      return;
    }
    setNotice(
      result.restored
        ? `${describeOpened(result)}.`
        : `${describeOpened(result)}. Add a history file to see them in context.`,
    );
  }, [router]);

  const openRecent = useCallback(
    async (session: SavedSessionInfo) => {
      const blob = await getSavedBlob(session.id);
      if (!blob) {
        setLocalError({ title: 'This session is no longer saved', detail: 'The browser may have cleared it.' });
        return;
      }
      setNotice('');
      setLocalError(null);
      fromRecents.current = true;
      await openSaved(Object.assign(blob, { name: session.name }), true);
    },
    [openSaved],
  );

  const readFile = useCallback(
    async (file: File, options?: { append?: boolean }) => {
      setNotice('');
      setLocalError(null);
      addingRef.current = Boolean(options?.append);
      const profile = takeProfileMode();
      setFileMeta({
        name: file.name,
        size: file.size,
        browser: guessBrowserLabel(file.name),
      });

      const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      if (isGzipHeader(header) || (isJsonHeader(header) && looksLikeInvestigation(await file.slice(0, 512).text()))) {
        await openSaved(file, isGzipHeader(header));
        return;
      }
      if (!isSqliteHeader(header) && !isJsonHeader(header)) {
        setLocalError({
          title: 'This file is not a SQLite database',
          detail: 'Choose a History, places.sqlite, or History.db file.',
        });
        return;
      }
      await parseHistory(file, { ...options, profile });
    },
    [parseHistory, openSaved],
  );

  const loadProfile = useCallback(
    async (profile: DetectedProfile) => {
      setChoices(null);
      setNotice('');
      setLocalError(null);
      addingRef.current = false;
      const add = takeProfileMode();
      setFileMeta({
        name: profileLabel(profile),
        size: profile.sources.reduce((sum, source) => sum + source.file.size, 0),
        browser: describeProfile(profile).family,
      });
      await parseProfile(profile, { profile: add });
    },
    [parseProfile],
  );

  const readProfile = useCallback(
    async (entries: ProfileEntry[]) => {
      setNotice('');
      setLocalError(null);
      setChoices(null);
      const profiles = detectProfiles(entries);
      if (profiles.length === 0) {
        setLocalError({
          title: 'No browser profile found',
          detail:
            'Choose the profile folder itself (Default, Profile 1, or the Firefox profile) or a zip of it. Backtrack looks for History, places.sqlite, Cookies, Bookmarks and similar files.',
        });
        return;
      }
      if (profiles.length === 1) await loadProfile(profiles[0]);
      else setChoices(profiles);
    },
    [loadProfile],
  );

  // Several profiles dropped or picked together are opened side by side, each as its own profile.
  const startImports = useCallback(
    async (items: ImportItem[]) => {
      setChoices(null);
      setNotice('');
      setLocalError(null);
      addingRef.current = false;
      const add = takeProfileMode();
      setFileMeta({
        name: `${items.length} profiles`,
        size: items.reduce(
          (sum, item) => sum + ('sources' in item ? item.sources.reduce((inner, source) => inner + source.file.size, 0) : item.size),
          0,
        ),
        browser: null,
      });
      await parseImports(items, { profile: add });
    },
    [parseImports],
  );

  const readPicked = useCallback(
    async (files: File[]) => {
      setNotice('Looking for browser files…');
      try {
        const entries: ProfileEntry[] = [];
        const renamed: File[] = [];
        const seen = new Map<string, number>();
        for (const file of files) {
          const header = new Uint8Array(await file.slice(0, 4).arrayBuffer());
          if (isZipHeader(header)) {
            entries.push(...(await entriesFromZip(file)));
            continue;
          }
          const [entry] = entriesFromFiles([file]);
          if (!entry) {
            if (isSqliteHeader(new Uint8Array(await file.slice(0, 16).arrayBuffer()))) renamed.push(file);
            continue;
          }
          // Two files with the same name (two History files) belong to two different profiles.
          const count = seen.get(entry.path) ?? 0;
          seen.set(entry.path, count + 1);
          entries.push(count && !entry.path.includes('/') ? { ...entry, path: `Selected files ${count + 1}/${entry.path}` } : entry);
        }
        const items: ImportItem[] = [...detectProfiles(entries), ...renamed];
        if (items.length === 0) {
          setNotice('');
          profileModeRef.current = false;
          setLocalError({
            title: 'No browser profile found',
            detail:
              'Choose the profile folder itself (Default, Profile 1, or the Firefox profile) or a zip of it. Backtrack looks for History, places.sqlite, Cookies, Bookmarks and similar files.',
          });
          return;
        }
        setNotice('');
        if (items.length > 1) await startImports(items);
        else if ('sources' in items[0]) await loadProfile(items[0]);
        else await readFile(items[0]);
      } catch {
        setNotice('');
        profileModeRef.current = false;
        setLocalError({ title: 'That zip could not be read', detail: 'Choose a zip of the profile folder, or the folder itself.' });
      }
    },
    [loadProfile, readFile, startImports],
  );

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const folder = droppedFolder.current;
      droppedFolder.current = false;
      if (acceptedFiles.length === 0) {
        setNotice('');
        setLocalError(
          folder
            ? {
                title: 'No browser profile found',
                detail:
                  'That folder has no History, places.sqlite, Cookies, Bookmarks or similar files. Drop the profile folder itself.',
              }
            : { title: 'No file selected', detail: 'Choose a History, places.sqlite, or History.db file.' },
        );
        return;
      }
      if (!folder && acceptedFiles.length === 1) {
        const [file] = acceptedFiles;
        const header = new Uint8Array(await file.slice(0, 4).arrayBuffer());
        if (!isZipHeader(header)) {
          await readFile(file);
          return;
        }
      }
      if (folder) await readProfile(entriesFromFiles(acceptedFiles));
      else await readPicked(acceptedFiles);
    },
    [readFile, readProfile, readPicked],
  );

  // Only the drop event carries folder entries, and they must be read before anything awaits.
  const getFilesFromEvent = useCallback(async (event: unknown) => {
    const evt = event as Event & { dataTransfer?: DataTransfer | null; target?: EventTarget | null };
    if (evt.type === 'drop' && evt.dataTransfer) {
      const dropped = await filesFromDrop(evt.dataTransfer);
      droppedFolder.current = dropped.folder;
      return dropped.files;
    }
    if (evt.type === 'change') return Array.from((evt.target as HTMLInputElement).files ?? []);
    return [];
  }, []);

  const pickFolder = useCallback(async (add: boolean) => {
    setNotice('');
    setLocalError(null);
    let entries: ProfileEntry[];
    try {
      if (canPickDirectory()) entries = await pickDirectory();
      else {
        const files = await pickWithInput();
        if (files.length === 0) return;
        entries = entriesFromFileList(files);
      }
    } catch (error) {
      if (isPickAborted(error)) return;
      setLocalError({
        title: 'That folder could not be opened',
        detail:
          'Browsers block their own live profile folder. Close the browser, copy the profile folder to your Desktop, then choose the copy.',
      });
      return;
    }
    profileModeRef.current = add;
    await readProfile(entries);
  }, [readProfile]);
  const chooseFolder = useCallback(() => pickFolder(false), [pickFolder]);


  const onAddProfiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;
    profileModeRef.current = true;
    await readPicked(files);
  };

  const addProfileFolder = () => void pickFolder(true);

  const onAddFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files ?? [];
    event.target.value = '';
    if (file) await readFile(file, { append: true });
  };

  // Once saved, the stored summary is the live one: it changes when a profile is renamed or removed.
  const storedShown = (savedSummary?.total ?? 0) > 0 && (summaryStored || !summary);
  const displaySummary = storedShown
    ? savedSummary
    : (summary?.total ?? 0) > 0
      ? summary
      : null;
  const showingFile = !parsing && Boolean(displaySummary);
  const { status, locked } = getUploadStatus({
    parsing,
    showingFile,
    summary,
    summaryStored,
    save,
    hasData,
    isLoading,
    savedSummary,
  });
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    getFilesFromEvent,
    multiple: true,
    disabled: locked,
    noClick: false,
  });

  const chooseAnother = () => {
    setLocalError(null);
    if (addingRef.current) addInputRef.current?.click();
    else open();
  };

  const loadSample = async (sample: SampleChoice) => {
    setNotice('');
    setLocalError(null);
    try {
      if (sample.profile) {
        await loadProfile(await loadSampleProfile());
        return;
      }
      const response = await fetch(`/samples/${sample.file}`);
      if (!response.ok) throw new Error('Sample unavailable');
      const blob = await response.blob();
      await readFile(new File([blob], sample.file, { type: 'application/vnd.sqlite3' }));
    } catch {
      setLocalError({
        title: 'The sample could not be loaded',
        detail: 'Choose a history file instead.',
      });
    }
  };

  const handleWiped = () => {
    reset();
    setFileMeta(null);
    setLocalError(null);
    setNoticeFading(false);
    lastQuip.current = pickQuip(lastQuip.current);
    setNotice(lastQuip.current);
  };

  const handleCancelSave = async () => {
    await cancelSave();
    handleWiped();
    setNotice('Save cancelled.');
  };

  const browserLabel = showingFile
    ? displaySummary?.browser || fileMeta?.browser || 'Browser history'
    : fileMeta?.browser;

  const manyProfiles = liveProfiles(displaySummary?.profiles).length > 1;
  const saving = status === 'saving';
  const showSaved = status === 'saved';
  const hideIntro = status !== 'idle' || showingFile || hasData;

  useEffect(() => {
    if (!showSaved || !succeeded) return;
    if (window.matchMedia('(pointer: fine)').matches) {
      viewRef.current?.focus();
    }
  }, [showSaved, succeeded]);
  const dropzoneHeight = showingFile
    ? 'min-h-[220px] px-3 py-6 sm:px-5'
    : 'h-[200px] sm:h-[250px] md:h-[300px]';

  return (
    <div className="flex w-full max-w-[340px] flex-col items-center gap-4 sm:max-w-[400px] md:max-w-[720px]">
      <m.div
        {...getRootProps({ 'aria-label': 'Upload browser history file or profile folder' })}
        data-drag-active={isDragActive ? 'true' : 'false'}
        animate={{ scale: isDragActive ? 1.015 : 1, y: isDragActive ? -2 : 0 }}
        transition={{ type: 'spring', duration: 0.2, bounce: 0.16 }}
        className={cn(
          'flex w-full items-center justify-center rounded-lg border-2 border-dashed transition-colors duration-200 focus-within:border-gray-300 aria-disabled:cursor-default aria-disabled:hover:border-dashed aria-disabled:hover:bg-transparent md:w-[500px]',
          locked ? 'cursor-default' : 'cursor-pointer',
          dropzoneHeight,
          showingFile ? 'border-white/15' : 'border-gray-500',
          (failed || empty) && 'border-red-400/70',
          !locked && showingFile && 'hover:border-white/30',
          !locked && !showingFile && 'hover:border-blue-500 hover:bg-gray-900',
          isDragActive &&
            'border-white bg-white/[0.04] shadow-[0_0_0_1px_rgba(255,255,255,0.35),0_10px_28px_rgba(0,0,0,0.35)]',
        )}
        aria-disabled={locked || undefined}
      >
        <input {...getInputProps({ 'aria-label': 'Upload browser history file or profile folder' })} />
        <m.div
          key={parsing ? 'parsing' : showingFile ? 'ready' : 'idle'}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="flex w-full flex-col items-center gap-2 px-4 text-center"
        >
          {showingFile && displaySummary ? (
            <FileSummary
              summary={displaySummary}
              browserLabel={browserLabel}
              canReplace={!locked}
            />
          ) : parsing ? (
            <div className="w-full max-w-sm">
              <p className="truncate text-sm text-gray-200" translate="no">{restore?.name ?? fileMeta?.name}</p>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(shownPercent)}
                aria-valuetext={stageLabel(shownProgress?.stage ?? '')}
                className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-gray-700"
              >
                <div
                  className="h-full w-full origin-left bg-gray-200 motion-safe:transition-transform motion-safe:duration-300"
                  style={{ transform: `scaleX(${Math.max(shownPercent, 2) / 100})` }}
                />
              </div>
              <p className="mt-2 truncate text-sm text-gray-400">
                {shownProgress && 'file' in shownProgress && shownProgress.file
                  ? `Reading ${shownProgress.file}…`
                  : stageLabel(shownProgress?.stage ?? '')}
              </p>
            </div>
          ) : failed || empty ? (
            <>
              <FileWarning className="size-10 text-red-300" aria-hidden="true" />
              <p className="text-sm text-gray-300">Drop another file to try again</p>
            </>
          ) : (
            <>
              <Upload className="size-10 text-gray-300" aria-hidden="true" />
              <p className="text-sm text-gray-400">
                {isDragActive ? 'Release to read this' : 'Drop a history file or profile folder'}
                <span className="mt-1 block text-xs text-gray-500">Zips and exported sessions work too</span>
              </p>
            </>
          )}
        </m.div>
      </m.div>

      <div
        className={cn(
          'flex w-full flex-wrap items-start justify-center gap-x-1 gap-y-2 text-sm md:flex-nowrap',
          (saving || showSaved) && 'min-h-[7rem] sm:min-h-11',
        )}
      >
        {!hideIntro && (
          <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-2 md:flex-nowrap">
            <GettingStartedLink appearance="soft" />
            <button
              type="button"
              onClick={chooseFolder}
              className="group inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-gray-400 hover:bg-white/[0.06] hover:text-gray-200 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none motion-safe:transition-colors motion-safe:active:scale-[0.98] [@media(pointer:coarse)]:hidden"
            >
              <FolderSearch className="size-4" aria-hidden="true" />
              Choose folder
            </button>
            <SampleMenu onChoose={loadSample} />
          </div>
        )}
        {saving && (
          <TrackProgress label="Saving history…" saved={save.saved} total={save.total}>
            <button
              type="button"
              onClick={handleCancelSave}
              className="inline-flex h-7 items-center rounded px-2 text-xs text-gray-300 hover:bg-white/[0.06] hover:text-gray-100 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none"
            >
              Cancel
            </button>
          </TrackProgress>
        )}
        {showSaved && (
          <div className="grid w-full max-w-sm grid-cols-2 gap-2 sm:flex sm:max-w-none sm:flex-col sm:items-center">
            <div className="contents sm:flex sm:items-center sm:gap-1">
              {!manyProfiles && (
                <Button
                  variant="outline"
                  onClick={() => addInputRef.current?.click()}
                  className="h-11 border-white/20 bg-transparent text-gray-100 hover:bg-white/[0.06] sm:h-9 sm:border-transparent! sm:bg-transparent! sm:text-xs sm:text-gray-400 sm:shadow-none sm:hover:text-gray-100"
                >
                  <FilePlus2 className="size-4" aria-hidden="true" />
                  Add another file
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => addProfileInputRef.current?.click()}
                className="h-11 border-white/20 bg-transparent text-gray-100 hover:bg-white/[0.06] sm:h-9 sm:border-transparent! sm:bg-transparent! sm:text-xs sm:text-gray-400 sm:shadow-none sm:hover:text-gray-100"
              >
                <UserRoundPlus className="size-4" aria-hidden="true" />
                Add another profile
              </Button>
              <Button
                variant="outline"
                onClick={addProfileFolder}
                className="hidden h-9 border-transparent bg-transparent text-xs text-gray-400 shadow-none hover:bg-white/[0.06] hover:text-gray-100 sm:inline-flex [@media(pointer:coarse)]:hidden"
              >
                <FolderSearch className="size-4" aria-hidden="true" />
                Add profile folder
              </Button>
              <WipeDataButton onWiped={handleWiped} className="h-11 justify-center sm:h-9 sm:text-xs" />
            </div>
            {succeeded ? (
              <Button asChild className="col-span-2 h-11 order-first sm:col-auto">
                <Link ref={viewRef} href="/viewer">
                  <ArrowRight className="size-4" aria-hidden="true" />
                  View history
                </Link>
              </Button>
            ) : (
              <Button variant="secondary" asChild className="col-span-2 h-11 order-first sm:col-auto">
                <Link href="/viewer">
                  <ArrowRight className="size-4" aria-hidden="true" />
                  View saved history
                </Link>
              </Button>
            )}
          </div>
        )}
        {showSaved && (
          <input
            ref={addProfileInputRef}
            type="file"
            multiple
            hidden
            aria-label="Add another browser profile"
            onChange={onAddProfiles}
          />
        )}
        {showSaved && (
          <input
            ref={addInputRef}
            type="file"
            hidden
            aria-label="Add another browser file"
            onChange={onAddFile}
          />
        )}
      </div>

      {(status === 'save-failed' || status === 'unfinished') && !parsing && (
        <div className="flex w-full flex-col items-center gap-3">
          <p className="max-w-sm text-center text-sm text-gray-300">
            {status === 'save-failed'
              ? 'This history didn’t finish saving. Start over and try the file again.'
              : 'Saving didn’t finish. Start over and try the file again.'}
          </p>
          <WipeDataButton onWiped={handleWiped} className="h-11 md:h-11" />
        </div>
      )}

      {choices && !parsing && (
        <ProfileChooser
          profiles={choices}
          onChoose={loadProfile}
          onChooseAll={() => void startImports(choices)}
          onCancel={() => {
            profileModeRef.current = false;
            setChoices(null);
          }}
        />
      )}

      <InvestigationDialogs />

      <div aria-live="polite" className="min-h-6 text-center">
        {notice && (
          <p
            className={`text-sm text-gray-400 motion-safe:transition-opacity motion-safe:duration-700 ${noticeFading ? 'motion-safe:opacity-0' : ''}`}
          >
            {notice}
          </p>
        )}

        {fileMeta && (empty || failed) && (
          <p className="truncate text-sm text-gray-200" title={fileMeta.name}>
            <span translate="no">{fileMeta.name}</span>
            <span className="text-gray-500">
              {' '}
              {formatFileSize(fileMeta.size)}
              {fileMeta.browser ? `, ${fileMeta.browser}` : ''}
            </span>
          </p>
        )}

        {empty && (
          <div className="mt-2 space-y-3">
            <p className="text-sm text-gray-300">This file has no history rows.</p>
            <Button variant="secondary" onClick={chooseAnother} className="h-11">
              <FolderOpen className="size-4" aria-hidden="true" />
              Choose another file
            </Button>
          </div>
        )}

        {failed && (
          <div className="mt-2 space-y-3">
            <p className="text-sm text-gray-200">
              {localError?.title || 'This file could not be read'}
            </p>
            <p className="text-sm text-gray-300">
              {localError?.detail ||
                error?.message ||
                'Choose a History, places.sqlite, or History.db file.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="secondary" onClick={chooseAnother} className="h-11">
                <FolderOpen className="size-4" aria-hidden="true" />
                Choose another file
              </Button>
              <Button variant="ghost" onClick={chooseFolder} className="h-11 text-gray-300 [@media(pointer:coarse)]:hidden">
                <FolderSearch className="size-4" aria-hidden="true" />
                Choose folder
              </Button>
            </div>
          </div>
        )}
      </div>

      {!hideIntro && !parsing && <RecentSessions onOpen={openRecent} />}
    </div>
  );
});

export default FileUpload;
