'use client';

import ArrowDown from '@/assets/svg/arrow-down.svg';
import ArrowDownWhite from '@/assets/svg/arrow-down-w.svg';
import { useEffect, useMemo, useRef, useState } from 'react';

type FilterSelectProps = {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options: Array<{ code: string; name: string }>;
  placeholder: string;
  disabled?: boolean;
  isRog?: boolean;
};

export default function FilterSelect({ value, onChange, options, placeholder = 'Select', disabled = false, isRog = false }: FilterSelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectedItemRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [filterKeyword, setFilterKeyword] = useState('');

  const selectedOption = useMemo(() => options.find(item => item.code === value), [options, value]);

  const filteredOptions = useMemo(() => {
    const keyword = filterKeyword.trim().toLowerCase();
    if (!keyword) return options;
    return options.filter(item => item.name.toLowerCase().includes(keyword) || item.code.toLowerCase().includes(keyword));
  }, [filterKeyword, options]);

  useEffect(() => {
    setInputValue(selectedOption?.name ?? '');
    setFilterKeyword('');
  }, [selectedOption]);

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

  useEffect(() => {
    if (isOpen && selectedItemRef.current) {
      selectedItemRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, filteredOptions, selectedOption]);

  const emitChange = (nextValue: string) => {
    onChange({
      target: { value: nextValue }
    } as React.ChangeEvent<HTMLSelectElement>);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value;
    setInputValue(nextValue);
    setFilterKeyword(nextValue);
    setIsOpen(true);
  };

  const handleSelect = (code: string, name: string) => {
    setInputValue(name);
    setFilterKeyword('');
    setIsOpen(false);
    inputRef.current?.blur();
    emitChange(code);
  };

  return (
    <div ref={rootRef} className="relative w-full">
      <input
        ref={inputRef}
        type="text"
        disabled={disabled}
        value={inputValue}
        onFocus={() => setIsOpen(true)}
        onChange={handleInputChange}
        placeholder={placeholder}
        className={`h-[48px] w-full pl-[20px] pr-[52px] rounded-[32px] border
          ${isRog ? 'bg-black text-white border-white/20 placeholder:text-white/50' : 'bg-white text-[#111] border-black/10 placeholder:text-[#111]'} text-[14px] font-medium appearance-none
          focus:ring-0 focus:outline-none
          disabled:opacity-40
          transition-all duration-200 cursor-pointer`}
      />

      {isOpen && !disabled && (
        <div className="absolute z-20 mt-2 max-h-64 w-full overflow-auto rounded-2xl border border-gray-200 bg-white py-2 shadow-lg">
          {filteredOptions.length > 0 ? (
            filteredOptions.map(item => (
              <button
                key={item.code}
                ref={item.code === selectedOption?.code ? selectedItemRef : null}
                type="button"
                onMouseDown={e => {
                  e.preventDefault();
                  handleSelect(item.code, item.name);
                }}
                className={`block w-full px-4 py-2 text-left text-gray-800 hover:bg-gray-50 ${item.code === selectedOption?.code ? 'bg-gray-50' : ''}`}
              >
                {item.name}
              </button>
            ))
          ) : (
            <div className="px-4 py-2 text-gray-400">No matches</div>
          )}
        </div>
      )}

      {/* 自定义箭头 */}
      <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none">{isRog ? <ArrowDownWhite size={24} /> : <ArrowDown size={24} />}</div>
    </div>
  );
}
