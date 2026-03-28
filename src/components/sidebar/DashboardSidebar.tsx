import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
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
import { initDirectoriesInDocs } from "@/lib/fs";
import { queryKeys } from "@/lib/query-keys";
import { ResumeRepository, type Resume } from "@/lib/db/resume";

const RESUME_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

function formatResumeDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export function DashboardSidebar() {
  const { setCurrentView } = useDashboard();
  const [resumeSearchInput, setResumeSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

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

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader className="flex min-w-0 w-full flex-row items-center gap-2">
        <SidebarTrigger />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
          Resume Tailor
        </span>
        <Button variant="ghost" size="icon" className="shrink-0" asChild>
          <Link to="/settings" aria-label="Settings">
            <Settings />
          </Link>
        </Button>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Actions</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  type="button"
                  onClick={() => setCurrentView("tailor")}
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
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup className="min-h-0 flex-1">
          <SidebarGroupLabel>Latest resumes</SidebarGroupLabel>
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
                      <SidebarMenuButton
                        type="button"
                        className="justify-between gap-2"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          Resume #{r.id}
                        </span>
                        <span className="min-w-0 shrink truncate text-right text-xs text-muted-foreground tabular-nums">
                          {formatResumeDate(r.created_at)}
                        </span>
                      </SidebarMenuButton>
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
    </Sidebar>
  );
}
