import { Search, Settings } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";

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
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [nextPageIndex, setNextPageIndex] = useState(1);
  const [resumesLoading, setResumesLoading] = useState(true);
  const [loadMoreLoading, setLoadMoreLoading] = useState(false);
  const [resumeSearchInput, setResumeSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const resumeSearchRef = useRef(debouncedSearch);
  resumeSearchRef.current = debouncedSearch;
  const initDoneRef = useRef(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(resumeSearchInput);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [resumeSearchInput]);

  useEffect(() => {
    let cancelled = false;
    (async function load() {
      if (!initDoneRef.current) {
        await initDirectoriesInDocs();
        await ResumeRepository.init();
        initDoneRef.current = true;
      }
      setResumesLoading(true);
      const { items, hasMore: more } = await ResumeRepository.fetchLatest({
        page: 0,
        size: RESUME_PAGE_SIZE,
        search: debouncedSearch,
      });
      if (!cancelled) {
        setResumes(items);
        setHasMore(more);
        setNextPageIndex(1);
        setResumesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch]);

  async function handleLoadMore() {
    if (loadMoreLoading || !hasMore) return;
    const searchSnapshot = resumeSearchRef.current;
    setLoadMoreLoading(true);
    try {
      const { items, hasMore: more } = await ResumeRepository.fetchLatest({
        page: nextPageIndex,
        size: RESUME_PAGE_SIZE,
        search: searchSnapshot,
      });
      if (resumeSearchRef.current !== searchSnapshot) return;
      setResumes((prev) => [...prev, ...items]);
      setHasMore(more);
      setNextPageIndex((p) => p + 1);
    } finally {
      setLoadMoreLoading(false);
    }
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
                {hasMore ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    disabled={loadMoreLoading}
                    onClick={handleLoadMore}
                  >
                    {loadMoreLoading ? "Loading…" : "Load more"}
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
