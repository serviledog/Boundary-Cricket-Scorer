import { createContext, useContext } from "react";
import { palettes, readableText, DisplayColors } from "./display";
import { SurfaceColor } from "./Surface";
export const Theme = createContext<DisplayColors>(palettes.light);
export function useColors() {
  const c = useContext(Theme),
    background = useContext(SurfaceColor) ?? c.bg;
  return {
    ...c,
    ink: readableText(c.ink, background),
    muted: readableText(c.muted, background),
  };
}
