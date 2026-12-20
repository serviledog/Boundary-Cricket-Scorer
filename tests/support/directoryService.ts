export const directoryData = new Map<string, any>();
export function resetDirectoryService() {
  directoryData.clear();
  directoryData.set("directory/sch-abcdefgh", {
    kind: "school",
    name: "School A",
    location: "North",
  });
  directoryData.set("directory/sch-bcdefghj", {
    kind: "school",
    name: "School B",
    location: "South",
  });
}
export function directoryResponse(
  url: unknown,
  init?: any,
): Response | undefined {
  const u = new URL(String(url)),
    path = decodeURIComponent(u.pathname)
      .replace(/^\//, "")
      .replace(/\.json$/, "");
  if (init?.method === "PATCH" && path === "") {
    const data = JSON.parse(init.body);
    if (Object.keys(data).some((k) => k.startsWith("directory/"))) {
      for (const [k, v] of Object.entries(data)) directoryData.set(k, v);
      return Response.json(null);
    }
  }
  if (path === "directory" && (!init?.method || init.method === "GET"))
    return Response.json(
      Object.fromEntries(
        [...directoryData.entries()]
          .filter(([k, v]) => k.startsWith("directory/") && v.kind === "school")
          .map(([k, v]) => [k.split("/")[1], v]),
      ),
    );
  if (/^(directory|accountCodes|schoolKeys)\//.test(path)) {
    if (init?.method === "PATCH") {
      directoryData.set(path, {
        ...directoryData.get(path),
        ...JSON.parse(init.body),
      });
      return Response.json(null);
    }
    return Response.json(directoryData.get(path) ?? null);
  }
  return undefined;
}
