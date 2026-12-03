import { useTranslations } from 'next-intl';

export default function NoContent() {
  const t_common = useTranslations('Common');

  return (
    <main className="flex items-center justify-center w-full bg-white rounded-br-[40px] rounded-bl-[40px] min-h-[100vh]">
      <div className="text-lg px-[20px] xl:px-0 max-w-7xl 2xl:max-w-[1440px] mx-auto text-black">{t_common('no_content')}</div>
    </main>
  );
}
