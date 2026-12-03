import { Link } from '@/i18n/navigation';
import Image from 'next/image';
import ArrowRightBlack from '@/assets/svg/arrow-right-black.svg';
import ArrowLeftBlack from '@/assets/svg/arrow-left-black.svg';
import type { ImageTypes } from '@/types/ui';

type NavItem = {
  slug: string;
  title: string;
  pcImgSrc?: ImageTypes;
  ifOutLink?: boolean;
  outLink?: string;
};

type PrevNextContent = {
  prevItem?: NavItem;
  nextItem?: NavItem;
  itemHref: string;
};

export default function PrevNextPost({ content }: { content: PrevNextContent }) {
  const { prevItem, nextItem, itemHref } = content;

  const renderItem = (item?: NavItem, isPrev = false) => {
    if (!item) return <div className="flex-1" />;

    // 判断是外部链接还是内部链接
    if (item.ifOutLink && item.outLink) {
      return (
        <a href={item.outLink} target="_blank" rel="noopener noreferrer" className={`flex items-center gap-[10px] ${isPrev ? '' : 'ml-auto'}`}>
          {isPrev && <ArrowLeftBlack />}
          {isPrev && item.pcImgSrc?.src && (
            <div className="hidden md:block relative w-[80px] h-[60px] rounded-[4px] overflow-hidden">
              <Image src={item.pcImgSrc?.src} alt={item.pcImgSrc?.altText || ''} fill className="object-cover" priority unoptimized />
            </div>
          )}
          <span className={`text-[14px] tracking-[-0.02em] text-[#000] ${isPrev ? 'text-left md:w-[120px]' : 'text-right md:w-[120px]'}`}>{item.title}</span>
          {!isPrev && item.pcImgSrc?.src && (
            <div className="hidden md:block relative w-[80px] h-[60px] rounded-[4px] overflow-hidden">
              <Image src={item.pcImgSrc?.src} alt={item.pcImgSrc?.altText || ''} fill className="object-cover" priority unoptimized />
            </div>
          )}
          {!isPrev && <ArrowRightBlack />}
        </a>
      );
    }

    // 内部链接
    return (
      <Link href={`${itemHref}${item.slug}`} className={`flex items-center gap-[10px] ${isPrev ? '' : 'ml-auto'}`}>
        {isPrev && <ArrowLeftBlack />}
        {isPrev && item.pcImgSrc?.src && (
          <div className="hidden md:block relative w-[80px] h-[60px] rounded-[4px] overflow-hidden">
            <Image src={item.pcImgSrc.src} alt={item.pcImgSrc?.altText || ''} fill className="object-cover" priority unoptimized />
          </div>
        )}
        <h1 className={`text-[14px] tracking-[-0.02em] text-[#000] line-clamp-3 ${isPrev ? 'text-left md:w-[120px]' : 'text-right md:w-[120px]'}`}>
          {item.title}
        </h1>
        {!isPrev && item.pcImgSrc?.src && (
          <div className="hidden md:block relative w-[80px] h-[60px] rounded-[4px] overflow-hidden">
            <Image src={item.pcImgSrc.src} alt={item.pcImgSrc?.altText || ''} fill className="object-cover" priority unoptimized />
          </div>
        )}
        {!isPrev && <ArrowRightBlack />}
      </Link>
    );
  };

  return (
    <div className="flex items-center justify-between w-full border-t-[1px] border-[#E5E5E5] py-[30px] md:py-[40px]">
      {renderItem(prevItem, true)}
      {renderItem(nextItem, false)}
    </div>
  );
}
