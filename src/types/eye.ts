export type ImgListItem = {
  title?: string;
  desc?: string;
  pcImgSrc: string;
  mobileImgSrc: string;
  videoSrc?: string;
};

export type EyeProductExpBoxProps = {
  title: string;
  desc: string;
  videoSrc: string;
  imgList: Array<ImgListItem>;
};
