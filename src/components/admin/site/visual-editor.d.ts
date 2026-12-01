export function visualEditorMarkup(): string;
type Target = { key?: string; collection?: string; id?: string };
type Photo = {
  collection: string;
  id: string;
  label?: string;
  altKey?: string;
};
export function editorValue(
  element: HTMLElement | DocumentFragment,
  options?: { blocks?: boolean },
): string;
export function mountVisualEditor(
  root: HTMLElement,
  options: {
    section: { title: string; anchor?: string };
    rows: Array<{ label: string; target: { key: string }; rich: boolean }>;
    photos: Array<Photo & { label: string }>;
    videos?: Array<Photo & { label: string }>;
    valueOf: (target: { key: string }) => string;
    photoOf: (row: Photo) => string;
    photoAlt?: (row: Photo) => string;
    onPhotoAlt?: (row: Photo, alt: string) => void;
    guidanceFor?: (target: Target) => "seo" | "text" | "media";
    onEditVideo?: (row: Photo) => void;
    onText: (target: { key: string }, value: string) => void;
    onPhoto: (
      row: { collection: string; id: string },
      file: File,
    ) => Promise<void>;
    onSave: () => Promise<void>;
    prefs: { device: string; locale: string; path: string };
    dirtyCount: () => number;
    busy: () => boolean;
    canEdit?: (target: Target) => boolean;
    onConvertText?: (target: { key: string }) => void;
  },
): { refresh: () => void; destroy: () => void };
