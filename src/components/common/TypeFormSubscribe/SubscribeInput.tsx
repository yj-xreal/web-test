'use client';

import { useState } from 'react';
import * as yup from 'yup';
import classNames from 'classnames';
import style from './index.module.scss';
import { SubscribeFormTypes } from '@/types/ui';

//邮箱验证
const emailSchema = yup.string().email().required();

type EmailProps = {
  placeholder?: string;
  inputTipsMessage: {
    default?: string;
    error?: string;
    success?: string;
    warning?: string;
    loading?: string;
  };
  tipsCusSty?: string;
  successTipsCusSty?: string;
  inputCusSty?: string;
  submitBtn: {
    ifText: boolean;
    goSubmit?: string | ((status: string, inputValue: string) => React.ReactNode);
    loadingSubmit?: string | ((status?: string, inputValue?: string) => React.ReactNode);
    endSubmit?: string | ((status: string, inputValue: string) => React.ReactNode);
  };
  klaviyoPublicKey: string;
  klaviyoListId: string;
  klaviyoProperties?: Record<string, string | string[]>;
  onRevicedEmailInputValue?: (inputValue: string) => void;
  onReceive?: (inputValue: SubscribeFormTypes) => void;
  defaultBtnBgColor?: string;
  defaultBtnTextColor?: string;
  disabledBtnBgColor?: string;
  disabledBtnTextColor?: string;
  formBoxCusSty?: string;
  ifBorderShimmer?: boolean;
};
export default function SubscribeInput({
  placeholder,
  inputTipsMessage,
  inputCusSty,
  submitBtn,
  klaviyoPublicKey,
  klaviyoListId,
  klaviyoProperties,
  onRevicedEmailInputValue,
  onReceive,
  defaultBtnBgColor = '#fff',
  defaultBtnTextColor = '#000',
  disabledBtnBgColor = 'rgba(255, 255, 255, 0.6)',
  disabledBtnTextColor = 'rgba(0, 0, 0, 0.4)',
  formBoxCusSty,
  ifBorderShimmer = false,
  tipsCusSty,
  successTipsCusSty
}: EmailProps) {
  const [inputValue, setInputValue] = useState('');
  const [buttonDisabled, setButtonDisabled] = useState(false);
  const statusMap = {
    default: {
      tips: inputTipsMessage.default,
      btnStatus: submitBtn.goSubmit,
      tipsSty: style.default
    },
    loading: {
      tips: inputTipsMessage.default,
      btnStatus: submitBtn.loadingSubmit,
      tipsSty: style.loading
    },
    success: {
      tips: inputTipsMessage.success,
      btnStatus: submitBtn.endSubmit,
      tipsSty: style.success
    },
    error: {
      tips: inputTipsMessage.error,
      btnStatus: submitBtn.goSubmit,
      tipsSty: style.error
    },
    warning: {
      tips: inputTipsMessage.warning,
      btnStatus: style.warning,
      tipsSty: style.warning
    }
  };
  type StatusKey = keyof typeof statusMap;
  const [status, setStatus] = useState<StatusKey>('default');
  const inputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    setButtonDisabled(false);
    onRevicedEmailInputValue?.(e.target.value);
  };

  const submit = async () => {
    if (buttonDisabled) {
      return;
    }
    setStatus('loading');
    const isValid = await emailSchema.isValid(inputValue);
    if (!isValid) {
      setStatus('error');
      setButtonDisabled(true);
      return;
    }

    setButtonDisabled(true);

    const payload = {
      data: {
        type: 'subscription',
        attributes: {
          profile: {
            data: {
              type: 'profile',
              attributes: {
                email: inputValue,
                ...(klaviyoProperties && { properties: klaviyoProperties })
              }
            }
          }
        },
        relationships: {
          list: {
            data: {
              type: 'list',
              id: klaviyoListId
            }
          }
        }
      }
    };

    try {
      const response = await fetch(`https://a.klaviyo.com/client/subscriptions/?company_id=${klaviyoPublicKey}`, {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
          revision: '2026-04-15'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        console.error('Klaviyo subscription failed', {
          status: response.status,
          errors: errorBody?.errors ?? errorBody
        });
        setStatus('error');
        setButtonDisabled(false);
        return;
      }

      setStatus('success');
      setButtonDisabled(true);
      onReceive?.({ email: inputValue, showTypeForm: true });
    } catch (error) {
      console.error('Klaviyo subscription request failed', error);
      setStatus('error');
      setButtonDisabled(false);
    }
  };

  return (
    <div className={classNames(style.formBox, formBoxCusSty)}>
      <div className={classNames(style.formBoxInput, inputCusSty, ifBorderShimmer && style.formBoxShimmer)}>
        {ifBorderShimmer && <div className={style.shimmer}></div>}
        <input placeholder={placeholder} onChange={e => inputChange(e)} value={inputValue} />
        {submitBtn.ifText ? (
          <button
            className={style.formBoxButton}
            onClick={submit}
            style={{
              background: buttonDisabled ? disabledBtnBgColor : defaultBtnBgColor,
              color: buttonDisabled ? disabledBtnTextColor : defaultBtnTextColor
            }}
          >
            {typeof statusMap[status].btnStatus === 'string' && statusMap[status].btnStatus}
          </button>
        ) : (
          <button
            onClick={submit}
            className={style.formBoxButtonIcon}
            style={{
              cursor: status == 'success' ? 'auto' : 'pointer'
            }}
          >
            {typeof statusMap[status].btnStatus === 'function' && statusMap[status].btnStatus?.(status, inputValue)}
          </button>
        )}
      </div>
      <div className={classNames(statusMap[status].tipsSty, tipsCusSty, status === 'success' && successTipsCusSty)}>{statusMap[status].tips}</div>
    </div>
  );
}
