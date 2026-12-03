'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as yup from 'yup';
import classNames from 'classnames';
import style from './index.module.scss';
import { SubscribeFormTypes } from '@/types/ui';

//邮箱验证
const emailSchema = yup
  .string()
  .matches(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-]+$/)
  .required();

type EmailProps = {
  ifDesktop: boolean;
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
  kmailUrl: string;
  onRevicedEmailInputValue?: (inputValue: string) => void;
  onReceive?: (inputValue: SubscribeFormTypes) => void;
  defaultBtnBgColor?: string;
  defaultBtnTextColor?: string;
  disabledBtnBgColor?: string;
  disabledBtnTextColor?: string;
  boxButtonCusSty?: string;
  formBoxCusSty?: string;
  ifBorderShimmer?: boolean;
  disabledWhenEmpty?: boolean;
  /** Wireframe 对齐：sending/success 时按钮显示 spinner/打勾而非文字。 */
  statusIcons?: boolean;
  /** Wireframe 对齐：校验失败时的横向 shake 动画（尊重 prefers-reduced-motion）。 */
  shakeOnInvalid?: boolean;
  /** Wireframe 对齐：shake 的目标元素（如外层胶囊 pill）；缺省晃输入框容器。 */
  shakeTargetRef?: React.RefObject<HTMLElement | null>;
  /** Wireframe 对齐：成功后自动清空输入并复位（毫秒），传 0 关闭。 */
  successResetMs?: number;
  /** 状态变化通知（default/loading/success/error/warning），调用方据此驱动外层动效。 */
  onStatusChange?: (status: string) => void;
};
export default function Email({
  ifDesktop = true,
  placeholder,
  inputTipsMessage,
  tipsCusSty,
  successTipsCusSty,
  inputCusSty,
  submitBtn,
  kmailUrl,
  onRevicedEmailInputValue,
  onReceive,
  defaultBtnBgColor = '#fff',
  defaultBtnTextColor = '#000',
  disabledBtnBgColor = 'rgba(255, 255, 255, 0.6)',
  disabledBtnTextColor = 'rgba(0, 0, 0, 0.4)',
  boxButtonCusSty,
  formBoxCusSty,
  ifBorderShimmer = false,
  disabledWhenEmpty = false,
  statusIcons = false,
  shakeOnInvalid = false,
  shakeTargetRef,
  successResetMs = 0,
  onStatusChange
}: EmailProps) {
  const [inputValue, setInputValue] = useState('');
  const [buttonDisabled, setButtonDisabled] = useState(false);
  const inputWrapRef = useRef<HTMLDivElement>(null);
  const aliveRef = useRef(true);
  const resetTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      window.clearTimeout(resetTimer.current);
    };
  }, []);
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
  const updateStatus = (next: StatusKey) => {
    setStatus(next);
    onStatusChange?.(next);
  };
  // 未输入内容时禁用按钮（disabledWhenEmpty）；与请求/校验态的禁用叠加
  const emptyDisabled = disabledWhenEmpty && !inputValue.trim();
  const inputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    setButtonDisabled(false);
    onRevicedEmailInputValue?.(e.target.value);
  };

  const submit = async () => {
    if (buttonDisabled) {
      return;
    }
    // 校验前置：无效邮箱直接进 error，不占用 loading（对齐 wireframe）。
    const isValid = await emailSchema.isValid(inputValue);
    if (!isValid) {
      updateStatus('error');
      setButtonDisabled(true);
      if (shakeOnInvalid && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        (shakeTargetRef?.current ?? inputWrapRef.current)?.animate(
          [
            { transform: 'translateX(0)' },
            { transform: 'translateX(-7px)' },
            { transform: 'translateX(6px)' },
            { transform: 'translateX(-4px)' },
            { transform: 'translateX(2px)' },
            { transform: 'translateX(0)' }
          ],
          { duration: 380, easing: 'ease-out' }
        );
      }
      return;
    }
    updateStatus('loading');

    setButtonDisabled(false);

    const formdata = new FormData();
    formdata.append('email', inputValue);

    const requestOptions: RequestInit = {
      method: 'POST',
      body: formdata,
      redirect: 'follow',
      mode: 'no-cors'
    };

    try {
      const response = await fetch(kmailUrl, requestOptions);
      await response.text();
      updateStatus('success');
      setButtonDisabled(true);
      onReceive?.({ email: inputValue, showTypeForm: true });
      if (successResetMs > 0) {
        resetTimer.current = window.setTimeout(() => {
          if (!aliveRef.current) return;
          setInputValue('');
          updateStatus('default');
          setButtonDisabled(false);
        }, successResetMs);
      }
    } catch (error) {
      console.log('error', error);
    }
  };

  const statusBusy = statusIcons && (status === 'loading' || status === 'success');
  const formDisabled = buttonDisabled || emptyDisabled;
  const buttonBackground = formDisabled && !statusBusy ? disabledBtnBgColor : defaultBtnBgColor;
  const buttonColor = formDisabled && !statusBusy ? disabledBtnTextColor : defaultBtnTextColor;
  let statusIcon: ReactNode = null;
  if (statusIcons && status === 'loading') {
    statusIcon = <span className={style.spinner} aria-hidden="true" />;
  } else if (statusIcons && status === 'success') {
    statusIcon = (
      <svg className={style.check} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
        <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <div className={classNames(style.formBox, formBoxCusSty)}>
      {ifDesktop ? (
        <div ref={inputWrapRef} className={classNames(style.formBoxInput, inputCusSty, ifBorderShimmer && style.formBoxShimmer)}>
          {ifBorderShimmer && <div className={style.shimmer}></div>}
          <input placeholder={placeholder} onChange={e => inputChange(e)} value={inputValue} />
          {submitBtn.ifText ? (
            <button
              className={classNames(
                style.formBoxButton,
                statusIcons && status === 'loading' && style.formBoxButtonLoading,
                statusIcons && status === 'success' && style.formBoxButtonSuccess
              )}
              onClick={submit}
              disabled={buttonDisabled || emptyDisabled}
              style={{
                /* statusIcons 模式下 loading/success 是"进行中"而非"禁用"：
                   保持正常底色；空输入的禁用玻璃态不受影响（wireframe 对齐）。 */
                background: buttonBackground,
                color: buttonColor
              }}
            >
              {statusIcon ?? (typeof statusMap[status].btnStatus === 'string' && statusMap[status].btnStatus)}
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
      ) : (
        <>
          <div className={classNames(style.formBoxInput, inputCusSty)}>
            <input placeholder={placeholder} onChange={e => inputChange(e)} value={inputValue} />
          </div>
          {submitBtn.ifText && (
            <button
              className={classNames(style.formBoxButton, boxButtonCusSty)}
              onClick={submit}
              style={{
                background: buttonDisabled ? disabledBtnBgColor : defaultBtnBgColor,
                color: buttonDisabled ? disabledBtnTextColor : defaultBtnTextColor
              }}
            >
              {typeof statusMap[status].btnStatus === 'string' && statusMap[status].btnStatus}
            </button>
          )}
        </>
      )}
      <div className={classNames(statusMap[status].tipsSty, tipsCusSty, status === 'success' && successTipsCusSty)}>{statusMap[status].tips}</div>
    </div>
  );
}
