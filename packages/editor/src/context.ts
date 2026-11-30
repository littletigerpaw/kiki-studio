import { createContext, useContext } from "react";
import { useStore } from "zustand";
import type { EditorState, EditorStore } from "./store";

/**
 * Each <BStudioEditor/> gets its OWN store through this context,
 * so a host app can show several editors at once without them sharing state.
 */
export const EditorContext = createContext<EditorStore | null>(null);

export function useEditor<T>(selector: (state: EditorState) => T): T {
  const store = useContext(EditorContext);
  if (!store) throw new Error("useEditor must be used inside <BStudioEditor>");
  return useStore(store, selector);
}
