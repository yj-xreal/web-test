const SESSION_TIMEOUT = 10 * 60 * 1000;
const MAX_CHAT_ROUNDS = 5;
const LOADING_PHRASES = [
  'Well, let me think about this for a moment…',
  'Hold on, I’m looking this up for you…',
  'Hmm… still checking a few things…',
  'Give me a second, I’m digging into it…',
  'Alright, I’m still on it…'
];
const CHATMODE = 'bubble';
const CHATALIGN = 'leftRight';
const TEXT_AREA_MAX_LENGTH = 1000;

const DEFAULT_MESSAGE = [
  {
    role: 'system',
    id: '1',
    createAt: Date.now(),
    content: "Hello, I'm your AI assistant."
  }
];

const commonOuterStyle = {
  padding: '0px',
  height: 508,
  backgroundColor: '#f5f7fa'
};

const roleInfo = {
  user: {
    name: 'User',
    avatar: 'https://lf3-static.bytednsdoc.com/obj/eden-cn/ptlz_zlp/ljhwZthlaukjlkulzlp/docs-icon.png'
  },
  assistant: {
    name: 'Assistant',
    avatar: 'https://lf3-static.bytednsdoc.com/obj/eden-cn/ptlz_zlp/ljhwZthlaukjlkulzlp/other/logo.png'
  },
  system: {
    name: 'System',
    avatar: 'https://lf3-static.bytednsdoc.com/obj/eden-cn/ptlz_zlp/ljhwZthlaukjlkulzlp/other/logo.png'
  }
};

export { SESSION_TIMEOUT, MAX_CHAT_ROUNDS, LOADING_PHRASES, CHATMODE, CHATALIGN, TEXT_AREA_MAX_LENGTH, DEFAULT_MESSAGE, commonOuterStyle, roleInfo };
