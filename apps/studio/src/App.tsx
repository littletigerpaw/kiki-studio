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
/**
 * Asks the studio's local build service (apps/studio/desktop-export.ts) to build a Mac app,
 * then downloads the .dmg. Only available while running `pnpm dev` on your own computer.
 */
async function exportApp(doc: DesignDocument) {
  const headers = { "X-BStudio": "1" };
  const response = await fetch("/api/export/desktop", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(doc),
  });
  const result = (await response.json()) as { ok: boolean; file?: string; error?: string };
  if (!result.ok || !result.file) throw new Error(result.error ?? "Unknown error");

  const file = await fetch(`/api/export/desktop/file?name=${encodeURIComponent(result.file)}`, { headers });
  if (!file.ok) throw new Error("The app was built but could not be downloaded.");
  const url = URL.createObjectURL(await file.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = result.file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const saved = loadSaved();

export function App() {
  return (
    <BStudioEditor
      initialDocument={saved ?? sampleDocument}
      openTemplatesOnStart={!saved} // first visit: show the template gallery
      onChange={save}
      onExportApp={import.meta.env.DEV ? exportApp : undefined}
    />
  );
}
