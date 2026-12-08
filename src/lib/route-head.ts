export function workspaceHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | SZ Wealth Command Center` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | SZ Wealth Command Center` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
