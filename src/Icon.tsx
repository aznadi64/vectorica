const urls = import.meta.glob<string>('./icons/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

export default function Icon({ name, color }: { name: string; color?: string }) {
  const url = urls[`./icons/${name}.svg`];

  return <span className="icon" style={{ maskImage: `url("${url}")`, color }} />;
}
