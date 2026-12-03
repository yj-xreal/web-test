// 站点导航（NewHeader）共享数据类型：constants/headerData.ts 产出、NewHeader 消费。
export interface GuideItem {
  id: number;
  key: string;
  title: string;
  link: string;
  hidden?: boolean;
}

export interface CategoriesListItem {
  id: number;
  key: string;
  title: string;
}

export interface ProductsItem {
  id: number;
  title: string;
  link: string;
  desc: string;
  img: string;
}

export interface ProductsAll {
  [key: string]: ProductsItem[];
}
