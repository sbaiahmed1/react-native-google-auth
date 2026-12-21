export const PLATFORM_TAGS = ['iOS', 'Android', 'Web', 'macOS'] as const;

export type PlatformTag = (typeof PLATFORM_TAGS)[number];

export interface PropRow {
  name: string;
  type: string;
  default: string;
  /** Only on entries that do not work on every platform. */
  platform?: PlatformTag[];
  description: string;
}

export interface EnumRow {
  value: string;
  description: string;
}

/** What something does on each platform. */
export interface CompatRow {
  feature: string;
  ios: string;
  android: string;
}

/** A row of a table with a label and one line of text per column. */
export interface FactRow {
  label: string;
  cells: string[];
}
