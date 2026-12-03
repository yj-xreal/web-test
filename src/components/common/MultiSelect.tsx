'use client';

import ArrowDown from '@/assets/svg/arrow-down.svg';
import ArrowDownWhite from '@/assets/svg/arrow-down-w.svg';
import { useEffect, useMemo, useRef, useState } from 'react';

type MultiSelectProps = {
  value: string[];
  onChange: (value: string[]) => void;
  options: Array<{ code: string; name: string }>;
  placeholder: string;
  disabled?: boolean;
  isRog?: boolean;
};

export default function MultiSelect({ value, onChange, options, placeholder = 'Select', disabled = false, isRog = false }: MultiSelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [keyword, setKeyword] = useState('');

  const selectedMap = useMemo(() => new Set(value), [value]);

  const filteredOptions = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return options;
    return options.filter(item => item.name.toLowerCase().includes(kw) || item.code.toLowerCase().includes(kw));
  }, [keyword, options]);

  const selectedOptions = useMemo(() => options.filter(item => selectedMap.has(item.code)), [options, selectedMap]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target;
      if (!target || !(target instanceof Node) || !rootRef.current?.contains(target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const open = () => {
    if (disabled) return;
    setKeyword('');
    setIsOpen(true);
    setTimeout(() => searchRef.current?.focus(), 0);
  };

  const toggle = (code: string) => {
    onChange(selectedMap.has(code) ? value.filter(c => c !== code) : [...value, code]);
  };

  const clearAll = () => onChange([]);

  return (
    <div ref={rootRef} className="relative w-full">
      {/* 触发器（用 div 承载，内部 chip 的 × 是真实 button，避免 button 嵌套） */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (isOpen) setIsOpen(false);
            else open();
          }
        }}
        className={`flex items-center w-full min-h-[48px] py-[12px] pl-[20px] pr-[52px] rounded-[32px] border
          ${isRog ? 'bg-black text-white border-white/20' : 'bg-white text-[#111] border-black/10'} text-[14px] font-medium
          focus:ring-0 focus:outline-none
          disabled:opacity-40
          transition-all duration-200 cursor-pointer`}
      >
        {selectedOptions.length === 0 ? (
          <span className={`${isRog ? 'text-white/50' : 'text-[#111]'} leading-none`}>{placeholder}</span>
        ) : (
          <span className="w-full flex flex-wrap gap-1.5">
            {selectedOptions.map(item => (
              <span key={item.code} className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm ${isRog ? 'bg-white/20' : 'bg-gray-100'}`}>
                {item.name}
                <button
                  type="button"
                  aria-label={`Remove ${item.name}`}
                  onClick={e => {
                    e.stopPropagation();
                    toggle(item.code);
                  }}
                  className="leading-none text-gray-500 hover:text-gray-800"
                >
                  ×
                </button>
              </span>
            ))}
          </span>
        )}
      </div>

      {/* 自定义箭头 */}
      <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none">{isRog ? <ArrowDownWhite size={24} /> : <ArrowDown size={24} />}</div>

      {/* 下拉 */}
      {isOpen && !disabled && (
        <div className="absolute z-20 mt-2 w-full rounded-2xl border border-gray-200 bg-white shadow-lg">
          <div className="p-3 border-b border-gray-100">
            <input
              ref={searchRef}
              type="text"
              value={keyword}
              onChange={e => setKeyword(e.target.value)}
              placeholder="Search"
              className="w-full px-3 py-2 rounded-full border border-gray-200 text-gray-800 text-sm focus:ring-0 focus:outline-none"
            />
          </div>

          <div className="max-h-56 overflow-auto py-2">
            {filteredOptions.length > 0 ? (
              filteredOptions.map(item => {
                const checked = selectedMap.has(item.code);
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => toggle(item.code)}
                    className={`flex w-full items-center gap-2.5 px-4 py-2 text-left text-gray-800 hover:bg-gray-50 ${checked ? 'bg-gray-50' : ''}`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[11px] leading-none ${
                        checked ? 'border-black bg-black text-white' : 'border-gray-300'
                      }`}
                    >
                      {checked ? '✓' : ''}
                    </span>
                    {item.name}
                  </button>
                );
              })
            ) : (
              <div className="px-4 py-2 text-gray-400">No matches</div>
            )}
          </div>

          {value.length > 0 && (
            <div className="p-2 border-t border-gray-100">
              <button type="button" onClick={clearAll} className="w-full px-3 py-1.5 text-left text-sm text-gray-500 hover:text-gray-800">
                Clear all
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
