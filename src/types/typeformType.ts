export type TypeFormTag = {
  id: number;
  name: string;
};

export type TypeFormTagsContent = {
  title: string;
  translationKey: string;
  tags: TypeFormTag[];
};
