import { useEffect, useState, type MouseEvent } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { DesignRenderer } from "@bstudio/renderer";
import { parseDocument } from "@bstudio/schema";
import design from "@design";

const result = parseDocument(design);

const currentPath = () => window.location.hash.replace(/^#/, "") || "/";

export function App() {
  const [path, setPath] = useState(currentPath);

  // Page links in designs look like "#/about": follow them via the URL hash
  useEffect(() => {
    const onHash = () => {
      setPath(currentPath());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (!result.success) {
    return (
      <pre style={{ padding: 24, color: "#b91c1c", whiteSpace: "pre-wrap" }}>
        This app's design file is invalid:{"\n\n"}
        {result.error.issues.map((i) => `• ${i.path.join(".")}: ${i.message}`).join("\n")}
      </pre>
    );
  }

  const doc = result.data;
  const page = doc.pages.find((p) => p.path === path) ?? doc.pages[0]!;

  // Web links and email links open outside the app instead of replacing it
  const onClick = (e: MouseEvent) => {
    const href = (e.target as HTMLElement).closest("a")?.getAttribute("href");
    if (!href || href.startsWith("#")) return;
    e.preventDefault();
    if (/^(https?:|mailto:|tel:)/i.test(href)) openUrl(href).catch(console.error);
  };

  return (
    <div onClick={onClick} style={{ minHeight: "100vh", background: doc.nodes[page.rootId]?.style.backgroundColor }}>
      <DesignRenderer doc={doc} pageId={page.id} />
    </div>
  );
}
