'use client';

import { useRef, useEffect } from 'react';
import { PopupButton } from '@typeform/embed-react';
import type { GenericEmbed } from '@typeform/embed-react';
import { SubscribeFormTypes } from '@/types/ui';

type SubscribeFormProps = {
  intro: SubscribeFormTypes;
};
const SubscribeForm = ({ intro }: SubscribeFormProps) => {
  const { email, showTypeForm, id = 'rhbXkQS1' } = intro;
  const embedRef = useRef<GenericEmbed | undefined>(undefined);
  const openPopup = () => embedRef.current?.open();

  useEffect(() => {
    if (showTypeForm) {
      openPopup();
    }
  });

  return <PopupButton embedRef={embedRef} id={id} hidden={{ email }} style={{ fontSize: 20, display: 'none' }} className="my-button"></PopupButton>;
};

export default SubscribeForm;
