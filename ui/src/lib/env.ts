export interface EnvStyle {
  bar:  string;
  dot:  string;
  chip: string;
  label: string;
}

const DEFAULT_STYLE: EnvStyle = {
  bar:  'bg-ink',
  dot:  'bg-ink-60',
  chip: 'chip-ink',
  label: 'ink',
};

const STYLES: Record<string, EnvStyle> = {
  local:    { bar: 'bg-mint',     dot: 'bg-mint',     chip: 'chip-mint',    label: 'mint' },
  staging:  { bar: 'bg-blue',     dot: 'bg-blue',     chip: 'chip-blue',    label: 'blue' },
  prod:     { bar: 'bg-crimson',  dot: 'bg-crimson',  chip: 'chip-crimson', label: 'crimson' },
  production: { bar: 'bg-crimson', dot: 'bg-crimson', chip: 'chip-crimson', label: 'crimson' },
  preview:  { bar: 'bg-grape',    dot: 'bg-grape',    chip: 'chip-grape',   label: 'grape' },
};

export function envStyle(env: string): EnvStyle {
  return STYLES[env.toLowerCase()] ?? DEFAULT_STYLE;
}
