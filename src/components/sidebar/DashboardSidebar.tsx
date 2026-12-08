import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { FilePlus2, Home, Search, Settings, SlidersHorizontal, Trash2, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuAction,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useSidebar } from "@/components/ui/sidebar-context";
import { notifyErrorFromUnknown } from "@/lib/notify-error";
import { useDashboard } from "@/context/DashboardContext";
import { initDirectoriesInDocs } from "@/lib/os/fs";
import { queryKeys } from "@/lib/query-keys";
import { MessageRepository } from "@/lib/db/message";
import { ResumeRepository, type Resume } from "@/lib/db/resume";
import { formatRelativeToNow } from "@/lib/utils";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUpdates } from "@/context/UpdateContext";
import { useTickingNow } from "@/hooks/use-ticking-now";

const RESUME_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export function DashboardSidebar() {
  const nowMs = useTickingNow();
  const { state: update } = useUpdates();
  const { isMobile, setOpenMobile } = useSidebar();
  const closeNavigation = () => { if (isMobile) setOpenMobile(false); };
  const queryClient = useQueryClient();
  const {
    currentView,
    setCurrentView,
    selectedResume,
    setSelectedResume,
    startNewTailorSession,
  } = useDashboard();
  const [resumeSearchInput, setResumeSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Resume | null>(null);

  const deleteResume = useMutation({
    mutationFn: (id: number) => ResumeRepository.deleteById(id),
    onSuccess: (_, id) => {
      void queryClient.invalidateQueries({
        queryKey: ["resumes", "latest"],
      });
      if (selectedResume?.id === id) {
        if (currentView === "tailor") startNewTailorSession();
        else setSelectedResume(null);
      }
      setDeleteTarget(null);
    },
    onError: (error) => notifyErrorFromUnknown(error),
  });

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(resumeSearchInput);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [resumeSearchInput]);

  const { isSuccess: dbReady, isError: dbError, refetch: retryDb } = useQuery({
    queryKey: queryKeys.resumeDbInit(),
    queryFn: async () => {
      await initDirectoriesInDocs();
      await ResumeRepository.init();
      await MessageRepository.init();
      return true as const;
    },
    staleTime: Number.POSITIVE_INFINITY,
  });

  const {
    data,
    isError: resumesError,
    refetch: retryResumes,
    isPending,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.resumes.latest(debouncedSearch),
    enabled: dbReady,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      ResumeRepository.fetchLatest({
        page: pageParam as number,
        size: RESUME_PAGE_SIZE,
        search: debouncedSearch,
      }),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.hasMore ? lastPageParam + 1 : undefined,
  });

  const resumes = useMemo(
    () => data?.pages.flatMap((p) => p.items) ?? ([] as Resume[]),
    [data?.pages],
  );

  const resumesLoading = !dbReady || isPending;

  async function handleLoadMore() {
    if (isFetchingNextPage || !hasNextPage) return;
    await fetchNextPage();
  }

  function confirmDelete() {
    if (deleteTarget?.id == null) return;
    deleteResume.mutate(deleteTarget.id);
  }

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader className="flex min-w-0 w-full flex-row items-center gap-2 md:ps-10">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button type="button" className="editorial-title min-w-0 flex-1 truncate text-left text-base leading-tight" onClick={() => { setCurrentView(""); closeNavigation(); }}>Resume Tailor</button>
          <span
            className="shrink-0 rounded border border-border bg-muted/60 px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground"
            title="Development build"
          >
            {import.meta.env.DEV ? "dev" : "beta"}
          </span>
        </div>
        <SidebarTrigger className="md:hidden" aria-label="Close navigation" />
        <Button variant="ghost" size="icon" className="shrink-0" nativeButton={false} render={<Link to="/settings" aria-label="Settings" />}>
          <Settings />
        </Button>
      </SidebarHeader>
      <SidebarContent>
        {update.version && <Button variant="outline" className="mx-2" nativeButton={false} render={<Link to="/settings?tab=about" onClick={closeNavigation} />}>Update {update.version} available</Button>}
        <nav aria-label="Workspace navigation">
        <SidebarGroup>
          <SidebarGroupLabel className="tracking-wide">
            Actions
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton type="button" isActive={currentView === ""} aria-current={currentView === "" ? "page" : undefined} onClick={() => { setCurrentView(""); closeNavigation(); }}>
                  <Home aria-hidden /><span>Overview</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  type="button"
                  isActive={currentView === "tailor" && selectedResume === null}
                  onClick={() => { startNewTailorSession(); closeNavigation(); }}
                >
                  <FilePlus2 aria-hidden />Create a resume
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  type="button"
                  isActive={currentView === "persona"}
                  aria-current={currentView === "persona" ? "page" : undefined}
                  onClick={() => { setCurrentView("persona"); closeNavigation(); }}
                >
                  <UserRound aria-hidden /><span className="min-w-0 truncate">Persona</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  type="button"
                  isActive={currentView === "instructions"}
                  aria-current={currentView === "instructions" ? "page" : undefined}
                  onClick={() => { setCurrentView("instructions"); closeNavigation(); }}
                >
                  <SlidersHorizontal aria-hidden /><span className="min-w-0 truncate">Instructions</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        </nav>
        <SidebarSeparator />
        <SidebarGroup className="min-h-0 flex-1">
          <SidebarGroupLabel className="tracking-wide">
            Latest resumes
          </SidebarGroupLabel>
          <SidebarGroupContent className="min-w-0 space-y-2">
            <InputGroup className="min-w-0 bg-background">
              <InputGroupAddon align="inline-start">
                <Search aria-hidden />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                placeholder="Search resumes…"
                value={resumeSearchInput}
                onChange={(e) => setResumeSearchInput(e.target.value)}
                aria-label="Search resumes"
              />
            </InputGroup>
            {dbError || resumesError ? (
              <div role="alert" className="space-y-2 px-2 text-sm">
                <p>Could not load resumes.</p>
                <Button variant="outline" size="sm" onClick={() => void (dbError ? retryDb() : retryResumes())}>Try again</Button>
              </div>
            ) : resumesLoading ? (
              <p className="px-2 text-xs text-muted-foreground">Loading…</p>
            ) : resumes.length === 0 ? (
              <p className="px-2 text-xs text-muted-foreground">
                {debouncedSearch.trim()
                  ? "No matching resumes."
                  : "Your resumes will appear here after you start a chat."}
              </p>
            ) : (
              <>
                <SidebarMenu>
                  {resumes.map((r) => (
                    <SidebarMenuItem key={r.id}>
                      <ContextMenu>
                        <ContextMenuTrigger
                          render={
                            <SidebarMenuButton
                              type="button"
                              isActive={currentView === "tailor" && selectedResume?.id === r.id}
                              className="h-auto min-h-12 pr-8"
                              title={r.company_name?.trim() || "Untitled resume"}
                              onClick={() => {
                                setSelectedResume(r);
                                setCurrentView("tailor");
                                closeNavigation();
                              }}
                            >
                              <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                                <span className="w-full truncate">{r.company_name?.trim() || "Untitled resume"}</span>
                                <span className="text-xs font-normal text-muted-foreground">{formatRelativeToNow(r.created_at, nowMs)}</span>
                              </span>
                            </SidebarMenuButton>
                          }
                        />
                        <ContextMenuContent>
                          <ContextMenuItem
                            variant="destructive"
                            onClick={() => { deleteResume.reset(); setDeleteTarget(r); }}
                          >
                            Delete resume
                          </ContextMenuItem>
                        </ContextMenuContent>
                      </ContextMenu>
                      <SidebarMenuAction aria-label={`Delete resume for ${r.company_name?.trim() || "untitled company"}`} title="Delete resume" className="top-3 size-7" onClick={() => { deleteResume.reset(); setDeleteTarget(r); }}><Trash2 aria-hidden /></SidebarMenuAction>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
                {hasNextPage ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    disabled={isFetchingNextPage}
                    onClick={handleLoadMore}
                  >
                    {isFetchingNextPage ? "Loading…" : "Load more"}
                  </Button>
                ) : null}
              </>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleteResume.isPending) setDeleteTarget(null);
        }}
      >
        <DialogContent showCloseButton={!deleteResume.isPending}>
          <DialogHeader>
            <DialogTitle>Delete resume?</DialogTitle>
            <DialogDescription>
              This permanently deletes this resume and its chat. You cannot undo
              this action.
            </DialogDescription>
          </DialogHeader>
          {deleteResume.isError && <p role="alert" className="text-destructive text-sm">Could not delete this resume. Try again.</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteResume.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleteResume.isPending}
            >
              {deleteResume.isPending ? "Deleting…" : "Delete resume"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sidebar>
  );
}
