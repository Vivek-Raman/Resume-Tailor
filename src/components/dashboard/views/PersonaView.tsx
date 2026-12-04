import { MarkdownDocumentEditor } from "@/components/dashboard/MarkdownDocumentEditor";
import { queryKeys } from "@/lib/query-keys";
const PATH = "content/persona.md";
const QUERY_KEY = queryKeys.persona(PATH);
export function PersonaView() {
  return <MarkdownDocumentEditor title="Persona" description="Your experience, education, projects, and skills. The assistant uses this background for every resume." path={PATH} queryKey={QUERY_KEY} placeholder="Add your background here. Include roles, accomplishments, measurable results, education, projects, and skills you want to draw on." />;
}
