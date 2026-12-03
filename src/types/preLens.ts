import type { CMSButton } from './ui';

export type PreLensCountry = {
  code?: string;
  name?: string;
};

export type PreLensContent = {
  id: number;
  countries?: PreLensCountry[];
  ifShowButton?: boolean;
  buttons?: CMSButton[];
  description?: string;
};

export type PreLensCmsImage = string | { url?: string };

export type PreLensCmsItem = {
  id: number;
  productName: string;
  coverImageSrc: PreLensCmsImage;
  coverImageMobileSrc: PreLensCmsImage;
  contents?: PreLensContent[];
};

export type PreLensItem = {
  id: number;
  productName: string;
  coverImageSrc: string;
  coverImageMobileSrc: string;
  contents: PreLensContent[];
};
