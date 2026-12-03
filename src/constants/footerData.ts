import { developer_link } from './constant.js';

const product_list = [
  {
    key: 'xrealxbx',
    name: 'xbx a01+',
    translate: false,
    link: '/xbxa01',
    outlink: false
  },
  {
    key: 'projectaura',
    name: 'AURA',
    translate: false,
    link: '/aura',
    outlink: false
  },
  {
    key: 'rogxrealr1',
    name: 'ROG XREAL R1',
    translate: false,
    link: '/rog-xreal-r1',
    outlink: false
  },
  {
    key: 'xreal1s',
    name: 'XREAL 1S',
    translate: false,
    link: '/1s/',
    outlink: false
  },
  {
    key: 'xrealonepro',
    name: 'XREAL One Pro',
    translate: false,
    link: '/one-pro',
    outlink: false
  },
  {
    key: 'xrealeye',
    name: 'XREAL Eye',
    translate: false,
    link: '/eye',
    outlink: false
  },
  {
    key: 'xrealbeampro',
    name: 'XREAL Beam Pro',
    translate: false,
    link: '/beampro',
    outlink: false
  }
];

const developer_list = [
  {
    key: 'developerhome',
    name: 'footer_developerhome',
    translate: true,
    link: developer_link['en'].developer,
    outlink: true
  },
  {
    key: 'sdk',
    name: 'footerList_sdk_download',
    translate: true,
    link: developer_link['en'].sdk,
    outlink: true
  }
];

const support_list = [
  {
    key: 'firmwareupgrade',
    name: 'homenew_support2_title',
    translate: true,
    link: 'https://www.xreal.com/ota/',
    outlink: false
  },
  {
    key: 'returnrefundpolicy',
    name: 'return_and_refund_policy',
    translate: true,
    link: '/return-refund-policy',
    outlink: false
  },
  {
    key: 'warrantypolicy',
    name: 'warranty_policy',
    translate: true,
    link: '/warranty-policy',
    outlink: false
  }
];

const about_list = [
  {
    key: 'about',
    name: 'footer_aboutus',
    translate: true,
    link: '/about',
    sensorID: '',
    gaID: 'About Us',
    outlink: false
  },
  {
    key: 'contactus',
    name: 'footerList_contact',
    translate: true,
    link: '/contact-us',
    outlink: false
  },
  {
    key: 'career',
    name: 'footerList_join',
    translate: true,
    link: '/career',
    outlink: false
  },
  {
    key: 'stores',
    name: 'footerList_stores',
    translate: true,
    link: '/stores',
    outlink: false
  }
];

export const footer_list_message = [
  {
    title: 'menu_products',
    list: [
      {
        key: 'xrealhebe',
        name: 'XREAL 1 Pro+',
        translate: false,
        link: '/1-pro-plus',
        outlink: false
      },
      ...product_list
    ]
  },
  {
    title: 'menu_support',
    list: [...support_list]
  },
  {
    title: 'footerList_developer',
    list: [...developer_list]
  },
  {
    title: 'footerList_about',
    list: [
      ...about_list,
      {
        key: 'pioneers',
        name: 'footernew_pioneers',
        translate: true,
        link: '/visionaries',
        outlink: false
      }
    ]
  }
];

export const footer_list_message_jp = [
  {
    title: 'menu_products',
    list: [
      {
        key: 'xrealhebe',
        name: 'XREAL 1 Pro+',
        translate: false,
        link: '/1-pro-plus',
        outlink: false
      },
      ...product_list
    ]
  },
  {
    title: 'menu_support',
    list: [...support_list]
  },
  {
    title: 'footerList_developer',
    list: [...developer_list]
  },
  {
    title: 'footerList_about',
    list: [...about_list]
  }
];

export const footer_list_message_cn = [
  {
    title: 'menu_products',
    list: [
      {
        key: 'xrealhebe',
        name: 'XREAL 1 Pro+',
        translate: false,
        link: '/1-pro-plus',
        outlink: false
      },
      {
        key: 'xrealxbx',
        name: 'xbx a01',
        translate: false,
        link: '/xbxa01',
        outlink: false
      },
      {
        key: 'rogxrealr1',
        name: 'ROG XREAL R1',
        translate: false,
        link: '/rog-xreal-r1',
        outlink: false
      },
      {
        key: 'xreal1s',
        name: 'XREAL 1S',
        translate: false,
        link: '/1s/',
        outlink: false
      },
      {
        key: 'xrealonepro',
        name: 'XREAL One Pro',
        translate: false,
        link: '/one-pro',
        outlink: false
      },
      {
        key: 'xrealeye',
        name: 'XREAL Eye',
        translate: false,
        link: '/eye',
        outlink: false
      },
      {
        key: 'xrealbeampro',
        name: 'XREAL Beam Pro',
        translate: false,
        link: '/beampro',
        outlink: false
      }
    ]
  },
  {
    title: 'menu_support',
    list: [
      {
        key: 'firmwareupgrade',
        name: 'homenew_support2_title',
        translate: true,
        link: 'https://www.xreal.com/ota/',
        outlink: false
      }
    ]
  },
  {
    title: 'footerList_developer',
    list: [...developer_list]
  },
  {
    title: 'footerList_about',
    list: [...about_list]
  }
];

export const REGION_TO_FOOTER_MAP = {
  jp: footer_list_message_jp,
  cn: footer_list_message_cn,
  default: footer_list_message
};
