const modules = import.meta.glob('../assets/images/*.jpg', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

const byName: Record<string, string> = {};
for (const [path, url] of Object.entries(modules)) {
  const name = path.split('/').pop()!.replace('.jpg', '');
  byName[name] = url;
}

/** Resolves a bundled image by its file name (without extension). */
export function img(name: string): string {
  return byName[name] ?? '';
}
