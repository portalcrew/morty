import { ArrowLeft, Check, ChevronRight, Folder, FolderOpen, LoaderCircle, X } from "lucide-react";
import { Tooltip } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { dataTestId } from "@/data-testid";
import { cn } from "@/lib/utils";
import type { DraftControlsStore } from "@/view-models/chat/draft-controls-store";
import type { RecentDirectory } from "@/view-models/chat/recent-directories";
import { Button } from "../ui/cloud-button.tsx";
import { dialogSectionTitleClassName, SheetDialog } from "../ui/dialog.tsx";
import { inputClassName } from "../ui/input.tsx";
import { MortyTooltipContent } from "../ui/morty-tooltip-content.tsx";
import { MortyTooltipTrigger } from "../ui/morty-tooltip-trigger.tsx";
import {
    overlayMenuSeparatorClassName,
    overlaySurfacePanelClassName,
    overlaySurfaceRadiusClassName,
    overlayTriggerOffsetPx,
} from "../ui/overlay-surface.ts";
import { Popover } from "../ui/popover.tsx";
import { ScrollEdgeFade } from "../utils/scroll-edge-fade.tsx";
import { StartClippedLabel } from "../utils/start-clipped-label.tsx";

const workingDirectoryLabelClassName =
    "inline-flex min-h-9 min-w-0 max-w-[200px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent px-2 py-1.5 text-[13px] font-normal text-morty-text-3 outline-none";

function parentFolderName(directoryLabel: string, parentDirectory: string): string {
    if (/^~\/[^/]+$/.test(directoryLabel)) {
        return "~";
    }
    return parentDirectory.split(/[\\/]/).filter(Boolean).at(-1) ?? parentDirectory;
}

function RecentDirectoryButton({
    directoryLabel,
    forgettable,
    onSelect,
    selected,
}: {
    readonly directoryLabel: string;
    readonly forgettable: boolean;
    readonly onSelect: () => void;
    readonly selected: boolean;
}) {
    const labelRef = useRef<HTMLSpanElement>(null);
    const [isTruncated, setIsTruncated] = useState(false);

    useEffect(() => {
        const label = labelRef.current;
        if (label === null) {
            return;
        }
        const measure = () =>
            setIsTruncated(label.textContent === directoryLabel && label.scrollWidth > label.clientWidth);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(label);
        return () => observer.disconnect();
    }, [directoryLabel]);

    return (
        <Tooltip.Root>
            <Tooltip.Trigger asChild>
                <button
                    className={cn(
                        "flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md px-3 text-left outline-none keyboard-focus:focus-visible:ring-[3px] keyboard-focus:focus-visible:ring-ring/60",
                        selected && forgettable && "pr-7",
                    )}
                    data-testid={dataTestId.recentWorkingDirectory}
                    onClick={onSelect}
                    role="menuitem"
                    type="button"
                >
                    <Folder aria-hidden="true" className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate" ref={labelRef}>
                        {directoryLabel}
                    </span>
                </button>
            </Tooltip.Trigger>
            {isTruncated && (
                <Tooltip.Portal>
                    <MortyTooltipContent
                        className="max-w-80 break-all px-3 py-2 leading-5"
                        collisionPadding={8}
                        side="right"
                        sideOffset={8}
                    >
                        {directoryLabel}
                        <Tooltip.Arrow className="fill-foreground" />
                    </MortyTooltipContent>
                </Tooltip.Portal>
            )}
        </Tooltip.Root>
    );
}

export function WorkingDirectorySkeleton({ className }: { readonly className?: string }) {
    return (
        <div
            aria-label="Loading working directory"
            className={cn("flex h-9 w-40 max-w-[200px] shrink-0 items-center", className)}
            role="status"
        >
            <span className="sr-only">Loading working directory</span>
            <div
                aria-hidden="true"
                className="h-4 w-full animate-pulse rounded-full bg-muted motion-reduce:animate-none"
            />
        </div>
    );
}

export function ReadonlyWorkingDirectory({
    className,
    clip = "start",
    directoryLabel,
}: {
    readonly className?: string;
    readonly clip?: "start" | "end";
    readonly directoryLabel: string;
}) {
    return (
        <Tooltip.Provider delayDuration={150}>
            <Tooltip.Root>
                <MortyTooltipTrigger asChild>
                    <span
                        className={cn(workingDirectoryLabelClassName, className)}
                        data-testid={dataTestId.workingDirectory}
                        title={directoryLabel}
                    >
                        <FolderOpen aria-hidden="true" className="shrink-0 text-morty-text-3/60 size-3" />
                        <StartClippedLabel clip={clip} value={directoryLabel} />
                    </span>
                </MortyTooltipTrigger>
                <Tooltip.Portal>
                    <MortyTooltipContent
                        className="max-w-80 break-all px-3 py-2 leading-5"
                        side="bottom"
                        sideOffset={8}
                    >
                        {directoryLabel}
                        <Tooltip.Arrow className="fill-foreground" />
                    </MortyTooltipContent>
                </Tooltip.Portal>
            </Tooltip.Root>
        </Tooltip.Provider>
    );
}

export function CwdSelector({
    disabled,
    recentLocations,
    signal,
    viewModel,
}: {
    readonly disabled: boolean;
    readonly recentLocations: readonly RecentDirectory[];
    readonly signal: AbortSignal;
    readonly viewModel: DraftControlsStore;
}) {
    const [menuOpen, setMenuOpen] = useState(false);
    const settings = viewModel.settings;
    if (settings.kind !== "ready") {
        return null;
    }
    const browser = viewModel.cwdBrowser;
    const workingDirectory = settings.cwd.directoryLabel;
    const directory = browser.kind === "closed" ? null : browser.directory;
    const parentName =
        directory !== null && directory.parentDirectory.length > 0
            ? parentFolderName(directory.directoryLabel, directory.parentDirectory)
            : null;
    const directoryNavigationDisabled = browser.kind === "previewing";
    const directoryPending = browser.kind === "loading" || browser.kind === "previewing";
    return (
        <>
            <Popover.Root
                onOpenChange={(open) => {
                    if (open) {
                        viewModel.refreshRecentCwds();
                    }
                    setMenuOpen(open);
                }}
                open={menuOpen}
            >
                <Tooltip.Provider delayDuration={150}>
                    <Tooltip.Root>
                        <MortyTooltipTrigger asChild>
                            <Popover.Trigger asChild>
                                <Button
                                    aria-label={`Working directory: ${workingDirectory}`}
                                    className="min-w-0 max-w-[200px] bg-morty-fill-opacity-2 px-3.5 hover:bg-morty-fill-opacity-3! data-[state=open]:bg-morty-fill-opacity-3 data-[state=open]:text-foreground"
                                    data-testid={dataTestId.workingDirectory}
                                    disabled={disabled}
                                    variant="ghost"
                                >
                                    <Folder aria-hidden="true" className="size-3.5 shrink-0" />
                                    <StartClippedLabel clip="end" value={workingDirectory} />
                                </Button>
                            </Popover.Trigger>
                        </MortyTooltipTrigger>
                        <Tooltip.Portal>
                            <MortyTooltipContent
                                className="max-w-80 break-all px-3 py-2 leading-5"
                                side="top"
                                sideOffset={8}
                            >
                                {workingDirectory}
                                <Tooltip.Arrow className="fill-foreground" />
                            </MortyTooltipContent>
                        </Tooltip.Portal>
                    </Tooltip.Root>
                </Tooltip.Provider>
                <Popover.Portal>
                    <Popover.Content
                        align="center"
                        aria-label="Working directory menu"
                        className={cn(
                            "z-50 flex max-h-[min(70dvh,520px)] w-[min(calc(100vw-1.5rem),320px)] animate-cloud-enter flex-col overflow-hidden p-1.5 text-sm text-foreground outline-none motion-reduce:animate-none",
                            overlaySurfacePanelClassName,
                            overlaySurfaceRadiusClassName,
                        )}
                        role="menu"
                        side="top"
                        sideOffset={overlayTriggerOffsetPx}
                    >
                        <Tooltip.Provider delayDuration={150}>
                            <ScrollEdgeFade
                                className="max-h-80"
                                edgeStroke={{ className: "border-white/80", placement: "inside" }}
                                revealSurface
                                viewportClassName="[&>div]:!block [&>div]:!w-full"
                            >
                                {recentLocations.map((recent) => {
                                    const selected = recent.directory === settings.cwd.directory;
                                    const forgettable = recent.source === "chosen";
                                    return (
                                        <div
                                            className="group/recent relative flex h-9 items-center rounded-md hover:bg-accent focus-within:bg-accent"
                                            key={recent.directory}
                                        >
                                            <RecentDirectoryButton
                                                directoryLabel={recent.directoryLabel}
                                                forgettable={forgettable}
                                                onSelect={() => {
                                                    setMenuOpen(false);
                                                    void viewModel.selectRecentCwd(recent, signal);
                                                }}
                                                selected={selected}
                                            />
                                            {selected ? (
                                                <Check
                                                    aria-hidden="true"
                                                    className={cn(
                                                        "pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2 text-copy-secondary",
                                                        forgettable &&
                                                            "group-hover/recent:-translate-x-7 group-focus-within/recent:-translate-x-7",
                                                    )}
                                                />
                                            ) : null}
                                            {forgettable && (
                                                <Tooltip.Root>
                                                    <MortyTooltipTrigger asChild>
                                                        <button
                                                            aria-label={`Forget recent working directory ${recent.directoryLabel}`}
                                                            className="absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-copy-secondary opacity-0 outline-none transition-[color,opacity] duration-150 hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:text-foreground keyboard-focus:focus-visible:ring-[3px] keyboard-focus:focus-visible:ring-ring/60 group-hover/recent:opacity-100 group-focus-within/recent:opacity-100 motion-reduce:transition-none"
                                                            data-testid={dataTestId.forgetRecentWorkingDirectory}
                                                            onClick={(event) => {
                                                                event.stopPropagation();
                                                                viewModel.forgetRecentCwd(recent.directory);
                                                            }}
                                                            type="button"
                                                        >
                                                            <X aria-hidden="true" className="size-4" />
                                                        </button>
                                                    </MortyTooltipTrigger>
                                                    <Tooltip.Portal>
                                                        <MortyTooltipContent
                                                            side="top"
                                                            sideOffset={overlayTriggerOffsetPx}
                                                        >
                                                            Forget recent location
                                                            <Tooltip.Arrow className="fill-foreground" />
                                                        </MortyTooltipContent>
                                                    </Tooltip.Portal>
                                                </Tooltip.Root>
                                            )}
                                        </div>
                                    );
                                })}
                            </ScrollEdgeFade>
                            <hr className={cn("-mx-1.5 my-1.5 border-0", overlayMenuSeparatorClassName)} />
                            <button
                                className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-full px-3 text-left outline-none hover:bg-accent keyboard-focus:focus-visible:ring-[3px] keyboard-focus:focus-visible:ring-ring/60"
                                data-testid={dataTestId.changeWorkingDirectory}
                                onClick={() => {
                                    setMenuOpen(false);
                                    viewModel.openCwd();
                                }}
                                role="menuitem"
                                type="button"
                            >
                                <FolderOpen aria-hidden="true" className="size-4" />
                                Change to a new location
                            </button>
                        </Tooltip.Provider>
                    </Popover.Content>
                </Popover.Portal>
            </Popover.Root>
            {browser.kind !== "closed" && (
                <SheetDialog
                    contentOwnsScroll
                    description="Browse folders on your local computer or enter an absolute folder path."
                    desktopWidth="standard"
                    onClose={viewModel.closeCwd}
                    onOpenAutoFocus={(event) => {
                        event.preventDefault();
                        if (event.currentTarget instanceof HTMLElement) {
                            event.currentTarget.focus();
                        }
                    }}
                    title="Choose working directory"
                >
                    {(title) => (
                        <div className="flex min-h-0 flex-col px-5 pb-4 max-sm:flex-1 max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:h-[min(72dvh,40rem)] sm:px-4">
                            {title}
                            <div className="flex min-h-0 flex-1 flex-col gap-3">
                                <label className="grid shrink-0 gap-1.5">
                                    <span className={dialogSectionTitleClassName}>Working directory path</span>
                                    <input
                                        aria-label="Working directory path"
                                        className={cn(inputClassName, "h-10 max-sm:[font-size:15px]")}
                                        data-testid={dataTestId.workingDirectoryPath}
                                        onChange={(event) => viewModel.setCwdPath(event.currentTarget.value, signal)}
                                        value={browser.path}
                                    />
                                </label>
                                <section
                                    aria-busy={directoryPending}
                                    aria-disabled={directoryNavigationDisabled}
                                    aria-label={
                                        directory === null ? undefined : `Folders in ${directory.directoryLabel}`
                                    }
                                    className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-white bg-card shadow-module"
                                    data-testid={dataTestId.workingDirectoryPreview}
                                >
                                    {browser.kind === "loading" ? (
                                        <p
                                            className="flex min-h-0 flex-1 items-center justify-center gap-2 text-muted-foreground"
                                            role="status"
                                        >
                                            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                                            Opening folder…
                                        </p>
                                    ) : (
                                        <>
                                            {browser.kind === "failed" && (
                                                <p
                                                    className="border-b border-border bg-destructive/5 px-3 py-2 text-xs text-destructive"
                                                    role="alert"
                                                >
                                                    {browser.message}
                                                </p>
                                            )}
                                            {directory !== null && (
                                                <>
                                                    <div className="flex shrink-0 items-center border-b border-border/40 px-1.5 py-1.5">
                                                        {parentName !== null && (
                                                            <Button
                                                                aria-label={`Go to parent folder ${parentName}`}
                                                                className="h-8 min-h-8 min-w-0 max-w-full rounded-full py-0 text-copy-secondary"
                                                                disabled={directoryNavigationDisabled}
                                                                onClick={() =>
                                                                    void viewModel.browseCwd(
                                                                        directory.parentDirectory,
                                                                        signal,
                                                                    )
                                                                }
                                                                variant="ghost"
                                                            >
                                                                <ArrowLeft aria-hidden="true" />
                                                                <span className="truncate">{parentName}</span>
                                                            </Button>
                                                        )}
                                                        {parentName === null && (
                                                            <span className="text-[13px] font-medium text-morty-text-3">
                                                                Folders
                                                            </span>
                                                        )}
                                                    </div>
                                                    <ScrollEdgeFade
                                                        scrollElement="ul"
                                                        aria-label={`Folders in ${directory.directoryLabel}`}
                                                        revealSurface
                                                        frameClassName={cn(
                                                            "min-h-0 flex-1",
                                                            directoryNavigationDisabled && "opacity-50",
                                                        )}
                                                        className="h-full p-1.5"
                                                    >
                                                        {directory.entries.map((entry) => (
                                                            <li key={entry.directory}>
                                                                <button
                                                                    aria-label={entry.name}
                                                                    className="flex h-10 w-full items-center gap-2 rounded-[14px] px-3 text-left hover:bg-accent disabled:cursor-not-allowed disabled:hover:bg-transparent"
                                                                    disabled={directoryNavigationDisabled}
                                                                    onClick={() =>
                                                                        void viewModel.browseCwd(
                                                                            entry.directory,
                                                                            signal,
                                                                        )
                                                                    }
                                                                    type="button"
                                                                >
                                                                    <Folder
                                                                        aria-hidden="true"
                                                                        className="size-4 text-morty-text-3"
                                                                    />
                                                                    <span className="min-w-0 flex-1 truncate text-14">
                                                                        {entry.name}
                                                                    </span>
                                                                    <ChevronRight
                                                                        aria-hidden="true"
                                                                        className="size-4 text-morty-text-3"
                                                                    />
                                                                </button>
                                                            </li>
                                                        ))}
                                                    </ScrollEdgeFade>
                                                </>
                                            )}
                                        </>
                                    )}
                                </section>
                                <footer className="mt-2 flex shrink-0 justify-end gap-2 pt-1">
                                    <Button onClick={viewModel.closeCwd} variant="ghost">
                                        Cancel
                                    </Button>
                                    <Button
                                        data-testid={dataTestId.saveWorkingDirectory}
                                        disabled={directoryPending}
                                        onClick={() => void viewModel.saveCwd(signal)}
                                    >
                                        Save
                                    </Button>
                                </footer>
                            </div>
                        </div>
                    )}
                </SheetDialog>
            )}
        </>
    );
}
