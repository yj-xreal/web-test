'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { TicketFormErrors, TicketFormState, TicketModalProps } from '@/types/customerServiceChatType';
import { TICKET_PRODUCTS, EMPTY_TICKET_FORM, EMPTY_TICKET_ERRORS, type TicketProductOption } from '@/constants/customerServiceChatData';
import { getIp, getTicketProducts } from '@/services';

// 邮箱格式校验（宽松规则：local@domain.tld）
// 字符类与点号互斥（domain 段不含点），避免中段/末段与 \. 的回溯歧义导致超线性匹配（ReDoS）
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

export default function TicketModal({ open, submitting, description, summary, onSubmit, onClose }: TicketModalProps) {
  const t = useTranslations('SupportChat');
  const titleId = useId();
  const [form, setForm] = useState<TicketFormState>(EMPTY_TICKET_FORM);
  const [errors, setErrors] = useState<TicketFormErrors>(EMPTY_TICKET_ERRORS);
  // 产品列表（/isc/products 获取，失败时用兜底常量）；form.products 存 product_code，展示用 product_name
  const [productList, setProductList] = useState<TicketProductOption[]>(TICKET_PRODUCTS);

  // 主组件仅在打开弹窗时更新 description；open 变化时重置表单
  const descriptionRef = useRef(description);
  descriptionRef.current = description;

  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY_TICKET_FORM, description: descriptionRef.current });
    setErrors(EMPTY_TICKET_ERRORS);
    // IP 自动填写国家地区（仅在为空时回填）
    getIp()
      .then(res => {
        const country = (res as { code: number; data?: { country?: string } })?.data?.country;
        if (country) setForm(prev => (prev.country ? prev : { ...prev, country }));
      })
      .catch(() => {
        // IP 获取失败不阻断流程，用户可手动填写
      });
    // 产品列表：接口优先，失败用兜底常量
    getTicketProducts()
      .then(res => {
        const data = res.data;
        const list = (Array.isArray(data) ? data : [])
          .map(item => ({ code: item.product_code, name: item.product_name }))
          .filter(item => item.code && item.name);
        if (list.length) setProductList(list);
      })
      .catch(() => {
        // 保持兜底列表
      });
  }, [open]);

  // /isc/tickets/summarize 返回后回显到工单各字段（仅在弹窗打开且未开始编辑的字段上覆盖空值/预填描述）
  // 注意：country 一律来自 /checkip 接口，不使用 summarize 返回的 country
  const summaryAppliedRef = useRef(false);
  useEffect(() => {
    if (!open) {
      summaryAppliedRef.current = false;
      return;
    }
    if (!summary || summaryAppliedRef.current) return;
    summaryAppliedRef.current = true;
    setForm(prev => {
      // 咨询类型 / 是否已购：数字码（1/2、1/0）→ 表单值（if-else 展开，避免嵌套三元 Sonar S3358）
      let inquiryType = prev.inquiryType;
      if (summary.helpType === 1) inquiryType = 'technical';
      else if (summary.helpType === 2) inquiryType = 'general';
      let purchaseStatus = prev.purchaseStatus;
      if (summary.hasPurchased === 1) purchaseStatus = 'yes';
      else if (summary.hasPurchased === 0) purchaseStatus = 'no';
      return {
        ...prev,
        name: summary.name || prev.name,
        email: summary.email || prev.email,
        inquiryType,
        purchaseStatus,
        products: summary.productCodes?.length ? summary.productCodes : prev.products,
        // AI 总结的描述优先于本地拼接的预填描述
        description: summary.description || prev.description
      };
    });
  }, [open, summary]);

  // 点击 details 外部空白区域时收起下拉（含产品多选与已购单选）
  const rootRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      rootRef.current?.querySelectorAll('details[open]').forEach(details => {
        // 用 instanceof 收窄替换无必要的类型断言（Sonar S4325）；非 Node 目标同样收起
        if (!(e.target instanceof Node) || !details.contains(e.target)) details.removeAttribute('open');
      });
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  const handleInquiryTypeChange = (value: string) => {
    setForm(prev => ({ ...prev, inquiryType: value }));
    setErrors(prev => ({ ...prev, inquiryType: false }));
  };

  const handlePurchaseStatusChange = (value: string) => {
    setForm(prev => ({ ...prev, purchaseStatus: value }));
    setErrors(prev => ({ ...prev, purchaseStatus: false }));
  };

  const handleProductToggle = (product: TicketProductOption) => {
    setForm(prev => ({
      ...prev,
      products: prev.products.includes(product.code) ? prev.products.filter(item => item !== product.code) : [...prev.products, product.code]
    }));
    setErrors(prev => ({ ...prev, products: false }));
  };

  const handleSubmit = () => {
    // 全字段必填校验 + 邮箱格式
    const nextErrors: TicketFormErrors = {
      name: !form.name.trim(),
      email: !form.email.trim(),
      emailFormat: Boolean(form.email.trim()) && !EMAIL_RE.test(form.email.trim()),
      country: !form.country.trim(),
      inquiryType: !form.inquiryType,
      purchaseStatus: !form.purchaseStatus,
      products: form.products.length === 0,
      description: !form.description.trim()
    };
    setErrors(nextErrors);
    const valid = !Object.values(nextErrors).some(Boolean);
    if (valid) onSubmit(form);
  };

  if (!open) return null;

  // summary 展示 product_name（按选中 code 顺序映射）
  const productsSummary = form.products.length
    ? form.products.map(code => productList.find(product => product.code === code)?.name ?? code).join(', ')
    : t('ticket.productsPlaceholder');

  // 是否已购：选中值 → 展示文案（if-else 展开，避免嵌套三元 Sonar S3358）
  let purchaseStatusLabel = t('ticket.purchasePlaceholder');
  if (form.purchaseStatus === 'yes') purchaseStatusLabel = t('ticket.purchaseYes');
  else if (form.purchaseStatus === 'no') purchaseStatusLabel = t('ticket.purchaseNo');

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-black/42 p-6 max-[680px]:items-end max-[680px]:p-0"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={rootRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="chat-scrollbar max-h-[90vh] w-[min(760px,calc(100vw-48px))] overflow-y-auto rounded-[22px] bg-white p-[26px_28px] text-[#151922] shadow-[0_28px_70px_rgba(0,0,0,0.32)] max-[680px]:max-h-[92dvh] max-[680px]:w-full max-[680px]:rounded-b-none max-[680px]:rounded-t-[20px] max-[680px]:overscroll-contain max-[680px]:p-[20px_16px_calc(16px_+_env(safe-area-inset-bottom))]"
      >
        {/* 标题栏 */}
        <div className="mb-[18px] flex items-start justify-between gap-[18px] max-[680px]:sticky max-[680px]:top-[-20px] max-[680px]:z-[3] max-[680px]:m-[-20px_-16px_16px] max-[680px]:border-b max-[680px]:border-[#eceef2] max-[680px]:bg-white max-[680px]:p-[20px_12px_14px_16px]">
          <div>
            <h3 id={titleId} className="m-0 mb-1.5 text-[24px] font-extrabold max-[680px]:pr-2 max-[680px]:text-[21px]">
              {t('ticket.title')}
            </h3>
            <p className="m-0 text-[14px] leading-[1.5] text-[#667085] max-[680px]:text-[13px]">{t('ticket.subtitle')}</p>
          </div>
          <button
            type="button"
            aria-label={t('ticket.close')}
            onClick={onClose}
            className="flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-[#f4f4f4] text-[18px] leading-none text-[#333] max-[680px]:h-[42px] max-[680px]:w-[42px]"
          >
            ×
          </button>
        </div>

        {/* 表单 */}
        <form
          className="mt-3 grid grid-cols-2 gap-x-3.5 gap-y-4 max-[680px]:mt-0 max-[680px]:grid-cols-1 max-[680px]:gap-y-[15px]"
          onSubmit={e => e.preventDefault()}
        >
          {/* Name */}
          <div className="flex flex-col gap-2">
            <label className="text-[13px] font-[760] text-[#293241]">
              {t('ticket.name')} <span className="text-[#ff3232]">*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={e => {
                setForm(prev => ({ ...prev, name: e.target.value }));
                setErrors(prev => ({ ...prev, name: false }));
              }}
              className={`rounded-[12px] border bg-white p-[12px_13px] text-[14px] text-[#111] outline-none max-[680px]:text-base ${
                errors.name ? 'border-[#d92d20] bg-[#fff8f8]' : 'border-[#d9dde5]'
              }`}
            />
            {errors.name && <span className="text-[12px] leading-[1.4] text-[#d92d20]">{t('ticket.errorName')}</span>}
          </div>

          {/* Email */}
          <div className="flex flex-col gap-2">
            <label className="text-[13px] font-[760] text-[#293241]">
              {t('ticket.email')} <span className="text-[#ff3232]">*</span>
            </label>
            <input
              type="text"
              value={form.email}
              // 邮箱即时校验：有输入且格式不对时立即提示
              onChange={e => {
                const value = e.target.value;
                setForm(prev => ({ ...prev, email: value }));
                setErrors(prev => ({ ...prev, email: !value.trim(), emailFormat: Boolean(value.trim()) && !EMAIL_RE.test(value.trim()) }));
              }}
              className={`rounded-[12px] border bg-white p-[12px_13px] text-[14px] text-[#111] outline-none max-[680px]:text-base ${
                errors.email || errors.emailFormat ? 'border-[#d92d20] bg-[#fff8f8]' : 'border-[#d9dde5]'
              }`}
            />
            {errors.email && <span className="text-[12px] leading-[1.4] text-[#d92d20]">{t('ticket.errorEmail')}</span>}
            {errors.emailFormat && <span className="text-[12px] leading-[1.4] text-[#d92d20]">{t('ticket.errorEmailFormat')}</span>}
          </div>

          {/* Country（IP 自动填写） */}
          <div className="flex flex-col gap-2">
            <label className="text-[13px] font-[760] text-[#293241]">
              {t('ticket.country')} <span className="text-[#ff3232]">*</span>
            </label>
            <input
              type="text"
              value={form.country}
              onChange={e => {
                setForm(prev => ({ ...prev, country: e.target.value }));
                setErrors(prev => ({ ...prev, country: false }));
              }}
              className={`rounded-[12px] border bg-white p-[12px_13px] text-[14px] text-[#111] outline-none max-[680px]:text-base ${
                errors.country ? 'border-[#d92d20] bg-[#fff8f8]' : 'border-[#d9dde5]'
              }`}
            />
            {errors.country && <span className="text-[12px] leading-[1.4] text-[#d92d20]">{t('ticket.errorCountry')}</span>}
          </div>

          {/* 咨询类型（radio 双卡片） */}
          <div className="col-span-full flex flex-col gap-2">
            <label className="text-[13px] font-[760] text-[#293241]">
              {t('ticket.inquiryType')} <span className="text-[#ff3232]">*</span>
            </label>
            <div
              className={`grid grid-cols-2 gap-[10px] rounded-[12px] max-[380px]:grid-cols-1 ${
                errors.inquiryType ? 'border border-[#d92d20] bg-[#fff8f8]' : ''
              }`}
            >
              <label className="relative flex cursor-pointer items-start gap-[10px] rounded-[12px] border border-[#d9dde5] bg-white p-[12px_13px] transition-colors duration-150 hover:border-[#9ca3af] has-[:checked]:border-black has-[:checked]:bg-[#f7f7f7] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-black/30 max-[680px]:min-h-[60px] max-[680px]:p-3">
                <input
                  type="radio"
                  name="inquiryType"
                  value="technical"
                  checked={form.inquiryType === 'technical'}
                  onChange={() => handleInquiryTypeChange('technical')}
                  className="mt-[2px] h-4 w-4 shrink-0 accent-[#111]"
                />
                <span className="flex flex-col gap-[3px]">
                  <span className="text-[13px] font-[760] leading-[1.35] text-[#202632]">{t('ticket.inquiryTechnicalTitle')}</span>
                  <span className="text-[12px] leading-[1.4] text-[#697386]">{t('ticket.inquiryTechnicalDesc')}</span>
                </span>
              </label>
              <label className="relative flex cursor-pointer items-start gap-[10px] rounded-[12px] border border-[#d9dde5] bg-white p-[12px_13px] transition-colors duration-150 hover:border-[#9ca3af] has-[:checked]:border-black has-[:checked]:bg-[#f7f7f7] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-black/30 max-[680px]:min-h-[60px] max-[680px]:p-3">
                <input
                  type="radio"
                  name="inquiryType"
                  value="general"
                  checked={form.inquiryType === 'general'}
                  onChange={() => handleInquiryTypeChange('general')}
                  className="mt-[2px] h-4 w-4 shrink-0 accent-[#111]"
                />
                <span className="flex flex-col gap-[3px]">
                  <span className="text-[13px] font-[760] leading-[1.35] text-[#202632]">{t('ticket.inquiryGeneralTitle')}</span>
                  <span className="text-[12px] leading-[1.4] text-[#697386]">{t('ticket.inquiryGeneralDesc')}</span>
                </span>
              </label>
            </div>
            {errors.inquiryType && <span className="text-[12px] leading-[1.4] text-[#d92d20]">{t('ticket.errorInquiryType')}</span>}
          </div>

          {/* 是否已购（select） */}
          <div className="col-span-full flex flex-col gap-2">
            <label className="text-[13px] font-[760] text-[#293241]">
              {t('ticket.purchaseStatus')} <span className="text-[#ff3232]">*</span>
            </label>
            {/* 自绘下拉：面板与产品多选下拉视觉一致 */}
            <details className={`relative rounded-[10px] border bg-white ${errors.purchaseStatus ? 'border-[#d92d20] bg-[#fff8f8]' : 'border-[#d9dde5]'}`}>
              <summary
                className={`relative flex min-h-[44px] cursor-pointer list-none items-center p-[11px_34px_11px_13px] text-[13px] [&::-webkit-details-marker]:hidden max-[680px]:min-h-12 ${
                  form.purchaseStatus ? 'text-[#202632]' : 'text-[#697386]'
                }`}
              >
                <span className="min-w-0 flex-1 pr-1">{purchaseStatusLabel}</span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[13px] top-1/2 flex h-4 w-4 -translate-y-1/2 items-center justify-center text-[#697386] transition-transform duration-150 [[open]>&]:rotate-180"
                >
                  <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m3.5 6 4.5 4.5L12.5 6" />
                  </svg>
                </span>
              </summary>
              {/* 选项面板绝对定位浮层，展开时不撑开弹窗高度 */}
              <div className="absolute inset-x-0 top-full z-[1] grid grid-cols-1 overflow-auto rounded-b-[10px] border border-t-0 border-[#d9dde5] bg-white p-[6px_0] shadow-[0_8px_20px_rgba(0,0,0,0.1)]">
                {(['yes', 'no'] as const).map(value => {
                  const selected = form.purchaseStatus === value;
                  return (
                    <label
                      key={value}
                      className="relative flex min-h-[38px] cursor-pointer items-center p-[8px_38px_8px_12px] text-[13px] text-[#293241] hover:bg-[#f7f7f7] has-[:checked]:bg-[#f7f7f7] has-[:checked]:font-[600] has-[:checked]:text-[#111] max-[680px]:min-h-[46px]"
                    >
                      <input
                        type="radio"
                        name="purchaseStatus"
                        value={value}
                        checked={selected}
                        onChange={() => handlePurchaseStatusChange(value)}
                        // 选中后自动收起下拉
                        onClick={e => (e.currentTarget.closest('details') as HTMLDetailsElement | null)?.removeAttribute('open')}
                        className="pointer-events-none absolute h-0 w-0 opacity-0"
                      />
                      {value === 'yes' ? t('ticket.purchaseYes') : t('ticket.purchaseNo')}
                      {selected && (
                        <span aria-hidden="true" className="absolute right-[14px] top-1/2 -translate-y-1/2 text-[16px] font-bold text-[#111]">
                          ✓
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </details>
            {errors.purchaseStatus && <span className="text-[12px] leading-[1.4] text-[#d92d20]">{t('ticket.errorPurchaseStatus')}</span>}
          </div>

          {/* 产品多选（details 下拉） */}
          <div className="col-span-full flex flex-col gap-2">
            <label className="text-[13px] font-[760] text-[#293241]">
              {t('ticket.products')} <span className="text-[#ff3232]">*</span>
            </label>
            <span className="text-[12px] leading-[1.4] text-[#697386]">{t('ticket.productsHint')}</span>
            <details className={`relative rounded-[10px] border bg-white ${errors.products ? 'border-[#d92d20] bg-[#fff8f8]' : 'border-[#d9dde5]'}`}>
              <summary
                className={`relative flex min-h-[44px] cursor-pointer list-none items-center p-[11px_34px_11px_13px] text-[13px] [&::-webkit-details-marker]:hidden max-[680px]:min-h-12 ${
                  form.products.length ? 'text-[#202632]' : 'text-[#697386]'
                }`}
              >
                <span className="min-w-0 flex-1 pr-1">{productsSummary}</span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[13px] top-1/2 flex h-4 w-4 -translate-y-1/2 items-center justify-center text-[#697386] transition-transform duration-150 [[open]>&]:rotate-180"
                >
                  <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m3.5 6 4.5 4.5L12.5 6" />
                  </svg>
                </span>
              </summary>
              {/* 选项面板绝对定位浮层，展开时不撑开弹窗高度 */}
              <div className="absolute inset-x-0 top-full z-[1] grid max-h-[230px] grid-cols-1 overflow-auto rounded-b-[10px] border border-t-0 border-[#d9dde5] bg-white p-[6px_0] shadow-[0_8px_20px_rgba(0,0,0,0.1)]">
                {productList.map(product => {
                  const checked = form.products.includes(product.code);
                  return (
                    <label
                      key={product.code}
                      className="relative flex min-h-[38px] cursor-pointer items-center p-[8px_38px_8px_12px] text-[13px] text-[#293241] hover:bg-[#f7f7f7] has-[:checked]:bg-[#f7f7f7] has-[:checked]:font-[600] has-[:checked]:text-[#111] max-[680px]:min-h-[46px]"
                    >
                      <input
                        type="checkbox"
                        name="products"
                        value={product.code}
                        checked={checked}
                        onChange={() => handleProductToggle(product)}
                        className="pointer-events-none absolute h-0 w-0 opacity-0"
                      />
                      {product.name}
                      {checked && (
                        <span aria-hidden="true" className="absolute right-[14px] top-1/2 -translate-y-1/2 text-[16px] font-bold text-[#111]">
                          ✓
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </details>
            {errors.products && <span className="text-[12px] leading-[1.4] text-[#d92d20]">{t('ticket.errorProducts')}</span>}
          </div>

          {/* 描述（textarea） */}
          <div className="col-span-full flex flex-col gap-2">
            <label className="text-[13px] font-[760] text-[#293241]">
              {t('ticket.description')} <span className="text-[#ff3232]">*</span>
            </label>
            <textarea
              rows={6}
              value={form.description}
              onChange={e => {
                setForm(prev => ({ ...prev, description: e.target.value }));
                setErrors(prev => ({ ...prev, description: false }));
              }}
              className={`min-h-[116px] resize-y rounded-[12px] border bg-white p-[12px_13px] text-[14px] leading-[1.5] text-[#111] outline-none max-[680px]:min-h-[132px] max-[680px]:text-base ${
                errors.description ? 'border-[#d92d20] bg-[#fff8f8]' : 'border-[#d9dde5]'
              }`}
            />
            {errors.description && <span className="text-[12px] leading-[1.4] text-[#d92d20]">{t('ticket.errorDescription')}</span>}
          </div>
        </form>

        {/* 底部按钮 */}
        <div className="mt-[18px] flex justify-end gap-[10px] max-[680px]:sticky max-[680px]:bottom-[calc(-16px_-_env(safe-area-inset-bottom))] max-[680px]:z-[3] max-[680px]:m-[18px_-16px_calc(-16px_-_env(safe-area-inset-bottom))] max-[680px]:border-t max-[680px]:border-[#eceef2] max-[680px]:bg-white max-[680px]:p-[12px_16px_calc(12px_+_env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="cursor-pointer rounded-[20px] border border-[#d9dde5] bg-white p-[10px_18px] font-[750] text-[#111] disabled:cursor-not-allowed disabled:opacity-60 max-[680px]:min-h-[46px] max-[680px]:flex-1 max-[680px]:rounded-[23px]"
          >
            {t('ticket.cancel')}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="cursor-pointer rounded-[20px] border border-[#111] bg-[#111] p-[10px_18px] font-[750] text-white disabled:cursor-wait disabled:opacity-60 max-[680px]:min-h-[46px] max-[680px]:flex-1 max-[680px]:rounded-[23px]"
          >
            {submitting ? t('ticket.submitting') : t('ticket.submit')}
          </button>
        </div>
      </div>
    </div>
  );
}
