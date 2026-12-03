'use client';

import React from 'react';
import ArrowRight from '@/assets/svg/arrow-right.svg';
type ArrowButtonProps = {
  text: string;
  onClick?: () => void;
  href?: string;
};

export default function ArrowButton({ text, onClick, href }: Readonly<ArrowButtonProps>) {
  const ButtonContent = (
    <span
      className="
        relative
        w-[126px] h-[38px]
        group inline-flex items-center justify-center gap-1
        rounded-full border border-gray-400
        text-sm font-medium text-black
        transition-colors duration-300
        hover:border-black
      "
    >
      <span className="transition-all duration-300 group-hover:translate-x-[-7px]">{text}</span>
      <ArrowRight
        className="
          absolute right-[15px]
          ml-1 text-black
          opacity-0
          transition-all duration-300
          group-hover:opacity-100
        "
      />
    </span>
  );

  if (href) {
    return (
      <a href={href} onClick={onClick} className="">
        {ButtonContent}
      </a>
    );
  }
  return <button onClick={onClick}>{ButtonContent}</button>;
}
