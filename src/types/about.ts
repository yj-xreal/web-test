export interface MilestoneEvent {
  title: string;
  description: string;
}

export interface MilestoneItem {
  year: string;
  subtitle: string;
  events: MilestoneEvent[];
}

// About Blog types - 参考 SupportBlog 结构
export interface AboutBlogImage {
  src: string;
  altText?: string;
  name?: string;
}

export interface AboutBlogContent {
  title: string;
  ifOutLink: boolean;
  outLink?: string;
  slug?: string;
  desc?: string;
  createDate?: string;
  pcImgSrc?: AboutBlogImage;
  mobileImgSrc?: AboutBlogImage;
}

export interface AboutBlog {
  id: number;
  blog: AboutBlogContent;
}
