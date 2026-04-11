import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Search, Settings } from "lucide-react";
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
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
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
import { useTickingNow } from "@/hooks/use-ticking-now";

const RESUME_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export function DashboardSidebar() {
  const nowMs = useTickingNow();
  const queryClient = useQueryClient();
  const {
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
        setSelectedResume(null);
      }
      setDeleteTarget(null);
    },
  });

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(resumeSearchInput);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [resumeSearchInput]);

  const { isSuccess: dbReady } = useQuery({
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
      <SidebarHeader className="flex min-w-0 w-full flex-row items-center gap-2">
        <SidebarTrigger />
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="editorial-title min-w-0 flex-1 truncate text-sm leading-tight">
            Resume Tailor
          </span>
          <span
            className="shrink-0 rounded border border-border bg-muted/60 px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground"
            title="Development build"
          >
            {import.meta.env.DEV ? "dev" : "beta"}
          </span>
        </div>
        <Button variant="ghost" size="icon" className="shrink-0" asChild>
          <Link to="/settings" aria-label="Settings">
            <Settings />
          </Link>
        </Button>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="tracking-wide">
            Actions
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  type="button"
                  onClick={startNewTailorSession}
                >
                  Create resume for a job
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  type="button"
                  onClick={() => setCurrentView("persona")}
                >
                  <span className="min-w-0 truncate">Update persona</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  type="button"
                  onClick={() => setCurrentView("instructions")}
                >
                  <span className="min-w-0 truncate">Update instructions</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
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
            {resumesLoading ? (
              <p className="px-2 text-xs text-muted-foreground">Loading…</p>
            ) : resumes.length === 0 ? (
              <p className="px-2 text-xs text-muted-foreground">
                {debouncedSearch.trim()
                  ? "No matching resumes."
                  : "No resumes yet."}
              </p>
            ) : (
              <>
                <SidebarMenu>
                  {resumes.map((r) => (
                    <SidebarMenuItem key={r.id}>
                      <ContextMenu>
                        <ContextMenuTrigger asChild>
                          <SidebarMenuButton
                            type="button"
                            isActive={selectedResume?.id === r.id}
                            className="justify-between gap-2"
                            onClick={() => {
                              setSelectedResume(r);
                              setCurrentView("tailor");
                            }}
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {`${r.id} - ${r.company_name?.trim() || "—"}`}
                            </span>
                            <span className="min-w-0 shrink truncate text-right text-xs text-muted-foreground tabular-nums">
                              {formatRelativeToNow(r.created_at, nowMs)}
                            </span>
                          </SidebarMenuButton>
                        </ContextMenuTrigger>
                        <ContextMenuContent>
                          <ContextMenuItem
                            variant="destructive"
                            onSelect={() => setDeleteTarget(r)}
                          >
                            Delete chat
                          </ContextMenuItem>
                        </ContextMenuContent>
                      </ContextMenu>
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
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent showCloseButton>
          <DialogHeader>
            <DialogTitle>Delete chat?</DialogTitle>
            <DialogDescription>
              This permanently deletes this resume and its chat. You cannot undo
              this action.
            </DialogDescription>
          </DialogHeader>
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
              {deleteResume.isPending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sidebar>
  );
}
