import type { DisplayColors } from "./display";
export function listStyle(c: DisplayColors) {
  return {
    backgroundColor: c.style === "scorebook" ? "transparent" : c.card,
    borderRadius:
      c.style === "nightfall" ? 16 : c.style === "fieldside" ? 10 : 0,
    borderBottomWidth: c.style === "scorebook" ? 1 : 0,
    borderColor: c.line,
    marginVertical: c.style === "scorebook" ? 0 : 3,
  };
}
