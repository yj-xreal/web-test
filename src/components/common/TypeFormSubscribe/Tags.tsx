'use client';

import { useState } from 'react';
import type { TypeFormTagsContent } from '@/types/typeformType';
import { useTranslations } from 'next-intl';

type TagsProps = {
  content: TypeFormTagsContent;
  onChange?: (selectedTags: string[]) => void;
};

export default function Tags({ content, onChange }: TagsProps) {
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const t = useTranslations(content.translationKey);

  const toggleTag = (tagId: number) => {
    setSelectedTagIds(ids => {
      const nextIds = ids.includes(tagId) ? ids.filter(id => id !== tagId) : [...ids, tagId];
      onChange?.(content.tags.filter(tag => nextIds.includes(tag.id)).map(tag => t(tag.name)));
      return nextIds;
    });
  };

  return (
    <div className="w-full">
      <p className="ml-[4px] mb-[12px] font-medium text-[14px] text-[#1d1d1f] leading-[1] tracking-[-0.02em]">{t(content.title)}</p>

      <div className="flex flex-wrap gap-[6px]">
        {content.tags.map(tag => {
          const isSelected = selectedTagIds.includes(tag.id);

          return (
            <button
              className={`leading-[1] cursor-pointer whitespace-nowrap rounded-2xl border border-dashed px-[12px] py-[8px] font-medium text-[14px] tracking-[-0.02em] ${
                isSelected ? 'border-transparent bg-[#00AB11]/10 text-[#00AB11]' : 'border-[#000000]/20 bg-transparent text-[#000000]/40'
              }`}
              key={tag.id}
              type="button"
              onClick={() => toggleTag(tag.id)}
            >
              {t(tag.name)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
