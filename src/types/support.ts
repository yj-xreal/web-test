export type ProductSupportCms = {
  id: number;
  slug: string;
  productName: string;
  order: number;
  createDate: string;
  productImageSrc: {
    src: string;
    altText?: string;
    name?: string;
  };
};

type SupportMedia = {
  url: string;
};

export type SupportVideoTutorial = {
  title?: string;
  video?: SupportMedia;
};

export type SupportTutorial = {
  title: string;
  link: string;
};

export type SupportFaq = {
  title: string;
  answer?: string;
};

export type SupportManual = {
  title: string;
  doc: SupportMedia;
};

export type SupportBlog = {
  id: number;
  blog: Blog;
};

export type Blog = {
  title: string;
  ifOutLink: boolean;
  outLink?: string;
  slug?: string;
};

export type SupportDetailItem = {
  image?: SupportMedia;
  logo?: SupportMedia;
  title?: string;
  videoTutorials?: SupportVideoTutorial[];
  tutorials?: SupportTutorial[];
  faqs?: SupportFaq[];
  manuals?: SupportManual[];
  blogs?: SupportBlog[];
};
