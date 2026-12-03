import { buy_link } from './constant.js';
import { menu_BeamPro, menu_Eye, menu_Hub, menu_OnePro, menu_1s, menu_rogxrealr1, menu_Lens, menu_ROG_Lens, menu_xbx, menu_hebe } from './images/common';
import type { GuideItem, CategoriesListItem, ProductsItem, ProductsAll } from '@/types/header';

type TranslateFn = (key: string) => string;

export function getHeaderMenuData({ t, tPre, region }: { t: TranslateFn; tPre: TranslateFn; region: string }): {
  guidesList: GuideItem[];
  categoriesList: CategoriesListItem[];
  productsAll: ProductsAll;
} {
  const whereToBuyMap: Record<string, { title: string }> = {
    de: { title: 'Bezugsquellen' },
    cn: { title: '购买渠道' }
  };
  const whereToBuy = { title: whereToBuyMap[region]?.title || 'Where to Buy', link: '/stores' };

  const guidesList_default: GuideItem[] = [
    {
      id: 1,
      key: 'projectaura',
      title: 'AURA',
      link: '/aura'
    },
    {
      id: 2,
      key: 'products',
      title: t('header_menu_products'),
      link: ''
    },
    {
      id: 4,
      key: 'support',
      title: t('header_menu_support'),
      link: '/support'
    },
    {
      id: 5,
      key: 'stores',
      title: whereToBuy.title,
      link: whereToBuy.link
    }
  ];

  const guidesList = region == 'cn' ? guidesList_default.slice(1) : guidesList_default;

  const categoriesList: CategoriesListItem[] = [
    {
      id: 1,
      key: 'mostPopular',
      title: t('header_categories_name1')
    },
    {
      id: 2,
      key: 'arGlasses',
      title: t('header_categories_name2')
    },
    {
      id: 3,
      key: 'beamPro',
      title: 'Beam Pro'
    },
    {
      id: 4,
      key: 'accessories',
      title: t('header_categories_name3')
    }
  ];

  const mostPopular_base: ProductsItem[] = [
    {
      id: 9,
      title: 'XREAL 1 Pro+',
      link: '/1-pro-plus',
      desc: 'hebe_headpage_slogan',
      img: menu_hebe
    },
    {
      id: 8,
      title: 'xbx a01+',
      link: '/xbxa01',
      desc: 'xbx_headpage_slogan',
      img: menu_xbx
    },
    {
      id: 7,
      title: 'ROG XREAL R1',
      link: '/rog-xreal-r1',
      desc: 'rog_headpage_slogan',
      img: menu_rogxrealr1
    },
    {
      id: 6,
      title: 'XREAL 1S',
      link: '/1s/',
      desc: '1s_headpage_slogan',
      img: menu_1s
    },
    {
      id: 2,
      title: 'XREAL One Pro',
      link: '/one-pro',
      desc: 'categories_pros_onepro_desc',
      img: menu_OnePro
    },
    {
      id: 1,
      title: 'XREAL Eye',
      link: '/eye/',
      desc: 'categories_pros_eye_desc',
      img: menu_Eye
    },
    {
      id: 4,
      title: 'XREAL Beam Pro',
      link: '/beampro',
      desc: 'categories_pros_beampro_desc',
      img: menu_BeamPro
    }
  ];

  const mostPopular_cn: ProductsItem[] = [
    {
      id: 9,
      title: 'XREAL 1 Pro+',
      link: '/1-pro-plus',
      desc: 'hebe_headpage_slogan',
      img: menu_hebe
    },
    {
      id: 8,
      title: 'xbx a01',
      link: '/xbxa01',
      desc: 'xbx_headpage_slogan',
      img: menu_xbx
    },
    {
      id: 7,
      title: 'ROG XREAL R1',
      link: '/rog-xreal-r1',
      desc: 'rog_headpage_slogan',
      img: menu_rogxrealr1
    },
    {
      id: 6,
      title: 'XREAL 1S',
      link: '/1s/',
      desc: '1s_headpage_slogan',
      img: menu_1s
    },
    {
      id: 1,
      title: 'XREAL Eye',
      link: '/eye/',
      desc: 'categories_pros_eye_desc',
      img: menu_Eye
    },
    {
      id: 2,
      title: 'XREAL One Pro',
      link: '/one-pro',
      desc: 'categories_pros_onepro_desc',
      img: menu_OnePro
    },
    {
      id: 4,
      title: 'XREAL Beam Pro',
      link: '/beampro',
      desc: 'categories_pros_beampro_desc',
      img: menu_BeamPro
    }
  ];

  const arGlasses_base: ProductsItem[] = [
    {
      id: 9,
      title: 'XREAL 1 Pro+',
      link: '/1-pro-plus',
      desc: 'hebe_headpage_slogan',
      img: menu_hebe
    },
    {
      id: 8,
      title: 'xbx a01+',
      link: '/xbxa01',
      desc: 'xbx_headpage_slogan',
      img: menu_xbx
    },
    {
      id: 7,
      title: 'ROG XREAL R1',
      link: '/rog-xreal-r1',
      desc: 'rog_headpage_slogan',
      img: menu_rogxrealr1
    },
    {
      id: 6,
      title: 'XREAL 1S',
      link: '/1s/',
      desc: '1s_headpage_slogan',
      img: menu_1s
    },
    {
      id: 1,
      title: 'XREAL One Pro',
      link: '/one-pro',
      desc: 'categories_pros_onepro_desc',
      img: menu_OnePro
    }
  ];

  // cn 版把 base 的 xbx a01+（id 8）替换为 cn 的 xbx a01，避免出现重复 id 8（NormalMenu key 冲突），与 mostPopular_cn 保持一致
  const arGlasses_cn: ProductsItem[] = arGlasses_base.map(item =>
    item.id === 8
      ? {
          ...item,
          title: 'xbx a01'
        }
      : item
  );

  const accessories_base: ProductsItem[] = [
    {
      id: 3,
      title: tPre('rog_pre_len_name'),
      link: '/prescription-lens-ROG-XREAL-R1',
      desc: 'categories_pros_rog_pre_desc',
      img: menu_ROG_Lens
    },
    {
      id: 4,
      title: tPre('pre_title'),
      link: '/prescription-lens',
      desc: 'categories_pros_rog_pre_desc',
      img: menu_Lens
    },
    {
      id: 1,
      title: 'XREAL Eye',
      link: '/eye/',
      desc: 'categories_pros_eye_desc',
      img: menu_Eye
    },
    {
      id: 2,
      title: 'XREAL Hub',
      link: (buy_link as any)[region]['hub'].shop,
      desc: 'homenew_hub_desc',
      img: menu_Hub
    }
  ];

  const accessories_jp: ProductsItem[] = accessories_base.slice(1);

  const mostPopularMap: Record<string, ProductsItem[]> = {
    cn: mostPopular_cn
  };
  const arGlassesMap: Record<string, ProductsItem[]> = {
    cn: arGlasses_cn
  };
  const accessoriesMap: Record<string, ProductsItem[]> = {
    jp: accessories_jp
  };

  const productsAll: ProductsAll = {
    mostPopular: mostPopularMap[region] || mostPopular_base,
    arGlasses: arGlassesMap[region] || arGlasses_base,
    beamPro: [
      {
        id: 4,
        title: 'XREAL Beam Pro',
        link: '/beampro',
        desc: 'categories_pros_beampro_desc',
        img: menu_BeamPro
      }
    ],
    accessories: accessoriesMap[region] || accessories_base
  };

  return { guidesList, categoriesList, productsAll };
}
