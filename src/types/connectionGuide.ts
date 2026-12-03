import type { CMSButton } from './ui';

export type ConnectionGuideDeviceType = 'phone' | 'desktop' | 'laptop' | 'tablet' | 'handheld';

export type ConnectionGuideStatus = 'DIRECT' | 'XREAL_HUB' | 'HDMI_TO_USB_C' | 'NONE';

export type ConnectionGuideDevice = {
  documentId: string;
  deviceType: ConnectionGuideDeviceType;
  brand: string;
  model: string;
  note: string;
  connectionStatus: ConnectionGuideStatus;
  hubBuyButton: CMSButton | null;
};

export type ConnectionGuideData = {
  devices: ConnectionGuideDevice[];
};
