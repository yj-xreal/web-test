import type { ReactNode } from 'react';

export type LayoutProps = Readonly<{
  children: ReactNode;
  params: Promise<{ locale: string } & Record<string, string>>;
}>;

export type PageProps = Readonly<{
  params: Promise<{ locale: string } & Record<string, string>>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}>;

export type MetadataProps = Omit<LayoutProps, 'children'>;
