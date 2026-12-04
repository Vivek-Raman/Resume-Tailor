import { MarkdownDocumentEditor } from "@/components/dashboard/MarkdownDocumentEditor";
import { DEFAULT_AGENT_INSTRUCTIONS } from "@/lib/ai/default-instructions";
import { queryKeys } from "@/lib/query-keys";
const PATH = "content/prompt.md";
const QUERY_KEY = queryKeys.instructions(PATH);
export function InstructionsView() {
  return <MarkdownDocumentEditor title="Instructions" description="Set the assistant's tone, resume structure, and tailoring rules. These apply to every conversation." path={PATH} queryKey={QUERY_KEY} initialContent={DEFAULT_AGENT_INSTRUCTIONS} placeholder="Describe how the assistant should write and tailor your resumes." />;
}
