import { BStudioEditor } from "@bstudio/editor";
import { parseDocument, sampleDocument, type DesignDocument } from "@bstudio/schema";

const STORAGE_KEY = "bstudio:project";

/** Loads the last project from this browser (null if there isn't one). */
function loadSaved(): DesignDocument | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const result = parseDocument(JSON.parse(raw));
      if (result.success) return result.data;
    }
  } catch {
    // storage blocked or corrupted: just start fresh
  }
  return null;
}

function save(doc: DesignDocument) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
  } catch {
    // ignore (e.g. private browsing)
  }
}

/**
 * The studio app is just a thin host around <BStudioEditor/>.
 * Your future projects can embed the editor exactly the same way,
 * saving to their own database instead of localStorage.
 */
const saved = loadSaved();

export function App() {
  // First visit: show the sample design with the template gallery open
  return <BStudioEditor initialDocument={saved ?? sampleDocument} openTemplatesOnStart={!saved} onChange={save} />;
}
