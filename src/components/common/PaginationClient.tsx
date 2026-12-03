'use client';

import { Pagination } from 'antd';
import { usePathname } from 'next/navigation';
import { PaginationTypes } from '@/types';
import LeftGray from '@/assets/svg/left-gray.svg';
import RightBlack from '@/assets/svg/right-black.svg';
type PaginationPropsTypes = {
  content: PaginationTypes;
};
export default function PaginationClient({ content }: Readonly<PaginationPropsTypes>) {
  const { currentPage, totalCount, pageSize } = content;
  const totalPage = Math.ceil(totalCount / pageSize);
  const pages = Array.from({ length: totalPage }, (_, i) => i + 1);
  const pathname = usePathname();
  const seoFriendlyUrl = 'https://www.xreal.com' + pathname;

  const itemRender = (page: number, type: 'page' | 'prev' | 'next' | 'jump-prev' | 'jump-next') => {
    if (type === 'page') {
      return (
        <a href={`${pathname}?page=${page}`} className={page === currentPage ? 'text-black' : 'text-black/20'}>
          {page}
        </a>
      );
    }

    if (type === 'prev') {
      const prevPage = currentPage - 1;
      return prevPage >= 1 ? (
        <a href={`${pathname}?page=${prevPage}`} className="block w-full h-full flex items-center justify-center rotate-180">
          <RightBlack />
        </a>
      ) : (
        <span className="disabled block w-full h-full flex items-center justify-center">
          <LeftGray />
        </span>
      );
    }

    if (type === 'next') {
      const nextPage = currentPage + 1;
      return nextPage <= totalPage ? (
        <a href={`${pathname}?page=${nextPage}`} className="block w-full h-full flex items-center justify-center">
          <RightBlack />
        </a>
      ) : (
        <span className="disabled block w-full h-full flex items-center justify-center rotate-180">
          <LeftGray />
        </span>
      );
    }

    return <span></span>;
  };

  return (
    <>
      <Pagination current={currentPage} total={totalCount} pageSize={pageSize} onChange={() => {}} itemRender={itemRender} />

      {/* SEO friendly pagination links */}
      {pages.map(item => (
        <a key={item} className="hidden" href={`${seoFriendlyUrl}?page=${item}`}>
          {item}
        </a>
      ))}
    </>
  );
}
