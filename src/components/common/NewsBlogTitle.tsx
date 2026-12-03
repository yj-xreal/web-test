import { useTranslations } from 'next-intl';

interface NewsBlogTitleProps {
  titleLocalKey: string;
}

export default function NewsBlogTitle({ titleLocalKey }: NewsBlogTitleProps) {
  const t = useTranslations('NewsBlog');

  return (
    <h1 className="text-black md:text-[64px] text-[48px] font-medium tracking-[-0.04em] md:pt-[60px] pt-[30px] md:mb-[30px] mb-[20px] text-center md:text-left">
      {t(titleLocalKey)}
    </h1>
  );
}
