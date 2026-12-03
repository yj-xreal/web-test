import { Link } from '@/i18n/navigation';
import { useLocale } from 'next-intl';
import Image from 'next/image';
import style from './index.module.scss';
import { social_link } from '@/constants/constant';
import {
  social_media1_x,
  social_media2_discord,
  social_media3_reddit,
  social_media4_ins,
  social_media5_youtube,
  social_bilibili,
  social_douyin,
  social_wechat,
  social_weibo,
  social_xiaohongshu,
  wx_qr_code
} from '@/constants/images/common';

type SocialMediaItem = {
  id: number;
  img: string;
  link: string;
  outlink: boolean;
  popup?: boolean; // 可选属性
};
const NewSocialMedia = () => {
  const locale = useLocale();
  const country = locale === 'jp' ? 'jp' : 'en';

  const medias_default: SocialMediaItem[] = [
    {
      id: 3,
      img: social_media3_reddit,
      link: social_link['en'].reddit,
      outlink: true
    },
    {
      id: 2,
      img: social_media2_discord,
      link: social_link[country].discord,
      outlink: true
    },
    {
      id: 1,
      img: social_media1_x,
      link: social_link[country].twitter,
      outlink: true
    },
    {
      id: 5,
      img: social_media5_youtube,
      link: social_link[country].youtube,
      outlink: true
    },
    {
      id: 4,
      img: social_media4_ins,
      link: social_link[country].ins,
      outlink: true
    }
  ];

  const medias_jp: SocialMediaItem[] = medias_default.slice(1);

  const medias_cn: SocialMediaItem[] = [
    {
      id: 1,
      img: social_bilibili,
      link: social_link['cn'].bilibili,
      outlink: true
    },
    {
      id: 2,
      img: social_douyin,
      link: social_link['cn'].douyin,
      outlink: true
    },
    {
      id: 3,
      img: social_wechat,
      link: '',
      outlink: true,
      popup: true
    },
    {
      id: 4,
      img: social_weibo,
      link: social_link['cn'].weibo,
      outlink: true
    },
    {
      id: 5,
      img: social_xiaohongshu,
      link: social_link['cn'].xiaohongshu,
      outlink: true
    }
  ];

  let medias = medias_default;
  if (locale === 'cn') {
    medias = medias_cn;
  } else if (locale === 'jp') {
    medias = medias_jp;
  }

  return (
    <div className={style.socialMedia}>
      <div className={style.mediaIcons}>
        {medias.map(item => {
          let content;
          if (item.popup) {
            content = (
              <div className={style.weixinWindow}>
                <Image className={style.weixinImg} src={wx_qr_code} alt="微信公众号" width={100} height={110} unoptimized />
              </div>
            );
          } else if (item.outlink) {
            content = <a href={item.link} className={style.alink} target="_blank" rel="noreferrer" aria-label={`open ${item.id} link`}></a>;
          } else {
            content = <Link href={item.link}></Link>;
          }

          return (
            <div className={style.mediaIconItem} style={{ backgroundImage: `url(${item.img})` }} key={item.id}>
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default NewSocialMedia;
